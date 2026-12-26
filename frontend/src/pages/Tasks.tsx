import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock3, ListChecks, Play, Plus, Trash2, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, LoadingRows, PageHeader, Panel, PriorityChip, StatCard, StatusBadge } from "@/components/kit";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import { inr, timeAgo } from "@/lib/format";
import type { Agent, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

const COLUMNS = [
  { key: "pending", label: "Pending", accent: "border-t-slate-400" },
  { key: "in_progress", label: "In progress", accent: "border-t-indigo-500" },
  { key: "review", label: "Review", accent: "border-t-violet-500" },
  { key: "approved", label: "Approved", accent: "border-t-sky-500" },
  { key: "completed", label: "Completed", accent: "border-t-emerald-500" },
];

const PRIORITIES = ["low", "medium", "high", "critical"];

const emptyDraft = {
  title: "",
  description: "",
  agent_id: "",
  priority: "medium",
  budget_inr: "0",
};

export default function Tasks() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [filter, setFilter] = useState("");

  const tasks = useQuery({
    queryKey: ["tasks"],
    queryFn: () => apiGet<Task[]>("/tasks"),
    retry: false,
  });
  const agents = useQuery({
    queryKey: ["agents"],
    queryFn: () => apiGet<Agent[]>("/agents"),
    retry: false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
    void queryClient.invalidateQueries({ queryKey: ["agents"] });
    void queryClient.invalidateQueries({ queryKey: ["finance"] });
  };

  const createTask = useMutation({
    mutationFn: () =>
      apiPost<Task>("/tasks", {
        title: draft.title,
        description: draft.description,
        agent_id: draft.agent_id || null,
        priority: draft.priority,
        budget_inr: Number(draft.budget_inr) || 0,
      }),
    onSuccess: (task) => {
      toast.success("Task delegated", {
        description: task.requires_approval
          ? `${task.agent_name} has it — spend sits at the Founder gate.`
          : `${task.agent_name} has it.`,
      });
      setDialogOpen(false);
      setDraft(emptyDraft);
      invalidate();
    },
    onError: () => toast.error("Could not delegate the task", { description: "Pick an AI agent and try again." }),
  });

  const patchTask = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiPatch<Task>(`/tasks/${id}`, patch),
    onSuccess: (task) => {
      toast.success(`Task moved to ${task.status.replace(/_/g, " ")}`, { description: task.title });
      invalidate();
    },
    onError: () => toast.error("That move was blocked", { description: "Budgets above ₹0 need Founder approval before a task can close." }),
  });

  const removeTask = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/tasks/${id}`),
    onSuccess: () => {
      toast.success("Task removed");
      invalidate();
    },
    onError: () => toast.error("Could not remove the task"),
  });

  const decide = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiPatch<Task>(`/tasks/${id}`, { approval_status: status }),
    onSuccess: (_task, variables) => {
      toast.success(variables.status === "approved" ? "Spend approved" : "Spend rejected");
      invalidate();
    },
    onError: () => toast.error("Could not record the decision"),
  });

  // The point of the whole console: make the owning AI employee actually produce the deliverable.
  const runTask = useMutation({
    mutationFn: (id: string) => apiPost<Task>(`/tasks/${id}/run`),
    onSuccess: (task) => {
      toast.success(`${task.agent_name} delivered the work`, { description: "The output is waiting in Review." });
      invalidate();
    },
    onError: (error) => {
      const detail =
        error instanceof ApiError && error.body && typeof error.body === "object" && "detail" in error.body
          ? String((error.body as { detail: unknown }).detail)
          : "The agent could not deliver this task.";
      toast.error("Agent run failed", { description: detail });
    },
  });

  const data = tasks.isError ? undefined : tasks.data;

  const columns = useMemo(() => {
    const term = filter.trim().toLowerCase();
    const all = (data ?? []).filter(
      (task) =>
        !term ||
        task.title.toLowerCase().includes(term) ||
        task.agent_name.toLowerCase().includes(term) ||
        task.department.toLowerCase().includes(term),
    );
    return COLUMNS.map((column) => ({
      ...column,
      tasks: all.filter((task) => task.status === column.key),
    }));
  }, [data, filter]);

  const openCount = (data ?? []).filter((t) => ["pending", "in_progress", "review"].includes(t.status)).length;
  const awaitingApproval = (data ?? []).filter((t) => t.requires_approval && t.approval_status === "pending").length;
  const completed = (data ?? []).filter((t) => t.status === "completed").length;

  return (
    <div>
      <PageHeader
        eyebrow="Task management"
        title="Delegation pipeline"
        description="Every unit of company work moves through five stages. Any task with a rupee budget parks at the review column until the Founder approves the spend."
        actions={
          <Button data-testid="task-create-open-button" onClick={() => setDialogOpen(true)} className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="mr-2 h-4 w-4" />
            Delegate a task
          </Button>
        }
      />

      {tasks.isPending ? (
        <LoadingRows label="Loading the task pipeline" />
      ) : !data ? (
        <EmptyState title="Pipeline unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard testId="tasks-open" label="Open tasks" value={String(openCount)} sub="Pending, active, review" icon={Clock3} tone="info" />
            <StatCard testId="tasks-completed" label="Completed" value={String(completed)} sub="Closed by agents" icon={CheckCircle2} tone="success" delay={0.04} />
            <StatCard testId="tasks-awaiting-approval" label="Awaiting approval" value={String(awaitingApproval)} sub="Budget at your gate" icon={XCircle} tone="warning" delay={0.08} />
            <StatCard testId="tasks-total" label="Total tasks" value={String(data.length)} sub="All time" icon={ListChecks} tone="violet" delay={0.12} />
          </div>

          <div className="mt-5 flex flex-col gap-3 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center md:justify-between">
            <Input
              data-testid="task-filter-input"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              placeholder="Filter by task, agent or department"
              className="md:max-w-md"
            />
            <p className="text-xs text-muted-foreground">
              Move a card with the status selector. Budgeted tasks need approval before they can be completed.
            </p>
          </div>

          <div className="mt-4 grid gap-4 overflow-x-auto pb-2 lg:grid-cols-5">
            {columns.map((column) => (
              <div key={column.key} className="min-w-[260px]" data-testid={`kanban-column-${column.key}`}>
                <div className={cn("rounded-t-xl border-t-4 bg-slate-50 px-3 py-2.5", column.accent)}>
                  <div className="flex items-center justify-between">
                    <p className="font-heading text-sm font-bold text-slate-800">{column.label}</p>
                    <span className="rounded-full bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 ring-1 ring-inset ring-border">
                      {column.tasks.length}
                    </span>
                  </div>
                </div>

                <div className="space-y-3 rounded-b-xl border border-t-0 border-border bg-slate-50/60 p-3">
                  {column.tasks.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                      Nothing here
                    </p>
                  ) : (
                    column.tasks.map((task) => (
                      <article
                        key={task.id}
                        data-testid={`task-card-${task.id}`}
                        className="rounded-lg border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <PriorityChip value={task.priority} />
                          <button
                            type="button"
                            aria-label="Delete task"
                            data-testid={`task-delete-${task.id}`}
                            onClick={() => removeTask.mutate(task.id)}
                            className="rounded p-1 text-slate-400 transition-colors duration-150 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="mt-2 text-sm font-medium leading-snug text-slate-900">{task.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {task.agent_name} · {task.department}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <StatusBadge value={task.approval_status} />
                          {task.budget_inr > 0 ? (
                            <span className="font-mono text-[11px] font-semibold text-amber-700">{inr(task.budget_inr)}</span>
                          ) : null}
                          <span className="text-[11px] text-slate-400">{timeAgo(task.created_at)}</span>
                        </div>

                        {task.output ? (
                          <p className="mt-2 rounded bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
                            {task.output}
                          </p>
                        ) : null}

                        {task.requires_approval && task.approval_status === "pending" ? (
                          <div className="mt-3 flex gap-2">
                            <Button
                              size="xs"
                              data-testid={`task-approve-${task.id}`}
                              onClick={() => decide.mutate({ id: task.id, status: "approved" })}
                              className="bg-emerald-600 hover:bg-emerald-700"
                            >
                              Approve
                            </Button>
                            <Button size="xs" variant="outline" data-testid={`task-reject-${task.id}`} onClick={() => decide.mutate({ id: task.id, status: "rejected" })}>
                              Reject
                            </Button>
                          </div>
                        ) : null}

                        <div className="mt-3 flex items-center gap-2">
                          <div className="flex-1">
                            <Select
                              value={task.status}
                              onValueChange={(value: string) => patchTask.mutate({ id: task.id, patch: { status: value } })}
                            >
                              <SelectTrigger data-testid={`task-status-${task.id}`} size="sm" className="w-full">
                                <SelectValue>{(value) => String(value).replace(/_/g, " ")}</SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {COLUMNS.map((option) => (
                                  <SelectItem key={option.key} value={option.key}>
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <Button
                            size="sm"
                            data-testid={`task-run-${task.id}`}
                            disabled={runTask.isPending && runTask.variables === task.id}
                            onClick={() => runTask.mutate(task.id)}
                            title={`Make ${task.agent_name} produce the deliverable`}
                            className="shrink-0 bg-slate-900 hover:bg-slate-800"
                          >
                            <Play className="mr-1.5 h-3 w-3" />
                            {runTask.isPending && runTask.variables === task.id ? "Working…" : "Run agent"}
                          </Button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg" data-testid="task-create-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-extrabold">Delegate a task</DialogTitle>
            <DialogDescription>
              Pick the AI agent who owns this work. Any budget above ₹0 automatically parks at the Founder approval gate.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 space-y-4">
            <div>
              <Label htmlFor="task-title">Task title</Label>
              <Input
                id="task-title"
                data-testid="task-title-input"
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="e.g. Ship the trial signup flow for the real-estate chatbot"
                className="mt-1.5"
              />
            </div>

            <div>
              <Label htmlFor="task-description">Brief for the agent</Label>
              <Textarea
                id="task-description"
                data-testid="task-description-input"
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                placeholder="What does done look like?"
                className="mt-1.5"
                rows={3}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Owning agent</Label>
                <Select value={draft.agent_id} onValueChange={(value: string) => setDraft({ ...draft, agent_id: value })}>
                  <SelectTrigger data-testid="task-agent-select" className="mt-1.5 w-full">
                    <SelectValue>
                      {(value) => (agents.data ?? []).find((agent) => agent.id === value)?.name ?? "Pick an agent"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(agents.data ?? []).map((agent) => (
                      <SelectItem key={agent.id} value={agent.id}>
                        {agent.name} · {agent.department}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Priority</Label>
                <Select value={draft.priority} onValueChange={(value: string) => setDraft({ ...draft, priority: value })}>
                  <SelectTrigger data-testid="task-priority-select" className="mt-1.5 w-full">
                    <SelectValue>{(value) => String(value)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((priority) => (
                      <SelectItem key={priority} value={priority}>
                        {priority}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="task-budget">Budget in ₹ (0 = no spend, needs no approval)</Label>
              <Input
                id="task-budget"
                data-testid="task-budget-input"
                type="number"
                min={0}
                value={draft.budget_inr}
                onChange={(event) => setDraft({ ...draft, budget_inr: event.target.value })}
                className="mt-1.5"
              />
            </div>
          </div>

          <DialogFooter className="mt-5">
            <Button variant="outline" data-testid="task-create-cancel-button" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              data-testid="task-create-submit-button"
              disabled={createTask.isPending || draft.title.trim().length < 3 || !draft.agent_id}
              onClick={() => createTask.mutate()}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {createTask.isPending ? "Delegating…" : "Delegate task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
