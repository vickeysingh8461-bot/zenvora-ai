"""Final reports: AI-generated department briefs, audits and research notes."""

import logging

from fastapi import APIRouter, HTTPException, Query

from lib.auth import get_settings
from lib.db import db
from lib.llm import complete_json, friendly_error
from lib.store import log_activity
from models.schemas import Report, ReportGenerate

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/reports", tags=["reports"])

REPORT_SYSTEM = """You are the reporting engine of ZENVORA AI — a 1-human + 14-AI-agent software company.
You write crisp executive briefs for the Founder: what happened, what it means commercially, and the next 3 actions.
Use short markdown headings and bullet points. Indian Rupee amounts use the ₹ symbol."""

DEFAULT_AGENT_BY_TYPE = {
    "operations": "AI CEO",
    "research": "AI Research Agent",
    "security": "AI Cybersecurity Agent",
    "quality": "AI Testing Agent",
    "financial": "AI Finance Agent",
    "marketing": "AI Marketing Agent",
}


@router.get("", response_model=list[Report])
async def list_reports(report_type: str | None = Query(default=None)):
    query: dict = {}
    if report_type:
        query["report_type"] = report_type
    docs = await db.reports.find(query).sort("created_at", -1).to_list(200)
    return [Report(**doc) for doc in docs]


@router.get("/{report_id}", response_model=Report)
async def get_report(report_id: str):
    doc = await db.reports.find_one({"id": report_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")
    return Report(**doc)


@router.post("/generate", response_model=Report, status_code=201)
async def generate_report(payload: ReportGenerate):
    report_type = payload.report_type if payload.report_type in DEFAULT_AGENT_BY_TYPE else "operations"
    agent_name = DEFAULT_AGENT_BY_TYPE[report_type]
    agent = await db.agents.find_one({"name": agent_name})
    settings = await get_settings()

    tasks = await db.tasks.find().to_list(500)
    customers = await db.customers.find().to_list(200)
    open_tasks = sum(1 for t in tasks if t.get("status") not in {"completed", "approved"})

    topic = payload.topic.strip() or f"Quarterly {report_type} review"
    prompt = f"""Write a {report_type} report for the Founder.

Topic: {topic}
Live company snapshot: {len(tasks)} tasks total, {open_tasks} still open,
{len(customers)} customers on the books, 14 AI agents across 15 departments,
founder Vickey Singh, CEO Shipla Singh.

Return JSON: {{"title": "<report title>", "summary": "<2 sentence TL;DR>", "content": "<markdown body, 250-450 words, with headings and bullets>"}}"""

    try:
        data = await complete_json(prompt, REPORT_SYSTEM, settings.get("llm_provider"), settings.get("llm_model"))
    except Exception as exc:
        logger.error("report generation failed: %s", exc)
        raise HTTPException(status_code=502, detail=friendly_error(exc))

    report = Report(
        title=str(data.get("title", topic)).strip()[:160],
        report_type=report_type,
        department=(agent or {}).get("department", "Executive Management"),
        agent_id=(agent or {}).get("id"),
        agent_name=agent_name,
        summary=str(data.get("summary", "")).strip(),
        content=str(data.get("content", "")).strip(),
        status="final",
    )
    await db.reports.insert_one(report.model_dump())
    await log_activity(agent_name, "Report generated", report.title, "success")
    return report


@router.delete("/{report_id}", status_code=204)
async def delete_report(report_id: str):
    doc = await db.reports.find_one({"id": report_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Report not found")
    await db.reports.delete_one({"id": report_id})
    await log_activity("Founder", "Report archived", doc["title"], "warning")
