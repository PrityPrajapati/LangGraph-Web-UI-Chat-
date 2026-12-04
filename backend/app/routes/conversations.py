"""Conversation history management endpoints."""

from typing import Optional

from fastapi import APIRouter, HTTPException, Query

from app import database
from app.graph import sync_graph_state_from_db
from app.models import ConversationDetail, ConversationSummary, TitleUpdateRequest

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


@router.get("", response_model=list[ConversationSummary])
def list_conversations(search: Optional[str] = Query(default=None)):
    """List all saved conversations, optionally filtered by search query."""
    return database.list_conversations(search=search)


@router.get("/{thread_id}", response_model=ConversationDetail)
def get_conversation(thread_id: str):
    """Fetch a single conversation and all its messages."""
    conv = database.get_conversation(thread_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv


@router.patch("/{thread_id}")
def rename_conversation(thread_id: str, payload: TitleUpdateRequest):
    """Update a conversation's title."""
    updated = database.update_conversation_title(thread_id, payload.title)
    if not updated:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"thread_id": thread_id, "title": payload.title.strip()}


@router.post("/{thread_id}/clear")
def clear_conversation(thread_id: str):
    """Clear all messages in a conversation while keeping the thread."""
    cleared = database.clear_conversation_messages(thread_id)
    if not cleared:
        raise HTTPException(status_code=404, detail="Conversation not found")
    sync_graph_state_from_db(thread_id)
    return {"status": "cleared", "thread_id": thread_id}


@router.delete("/{thread_id}")
def delete_conversation(thread_id: str):
    """Delete a conversation and all its messages."""
    deleted = database.delete_conversation(thread_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Conversation not found")
    sync_graph_state_from_db(thread_id)
    return {"status": "deleted", "thread_id": thread_id}
