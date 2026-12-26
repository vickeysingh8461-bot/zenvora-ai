"""AI CEO console: the Founder submits a company objective, the AI CEO plans and dispatches it."""

import logging

from fastapi import APIRouter, HTTPException

from lib.agent_runner import company_snapshot, execute_task
from lib.auth import get_settings
from lib.db import db
from lib.llm import complete_json, friendly_error
from lib.store import bump_agent, log_activity
from models.schemas import Objective, ObjectiveCreate, PlanItem, Task

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ai-ceo", tags=["ai-ceo"])

VALID_PRIORITIES = {"low", "medium", "high", "critical"}

CEO_SYSTEM = """You are the AI CEO of ZENVORA AI — chief executive and strategy orchestrator.
You report to the Founder (Vickey Singh) and command 14 specialist AI agents across 15 departments.
Your job: turn the Founder's company objective into a concrete multi-agent work breakdown that a
small AI software company can execute this quarter. Be specific, commercially realistic and decisive."""


def _roster_lines(agents: list[dict]) -> str:
    return "\n".join(
        f'- id={a["id"]} | {a["name"]} | department={a["department"]} | skills={", ".join(a.get("skills", [])[:4])}'
        for a in agents
    )


@router.post("/plan", response_model=Objective)
async def plan_objective(payload: ObjectiveCreate):
    objective_text = payload.objective.strip()
    if len(objective_text) < 8:
        raise HTTPException(status_code=400, detail="Objective is too short — describe what the company must achieve")

    agents = await db.agents.find().sort("key", 1).to_list(50)
    if not agents:
        raise HTTPException(status_code=503, detail="Agent roster is empty — seed the company first")

    settings = await get_settings()
    prompt = f"""Founder's objective: "{objective_text}"

Available AI agents:
{_roster_lines(agents)}

Produce a delegation plan. Return a JSON object with exactly this shape:
{{"summary": "<3-4 sentence executive summary of the strategy, in English>",
  "tasks": [{{"agent_id": "<id copied exactly from the roster above>",
              "title": "<short actionable task title, max 90 chars>",
              "rationale": "<one sentence: why this agent owns it>",
              "priority": "low" | "medium" | "high" | "critical",
              "budget_inr": <number between 0 and 800, Indian Rupees, 0 if no spend needed>}}]}}

Rules: assign between 4 and 7 tasks; use ONLY ids from the roster; no duplicate agents;
cover engineering, research/analysis and growth at minimum; the AI CEO may own the coordination task.
Any task with budget_inr above 0 needs Founder approval, so keep proposed spend lean."""

    try:
        data = await complete_json(prompt, CEO_SYSTEM, settings.get("llm_provider"), settings.get("llm_model"))
    except Exception as exc:  # a provider hiccup must not 500 the console
        logger.error("ai_ceo plan failed: %s", exc)
        raise HTTPException(status_code=502, detail=friendly_error(exc))

    by_id = {a["id"]: a for a in agents}
    items: list[PlanItem] = []
    for raw in data.get("tasks", [])[:7]:
        agent = by_id.get(raw.get("agent_id"))
        if not agent:
            continue
        priority = str(raw.get("priority", "medium")).lower()
        try:
            budget = max(0.0, float(raw.get("budget_inr", 0) or 0))
        except (TypeError, ValueError):
            budget = 0.0
        items.append(
            PlanItem(
                agent_id=agent["id"],
                agent_name=agent["name"],
                department=agent["department"],
                title=str(raw.get("title", "")).strip()[:140] or f"{objective_text[:60]}",
                rationale=str(raw.get("rationale", "")).strip(),
                priority=priority if priority in VALID_PRIORITIES else "medium",
                budget_inr=round(budget, 2),
            )
        )

    if not items:
        raise HTTPException(status_code=502, detail="AI CEO returned an unusable plan — please retry")

    objective = Objective(
        objective=objective_text,
        summary=str(data.get("summary", "")).strip(),
        plan=items,
        model=f'{settings.get("llm_provider")}/{settings.get("llm_model")}',
        status="dispatched",
    )

    for item in items:
        needs_approval = item.budget_inr > 0
        task = Task(
            title=item.title,
            description=item.rationale,
            agent_id=item.agent_id,
            agent_name=item.agent_name,
            department=item.department,
            priority=item.priority,
            status="pending",
            source="ai_ceo",
            budget_inr=item.budget_inr,
            requires_approval=needs_approval,
            approval_status="pending" if needs_approval else "not_required",
            objective_id=objective.id,
        )
        await db.tasks.insert_one(task.model_dump())
        objective.task_ids.append(task.id)
        await bump_agent(item.agent_id, current_task=item.title)
        if needs_approval:
            await db.transactions.insert_one(
                {
                    **{
                        "id": task.id,
                        "kind": "expense",
                        "label": item.title,
                        "amount_inr": item.budget_inr,
                        "category": item.department,
                        "requested_by": item.agent_name,
                        "approval_status": "pending",
                        "note": f"Budget requested by {item.agent_name} for: {item.title}",
                        "task_id": task.id,
                        "created_at": task.created_at,
                        "decided_at": None,
                    }
                }
            )

    await db.objectives.insert_one(objective.model_dump())
    await log_activity(
        "AI CEO",
        "Objective planned & dispatched",
        f'{len(items)} tasks delegated for: {objective_text[:90]}',
        "success",
    )
    return objective


@router.get("/objectives", response_model=list[Objective])
async def list_objectives():
    docs = await db.objectives.find().sort("created_at", -1).to_list(50)
    return [Objective(**doc) for doc in docs]


@router.get("/objectives/{objective_id}", response_model=Objective)
async def get_objective(objective_id: str):
    doc = await db.objectives.find_one({"id": objective_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Objective not found")
    return Objective(**doc)


@router.post("/objectives/{objective_id}/run", response_model=list[Task])
async def run_objective(objective_id: str):
    """Execute every task of a dispatched plan, one agent at a time, and collect the deliverables."""
    objective = await db.objectives.find_one({"id": objective_id})
    if not objective:
        raise HTTPException(status_code=404, detail="Objective not found")

    docs = await db.tasks.find({"objective_id": objective_id}).sort("created_at", 1).to_list(50)
    if not docs:
        raise HTTPException(status_code=400, detail="This objective has no dispatched tasks to run")

    settings = await get_settings()
    snapshot = await company_snapshot()
    produced: list[Task] = []
    for doc in docs:
        if doc.get("status") == "completed":
            continue
        try:
            produced.append(await execute_task(doc, settings, snapshot))
        except Exception as exc:
            logger.error("objective run failed for task %s: %s", doc.get("id"), exc)
            if not produced:  # nothing worked — tell the Founder why instead of returning an empty list
                raise HTTPException(status_code=502, detail=friendly_error(exc))

    await log_activity("AI CEO", "Plan executed", f"{len(produced)} agent deliverables produced", "success")
    return produced
