"""LangGraph conversation state definition."""

from typing import Annotated, Optional
from typing_extensions import TypedDict

from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages


class ChatState(TypedDict):
    """State passed between nodes in the LangGraph conversational workflow."""

    messages: Annotated[list[BaseMessage], add_messages]
    thread_id: str
    provider: Optional[str]
    model: Optional[str]
