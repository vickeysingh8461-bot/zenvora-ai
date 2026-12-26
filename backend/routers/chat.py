"""AI Assistant chat — token streaming over SSE, with history persisted in Mongo."""

import json
import logging
from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from lib.auth import get_settings
from lib.clock import utcnow
from lib.db import db
from lib.llm import COMPANY_CONTEXT, friendly_error, stream_text
from models.schemas import ChatMessage, ChatSend, ChatSession

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/chat", tags=["chat"])

HISTORY_TURNS = 12
FALLBACK = (
    "Maaf kijiye — AI Assistant is temporarily unreachable. "
    "Please check the Emergent LLM status in Company Settings and try again."
)


def _sse(payload: dict[str, Any]) -> str:
    return f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"


def _build_prompt(history: list[dict], message: str) -> str:
    """History is inlined into the prompt: the LLM session stays stateless, Mongo owns conversation state."""
    prior = history[:-1][-HISTORY_TURNS:]
    if not prior:
        return message
    transcript = "\n".join(f'{m["role"].capitalize()}: {m["content"]}' for m in prior)
    return f"Conversation so far:\n{transcript}\n\nFounder: {message}"


@router.get("/sessions", response_model=list[ChatSession])
async def list_sessions():
    docs = await db.chat_sessions.find().sort("updated_at", -1).to_list(50)
    return [ChatSession(**doc) for doc in docs]


@router.post("/sessions", response_model=ChatSession, status_code=201)
async def create_session():
    session = ChatSession()
    await db.chat_sessions.insert_one(session.model_dump())
    return session


@router.get("/sessions/{session_id}/messages", response_model=list[ChatMessage])
async def session_messages(session_id: str):
    docs = await db.chat_messages.find({"session_id": session_id}).sort("created_at", 1).to_list(300)
    return [ChatMessage(**doc) for doc in docs]


@router.delete("/sessions/{session_id}", status_code=204)
async def delete_session(session_id: str):
    doc = await db.chat_sessions.find_one({"id": session_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Conversation not found")
    await db.chat_sessions.delete_one({"id": session_id})
    await db.chat_messages.delete_many({"session_id": session_id})


@router.post("/stream")
async def chat_stream(payload: ChatSend):
    message = payload.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    settings = await get_settings()
    session: dict | None = None
    if payload.session_id:
        session = await db.chat_sessions.find_one({"id": payload.session_id})
    if session is None:
        session = ChatSession(title=message[:60]).model_dump()
        await db.chat_sessions.insert_one(dict(session))

    session_id = session["id"]
    user_msg = ChatMessage(session_id=session_id, role="user", content=message)
    await db.chat_messages.insert_one(user_msg.model_dump())

    history = await db.chat_messages.find({"session_id": session_id}).sort("created_at", 1).to_list(200)
    prompt = _build_prompt(history, message)
    provider, model = settings.get("llm_provider"), settings.get("llm_model")

    async def event_stream():
        yield _sse({"type": "meta", "session_id": session_id, "user_message_id": user_msg.id})
        chunks: list[str] = []
        try:
            async for delta in stream_text(prompt, COMPANY_CONTEXT, provider, model):
                chunks.append(delta)
                yield _sse({"type": "delta", "delta": delta})
        except Exception as exc:  # surfaced to the UI instead of killing the stream mid-flight
            logger.error("chat stream failed: %s", exc)
            if not chunks:
                reason = friendly_error(exc)
                chunks.append(reason)
                yield _sse({"type": "delta", "delta": reason})
            yield _sse({"type": "error", "message": "Model stream interrupted"})

        reply = "".join(chunks).strip() or FALLBACK
        assistant = ChatMessage(session_id=session_id, role="assistant", content=reply)
        await db.chat_messages.insert_one(assistant.model_dump())
        await db.chat_sessions.update_one(
            {"id": session_id},
            {"$inc": {"message_count": 2}, "$set": {"updated_at": utcnow()}},
        )
        yield _sse({"type": "done", "message_id": assistant.id, "content": reply})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )
