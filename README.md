# LangGraph Web UI Chat

A modern, full-stack LLM-based chatbot application powered by **LangGraph**, **FastAPI**, **SQLite**, and **React + Tailwind CSS**.

It provides a ChatGPT-inspired web interface with real-time token streaming, persistent multi-turn conversation history, automatic title generation, modular LangGraph tool execution, and configurable LLM providers (Google Gemini and OpenAI).

---

## Features

- **LangGraph Conversational Orchestration**: Built with `StateGraph`, `TypedDict` state, conditional routing (`should_continue`), `ToolNode`, and `MemorySaver` checkpointing.
- **Real-Time Token Streaming**: Server-Sent Events (`POST /api/chat/stream`) stream tokens as they are generated, along with live tool execution indicators.
- **Configurable LLM Providers**: Supports **Google Gemini** (`langchain-google-genai`) and **OpenAI** (`langchain-openai`) via environment variables, with runtime provider/model selection in Settings.
- **Persistent SQLite History**: Stores conversations, messages, timestamps, and token usage in SQLite (`chat_history.db`) and automatically hydrates LangGraph state across server restarts.
- **Modern ChatGPT-Inspired UI**:
  - Collapsible left sidebar with **New Chat**, conversation history, live search, and delete actions.
  - Welcome screen with suggested prompt cards.
  - Markdown rendering (`react-markdown` + `remark-gfm`) with syntax-highlighted code blocks and one-click code copy.
  - Copy response, regenerate last response, timestamps, and token usage badges.
  - Dark theme by default with light/dark mode toggle.
  - Built-in **LangGraph Workflow Visualization** modal showing nodes, conditional edges, and registered tools.
  - Export conversations to Markdown and clear conversation messages.

---

## Technology Stack

### Frontend
- **React 18** + **Vite**
- **Tailwind CSS**
- **Lucide React** icons
- **Axios** + Fetch SSE streaming
- **React Markdown** (`remark-gfm`) + **React Syntax Highlighter**

### Backend
- **Python 3.10+**
- **FastAPI** + **Uvicorn**
- **LangChain** & **LangGraph**
- **SQLite** (`sqlite3`)
- **python-dotenv** & **Pydantic**

---

## Project Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan, /api/health, /api/graph
│   │   ├── graph.py             # LangGraph StateGraph, MemorySaver, DB hydration
│   │   ├── state.py             # ChatState TypedDict definition
│   │   ├── nodes.py             # chatbot_node and should_continue conditional router
│   │   ├── tools.py             # Modular LangChain tools (datetime, safe calculator)
│   │   ├── database.py          # SQLite schema and CRUD operations
│   │   ├── models.py            # Pydantic request/response schemas
│   │   ├── routes/
│   │   │   ├── chat.py          # POST /api/chat and POST /api/chat/stream
│   │   │   └── conversations.py # CRUD endpoints for conversation history
│   │   └── services/
│   │       └── llm_service.py   # Provider configuration & LLM instantiation
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/          # Sidebar, WelcomeScreen, ChatMessage, ChatInput, Modals
│   │   ├── context/             # ThemeContext (dark/light mode)
│   │   ├── hooks/               # useChat state & SSE streaming hook
│   │   ├── pages/               # ChatPage layout
│   │   ├── services/            # Axios & SSE API client
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## LangGraph Workflow Architecture

The core conversational engine in `backend/app/graph.py` uses a stateful graph:

```text
  START ──▶ chatbot (LLM + bound tools)
               │
               ├──[tool_calls]──▶ tools (ToolNode) ──┐
               │                                     │
               │◀────────────────────────────────────┘
               │
               └──[final_answer]──▶ END
```

1. **START**: Receives the user's message and `thread_id`.
2. **Chatbot Node (`chatbot_node`)**: Invokes the configured Gemini or OpenAI chat model with the conversation history and bound tools.
3. **Conditional Routing (`should_continue`)**: Inspects the last `AIMessage`. If `tool_calls` are present, routes to `"tools"`; otherwise routes to `END`.
4. **Tool Node (`ToolNode`)**: Executes requested tools (`get_current_datetime`, `calculate_expression`) and returns results to the `chatbot` node.
5. **MemorySaver & SQLite Hydration**: `MemorySaver` maintains thread checkpoints in memory, while `hydrate_graph_state_from_db` restores messages from SQLite if the server restarts.

---

## Setup & Installation

### 1. Backend Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Configure Environment Variables

Copy `backend/.env.example` to `backend/.env` and add your API key:

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
# Choose "gemini" or "openai"
LLM_PROVIDER=gemini

# Google Gemini
GOOGLE_API_KEY=your_actual_google_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash

# OpenAI
OPENAI_API_KEY=your_actual_openai_api_key
OPENAI_MODEL=gpt-4o-mini
```

> **Security Note:** Never commit `backend/.env` or expose API keys in frontend code.

### 3. Frontend Setup

```bash
cd frontend
npm install
```

---

## Running the Application

Open two terminal windows:

### Terminal 1 — Start Backend (FastAPI)

```bash
cd backend
.venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend API will be available at `http://localhost:8000` (Swagger docs at `http://localhost:8000/docs`).

### Terminal 2 — Start Frontend (Vite)

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check, database status, and LLM provider key configuration status |
| `GET` | `/api/graph` | Returns LangGraph workflow nodes, edges, and registered tools |
| `POST` | `/api/chat` | Send a message and receive a complete JSON response |
| `POST` | `/api/chat/stream` | Send a message and stream tokens via Server-Sent Events (SSE) |
| `GET` | `/api/conversations` | List saved conversations (supports `?search=` query) |
| `GET` | `/api/conversations/{thread_id}` | Fetch a conversation and all its messages |
| `PATCH` | `/api/conversations/{thread_id}` | Rename a conversation title |
| `POST` | `/api/conversations/{thread_id}/clear` | Clear all messages in a conversation |
| `DELETE` | `/api/conversations/{thread_id}` | Delete a conversation and its messages |
