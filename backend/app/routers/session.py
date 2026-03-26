from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, HTTPException, status

from app.models.session import SessionSnapshot, StartSessionRequest, StartSessionResponse
from app.services.session_manager import session_manager

router = APIRouter(prefix="/session", tags=["session"])


@router.post(
    "/start",
    response_model=StartSessionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def start_session(payload: StartSessionRequest) -> StartSessionResponse:
    session = await session_manager.create_session(payload.prompt.strip())
    return StartSessionResponse(session_id=session.session_id, status=session.status)


@router.get("/{session_id}", response_model=SessionSnapshot)
async def get_session(session_id: UUID) -> SessionSnapshot:
    snapshot = await session_manager.snapshot(session_id)
    if snapshot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found or expired.",
        )
    return snapshot
