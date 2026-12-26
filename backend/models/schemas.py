"""Pydantic v2 request/response models for the ZENVORA AI company system.

Every model here has a hand-written mirror in frontend/src/lib/types.ts — nothing infers
across the HTTP boundary, so change both in the same edit.
"""

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

from lib.clock import utcnow


def new_id() -> str:
    return str(uuid.uuid4())


# ---------------------------------------------------------------- people / org


class Agent(BaseModel):
    id: str = Field(default_factory=new_id)
    key: str = ""
    name: str = ""
    designation: str = ""
    department: str = ""
    icon: str = "Bot"
    color: str = "#4338CA"
    responsibilities: list[str] = []
    skills: list[str] = []
    status: str = "Active"  # Active | Working | Idle
    tasks_completed: int = 0
    performance_score: float = 0.0
    current_task: Optional[str] = None
    created_at: datetime = Field(default_factory=utcnow)


class AgentUpdate(BaseModel):
    status: Optional[str] = None
    current_task: Optional[str] = None
    performance_score: Optional[float] = None


class Department(BaseModel):
    id: str = Field(default_factory=new_id)
    name: str = ""
    lead_agent_id: Optional[str] = None
    lead_agent_name: str = ""
    headcount: int = 1
    budget_inr: float = 0.0
    spent_inr: float = 0.0
    focus: str = ""
    status: str = "Operational"


# ---------------------------------------------------------------- work


class Task(BaseModel):
    id: str = Field(default_factory=new_id)
    title: str = ""
    description: str = ""
    agent_id: Optional[str] = None
    agent_name: str = ""
    department: str = ""
    priority: str = "medium"  # low | medium | high | critical
    status: str = "pending"  # pending | in_progress | review | approved | completed
    source: str = "founder"  # founder | ai_ceo
    budget_inr: float = 0.0
    requires_approval: bool = False
    approval_status: str = "not_required"  # not_required | pending | approved | rejected
    output: Optional[str] = None
    objective_id: Optional[str] = None
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)


class TaskCreate(BaseModel):
    title: str
    description: str = ""
    agent_id: Optional[str] = None
    priority: str = "medium"
    budget_inr: float = 0.0
    department: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    agent_id: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    approval_status: Optional[str] = None
    output: Optional[str] = None


class PlanItem(BaseModel):
    agent_id: Optional[str] = None
    agent_name: str = ""
    department: str = ""
    title: str = ""
    rationale: str = ""
    priority: str = "medium"
    budget_inr: float = 0.0


class Objective(BaseModel):
    id: str = Field(default_factory=new_id)
    objective: str = ""
    summary: str = ""
    plan: list[PlanItem] = []
    task_ids: list[str] = []
    model: str = ""
    status: str = "dispatched"
    created_at: datetime = Field(default_factory=utcnow)


class ObjectiveCreate(BaseModel):
    objective: str


class Report(BaseModel):
    id: str = Field(default_factory=new_id)
    title: str = ""
    report_type: str = "operations"  # operations | research | security | quality | financial | marketing
    department: str = ""
    agent_id: Optional[str] = None
    agent_name: str = ""
    summary: str = ""
    content: str = ""
    status: str = "final"
    created_at: datetime = Field(default_factory=utcnow)


class ReportGenerate(BaseModel):
    report_type: str = "operations"
    topic: str = ""


# ---------------------------------------------------------------- business


class Customer(BaseModel):
    id: str = Field(default_factory=new_id)
    name: str = ""
    company: str = ""
    kind: str = "B2B"  # B2B | B2C
    plan: str = "Basic"  # Basic | Professional | Business | Enterprise
    mrr_inr: float = 0.0
    status: str = "lead"  # lead | active | churned
    city: str = ""
    contact_email: str = ""
    satisfaction: float = 0.0
    owner_agent: str = ""
    notes: str = ""
    created_at: datetime = Field(default_factory=utcnow)


class CustomerCreate(BaseModel):
    name: str
    company: str = ""
    kind: str = "B2B"
    plan: str = "Basic"
    mrr_inr: float = 0.0
    status: str = "lead"
    city: str = ""
    contact_email: str = ""
    notes: str = ""


class CustomerUpdate(BaseModel):
    plan: Optional[str] = None
    status: Optional[str] = None
    mrr_inr: Optional[float] = None
    satisfaction: Optional[float] = None
    notes: Optional[str] = None


class Project(BaseModel):
    id: str = Field(default_factory=new_id)
    name: str = ""
    client_name: str = ""
    kind: str = "service"  # product | service
    status: str = "planning"  # planning | active | on_hold | completed
    progress: int = 0
    budget_inr: float = 0.0
    team: list[str] = []
    deadline: Optional[str] = None
    description: str = ""
    created_at: datetime = Field(default_factory=utcnow)


