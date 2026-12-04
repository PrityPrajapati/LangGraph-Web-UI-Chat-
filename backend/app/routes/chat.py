"""Chat and streaming chat endpoints backed by LangGraph."""

import json
import logging
import uuid
from typing import Any, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessage, HumanMessage, RemoveMessage

from app import database
from app.graph import chat_graph, hydrate_graph_state_from_db, sync_graph_state_from_db
from app.models import ChatRequest, ChatResponse
from app.services.llm_service import LLMConfigurationError, get_llm

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/chat", tags=["chat"])


def _extract_text(content: Any) -> str:
    """Normalize LangChain message content (str or list of content blocks) to plain text."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text", "")))
        return "".join(parts)
    return str(content) if content is not None else ""


def _extract_token_usage(message: Any) -> Optional[dict[str, Any]]:
    """Extract token usage metadata from a LangChain AIMessage if available."""
    usage = getattr(message, "usage_metadata", None)
    if isinstance(usage, dict) and usage:
        return {
            "input_tokens": usage.get("input_tokens", 0),
            "output_tokens": usage.get("output_tokens", 0),
            "total_tokens": usage.get("total_tokens", 0),
        }
    resp_meta = getattr(message, "response_metadata", None)
    if isinstance(resp_meta, dict):
        token_usage = resp_meta.get("token_usage") or resp_meta.get("usage_metadata")
        if isinstance(token_usage, dict):
            return token_usage
    return None


def _fallback_title(user_message: str) -> str:
    cleaned = " ".join(user_message.strip().split())
    if len(cleaned) <= 45:
        return cleaned or "New Chat"
    return cleaned[:42].rstrip() + "..."


async def _generate_title(
    user_message: str,
    provider: Optional[str] = None,
    model: Optional[str] = None,
) -> str:
    """Generate a concise 3-6 word conversation title, falling back to truncation."""
    try:
        llm = get_llm(provider=provider, model=model, temperature=0.3, streaming=False)
        prompt = (
            "Generate a concise 3 to 6 word title for a conversation starting with this user message. "
            "Return only the title text without quotes or trailing punctuation:\n\n"
            f"{user_message[:300]}"
        )
        res = await llm.ainvoke([HumanMessage(content=prompt)])
        title = _extract_text(res.content).strip().strip('"\'.')
        if title:
            return title[:80]
    except Exception as exc:
        logger.debug("Title generation fell back to truncation: %s", exc)
    return _fallback_title(user_message)


def _format_llm_error(exc: Exception) -> tuple[int, str]:
    """Map LLM/network/rate-limit exceptions to user-friendly HTTP status and message."""
    if isinstance(exc, LLMConfigurationError):
        return 400, str(exc)

    msg = str(exc)
    lower = msg.lower()
    if "no credits remaining" in lower or "insufficient_quota" in lower:
        return 429, "OpenAI API credits exhausted. Add billing credits at platform.openai.com or configure a Google Gemini API key in backend/.env."
    if "free tier is not available" in lower or "set up billing" in lower:
        return 403, "Google Gemini API free tier is not available for this Google Cloud project. Enable billing at https://aistudio.google.com/billing or create a key on a project with free-tier access."
    if "429" in lower or "rate limit" in lower or "quota" in lower or "resourceexhausted" in lower:
        return 429, "LLM API rate limit or quota exceeded. Please wait a moment and try again."
    if "401" in lower or "403" in lower or "api key" in lower or "authentication" in lower or "invalid_api_key" in lower:
        return 401, "LLM authentication failed. Please verify your API key in backend/.env."
    if "connect" in lower or "timeout" in lower or "network" in lower:
        return 503, "Unable to reach the LLM provider. Please check your network connection and try again."
    return 500, f"Failed to generate response: {msg}"


def _prepare_turn(payload: ChatRequest) -> tuple[str, str, str, bool]:
    """
    Prepare SQLite and LangGraph state for a chat turn.
    Returns (thread_id, user_message_text, current_title, is_first_exchange).
    """
    thread_id = payload.thread_id or str(uuid.uuid4())
    conv = database.ensure_conversation(thread_id)
    existing_conv = database.get_conversation(thread_id)
    existing_msgs = existing_conv["messages"] if existing_conv else []

    if payload.regenerate:
        last_user = database.delete_last_assistant_message(thread_id)
        user_text = last_user or payload.message
        # Sync MemorySaver to all messages except the last user message,
        # then pass the last user message as the new graph input.
        sync_graph_state_from_db(thread_id)
        config = {"configurable": {"thread_id": thread_id}}
        snapshot = chat_graph.get_state(config)
        state_msgs = snapshot.values.get("messages", []) if snapshot and snapshot.values else []
        if state_msgs and isinstance(state_msgs[-1], HumanMessage) and getattr(state_msgs[-1], "id", None):
            chat_graph.update_state(config, {"messages": [RemoveMessage(id=state_msgs[-1].id)]})
        is_first = len(existing_msgs) <= 2
        return thread_id, user_text, conv["title"], is_first

    is_first = len(existing_msgs) == 0
    hydrate_graph_state_from_db(thread_id)
    database.add_message(thread_id, "user", payload.message)
    return thread_id, payload.message, conv["title"], is_first


@router.post("", response_model=ChatResponse)
async def chat(payload: ChatRequest):
    """Process a chat message synchronously through LangGraph and return the response."""
    # Validate LLM configuration before mutating DB if key is missing
    try:
        get_llm(provider=payload.provider, model=payload.model)
    except LLMConfigurationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    thread_id, user_text, current_title, is_first = _prepare_turn(payload)
    config = {"configurable": {"thread_id": thread_id}}
    input_state = {
        "messages": [HumanMessage(content=user_text)],
        "thread_id": thread_id,
        "provider": payload.provider,
        "model": payload.model,
    }

    try:
        result = await chat_graph.ainvoke(input_state, config=config)
    except Exception as exc:
        logger.exception("Error invoking LangGraph chat workflow")
        status_code, detail = _format_llm_error(exc)
        raise HTTPException(status_code=status_code, detail=detail) from exc

    messages = result.get("messages", [])
    last_ai = next((m for m in reversed(messages) if isinstance(m, AIMessage)), None)
    ai_text = _extract_text(last_ai.content) if last_ai else ""
    token_usage = _extract_token_usage(last_ai) if last_ai else None

    saved_msg = database.add_message(thread_id, "assistant", ai_text, token_usage=token_usage)

    new_title = current_title
    if is_first or current_title == "New Chat":
        new_title = await _generate_title(user_text, payload.provider, payload.model)
        database.update_conversation_title(thread_id, new_title)

    return ChatResponse(
        thread_id=thread_id,
        title=new_title,
        message=saved_msg,
        token_usage=token_usage,
    )


def _sse_event(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


@router.post("/stream")
async def chat_stream(payload: ChatRequest):
    """Stream AI responses token-by-token over Server-Sent Events (SSE)."""
    try:
        get_llm(provider=payload.provider, model=payload.model)
    except LLMConfigurationError as exc:
        error_detail = str(exc)

        async def config_error_stream():
            yield _sse_event("error", {"detail": error_detail, "code": "configuration_error"})

        return StreamingResponse(
            config_error_stream(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    thread_id, user_text, current_title, is_first = _prepare_turn(payload)
    config = {"configurable": {"thread_id": thread_id}}
    input_state = {
        "messages": [HumanMessage(content=user_text)],
        "thread_id": thread_id,
        "provider": payload.provider,
        "model": payload.model,
    }

    async def event_generator():
        yield _sse_event("metadata", {"thread_id": thread_id, "title": current_title})

        accumulated_chunks: list[str] = []
        token_usage: Optional[dict[str, Any]] = None

        try:
            async for event in chat_graph.astream_events(input_state, config=config, version="v2"):
                kind = event.get("event")

                if kind == "on_chat_model_stream":
                    chunk = event.get("data", {}).get("chunk")
                    if chunk is not None:
                        text = _extract_text(getattr(chunk, "content", ""))
                        if text:
                            accumulated_chunks.append(text)
                            yield _sse_event("token", {"content": text})

                elif kind == "on_chat_model_end":
                    output = event.get("data", {}).get("output")
                    if output is not None:
                        usage = _extract_token_usage(output)
                        if usage:
                            token_usage = usage

                elif kind == "on_tool_start":
                    tool_name = event.get("name", "tool")
                    yield _sse_event("tool_start", {"tool": tool_name})

                elif kind == "on_tool_end":
                    tool_name = event.get("name", "tool")
                    yield _sse_event("tool_end", {"tool": tool_name})

            full_text = "".join(accumulated_chunks)
            if not full_text:
                # Fallback: read final AI message from graph state
                snapshot = chat_graph.get_state(config)
                state_msgs = snapshot.values.get("messages", []) if snapshot and snapshot.values else []
                last_ai = next((m for m in reversed(state_msgs) if isinstance(m, AIMessage)), None)
                if last_ai:
                    full_text = _extract_text(last_ai.content)
                    if not token_usage:
                        token_usage = _extract_token_usage(last_ai)

            saved_msg = database.add_message(
                thread_id,
                "assistant",
                full_text,
                token_usage=token_usage,
            )

            new_title = current_title
            if is_first or current_title == "New Chat":
                new_title = await _generate_title(user_text, payload.provider, payload.model)
                database.update_conversation_title(thread_id, new_title)

            yield _sse_event(
                "done",
                {
                    "thread_id": thread_id,
                    "title": new_title,
                    "message": saved_msg,
                    "token_usage": token_usage,
                },
            )

        except Exception as exc:
            logger.exception("Error streaming LangGraph chat workflow")
            _, detail = _format_llm_error(exc)
            yield _sse_event("error", {"detail": detail, "code": "llm_error"})

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
