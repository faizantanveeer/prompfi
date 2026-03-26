from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from app.services.azure_openai import ask_clarification, refine_prompt
from app.services.session_manager import SessionState, session_manager
from app.utils.prompts import READY_TO_FINALIZE_TOKEN

ChunkHandler = Callable[[str], Awaitable[None]]


@dataclass
class ClarificationResult:
    """Result of the clarification pass."""

    ready_to_finalize: bool
    content: str


class PromptEngine:
    """Encapsulates prompt analysis and refinement behavior."""

    @staticmethod
    def _build_context_messages(session: SessionState) -> list[dict[str, str]]:
        return [
            {"role": message.role, "content": message.content}
            for message in session.messages
            if message.role != "system"
        ]

    async def analyze_and_question(
        self,
        session: SessionState,
        *,
        on_chunk: ChunkHandler | None = None,
    ) -> ClarificationResult:
        """Ask the next clarifying question or signal finalization readiness."""

        response = ""
        async for chunk in ask_clarification(self._build_context_messages(session)):
            response += chunk
            if on_chunk is not None:
                await on_chunk(chunk)

        normalized = response.strip()
        ready = normalized == READY_TO_FINALIZE_TOKEN
        if not ready and normalized:
            await session_manager.add_message(
                session.session_id,
                role="assistant",
                content=normalized,
                kind="question",
            )
        return ClarificationResult(ready_to_finalize=ready, content=normalized)

    async def finalize_prompt(
        self,
        session: SessionState,
        *,
        on_chunk: ChunkHandler | None = None,
    ) -> str:
        """Generate the refined prompt text for a completed session."""

        final_prompt = ""
        async for chunk in refine_prompt(self._build_context_messages(session)):
            final_prompt += chunk
            if on_chunk is not None:
                await on_chunk(chunk)
        return final_prompt.strip()


prompt_engine = PromptEngine()
