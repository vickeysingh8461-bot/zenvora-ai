import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, FolderGit2, IndianRupee, Plus, Rocket, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, LoadingRows, Meter, PageHeader, Panel, StatCard, StatusBadge } from "@/components/kit";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { formatDate, inr, inrCompact } from "@/lib/format";
import type { Project } from "@/lib/types";

const STATUSES = ["planning", "active", "on_hold", "completed"];
const KINDS = ["service", "product"];

const emptyDraft = {
  name: "",
  client_name: "",
  kind: "service",
  status: "planning",
  budget_inr: "0",
  deadline: "",
  description: "",
};

export default function Projects() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [kindFilter, setKindFilter] = useState("all");
  const [draft, setDraft] = useState(emptyDraft);

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => apiGet<Project[]>("/projects"),
    retry: false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
  };

  const createProject = useMutation({
    mutationFn: () =>
      apiPost<Project>("/projects", {
        ...draft,
        budget_inr: Number(draft.budget_inr) || 0,
        deadline: draft.deadline || null,
      }),
    onSuccess: (project) => {
      toast.success(`${project.name} initiated`, { description: "The AI CEO will staff it from the agent fleet." });
      setDialogOpen(false);
      setDraft(emptyDraft);
      invalidate();
    },
    onError: () => toast.error("Could not create the project"),
  });

  const updateProject = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiPatch<Project>(`/projects/${id}`, patch),
    onSuccess: (project) => {
      toast.success(`${project.name} updated`, { description: `Progress at ${project.progress}%.` });
      invalidate();
    },
    onError: () => toast.error("Could not update the project"),
  });

  const data = projects.isError ? undefined : projects.data;
  const rows = (data ?? []).filter((project) => kindFilter === "all" || project.kind === kindFilter);

  const activeCount = (data ?? []).filter((p) => p.status === "active").length;
  const bookedBudget = (data ?? []).reduce((sum, p) => sum + p.budget_inr, 0);
  const avgProgress = (data ?? []).length
    ? (data ?? []).reduce((sum, p) => sum + p.progress, 0) / (data ?? []).length
    : 0;

  return (
    <div>
      <PageHeader
        eyebrow="Projects & products"
        title="Delivery portfolio"
        description="Client deliverables and the ZENVORA product line, from the agent platform to Finance Automation — each one staffed from the 14-agent fleet."
        actions={
          <Button data-testid="project-create-open-button" onClick={() => setDialogOpen(true)} className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="mr-2 h-4 w-4" />
            New project
          </Button>
        }
      />

      {projects.isPending ? (
        <LoadingRows label="Loading the portfolio" />
      ) : !data ? (
        <EmptyState title="Portfolio unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard testId="projects-total" label="Projects" value={String(data.length)} sub="Products and services" icon={FolderGit2} tone="info" />
            <StatCard testId="projects-active" label="Active" value={String(activeCount)} sub="In delivery" icon={Rocket} tone="success" delay={0.04} />
            <StatCard testId="projects-budget" label="Booked value" value={inrCompact(bookedBudget)} sub="Contract value" icon={IndianRupee} tone="violet" delay={0.08} />
            <StatCard testId="projects-progress" label="Avg progress" value={`${avgProgress.toFixed(0)}%`} sub="Across all workstreams" icon={Users} tone="warning" delay={0.12} />
          </div>

          <div className="mt-5 flex items-center gap-3 rounded-xl border border-border bg-card p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</span>
            <Select value={kindFilter} onValueChange={(value: string) => setKindFilter(value)}>
              <SelectTrigger data-testid="projects-kind-filter" className="w-[180px]">
                <SelectValue>{(value) => (value === "all" ? "Products & services" : String(value))}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Products &amp; services</SelectItem>
                {KINDS.map((kind) => (
                  <SelectItem key={kind} value={kind}>
                    {kind === "product" ? "internal product" : "client service"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="ml-auto text-xs text-muted-foreground">{rows.length} shown</span>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {rows.length === 0 ? (
              <EmptyState title="No projects match that filter" />
            ) : (
              rows.map((project) => (
                <Panel key={project.id} className="animate-rise">
                  <div data-testid={`project-card-${project.id}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-heading text-base font-bold text-slate-900">{project.name}</h3>
                        <p className="mt-0.5 text-xs font-medium text-indigo-600">
                          {project.client_name || "Internal product"} · {project.kind === "product" ? "Product" : "Client service"}
                        </p>
                      </div>
                      <StatusBadge value={project.status} />
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-600">{project.description}</p>

                    <div className="mt-4">
                      <div className="mb-1.5 flex items-center justify-between text-xs text-slate-600">
                        <span className="font-semibold uppercase tracking-wider">Progress</span>
                        <span className="font-mono tabular-nums">{project.progress}%</span>
                      </div>
                      <Meter value={project.progress} tone={project.progress >= 80 ? "success" : project.progress >= 40 ? "info" : "warning"} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-lg bg-slate-50 px-3 py-2.5">
                        <p className="font-semibold uppercase tracking-wider text-muted-foreground">Budget</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                          {project.budget_inr > 0 ? inr(project.budget_inr) : "Internal"}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 px-3 py-2.5">
                        <p className="flex items-center gap-1 font-semibold uppercase tracking-wider text-muted-foreground">
                          <CalendarClock className="h-3 w-3" />
                          Deadline
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900">{formatDate(project.deadline)}</p>
                      </div>
                    </div>

                    {project.team.length > 0 ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {project.team.map((member) => (
                          <span key={member} className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                            {member}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Select
                        value={project.status}
                        onValueChange={(value: string) => updateProject.mutate({ id: project.id, patch: { status: value } })}
                      >
                        <SelectTrigger data-testid={`project-status-${project.id}`} size="sm" className="w-[150px]">
                          <SelectValue>{(value) => String(value).replace(/_/g, " ")}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {STATUSES.map((status) => (
                            <SelectItem key={status} value={status}>
                              {status.replace(/_/g, " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        size="sm"
                        variant="outline"
                        data-testid={`project-progress-${project.id}`}
                        onClick={() => updateProject.mutate({ id: project.id, patch: { progress: Math.min(100, project.progress + 25) } })}
                      >
                        +25% progress
                      </Button>
                      {project.progress < 100 ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          data-testid={`project-complete-${project.id}`}
                          onClick={() => updateProject.mutate({ id: project.id, patch: { progress: 100, status: "completed" } })}
                        >
                          Mark delivered
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </Panel>
              ))
            )}
          </div>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg" data-testid="project-create-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-extrabold">New project</DialogTitle>
            <DialogDescription>
              Client services and internal products both live here. Client work drives revenue; internal products build the SaaS line.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="project-name">Project name</Label>
              <Input
                id="project-name"
                data-testid="project-name-input"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                className="mt-1.5"
                placeholder="AI Chatbot for Real Estate"
              />
            </div>
            <div>
              <Label htmlFor="project-client">Client (blank = internal)</Label>
              <Input
                id="project-client"
                data-testid="project-client-input"
                value={draft.client_name}
                onChange={(event) => setDraft({ ...draft, client_name: event.target.value })}
                className="mt-1.5"
                placeholder="PropStack Realty"
              />
            </div>
            <div>
              <Label>Type</Label>
              <Select value={draft.kind} onValueChange={(value: string) => setDraft({ ...draft, kind: value })}>
                <SelectTrigger data-testid="project-kind-select" className="mt-1.5 w-full">
                  <SelectValue>{(value) => (value === "product" ? "internal product" : "client service")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="service">client service</SelectItem>
                  <SelectItem value="product">internal product</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="project-budget">Contract value in ₹</Label>
              <Input
                id="project-budget"
                data-testid="project-budget-input"
                type="number"
                min={0}
                value={draft.budget_inr}
                onChange={(event) => setDraft({ ...draft, budget_inr: event.target.value })}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="project-deadline">Deadline</Label>
              <Input
                id="project-deadline"
                data-testid="project-deadline-input"
                type="date"
                value={draft.deadline}
                onChange={(event) => setDraft({ ...draft, deadline: event.target.value })}
                className="mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="project-description">Scope</Label>
              <Textarea
                id="project-description"
                data-testid="project-description-input"
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                className="mt-1.5"
                rows={3}
                placeholder="What are we delivering?"
              />
            </div>
          </div>

          <DialogFooter className="mt-5">
            <Button variant="outline" data-testid="project-create-cancel-button" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              data-testid="project-create-submit-button"
              disabled={createProject.isPending || draft.name.trim().length < 3}
              onClick={() => createProject.mutate()}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {createProject.isPending ? "Creating…" : "Create project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
