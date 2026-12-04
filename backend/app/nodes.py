"""LangGraph node definitions and conditional routing functions."""

from typing import Literal

from langchain_core.messages import SystemMessage
from langgraph.graph import END

from app.services.llm_service import get_llm
from app.state import ChatState
from app.tools import TOOLS

SYSTEM_PROMPT = (
    "You are LangGraph AI, a helpful, accurate, and thoughtful AI assistant. "
    "Format responses clearly with Markdown when helpful, including fenced code blocks "
    "with language tags for code. Use your available tools when asked for the current "
    "date/time or exact arithmetic calculations."
)


async def chatbot_node(state: ChatState) -> dict:
    """Invoke the configured LLM with conversation history and bound tools."""
    llm = get_llm(
        provider=state.get("provider"),
        model=state.get("model"),
        streaming=True,
    )
    llm_with_tools = llm.bind_tools(TOOLS)

    messages = list(state.get("messages", []))
    if not messages or not isinstance(messages[0], SystemMessage):
        messages = [SystemMessage(content=SYSTEM_PROMPT)] + messages

    response = await llm_with_tools.ainvoke(messages)
    return {"messages": [response]}


def should_continue(state: ChatState) -> Literal["tools", "__end__"]:
    """Route to the tool node if the LLM requested tool calls, otherwise end."""
    messages = state.get("messages", [])
    if not messages:
        return END

    last_message = messages[-1]
    tool_calls = getattr(last_message, "tool_calls", None)
    if tool_calls:
        return "tools"
    return END
