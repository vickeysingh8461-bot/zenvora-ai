"""Executing a delegated task as the assigned AI employee.

This is where an agent stops being a record and produces an actual work product. Both the
per-task "Run agent" action and the AI CEO's "execute the whole plan" action go through here.
"""

from lib.clock import utcnow
from lib.db import db
from lib.llm import complete
from lib.store import bump_agent, log_activity
from models.schemas import Task


def system_prompt(agent: dict) -> str:
    responsibilities = "; ".join(agent.get("responsibilities", [])) or "general company work"
    skills = ", ".join(agent.get("skills", [])) or "general execution"
    return f"""You are {agent.get('name', 'an AI agent')}, {agent.get('designation', 'specialist')} at ZENVORA AI,
working in the {agent.get('department', 'Operations')} department.
Your responsibilities: {responsibilities}.
Your skills: {skills}.
You report to the AI CEO and, through it, to the Founder — Vickey Singh.
Company: ZENVORA AI, an AI-powered software & technology company running on 1 human employee
and 14 AI agents across 15 departments. Business model: B2B + B2C + SaaS.

PRODUCE THE ACTUAL WORK PRODUCT. Deliver the thing itself — the draft, the copy, the analysis,
the numbers, the code outline — not a plan describing how you would produce it.
Be specific and usable by the Founder immediately. Use short headings and bullets.
No AI agent may spend money or take a major external action without Founder approval; if this task
needs either, say so explicitly instead of assuming it.
End with a final line beginning exactly "NEXT:" naming what you need from the Founder or another agent."""


def user_prompt(task: dict, snapshot: dict) -> str:
    if task.get("budget_inr"):
        budget = f"₹{task['budget_inr']:,.0f} requested — spend still needs Founder approval"
    else:
        budget = "no budget allocated"
    return f"""Task delegated to you by the Founder through the AI CEO:
Title: {task.get('title', '')}
Brief: {task.get('description') or 'No further brief provided.'}
Your department: {task.get('department', '')}
Priority: {task.get('priority', 'medium')}
Budget: {budget}

Live company snapshot: {snapshot.get('open_tasks', 0)} open tasks, {snapshot.get('customers', 0)} customers
({snapshot.get('active_customers', 0)} active), ₹{snapshot.get('revenue', 0):,.0f} approved revenue booked,
{snapshot.get('agents', 0)} AI agents in the fleet.

Deliver the work now."""


async def company_snapshot() -> dict:
    """One cheap read of the company's live state, so the agent works with current facts."""
    revenue_docs = await db.transactions.find({"kind": "revenue", "approval_status": "approved"}).to_list(1000)
    return {
        "agents": await db.agents.count_documents({}),
        "open_tasks": await db.tasks.count_documents({"status": {"$in": ["pending", "in_progress", "review"]}}),
        "customers": await db.customers.count_documents({}),
        "active_customers": await db.customers.count_documents({"status": "active"}),
        "revenue": sum(doc.get("amount_inr", 0) for doc in revenue_docs),
    }


async def execute_task(task: dict, settings: dict, snapshot: dict | None = None) -> Task:
    """Run the task's owner agent and persist the deliverable on the task."""
    snapshot = snapshot or await company_snapshot()
    agent = await db.agents.find_one({"id": task.get("agent_id")}) or {}

    output = await complete(
        user_prompt(task, snapshot),
        system_prompt(agent),
        settings.get("llm_provider"),
        settings.get("llm_model"),
    )

    # A finished deliverable lands in the Founder's review column; a closed task stays closed.
    status = task.get("status") if task.get("status") in {"completed", "approved"} else "review"
    changes = {"output": output.strip(), "status": status, "updated_at": utcnow()}
    await db.tasks.update_one({"id": task["id"]}, {"$set": changes})
    await bump_agent(task.get("agent_id"), current_task=task.get("title", ""))
    await log_activity(
        task.get("agent_name") or agent.get("name", "AI agent"),
        "Deliverable produced",
        task.get("title", ""),
        "success",
    )
    task.update(changes)
    return Task(**task)
