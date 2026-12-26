import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cpu, RefreshCw, Sparkles, Target } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, LoadingRows, PageHeader, Panel, PanelHead, PriorityChip } from "@/components/kit";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { formatDateTime, inr, timeAgo } from "@/lib/format";
import type { Objective, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

const PROMPTS = [
  "Launch the AI Chatbot SaaS for Real Estate startups and get the first 10 paid trials",
  "Cut cloud and inference spend by 30% without losing uptime",
  "Ship the ZENVORA AI Agent Platform beta to 25 design partners",
  "Build a ₹1L/month recurring revenue base from MSME customers in 90 days",
];

export default function AiCeo() {
  const queryClient = useQueryClient();
  const [objective, setObjective] = useState("");

  const objectives = useQuery({
    queryKey: ["ai-ceo", "objectives"],
    queryFn: () => apiGet<Objective[]>("/ai-ceo/objectives"),
    retry: false,
  });

  const dispatch = useMutation({
    mutationFn: (text: string) => apiPost<Objective>("/ai-ceo/plan", { objective: text }),
    onSuccess: (result) => {
      toast.success("AI CEO dispatched the plan", {
        description: `${result.plan.length} tasks delegated across the department agents.`,
      });
      setObjective("");
      void queryClient.invalidateQueries({ queryKey: ["ai-ceo"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
      void queryClient.invalidateQueries({ queryKey: ["finance"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: (error) => {
      const detail = error instanceof ApiError && typeof error.body === "object" && error.body && "detail" in error.body
        ? String((error.body as { detail: unknown }).detail)
        : "The AI CEO could not be reached. Please retry in a moment.";
      toast.error("Planning failed", { description: detail });
    },
  });

  // Executing the plan is what turns a delegated breakdown into real agent deliverables.
  const runPlan = useMutation({
    mutationFn: (objectiveId: string) => apiPost<Task[]>(`/ai-ceo/objectives/${objectiveId}/run`),
    onSuccess: (tasks) => {
      toast.success("Every agent delivered", {
        description: `${tasks.length} work products are waiting in the Review column.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["agents"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: (error) => {
      const detail =
        error instanceof ApiError && error.body && typeof error.body === "object" && "detail" in error.body
          ? String((error.body as { detail: unknown }).detail)
          : "The agents could not be run. Please retry in a moment.";
      toast.error("Plan execution failed", { description: detail });
    },
  });

  const latest = dispatch.data ?? (objectives.data ?? [])[0];
  const history = objectives.isError ? [] : (objectives.data ?? []).filter((item) => item.id !== latest?.id);

  return (
    <div>
      <PageHeader
        eyebrow="Strategic command"
        title="AI CEO Console"
        description="State the company objective in plain language. The AI CEO plans the strategy, picks the specialist agents and dispatches the task breakdown — every proposed rupee parks at your approval gate."
      />

      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Panel className="relative overflow-hidden">
          <span className="pointer-events-none absolute left-0 top-0 h-px w-1/3 animate-sheen bg-gradient-to-r from-transparent via-indigo-500 to-transparent" />
          <PanelHead
            title="Company objective"
            subtitle="One directive, delegated to the fleet"
            action={
              <span className="flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-700 ring-1 ring-inset ring-indigo-200">
                <Cpu className="h-3.5 w-3.5" />
                Emergent LLM
              </span>
            }
          />

          <Label htmlFor="objective" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            What must the company achieve?
          </Label>
          <Textarea
            id="objective"
            data-testid="ai-ceo-objective-input"
            value={objective}
            onChange={(event) => setObjective(event.target.value)}
            rows={4}
            placeholder="e.g. Launch the AI Chatbot SaaS for Real Estate startups and get the first 10 paid trials"
            className="mt-2"
          />

          <div className="mt-3 flex flex-wrap gap-2">
            {PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                data-testid="ai-ceo-prompt-chip"
                onClick={() => setObjective(prompt)}
                className="rounded-full border border-border bg-slate-50 px-3 py-1.5 text-left text-[11px] font-medium text-slate-600 transition-colors duration-150 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {prompt.length > 58 ? `${prompt.slice(0, 58)}…` : prompt}
              </button>
            ))}
          </div>

          <Button
            data-testid="ai-ceo-dispatch-button"
            disabled={dispatch.isPending || objective.trim().length < 8}
            onClick={() => dispatch.mutate(objective.trim())}
            className="mt-4 w-full bg-indigo-600 py-5 font-heading text-sm font-bold uppercase tracking-[0.1em] hover:bg-indigo-700 sm:w-auto sm:px-8"
          >
            {dispatch.isPending ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                AI CEO is planning…
              </>
            ) : (
              <>
                <Target className="mr-2 h-4 w-4" />
                Dispatch objective
              </>
            )}
          </Button>

          {dispatch.isPending ? (
            <div data-testid="ai-ceo-planning-indicator" className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/70 px-4 py-3">
              <p className="text-sm font-semibold text-indigo-800">Planning the strategy…</p>
              <p className="mt-0.5 text-xs text-indigo-700">
                Reading the 14-agent roster, matching departments and drafting the task breakdown.
              </p>
              <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-indigo-100">
                <div className="h-full w-1/3 animate-sheen rounded-full bg-indigo-500" />
              </div>
            </div>
          ) : null}
        </Panel>

        <Panel>
          <PanelHead title="Dispatch shape" subtitle="How the AI CEO reasons about your objective" />
          <ol className="space-y-3">
            {[
              ["Read the objective", "Frames the commercial goal and the quarter it must land in."],
              ["Match the roster", "Picks 4–7 specialist agents from the 14-role workforce."],
              ["Draft the tasks", "Writes an actionable title, rationale and priority for each owner."],
              ["Propose the spend", "Any non-zero budget is declared and parked at the Founder gate."],
              ["Hand over to you", "Tasks land in the pipeline for review and approval."],
            ].map(([title, body], index) => (
              <li key={title} className="flex gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-900 font-mono text-[11px] font-bold text-white">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">{title}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {latest ? (
        <Panel className="mt-4" >
          <PanelHead
            title="Latest plan"
            subtitle={`Dispatched ${timeAgo(latest.created_at)} · ${latest.model}`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  {latest.plan.length} tasks delegated
                </span>
                <Button
                  size="sm"
                  data-testid="ai-ceo-run-plan-button"
                  disabled={runPlan.isPending || latest.task_ids.length === 0}
                  onClick={() => runPlan.mutate(latest.id)}
                  className="bg-slate-900 hover:bg-slate-800"
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  {runPlan.isPending ? "Agents are working…" : "Execute plan"}
                </Button>
              </div>
            }
          />
          <div data-testid="ai-ceo-latest-objective" className="rounded-lg border border-slate-800 bg-sidebar p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">Objective</p>
            <p className="mt-1.5 font-heading text-base font-bold text-white">{latest.objective}</p>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{latest.summary}</p>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Agent</th>
                  <th className="py-2 pr-3 font-semibold">Task</th>
                  <th className="py-2 pr-3 font-semibold">Department</th>
                  <th className="py-2 pr-3 font-semibold">Priority</th>
                  <th className="py-2 text-right font-semibold">Budget</th>
                </tr>
              </thead>
              <tbody>
                {latest.plan.map((item, index) => (
                  <tr key={`${item.agent_name}-${index}`} className="border-b border-dashed border-border last:border-0">
                    <td className="py-3 pr-3 font-medium text-slate-900">{item.agent_name || "AI CEO"}</td>
                    <td className="py-3 pr-3">
                      <p className="text-slate-900">{item.title}</p>
                      {item.rationale ? <p className="mt-0.5 text-xs text-muted-foreground">{item.rationale}</p> : null}
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600">{item.department || "—"}</td>
                    <td className="py-3 pr-3">
                      <PriorityChip value={item.priority} />
                    </td>
                    <td className="py-3 text-right font-mono text-xs font-semibold text-amber-700">
                      {item.budget_inr > 0 ? inr(item.budget_inr) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : objectives.isPending ? (
        <LoadingRows label="Loading dispatch history" />
      ) : (
        <Panel className="mt-4">
          <EmptyState
            title="No objective dispatched yet"
            description="Write the company objective above and the AI CEO will break it into delegated tasks."
          />
        </Panel>
      )}

      {history.length > 0 ? (
        <Panel className="mt-4">
          <PanelHead title="Dispatch history" subtitle="Earlier objectives and what they produced" />
          <ul className="space-y-3" data-testid="ai-ceo-history-list">
            {history.map((item) => (
              <li key={item.id} className={cn("rounded-lg border border-border bg-slate-50/60 p-4")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-heading text-sm font-bold text-slate-900">{item.objective}</p>
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                    {item.plan.length} tasks · {formatDateTime(item.created_at)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.summary}</p>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
