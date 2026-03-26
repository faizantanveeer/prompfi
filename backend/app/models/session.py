from __future__ import annotations

from datetime import datetime
from enum import Enum
from uuid import UUID

from pydantic import BaseModel, Field, model_validator

from app.models.prompt import ConversationMessage


class SessionStatus(str, Enum):
    questioning = "questioning"
    finalizing = "finalizing"
    done = "done"


class IncomingFrameType(str, Enum):
    answer = "answer"
    finalize = "finalize"


class OutgoingFrameType(str, Enum):
    question = "question"
    final_prompt = "final_prompt"
    status = "status"
    error = "error"


class StartSessionRequest(BaseModel):
    """Payload used to create a new prompt refinement session."""

    prompt: str = Field(min_length=3, max_length=4000)


class StartSessionResponse(BaseModel):
    """REST response for a created session."""

    session_id: UUID
    status: SessionStatus


class SessionSnapshot(BaseModel):
    """Serializable snapshot of the current session state."""

    session_id: UUID
    original_prompt: str
    status: SessionStatus
    messages: list[ConversationMessage]
    created_at: datetime
    updated_at: datetime
    expires_at: datetime
    final_prompt: str | None = None


class SessionInputFrame(BaseModel):
    """Inbound WebSocket frame."""

    type: IncomingFrameType
    content: str = ""

    @model_validator(mode="after")
    def validate_payload(self) -> "SessionInputFrame":
        if self.type == IncomingFrameType.answer and not self.content.strip():
            raise ValueError("Answer frames require non-empty content.")
        return self


class SessionStreamFrame(BaseModel):
    """Outbound WebSocket frame."""

    type: OutgoingFrameType
    content: str = ""
    done: bool = False
