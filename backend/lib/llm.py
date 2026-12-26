"""Emergent LLM (Universal key) wiring for the ZENVORA AI agent workforce.

Two shapes of call:
  * `stream_text`  — token-by-token streaming, used for the AI Assistant chat (SSE).
  * `complete_json` — one-shot structured call, used by the AI CEO orchestrator which
    needs a parseable task-breakdown object rather than prose.
"""

import asyncio
import json
import os
import re
import uuid
from typing import AsyncIterator

from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage

DEFAULT_PROVIDER = "gemini"
DEFAULT_MODEL = "gemini-3-flash-preview"
LLM_TIMEOUT_SECONDS = 90.0

# A key the Founder supplies for one provider beats the shared Emergent Universal key.
PROVIDER_KEY_ENV = {
    "openai": "OPENAI_API_KEY",
    "anthropic": "ANTHROPIC_API_KEY",
    "gemini": "GEMINI_API_KEY",
}

AGENT_ROSTER = (
    "1 AI CEO (Executive Management) | 2 AI Software Developer (Software Development) | "
    "3 AI Research Agent (AI Research & Development) | 4 AI Data Scientist (Data Science) | "
    "5 AI Data Engineer (Data Engineering) | 6 AI DevOps Agent (DevOps & Cloud Computing) | "
    "7 AI Cybersecurity Agent (Cybersecurity) | 8 AI Testing Agent (Quality Assurance & Testing) | "
    "9 AI HR Agent (Human Resources) | 10 AI Finance Agent (Finance & Accounting) | "
    "11 AI Marketing Agent (Marketing) | 12 AI Sales Agent (Sales & Business Development) | "
    "13 AI Customer Support Agent (Customer Support) | 14 AI Product Innovation Agent (Product Innovation & Design)"
)

COMPANY_CONTEXT = f"""You are an AI employee of ZENVORA AI, an AI-powered software & technology company.
Company: ZENVORA AI — tagline "Intelligence That Builds The Future."
Philosophy: "Human Vision. Artificial Intelligence. Unlimited Possibilities."
Founder: Vickey Singh. CEO: Shipla Singh.
Operating model: 1 human employee + 14 AI agents across 15 departments. Business model: B2B + B2C + SaaS.
Architecture: Founder -> AI CEO -> AI Manager/Orchestrator -> Department Agents -> Quality Check -> Final Report -> Founder Approval.
No AI agent may spend money or take a major external action without Founder approval.

AI agent roster (id role (department)): {AGENT_ROSTER}

Departments (15): Executive Management, Software Development, AI Research & Development, Data Science,
Data Engineering, DevOps & Cloud Computing, Cybersecurity, Quality Assurance & Testing, Human Resources,
Finance & Accounting, Marketing, Sales & Business Development, Customer Support,
Project Management & Operations, Product Innovation & Design.

Products: ZENVORA AI Agent Platform, Business Management Software, Customer Support AI, AI Coding Assistant,
Data Analytics Platform, HR Management Software, Finance Automation, Marketing Automation, AI Research Platform,
Workflow Automation.
Services: Website Development, Software Development, AI Chatbot Development, AI Agent Development,
Business Automation, Data Analytics, Database Development, Cloud Deployment, Technical Consulting, Custom AI Solutions.
Pricing (proposed): Basic Rs 499/month, Professional Rs 1,499/month, Business Rs 4,999/month, Enterprise custom.
Style: practical, structured, decisive. Use short headings and bullet lists. Answer in Hinglish (Hindi in Latin
script mixed with English) when the user writes Hinglish, otherwise answer in English."""


def _api_key(provider: str | None = None) -> str:
    env_name = PROVIDER_KEY_ENV.get((provider or DEFAULT_PROVIDER).lower())
    if env_name:
        supplied = os.environ.get(env_name, "").strip()
        if supplied:
            return supplied
    key = os.environ.get("EMERGENT_LLM_KEY", "").strip()
    if not key:
        raise RuntimeError("No LLM key configured — set EMERGENT_LLM_KEY or a provider key")
    return key


def _build(system_message: str, provider: str | None, model: str | None) -> LlmChat:
    return LlmChat(
        api_key=_api_key(provider),
        session_id=str(uuid.uuid4()),
        system_message=system_message,
    ).with_model(provider or DEFAULT_PROVIDER, model or DEFAULT_MODEL)


async def complete(
    prompt: str,
    system_message: str | None = None,
    provider: str | None = None,
    model: str | None = None,
    timeout: float = LLM_TIMEOUT_SECONDS,
) -> str:
    chat = _build(system_message or COMPANY_CONTEXT, provider, model)
    return await asyncio.wait_for(chat.send_message(UserMessage(text=prompt)), timeout=timeout)


async def stream_text(
    prompt: str,
    system_message: str | None = None,
    provider: str | None = None,
    model: str | None = None,
) -> AsyncIterator[str]:
    chat = _build(system_message or COMPANY_CONTEXT, provider, model)
    async for event in chat.stream_message(UserMessage(text=prompt)):
        if isinstance(event, TextDelta):
            yield event.content
        elif isinstance(event, StreamDone):
            break


def friendly_error(exc: Exception) -> str:
    """Turn provider failures into something the Founder can act on, instead of a stack trace."""
    text = str(exc).lower()
    if "budget has been exceeded" in text:
        return (
            "The LLM key has no budget left. Add your own OpenAI / Anthropic / Gemini key in the key card, "
            "or top up the Emergent key, then retry."
        )
    if "concurrent_request_limit" in text:
        return "This LLM key allows one request at a time. Wait a few seconds and retry."
    if "rate limit" in text or "429" in text:
        return "The model provider is rate-limiting the company right now. Please retry in a moment."
    if "api key" in text or "authentication" in text or "401" in text or "403" in text:
        return "The model provider rejected the configured key. Check it in Company Settings."
    if "not found" in text or "does not exist" in text or "404" in text:
        return "The configured model is not available on this key. Pick a different model in Company Settings."
    return "The model provider could not be reached. Please retry in a moment."


def extract_json(raw: str) -> dict:
    """Models occasionally wrap JSON in prose or fences — dig the first object out."""
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw)
    candidate = fenced.group(1) if fenced else raw
    start, end = candidate.find("{"), candidate.rfind("}")
    if start == -1 or end == -1:
        raise ValueError("no JSON object in model response")
    return json.loads(candidate[start : end + 1])


async def complete_json(
    prompt: str,
    system_message: str | None = None,
    provider: str | None = None,
    model: str | None = None,
    timeout: float = LLM_TIMEOUT_SECONDS,
) -> dict:
    instructions = (
        (system_message or COMPANY_CONTEXT)
        + "\n\nReturn ONLY a single valid minified JSON object. No markdown fences, no commentary."
    )
    raw = await complete(prompt, instructions, provider, model, timeout)
    return extract_json(raw)
