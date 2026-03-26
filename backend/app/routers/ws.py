from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status
from pydantic import ValidationError

from app.models.session import (
    IncomingFrameType,
    OutgoingFrameType,
    SessionInputFrame,
    SessionStatus,
    SessionStreamFrame,
)
from app.services.prompt_engine import prompt_engine
from app.services.session_manager import SessionState, session_manager
from app.utils.prompts import FINALIZE_KEYWORDS

router = APIRouter(tags=["websocket"])


async def _send_frame(
    websocket: WebSocket,
    frame_type: OutgoingFrameType,
    content: str = "",
    *,
    done: bool = False,
) -> None:
    frame = SessionStreamFrame(type=frame_type, content=content, done=done)
    await websocket.send_json(frame.model_dump(mode="json"))


async def _send_status(websocket: WebSocket, status_value: SessionStatus) -> None:
    await _send_frame(
        websocket,
        OutgoingFrameType.status,
        content=status_value.value,
        done=True,
    )


async def _stream_question(websocket: WebSocket, session: SessionState) -> None:
    await session_manager.set_status(session.session_id, SessionStatus.questioning)
    await _send_status(websocket, SessionStatus.questioning)

    async def emit_chunk(chunk: str) -> None:
        await _send_frame(websocket, OutgoingFrameType.question, chunk)

    result = await prompt_engine.analyze_and_question(session, on_chunk=emit_chunk)
    if result.ready_to_finalize:
        await _finalize_session(websocket, session)
        return

    await _send_frame(websocket, OutgoingFrameType.question, done=True)


async def _finalize_session(websocket: WebSocket, session: SessionState) -> None:
    await session_manager.set_status(session.session_id, SessionStatus.finalizing)
    await _send_status(websocket, SessionStatus.finalizing)

    async def emit_chunk(chunk: str) -> None:
        await _send_frame(websocket, OutgoingFrameType.final_prompt, chunk)

    final_prompt = await prompt_engine.finalize_prompt(session, on_chunk=emit_chunk)
    await session_manager.set_final_prompt(session.session_id, final_prompt)
    await _send_frame(websocket, OutgoingFrameType.final_prompt, done=True)
    await _send_status(websocket, SessionStatus.done)


async def _resume_existing_session(
    websocket: WebSocket,
    session: SessionState,
) -> None:
    if session.status == SessionStatus.done and session.final_prompt:
        await _send_status(websocket, session.status)
        await _send_frame(
            websocket,
            OutgoingFrameType.final_prompt,
            content=session.final_prompt,
            done=True,
        )
        return

    if session.status == SessionStatus.finalizing:
        await _finalize_session(websocket, session)
        return

    if session.messages and session.messages[-1].role == "assistant":
        await _send_status(websocket, session.status)
        await _send_frame(
            websocket,
            OutgoingFrameType.question,
            content=session.messages[-1].content,
            done=True,
        )
        return

    await _stream_question(websocket, session)


def _looks_like_finalize_command(text: str) -> bool:
    normalized = text.strip().lower()
    return normalized in FINALIZE_KEYWORDS


@router.websocket("/ws/session/{session_id}")
async def session_socket(websocket: WebSocket, session_id: UUID) -> None:
    session = await session_manager.get_session(session_id)
    if session is None:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Missing session")
        return

    await websocket.accept()

    try:
        await _resume_existing_session(websocket, session)

        while True:
            payload = await websocket.receive_json()
            frame = SessionInputFrame.model_validate(payload)
            session = await session_manager.get_session(session_id)
            if session is None:
                await _send_frame(
                    websocket,
                    OutgoingFrameType.error,
                    content="Session expired. Start a new session to continue.",
                    done=True,
                )
                await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
                return

            if frame.type == IncomingFrameType.finalize or _looks_like_finalize_command(
                frame.content
            ):
                await _finalize_session(websocket, session)
                continue

            await session_manager.add_message(
                session_id,
                role="user",
                content=frame.content.strip(),
                kind="answer",
            )
            session = await session_manager.get_session(session_id)
            if session is None:
                continue
            await _stream_question(websocket, session)
    except WebSocketDisconnect:
        return
    except ValidationError as exc:
        await _send_frame(
            websocket,
            OutgoingFrameType.error,
            content=exc.errors()[0]["msg"],
            done=True,
        )
    except Exception as exc:  # noqa: BLE001
        await _send_frame(
            websocket,
            OutgoingFrameType.error,
            content=str(exc),
            done=True,
        )
