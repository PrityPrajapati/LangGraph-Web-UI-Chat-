"""Pydantic schemas for API requests and responses."""

from typing import Any, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=32000, description="User message content")
    thread_id: Optional[str] = Field(default=None, description="Conversation thread ID")
    provider: Optional[str] = Field(default=None, description="Optional LLM provider override ('gemini' or 'openai')")
    model: Optional[str] = Field(default=None, description="Optional model name override")
    regenerate: bool = Field(default=False, description="Whether to regenerate the last assistant response")


class MessageOut(BaseModel):
    id: int
    thread_id: str
    role: str
    content: str
    timestamp: str
    token_usage: Optional[dict[str, Any]] = None


class ChatResponse(BaseModel):
    thread_id: str
    title: str
    message: MessageOut
    token_usage: Optional[dict[str, Any]] = None


class ConversationSummary(BaseModel):
    thread_id: str
    title: str
    created_at: str
    updated_at: str
    message_count: int = 0
    last_message: Optional[str] = None


class ConversationDetail(BaseModel):
    thread_id: str
    title: str
    created_at: str
    updated_at: str
    messages: list[MessageOut]


class TitleUpdateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
