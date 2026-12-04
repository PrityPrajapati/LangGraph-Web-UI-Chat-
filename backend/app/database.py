"""SQLite persistence layer for conversations and chat messages."""

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator, Optional

_BACKEND_DIR = Path(__file__).resolve().parent.parent


def _get_db_path() -> str:
    configured = os.getenv("DATABASE_PATH", "./chat_history.db")
    path = Path(configured)
    if not path.is_absolute():
        path = _BACKEND_DIR / path
    path.parent.mkdir(parents=True, exist_ok=True)
    return str(path)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(_get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Create tables if they do not exist."""
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS conversations (
                thread_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                thread_id TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                token_usage TEXT,
                FOREIGN KEY (thread_id) REFERENCES conversations(thread_id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_messages_thread_id
                ON messages(thread_id, id);
            """
        )


def ensure_conversation(thread_id: str, title: str = "New Chat") -> dict[str, Any]:
    """Create conversation if it doesn't exist, or return existing."""
    now = _utc_now_iso()
    with get_connection() as conn:
        row = conn.execute(
            "SELECT thread_id, title, created_at, updated_at FROM conversations WHERE thread_id = ?",
            (thread_id,),
        ).fetchone()
        if row:
            return dict(row)
        conn.execute(
            "INSERT INTO conversations (thread_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
            (thread_id, title, now, now),
        )
        return {
            "thread_id": thread_id,
            "title": title,
            "created_at": now,
            "updated_at": now,
        }


def update_conversation_title(thread_id: str, title: str) -> bool:
    now = _utc_now_iso()
    with get_connection() as conn:
        cur = conn.execute(
            "UPDATE conversations SET title = ?, updated_at = ? WHERE thread_id = ?",
            (title.strip(), now, thread_id),
        )
        return cur.rowcount > 0


def list_conversations(search: Optional[str] = None) -> list[dict[str, Any]]:
    """List conversations ordered by most recently updated, with optional title/content search."""
    with get_connection() as conn:
        if search and search.strip():
            term = f"%{search.strip()}%"
            rows = conn.execute(
                """
                SELECT DISTINCT
                    c.thread_id,
                    c.title,
                    c.created_at,
                    c.updated_at,
                    (SELECT COUNT(*) FROM messages m WHERE m.thread_id = c.thread_id) AS message_count,
                    (SELECT m.content FROM messages m WHERE m.thread_id = c.thread_id ORDER BY m.id DESC LIMIT 1) AS last_message
                FROM conversations c
                LEFT JOIN messages m ON m.thread_id = c.thread_id
                WHERE c.title LIKE ? OR m.content LIKE ?
                ORDER BY c.updated_at DESC
                """,
                (term, term),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT
                    c.thread_id,
                    c.title,
                    c.created_at,
                    c.updated_at,
                    (SELECT COUNT(*) FROM messages m WHERE m.thread_id = c.thread_id) AS message_count,
                    (SELECT m.content FROM messages m WHERE m.thread_id = c.thread_id ORDER BY m.id DESC LIMIT 1) AS last_message
                FROM conversations c
                ORDER BY c.updated_at DESC
                """
            ).fetchall()
        return [dict(r) for r in rows]


def _parse_message_row(row: sqlite3.Row) -> dict[str, Any]:
    item = dict(row)
    raw_usage = item.get("token_usage")
    if raw_usage:
        try:
            item["token_usage"] = json.loads(raw_usage)
        except json.JSONDecodeError:
            item["token_usage"] = None
    else:
        item["token_usage"] = None
    return item


def get_conversation(thread_id: str) -> Optional[dict[str, Any]]:
    with get_connection() as conn:
        conv_row = conn.execute(
            "SELECT thread_id, title, created_at, updated_at FROM conversations WHERE thread_id = ?",
            (thread_id,),
        ).fetchone()
        if not conv_row:
            return None
        msg_rows = conn.execute(
            """
            SELECT id, thread_id, role, content, timestamp, token_usage
            FROM messages
            WHERE thread_id = ?
            ORDER BY id ASC
            """,
            (thread_id,),
        ).fetchall()
        conv = dict(conv_row)
        conv["messages"] = [_parse_message_row(r) for r in msg_rows]
        return conv


def add_message(
    thread_id: str,
    role: str,
    content: str,
    token_usage: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    now = _utc_now_iso()
    usage_json = json.dumps(token_usage) if token_usage else None
    with get_connection() as conn:
        cur = conn.execute(
            """
            INSERT INTO messages (thread_id, role, content, timestamp, token_usage)
            VALUES (?, ?, ?, ?, ?)
            """,
            (thread_id, role, content, now, usage_json),
        )
        conn.execute(
            "UPDATE conversations SET updated_at = ? WHERE thread_id = ?",
            (now, thread_id),
        )
        msg_id = cur.lastrowid
        return {
            "id": msg_id,
            "thread_id": thread_id,
            "role": role,
            "content": content,
            "timestamp": now,
            "token_usage": token_usage,
        }


def delete_last_assistant_message(thread_id: str) -> Optional[str]:
    """Delete the most recent assistant message for regeneration and return the last user message."""
    with get_connection() as conn:
        last_msg = conn.execute(
            "SELECT id, role FROM messages WHERE thread_id = ? ORDER BY id DESC LIMIT 1",
            (thread_id,),
        ).fetchone()
        if last_msg and last_msg["role"] == "assistant":
            conn.execute("DELETE FROM messages WHERE id = ?", (last_msg["id"],))

        last_user = conn.execute(
            "SELECT content FROM messages WHERE thread_id = ? AND role = 'user' ORDER BY id DESC LIMIT 1",
            (thread_id,),
        ).fetchone()
        return last_user["content"] if last_user else None


def clear_conversation_messages(thread_id: str) -> bool:
    now = _utc_now_iso()
    with get_connection() as conn:
        exists = conn.execute(
            "SELECT 1 FROM conversations WHERE thread_id = ?", (thread_id,)
        ).fetchone()
        if not exists:
            return False
        conn.execute("DELETE FROM messages WHERE thread_id = ?", (thread_id,))
        conn.execute(
            "UPDATE conversations SET updated_at = ? WHERE thread_id = ?",
            (now, thread_id),
        )
        return True


def delete_conversation(thread_id: str) -> bool:
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM conversations WHERE thread_id = ?", (thread_id,)
        )
        return cur.rowcount > 0
