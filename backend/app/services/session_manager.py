from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID, uuid4

from app.config import get_settings
from app.models.prompt import ConversationMessage
from app.models.session import SessionSnapshot, SessionStatus


def _utcnow() -> datetime:
    return datetime.now(UTC)


@dataclass
class SessionState:
    """In-memory state for a single prompt refinement session."""

    session_id: UUID
    original_prompt: str
    messages: list[ConversationMessage]
    status: SessionStatus = SessionStatus.questioning
    created_at: datetime = field(default_factory=_utcnow)
    updated_at: datetime = field(default_factory=_utcnow)
    expires_at: datetime = field(default_factory=_utcnow)
    final_prompt: str | None = None


class SessionManager:
    """Store active sessions in memory with TTL-based expiration."""

    def __init__(self, ttl_minutes: int) -> None:
        self._sessions: dict[UUID, SessionState] = {}
        self._lock = asyncio.Lock()
        self._ttl = timedelta(minutes=ttl_minutes)

    def _refresh_expiry(self, session: SessionState) -> None:
        session.updated_at = _utcnow()
        session.expires_at = session.updated_at + self._ttl

    async def create_session(self, original_prompt: str) -> SessionState:
        """Create a new session for the submitted prompt."""

        async with self._lock:
            now = _utcnow()
            session_id = uuid4()
            session = SessionState(
                session_id=session_id,
                original_prompt=original_prompt,
                messages=[
                    ConversationMessage(
                        role="user",
                        content=original_prompt,
                        kind="prompt",
                    )
                ],
                created_at=now,
                updated_at=now,
                expires_at=now + self._ttl,
            )
            # TODO: Replace this in-memory store with Redis before running multi-worker.
            self._sessions[session_id] = session
            return session

    async def get_session(self, session_id: UUID) -> SessionState | None:
        """Return an active session, or None if it is missing or expired."""

        async with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                return None
            if session.expires_at <= _utcnow():
                self._sessions.pop(session_id, None)
                return None
            self._refresh_expiry(session)
            return session

    async def add_message(
        self,
        session_id: UUID,
        *,
        role: Literal["system", "user", "assistant"],
        content: str,
        kind: Literal["prompt", "question", "answer", "final_prompt"] | None = None,
    ) -> SessionState | None:
        """Append a message to session history."""

        async with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                return None
            self._refresh_expiry(session)
            session.messages.append(
                ConversationMessage(role=role, content=content, kind=kind)
            )
            return session

    async def set_status(
        self,
        session_id: UUID,
        status: SessionStatus,
    ) -> SessionState | None:
        """Update the current lifecycle status for a session."""

        async with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                return None
            self._refresh_expiry(session)
            session.status = status
            return session

    async def set_final_prompt(
        self,
        session_id: UUID,
        final_prompt: str,
    ) -> SessionState | None:
        """Save the finished prompt and mark the session complete."""

        async with self._lock:
            session = self._sessions.get(session_id)
            if session is None:
                return None
            self._refresh_expiry(session)
            session.status = SessionStatus.done
            session.final_prompt = final_prompt
            session.messages.append(
                ConversationMessage(
                    role="assistant",
                    content=final_prompt,
                    kind="final_prompt",
                )
            )
            return session

    async def snapshot(self, session_id: UUID) -> SessionSnapshot | None:
        """Return a serialized view of a session for REST consumers."""

        session = await self.get_session(session_id)
        if session is None:
            return None
        return SessionSnapshot(
            session_id=session.session_id,
            original_prompt=session.original_prompt,
            status=session.status,
            messages=session.messages,
            created_at=session.created_at,
            updated_at=session.updated_at,
            expires_at=session.expires_at,
            final_prompt=session.final_prompt,
        )

    async def cleanup_expired_sessions(self) -> int:
        """Remove expired sessions and return the number cleared."""

        async with self._lock:
            now = _utcnow()
            expired_ids = [
                session_id
                for session_id, session in self._sessions.items()
                if session.expires_at <= now
            ]
            for session_id in expired_ids:
                self._sessions.pop(session_id, None)
            return len(expired_ids)

    async def periodic_cleanup(self, interval_seconds: int = 300) -> None:
        """Continuously reap expired sessions in the background."""

        while True:
            await asyncio.sleep(interval_seconds)
            await self.cleanup_expired_sessions()


session_manager = SessionManager(ttl_minutes=get_settings().session_ttl_minutes)