class ProjectCreate(BaseModel):
    name: str
    client_name: str = ""
    kind: str = "service"
    status: str = "planning"
    progress: int = 0
    budget_inr: float = 0.0
    team: list[str] = []
    deadline: Optional[str] = None
    description: str = ""


class ProjectUpdate(BaseModel):
    status: Optional[str] = None
    progress: Optional[int] = None
    budget_inr: Optional[float] = None
    team: Optional[list[str]] = None


class Transaction(BaseModel):
    id: str = Field(default_factory=new_id)
    kind: str = "expense"  # revenue | expense
    label: str = ""
    amount_inr: float = 0.0
    category: str = ""
    requested_by: str = ""
    approval_status: str = "pending"  # pending | approved | rejected
    note: str = ""
    created_at: datetime = Field(default_factory=utcnow)
    decided_at: Optional[datetime] = None


class TransactionCreate(BaseModel):
    kind: str = "expense"
    label: str
    amount_inr: float = 0.0
    category: str = ""
    requested_by: str = "AI Finance Agent"
    note: str = ""


class TransactionUpdate(BaseModel):
    approval_status: str  # approved | rejected
    note: Optional[str] = None


# ---------------------------------------------------------------- aggregate read models


class MetricPoint(BaseModel):
    label: str
    value: float


class MonthlyPoint(BaseModel):
    month: str
    revenue: float
    expense: float


class PricingPlan(BaseModel):
    tier: str
    price_inr: float
    interval: str
    description: str
    subscribers: int = 0


class ActivityLog(BaseModel):
    id: str = Field(default_factory=new_id)
    actor: str = ""
    action: str = ""
    detail: str = ""
    kind: str = "info"  # info | success | warning | error
    created_at: datetime = Field(default_factory=utcnow)


class DashboardSummary(BaseModel):
    agents_total: int = 0
    agents_working: int = 0
    departments_total: int = 0
    customers_total: int = 0
    active_customers: int = 0
    projects_active: int = 0
    tasks_open: int = 0
    tasks_completed: int = 0
    completion_rate: float = 0.0
    revenue_inr: float = 0.0
    expenses_inr: float = 0.0
    net_inr: float = 0.0
    pending_approvals: int = 0
    avg_performance: float = 0.0
    pipeline: dict[str, int] = {}
    revenue_series: list[MonthlyPoint] = []
    agent_spotlight: list[Agent] = []
    pending_items: list[Transaction] = []
    recent_activity: list[ActivityLog] = []
    open_tasks: list[Task] = []


class PerformanceSummary(BaseModel):
    avg_score: float = 0.0
    completion_rate: float = 0.0
    tasks_total: int = 0
    tasks_completed: int = 0
    tasks_by_status: list[MetricPoint] = []
    tasks_by_department: list[MetricPoint] = []
    velocity_series: list[MetricPoint] = []
    leaderboard: list[Agent] = []


class FinanceSummary(BaseModel):
    revenue_inr: float = 0.0
    expenses_inr: float = 0.0
    net_inr: float = 0.0
    pending_approvals: int = 0
    approved_spend_inr: float = 0.0
    budget_total_inr: float = 0.0
    budget_used_inr: float = 0.0
    revenue_by_stream: list[MetricPoint] = []
    monthly_series: list[MonthlyPoint] = []
    plans: list[PricingPlan] = []
    pending: list[Transaction] = []


# ---------------------------------------------------------------- system


class ChatMessage(BaseModel):
    id: str = Field(default_factory=new_id)
    session_id: str = ""
    role: str = "user"  # user | assistant
    content: str = ""
    created_at: datetime = Field(default_factory=utcnow)


class ChatSession(BaseModel):
    id: str = Field(default_factory=new_id)
    title: str = "New conversation"
    message_count: int = 0
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)


class ChatSend(BaseModel):
    message: str
    session_id: Optional[str] = None


class CompanySettings(BaseModel):
    id: str = "company"
    company_name: str = "ZENVORA AI"
    founder_name: str = "Vickey Singh"
    ceo_name: str = "Shipla Singh"
    tagline: str = ""
    philosophy: str = ""
    llm_provider: str = "openai"
    llm_model: str = "gpt-5.4"
    monthly_budget_inr: float = 1500.0
    updated_at: datetime = Field(default_factory=utcnow)


class SettingsUpdate(BaseModel):
    company_name: Optional[str] = None
    llm_provider: Optional[str] = None
    llm_model: Optional[str] = None
    monthly_budget_inr: Optional[float] = None


class PinChange(BaseModel):
    current_pin: str
    new_pin: str


class LoginRequest(BaseModel):
    pin: str


class AuthState(BaseModel):
    authenticated: bool = False
    founder_name: Optional[str] = None
    company_name: Optional[str] = None
    role: Optional[str] = None
