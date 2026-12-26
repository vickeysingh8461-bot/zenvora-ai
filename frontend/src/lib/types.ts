// Hand-written mirrors of backend/models/schemas.py — nothing infers across the HTTP
// boundary, so every Pydantic model has a matching interface here, kept in the same edit.

export interface Agent {
  id: string;
  key: string;
  name: string;
  designation: string;
  department: string;
  icon: string;
  color: string;
  responsibilities: string[];
  skills: string[];
  status: string;
  tasks_completed: number;
  performance_score: number;
  current_task: string | null;
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  lead_agent_id: string | null;
  lead_agent_name: string;
  headcount: number;
  budget_inr: number;
  spent_inr: number;
  focus: string;
  status: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  agent_id: string | null;
  agent_name: string;
  department: string;
  priority: string;
  status: string;
  source: string;
  budget_inr: number;
  requires_approval: boolean;
  approval_status: string;
  output: string | null;
  objective_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlanItem {
  agent_id: string | null;
  agent_name: string;
  department: string;
  title: string;
  rationale: string;
  priority: string;
  budget_inr: number;
}

export interface Objective {
  id: string;
  objective: string;
  summary: string;
  plan: PlanItem[];
  task_ids: string[];
  model: string;
  status: string;
  created_at: string;
}

export interface Report {
  id: string;
  title: string;
  report_type: string;
  department: string;
  agent_id: string | null;
  agent_name: string;
  summary: string;
  content: string;
  status: string;
  created_at: string;
}

export interface Customer {
  id: string;
  name: string;
  company: string;
  kind: string;
  plan: string;
  mrr_inr: number;
  status: string;
  city: string;
  contact_email: string;
  satisfaction: number;
  owner_agent: string;
  notes: string;
  created_at: string;
}

export interface Project {
  id: string;
  name: string;
  client_name: string;
  kind: string;
  status: string;
  progress: number;
  budget_inr: number;
  team: string[];
  deadline: string | null;
  description: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  kind: string;
  label: string;
  amount_inr: number;
  category: string;
  requested_by: string;
  approval_status: string;
  note: string;
  created_at: string;
  decided_at: string | null;
}

export interface MetricPoint {
  label: string;
  value: number;
}

export interface MonthlyPoint {
  month: string;
  revenue: number;
  expense: number;
}

export interface PricingPlan {
  tier: string;
  price_inr: number;
  interval: string;
  description: string;
  subscribers: number;
}

export interface ActivityLog {
  id: string;
  actor: string;
  action: string;
  detail: string;
  kind: string;
  created_at: string;
}

export interface DashboardSummary {
  agents_total: number;
  agents_working: number;
  departments_total: number;
  customers_total: number;
  active_customers: number;
  projects_active: number;
  tasks_open: number;
  tasks_completed: number;
  completion_rate: number;
  revenue_inr: number;
  expenses_inr: number;
  net_inr: number;
  pending_approvals: number;
  avg_performance: number;
  pipeline: Record<string, number>;
  revenue_series: MonthlyPoint[];
  agent_spotlight: Agent[];
  pending_items: Transaction[];
  recent_activity: ActivityLog[];
  open_tasks: Task[];
}

export interface PerformanceSummary {
  avg_score: number;
  completion_rate: number;
  tasks_total: number;
  tasks_completed: number;
  tasks_by_status: MetricPoint[];
  tasks_by_department: MetricPoint[];
  velocity_series: MetricPoint[];
  leaderboard: Agent[];
}

export interface FinanceSummary {
  revenue_inr: number;
  expenses_inr: number;
  net_inr: number;
  pending_approvals: number;
  approved_spend_inr: number;
  budget_total_inr: number;
  budget_used_inr: number;
  revenue_by_stream: MetricPoint[];
  monthly_series: MonthlyPoint[];
  plans: PricingPlan[];
  pending: Transaction[];
}

export interface ChatMessage {
  id: string;
  session_id: string;
  role: string;
  content: string;
  created_at: string;
}

export interface ChatSession {
  id: string;
  title: string;
  message_count: number;
  created_at: string;
  updated_at: string;
}

export interface CompanySettings {
  id: string;
  company_name: string;
  founder_name: string;
  ceo_name: string;
  tagline: string;
  philosophy: string;
  llm_provider: string;
  llm_model: string;
  monthly_budget_inr: number;
  updated_at: string;
}

export interface AuthState {
  authenticated: boolean;
  founder_name: string | null;
  company_name: string | null;
  role: string | null;
}
