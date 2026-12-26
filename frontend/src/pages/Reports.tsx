import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, ShieldCheck, Sparkles, Target, TrendingUp, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, LoadingRows, PageHeader, Panel, StatCard } from "@/components/kit";
import { ApiError, apiDelete, apiGet, apiPost } from "@/lib/api";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { Report } from "@/lib/types";
import { cn } from "@/lib/utils";

const REPORT_TYPES = [
  { value: "operations", label: "Operations", icon: Target },
  { value: "research", label: "Research", icon: Sparkles },
  { value: "security", label: "Security", icon: ShieldCheck },
  { value: "quality", label: "Quality", icon: FileText },
  { value: "financial", label: "Financial", icon: TrendingUp },
  { value: "marketing", label: "Marketing", icon: Sparkles },
];

export default function Reports() {
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState("all");
  const [generateOpen, setGenerateOpen] = useState(false);
  const [draft, setDraft] = useState({ report_type: "operations", topic: "" });
  const [openReport, setOpenReport] = useState<Report | null>(null);

  const reports = useQuery({
    queryKey: ["reports"],
    queryFn: () => apiGet<Report[]>("/reports"),
    retry: false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["reports"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
  };

  const generate = useMutation({
    mutationFn: () => apiPost<Report>("/reports/generate", draft),
    onSuccess: (report) => {
      toast.success("Report generated", { description: report.title });
      setGenerateOpen(false);
      setDraft({ report_type: "operations", topic: "" });
      invalidate();
    },
    onError: (error) => {
      const detail =
        error instanceof ApiError && error.body && typeof error.body === "object" && "detail" in error.body
          ? String((error.body as { detail: unknown }).detail)
          : "The report engine could not be reached.";
      toast.error("Generation failed", { description: detail });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete<void>(`/reports/${id}`),
    onSuccess: () => {
      toast.success("Report archived");
      invalidate();
    },
    onError: () => toast.error("Could not archive the report"),
  });

  const data = reports.isError ? undefined : reports.data;
  const rows = useMemo(
    () => (data ?? []).filter((report) => typeFilter === "all" || report.report_type === typeFilter),
    [data, typeFilter],
  );

  return (
    <div>
      <PageHeader
        eyebrow="Executive intelligence"
        title="Final reports"
        description="Department briefs, market research, security audits and QA suites — the artefacts that come back up the chain to the Founder."
        actions={
          <Button data-testid="report-generate-open-button" onClick={() => setGenerateOpen(true)} className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="mr-2 h-4 w-4" />
            Generate report
          </Button>
        }
      />

      {reports.isPending ? (
        <LoadingRows label="Loading the report archive" />
      ) : !data ? (
        <EmptyState title="Archive unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard testId="reports-total" label="Reports" value={String(data.length)} sub="In the archive" icon={FileText} tone="info" />
            <StatCard testId="reports-operations" label="Operations" value={String(data.filter((r) => r.report_type === "operations").length)} sub="Executive reviews" icon={Target} tone="violet" delay={0.04} />
            <StatCard testId="reports-security" label="Security & QA" value={String(data.filter((r) => ["security", "quality"].includes(r.report_type)).length)} sub="Audit and test output" icon={ShieldCheck} tone="warning" delay={0.08} />
            <StatCard testId="reports-financial" label="Financial" value={String(data.filter((r) => r.report_type === "financial").length)} sub="INR ledger statements" icon={TrendingUp} tone="success" delay={0.12} />
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Filter</span>
            <Select value={typeFilter} onValueChange={(value: string) => setTypeFilter(value)}>
              <SelectTrigger data-testid="reports-type-filter" className="w-[190px]">
                <SelectValue>{(value) => (value === "all" ? "All report types" : String(value))}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All report types</SelectItem>
                {REPORT_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="ml-auto text-xs text-muted-foreground">{rows.length} shown</span>
          </div>

          {rows.length === 0 ? (
            <Panel className="mt-4">
              <EmptyState title="No reports match that filter" description="Generate one or widen the filter." />
            </Panel>
          ) : (
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {rows.map((report) => (
                <Panel key={report.id} className="group animate-rise transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
                  <div data-testid={`report-card-${report.id}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-600">{report.report_type}</span>
                        <h3 className="mt-1 font-heading text-base font-bold text-slate-900">{report.title}</h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {report.agent_name} · {report.department} · {timeAgo(report.created_at)}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Archive report"
                        data-testid={`report-delete-${report.id}`}
                        onClick={() => remove.mutate(report.id)}
                        className="rounded p-1.5 text-slate-400 transition-colors duration-150 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-slate-600">{report.summary}</p>

                    <Button
                      variant="outline"
                      size="sm"
                      data-testid={`report-open-${report.id}`}
                      onClick={() => setOpenReport(report)}
                      className={cn("mt-4")}
                    >
                      Read the full brief
                    </Button>
                  </div>
                </Panel>
              ))}
            </div>
          )}
        </>
      )}

      <Dialog open={openReport !== null} onOpenChange={(open) => (open ? undefined : setOpenReport(null))}>
        <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-3xl" data-testid="report-detail-dialog">
          {openReport ? (
            <>
              <DialogHeader>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-600">{openReport.report_type}</span>
                <DialogTitle className="font-heading text-xl font-extrabold">{openReport.title}</DialogTitle>
                <DialogDescription>
                  {openReport.agent_name} · {openReport.department} · {formatDateTime(openReport.created_at)}
                </DialogDescription>
              </DialogHeader>
              <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
                {openReport.summary}
              </div>
              <div
                data-testid="report-detail-content"
                className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800"
              >
                {openReport.content}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={generateOpen} onOpenChange={setGenerateOpen}>
        <DialogContent className="sm:max-w-lg" data-testid="report-generate-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-extrabold">Generate a report</DialogTitle>
            <DialogDescription>
              The assigned department agent writes the brief using the live company snapshot.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 space-y-4">
            <div>
              <Label>Report type</Label>
              <Select value={draft.report_type} onValueChange={(value: string) => setDraft({ ...draft, report_type: value })}>
                <SelectTrigger data-testid="report-type-select" className="mt-1.5 w-full">
                  <SelectValue>
                    {(value) => REPORT_TYPES.find((type) => type.value === value)?.label ?? String(value)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {REPORT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="report-topic">Focus (optional)</Label>
              <Input
                id="report-topic"
                data-testid="report-topic-input"
                value={draft.topic}
                onChange={(event) => setDraft({ ...draft, topic: event.target.value })}
                className="mt-1.5"
                placeholder="e.g. Q3 cloud cost reduction progress"
              />
            </div>
          </div>

          <DialogFooter className="mt-5">
            <Button variant="outline" data-testid="report-generate-cancel-button" onClick={() => setGenerateOpen(false)}>
              Cancel
            </Button>
            <Button
              data-testid="report-generate-submit-button"
              disabled={generate.isPending}
              onClick={() => generate.mutate()}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {generate.isPending ? "Writing the brief…" : "Generate report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
