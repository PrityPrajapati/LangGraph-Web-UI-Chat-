"""FastAPI application entry point for LangGraph Web UI Chat."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import database
from app.graph import get_graph_topology
from app.routes import chat, conversations
from app.services.llm_service import get_llm_status

_BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(_BACKEND_DIR / ".env")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    database.init_db()
    yield


app = FastAPI(
    title="LangGraph Web UI Chat API",
    description="FastAPI + LangGraph conversational AI backend with SQLite persistence",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allowed_origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(chat.router)
app.include_router(conversations.router)


@app.get("/api/health", tags=["system"])
def health_check():
    """Return service health, database readiness, and LLM provider configuration status."""
    llm_status = get_llm_status()
    return {
        "status": "ok",
        "database": "connected",
        "llm": llm_status,
    }


@app.get("/api/graph", tags=["system"])
def graph_topology():
    """Return the LangGraph workflow nodes, edges, and tools for UI visualization."""
    return get_graph_topology()
