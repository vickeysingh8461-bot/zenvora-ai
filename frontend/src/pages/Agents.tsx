import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  CheckCircle2,
  CloudCog,
  Code2,
  Coins,
  Compass,
  Crown,
  Database,
  Headphones,
  LineChart,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkle,
  TrendingUp,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, LoadingRows, Meter, PageHeader, Panel, StatusBadge } from "@/components/kit";
import { apiGet, apiPatch } from "@/lib/api";
import type { Agent } from "@/lib/types";
import { cn } from "@/lib/utils";

const AGENT_ICONS: Record<string, LucideIcon> = {
  Crown,
  Code2,
  Compass,
  LineChart,
  Database,
  CloudCog,
  ShieldCheck,
  CheckCircle2,
  UserCheck,
  Coins,
  Megaphone,
  TrendingUp,
  Headphones,
  Sparkle,
};

const STATUS_OPTIONS = ["Active", "Working", "Idle"];

// Lucide icons are forwardRef components, never callable functions — render them as JSX.
function AgentGlyph({ icon, className }: { icon: string; className?: string }) {
  const Icon = AGENT_ICONS[icon] ?? Bot;
  return <Icon className={className} />;
}

export default function Agents() {
  const queryClient = useQueryClient();
  const [department, setDepartment] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Agent | null>(null);

  const agents = useQuery({
    queryKey: ["agents"],
    queryFn: () => apiGet<Agent[]>("/agents"),
    retry: false,
  });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiPatch<Agent>(`/agents/${id}`, { status }),
    onSuccess: (agent) => {
      toast.success(`${agent.name} is now ${agent.status}`, { description: "Roster updated and logged to the audit trail." });
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
      setSelected(agent);
    },
    onError: () => toast.error("Could not update the agent"),
  });

  const departments = useMemo(() => {
    const names = new Set((agents.data ?? []).map((agent) => agent.department));
    return Array.from(names).sort();
  }, [agents.data]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (agents.data ?? []).filter((agent) => {
      const matchesDepartment = department === "all" || agent.department === department;
      const matchesTerm =
        !term ||
        agent.name.toLowerCase().includes(term) ||
        agent.designation.toLowerCase().includes(term) ||
        agent.skills.some((skill) => skill.toLowerCase().includes(term));
      return matchesDepartment && matchesTerm;
    });
  }, [agents.data, department, search]);

  return (
    <div>
      <PageHeader
        eyebrow="AI employees"
        title="The 14-agent workforce"
        description="Every role in the company, what it owns, what it has delivered and how it is performing. Nine of these roles share one workflow today — the roster is a role map, not fourteen separate systems."
      />

      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            data-testid="agents-search-input"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by role, title or skill — try 'FastAPI' or 'research'"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-3">
          <Select value={department} onValueChange={(value: string) => setDepartment(value)}>
            <SelectTrigger data-testid="agents-department-filter" className="w-[230px]">
              <SelectValue>{(value) => (value === "all" ? "All departments" : String(value))}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {departments.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span
            data-testid="agents-visible-count"
            className="whitespace-nowrap rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200"
          >
            {visible.length} shown
          </span>
        </div>
      </div>

      {agents.isPending ? (
        <LoadingRows label="Loading the agent roster" />
      ) : agents.isError ? (
        <EmptyState title="Roster unavailable" description="The console could not reach the company database. The layout stays up; data returns with the backend." />
      ) : visible.length === 0 ? (
        <EmptyState title="No agent matches that filter" description="Clear the search or pick a different department." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((agent, index) => {
            const Icon = AGENT_ICONS[agent.icon] ?? Bot;
            return (
              <button
                key={agent.id}
                type="button"
                data-testid={`agent-card-${agent.key}`}
                onClick={() => setSelected(agent)}
                style={{ animationDelay: `${Math.min(index * 35, 320)}ms` }}
                className="animate-rise group rounded-xl border border-border bg-card p-5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl text-white shadow-sm" style={{ backgroundColor: agent.color }}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <StatusBadge value={agent.status} />
                </div>
                <h3 className="mt-3.5 font-heading text-base font-bold text-slate-900">{agent.name}</h3>
                <p className="text-xs font-medium text-indigo-600">{agent.designation}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{agent.department}</p>

                <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
                  <span className="tabular-nums font-medium">{agent.tasks_completed} tasks completed</span>
                  <span className="font-mono font-semibold text-slate-800">{agent.performance_score.toFixed(1)}</span>
                </div>
                <div className="mt-2">
                  <Meter value={agent.performance_score} tone={agent.performance_score > 85 ? "success" : "info"} />
                </div>

                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {agent.skills.slice(0, 3).map((skill) => (
                    <span key={skill} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {skill}
                    </span>
                  ))}
                  {agent.skills.length > 3 ? (
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      +{agent.skills.length - 3}
                    </span>
                  ) : null}
                </div>

                <p className="mt-3 truncate text-xs text-muted-foreground">
                  {agent.current_task ? `Now: ${agent.current_task}` : "No task assigned"}
                </p>
              </button>
            );
          })}
        </div>
      )}

      <Dialog open={selected !== null} onOpenChange={(open) => (open ? undefined : setSelected(null))}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" data-testid="agent-detail-dialog">
          {selected ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl text-white" style={{ backgroundColor: selected.color }}>
                    <AgentGlyph icon={selected.icon} className="h-5 w-5" />
                  </span>
                  <div>
                    <DialogTitle className="font-heading text-lg font-extrabold">{selected.name}</DialogTitle>
                    <DialogDescription>
                      {selected.designation} · {selected.department}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Tasks done</p>
                  <p className="font-heading text-xl font-extrabold text-slate-900">{selected.tasks_completed}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Performance</p>
                  <p className="font-heading text-xl font-extrabold text-slate-900">{selected.performance_score.toFixed(1)}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Agent key</p>
                  <p className="font-mono text-sm font-semibold text-slate-900">{selected.key}</p>
                </div>
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">Responsibilities</p>
                  <ul className="mt-2 space-y-2">
                    {selected.responsibilities.map((item) => (
                      <li key={item} className="flex gap-2 text-sm text-slate-700">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">Skills</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selected.skills.map((skill) => (
                      <span key={skill} className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                        {skill}
                      </span>
                    ))}
                  </div>
                  <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">Current assignment</p>
                  <p className="mt-1.5 text-sm text-slate-700">{selected.current_task || "Idle — waiting for delegation"}</p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Set status</span>
                  <Select
                    value={selected.status}
                    onValueChange={(value: string) => setStatus.mutate({ id: selected.id, status: value })}
                  >
                    <SelectTrigger data-testid="agent-status-select" className="w-[150px]">
                      <SelectValue>{(value) => String(value)}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  variant="outline"
                  data-testid="agent-detail-close-button"
                  onClick={() => setSelected(null)}
                  className={cn("sm:w-auto")}
                >
                  Close
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
