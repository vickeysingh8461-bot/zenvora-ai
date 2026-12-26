import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BadgeIndianRupee,
  Bot,
  Building2,
  CheckCircle2,
  Cpu,
  IndianRupee,
  ShieldAlert,
  Users,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState, LoadingRows, Meter, Panel, PanelHead, PageHeader, PriorityChip, StatCard, StatusBadge } from "@/components/kit";
import { apiGet, apiPatch } from "@/lib/api";
import { formatDateTime, inr, inrCompact, timeAgo } from "@/lib/format";
import type { DashboardSummary, Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

const PIPELINE_ORDER = ["pending", "in_progress", "review", "approved", "completed"];

const ACTIVITY_DOT: Record<string, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  error: "bg-rose-500",
  info: "bg-indigo-500",
};

const APPROVAL_STEPS = ["Founder", "AI CEO", "Department Agents", "Quality Check", "Approval"];

export default function Dashboard() {
  const queryClient = useQueryClient();
  const summary = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: () => apiGet<DashboardSummary>("/dashboard/summary"),
    retry: false,
  });

  const decide = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiPatch<Transaction>(`/finance/transactions/${id}`, { approval_status: status }),
    onSuccess: (_data, variables) => {
      toast.success(variables.status === "approved" ? "Spend approved" : "Spend rejected", {
        description: "The Founder gate recorded your decision.",
      });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["finance"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: () => toast.error("Could not record the decision"),
  });

  const data = summary.isError ? undefined : summary.data;
  const loading = summary.isPending;

  return (
    <div>
      <PageHeader
        eyebrow="Executive overview"
        title="Founder Dashboard"
        description="Company health in one screen: the agent workforce, the delivery pipeline, revenue in rupees and every spend decision still waiting at your gate."
        actions={
          <>
            <Link to="/ai-ceo" className={cn(buttonVariants(), "bg-indigo-600 hover:bg-indigo-700")} data-testid="dashboard-launch-ceo-cta">
              <Cpu className="mr-2 h-4 w-4" />
              Dispatch an objective
            </Link>
            <Link to="/tasks" className={buttonVariants({ variant: "outline" })} data-testid="dashboard-open-tasks-cta">
              Task pipeline
            </Link>
          </>
        }
      />

      <section className="relative mb-6 overflow-hidden rounded-xl border border-slate-800 bg-sidebar p-6">
        <div className="zen-grid-bg pointer-events-none absolute inset-0 opacity-30" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-300">Agentic AI operations</p>
            <h2 className="mt-2 font-heading text-2xl font-extrabold text-white md:text-[28px]">
              Founder → AI CEO → 14 agents → Products → Revenue
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              {data
                ? `${data.agents_total} agents across ${data.departments_total} departments are running ${data.tasks_open} open tasks at ${data.avg_performance.toFixed(1)} average performance.`
                : "The AI workforce is on standby. Dispatch an objective and the AI CEO will break it into delegated tasks."}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {APPROVAL_STEPS.map((step, index) => (
                <span key={step} className="flex items-center gap-2">
                  <span className="rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1 text-[11px] font-semibold text-slate-200">
                    {step}
                  </span>
                  {index < APPROVAL_STEPS.length - 1 ? <span className="text-slate-600">›</span> : null}
                </span>
              ))}
            </div>
          </div>

          <div className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Approved revenue</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-emerald-300">{inrCompact(data?.revenue_inr ?? 0)}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Awaiting your gate</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-amber-300">{data?.pending_approvals ?? 0}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Completion rate</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-sky-300">{(data?.completion_rate ?? 0).toFixed(1)}%</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
              <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">Net position</p>
              <p className="mt-1 font-heading text-xl font-extrabold text-white">{inrCompact(data?.net_inr ?? 0)}</p>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <LoadingRows label="Loading company health" />
      ) : !data ? (
        <EmptyState
          title="Metrics are unavailable right now"
          description="The console is up, but the company database did not answer. The AI CEO console will start working again as soon as it does."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <StatCard testId="kpi-agents" label="AI agents" value={String(data.agents_total)} sub={`${data.agents_working} working now`} icon={Bot} tone="info" delay={0} />
            <StatCard testId="kpi-departments" label="Departments" value={String(data.departments_total)} sub="Operating units" icon={Building2} tone="violet" delay={0.04} />
            <StatCard testId="kpi-open-tasks" label="Open tasks" value={String(data.tasks_open)} sub={`${data.tasks_completed} completed`} icon={Activity} tone="sky" delay={0.08} />
            <StatCard testId="kpi-customers" label="Customers" value={String(data.customers_total)} sub={`${data.active_customers} active`} icon={Users} tone="success" delay={0.12} />
            <StatCard testId="kpi-revenue" label="Revenue booked" value={inrCompact(data.revenue_inr)} sub="Founder-approved" icon={IndianRupee} tone="success" delay={0.16} />
            <StatCard testId="kpi-pending-approvals" label="Pending approvals" value={String(data.pending_approvals)} sub="Spend at your gate" icon={ShieldAlert} tone="warning" delay={0.2} />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
            <Panel>
              <PanelHead
                title="Revenue vs expense"
                subtitle="Approved INR flow, last six months"
                action={<span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-600">₹ INR</span>}
              />
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.revenue_series} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="zenRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4338CA" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#4338CA" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="zenExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#D97706" stopOpacity={0.26} />
                        <stop offset="100%" stopColor="#D97706" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} tickFormatter={(value: number) => inrCompact(value)} />
                    <Tooltip formatter={(value: number) => inr(value)} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Area type="monotone" dataKey="revenue" stroke="#4338CA" strokeWidth={2} fill="url(#zenRevenue)" name="Revenue" />
                    <Area type="monotone" dataKey="expense" stroke="#D97706" strokeWidth={2} fill="url(#zenExpense)" name="Expense" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel>
              <PanelHead title="Task pipeline" subtitle="Where the work currently sits" />
              <div className="space-y-3.5">
                {PIPELINE_ORDER.map((stage) => {
                  const count = data.pipeline[stage] ?? 0;
                  const total = Object.values(data.pipeline).reduce((sum, value) => sum + value, 0) || 1;
                  return (
                    <div key={stage}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="font-medium capitalize text-slate-700">{stage.replace(/_/g, " ")}</span>
                        <span className="font-mono text-xs tabular-nums text-slate-500">{count}</span>
                      </div>
                      <Meter value={count} max={total} tone={stage === "completed" ? "success" : stage === "review" ? "violet" : "info"} />
                    </div>
                  );
                })}
              </div>
              <div className="mt-5 flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Average performance</span>
                <span className="font-heading text-lg font-extrabold text-slate-900">{data.avg_performance.toFixed(1)}</span>
              </div>
            </Panel>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Panel>
              <PanelHead
                title="Human approval system"
                subtitle="No agent spends money without the Founder"
                action={
                  <Link to="/finance" className="text-xs font-semibold uppercase tracking-wider text-indigo-600 hover:text-indigo-800" data-testid="dashboard-finance-link">
                    Finance →
                  </Link>
                }
              />
              {data.pending_items.length === 0 ? (
                <EmptyState title="Nothing waiting at the gate" description="Every proposed expense has been decided." />
              ) : (
                <ul className="space-y-3" data-testid="dashboard-approval-list">
                  {data.pending_items.map((item) => (
                    <li key={item.id} className="rounded-lg border border-amber-200 bg-amber-50/60 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-heading text-sm font-bold text-slate-900">{item.label}</p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {item.requested_by} · {item.category || "Uncategorised"} · {timeAgo(item.created_at)}
                          </p>
                        </div>
                        <span className="shrink-0 font-heading text-base font-extrabold text-amber-800">{inr(item.amount_inr)}</span>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button
                          size="sm"
                          data-testid={`approval-approve-${item.id}`}
                          disabled={decide.isPending}
                          onClick={() => decide.mutate({ id: item.id, status: "approved" })}
                          className="bg-emerald-600 hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          data-testid={`approval-reject-${item.id}`}
                          disabled={decide.isPending}
                          onClick={() => decide.mutate({ id: item.id, status: "rejected" })}
                        >
                          <XCircle className="mr-1.5 h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <PanelHead
                title="Agent spotlight"
                subtitle="Top performers across the fleet"
                action={
                  <Link to="/agents" className="text-xs font-semibold uppercase tracking-wider text-indigo-600 hover:text-indigo-800" data-testid="dashboard-agents-link">
                    All 14 →
                  </Link>
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                {data.agent_spotlight.map((agent) => (
                  <div key={agent.id} data-testid={`spotlight-${agent.key}`} className="rounded-lg border border-border bg-slate-50/60 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid h-8 w-8 place-items-center rounded-lg text-white" style={{ backgroundColor: agent.color }}>
                        <Bot className="h-4 w-4" />
                      </span>
                      <StatusBadge value={agent.status} />
                    </div>
                    <p className="mt-2.5 font-heading text-sm font-bold text-slate-900">{agent.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{agent.department}</p>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600">
                      <span className="tabular-nums">{agent.tasks_completed} tasks</span>
                      <span className="font-mono font-semibold text-slate-800">{agent.performance_score.toFixed(1)}</span>
                    </div>
                    <div className="mt-2">
                      <Meter value={agent.performance_score} tone={agent.performance_score > 80 ? "success" : "info"} />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Panel>
              <PanelHead title="Open workstreams" subtitle="Latest tasks moving through the pipeline" />
              {data.open_tasks.length === 0 ? (
                <EmptyState title="No open tasks" description="Delegate work from Task Management or the AI CEO console." />
              ) : (
                <ul className="divide-y divide-border">
                  {data.open_tasks.map((task) => (
                    <li key={task.id} data-testid={`open-task-${task.id}`} className="flex items-start justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
                        <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          <PriorityChip value={task.priority} />
                          <span className="truncate">{task.agent_name}</span>
                        </p>
                      </div>
                      <StatusBadge value={task.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <PanelHead title="Audit trail" subtitle="Every action the company took" />
              {data.recent_activity.length === 0 ? (
                <EmptyState title="No activity recorded yet" />
              ) : (
                <ul className="space-y-3.5" data-testid="dashboard-activity-feed">
                  {data.recent_activity.map((entry) => (
                    <li key={entry.id} className="flex gap-3">
                      <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", ACTIVITY_DOT[entry.kind] ?? ACTIVITY_DOT.info)} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">{entry.action}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {entry.actor} · {entry.detail || "—"}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">{formatDateTime(entry.created_at)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          <Panel className="mt-4">
            <PanelHead title="Revenue streams" subtitle="Where the rupees actually come from" />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Software development", icon: BadgeIndianRupee, note: "Project fees" },
                { label: "AI chatbots", icon: Bot, note: "Setup + monthly" },
                { label: "SaaS products", icon: IndianRupee, note: "Monthly / annual" },
                { label: "Consulting", icon: Activity, note: "Professional fees" },
              ].map((stream) => (
                <div key={stream.label} className="rounded-lg border border-border bg-slate-50/70 p-4">
                  <stream.icon className="h-4 w-4 text-indigo-600" />
                  <p className="mt-2 text-sm font-semibold text-slate-900">{stream.label}</p>
                  <p className="text-xs text-muted-foreground">{stream.note}</p>
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
