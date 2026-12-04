"""LangGraph StateGraph construction, checkpointing, and state hydration."""

from typing import Any

from langchain_core.messages import AIMessage, HumanMessage, RemoveMessage
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.prebuilt import ToolNode

from app import database
from app.nodes import chatbot_node, should_continue
from app.state import ChatState
from app.tools import TOOLS


def build_chat_graph():
    """Build and compile the modular LangGraph conversational workflow."""
    workflow = StateGraph(ChatState)

    workflow.add_node("chatbot", chatbot_node)
    workflow.add_node("tools", ToolNode(TOOLS))

    workflow.add_edge(START, "chatbot")
    workflow.add_conditional_edges(
        "chatbot",
        should_continue,
        {
            "tools": "tools",
            END: END,
        },
    )
    workflow.add_edge("tools", "chatbot")

    checkpointer = MemorySaver()
    return workflow.compile(checkpointer=checkpointer)


chat_graph = build_chat_graph()


def _db_messages_to_langchain(db_messages: list[dict[str, Any]]) -> list:
    lc_messages = []
    for msg in db_messages:
        if msg["role"] == "user":
            lc_messages.append(HumanMessage(content=msg["content"]))
        elif msg["role"] == "assistant":
            lc_messages.append(AIMessage(content=msg["content"]))
    return lc_messages


def hydrate_graph_state_from_db(thread_id: str) -> None:
    """Ensure MemorySaver has the conversation's SQLite history (e.g. after server restart)."""
    config = {"configurable": {"thread_id": thread_id}}
    snapshot = chat_graph.get_state(config)
    existing = snapshot.values.get("messages", []) if snapshot and snapshot.values else []
    if existing:
        return

    conv = database.get_conversation(thread_id)
    if not conv or not conv["messages"]:
        return

    lc_messages = _db_messages_to_langchain(conv["messages"])
    if lc_messages:
        chat_graph.update_state(
            config,
            {"messages": lc_messages, "thread_id": thread_id},
        )


def sync_graph_state_from_db(thread_id: str) -> None:
    """Reset MemorySaver state for thread_id to match SQLite (used on regenerate/clear)."""
    config = {"configurable": {"thread_id": thread_id}}
    snapshot = chat_graph.get_state(config)
    existing = snapshot.values.get("messages", []) if snapshot and snapshot.values else []

    removals = [
        RemoveMessage(id=m.id)
        for m in existing
        if getattr(m, "id", None) is not None
    ]
    if removals:
        chat_graph.update_state(config, {"messages": removals})

    conv = database.get_conversation(thread_id)
    if conv and conv["messages"]:
        lc_messages = _db_messages_to_langchain(conv["messages"])
        if lc_messages:
            chat_graph.update_state(
                config,
                {"messages": lc_messages, "thread_id": thread_id},
            )


def get_graph_topology() -> dict[str, Any]:
    """Return graph nodes and edges metadata for frontend visualization."""
    return {
        "nodes": [
            {"id": "__start__", "label": "START", "type": "start", "description": "Entry point for user input"},
            {"id": "chatbot", "label": "Chatbot Node", "type": "llm", "description": "Invokes configured LLM with conversation state & tools"},
            {"id": "tools", "label": "Tool Node", "type": "tool", "description": "Executes datetime & calculator tools when requested"},
            {"id": "__end__", "label": "END", "type": "end", "description": "Returns final response to user"},
        ],
        "edges": [
            {"source": "__start__", "target": "chatbot", "label": "input", "conditional": False},
            {"source": "chatbot", "target": "tools", "label": "tool_calls", "conditional": True},
            {"source": "chatbot", "target": "__end__", "label": "final_answer", "conditional": True},
            {"source": "tools", "target": "chatbot", "label": "tool_result", "conditional": False},
        ],
        "tools": [{"name": t.name, "description": t.description} for t in TOOLS],
    }
