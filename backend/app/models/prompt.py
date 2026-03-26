from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


MessageRole = Literal["system", "user", "assistant"]
MessageKind = Literal["prompt", "question", "answer", "final_prompt"]


class ConversationMessage(BaseModel):
    """A single message stored in session history."""

    role: MessageRole
    content: str = Field(min_length=1, max_length=8000)
    kind: MessageKind | None = None
