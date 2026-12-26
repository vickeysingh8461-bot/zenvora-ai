import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Building2, Cpu, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, KeyValue, LoadingRows, PageHeader, Panel, PanelHead, StatusBadge } from "@/components/kit";
import { ApiError, apiGet, apiPatch, apiPost } from "@/lib/api";
import { formatDateTime, inr } from "@/lib/format";
import type { ActivityLog, AuthState, CompanySettings } from "@/lib/types";

const MODELS: Record<string, string[]> = {
  gemini: ["gemini-3-flash-preview", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.1-pro-preview", "gemini-2.5-pro"],
  openai: ["gpt-5.4", "gpt-5.6-terra", "gpt-5.5", "gpt-5.4-mini"],
  anthropic: ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5", "claude-sonnet-4-6"],
};

const ACTIVITY_DOT: Record<string, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  error: "bg-rose-500",
  info: "bg-indigo-500",
};

export default function Settings() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ company_name: "", llm_provider: "gemini", llm_model: "gemini-3-flash-preview", monthly_budget_inr: "1500" });
  const [pinForm, setPinForm] = useState({ current_pin: "", new_pin: "" });

  const settings = useQuery({
    queryKey: ["settings"],
    queryFn: () => apiGet<CompanySettings>("/settings"),
    retry: false,
  });

  const activity = useQuery({
    queryKey: ["activity"],
    queryFn: () => apiGet<ActivityLog[]>("/settings/activity"),
    retry: false,
  });

  useEffect(() => {
    if (!settings.data) return;
    setForm({
      company_name: settings.data.company_name,
      llm_provider: settings.data.llm_provider,
      llm_model: settings.data.llm_model,
      monthly_budget_inr: String(settings.data.monthly_budget_inr),
    });
  }, [settings.data]);

  const saveSettings = useMutation({
    mutationFn: () =>
      apiPatch<CompanySettings>("/settings", {
        company_name: form.company_name,
        llm_provider: form.llm_provider,
        llm_model: form.llm_model,
        monthly_budget_inr: Number(form.monthly_budget_inr) || 0,
      }),
    onSuccess: (updated) => {
      toast.success("Company settings saved", { description: `${updated.llm_provider}/${updated.llm_model} powers the agents.` });
      void queryClient.invalidateQueries({ queryKey: ["settings"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: (error) => {
      const detail =
        error instanceof ApiError && error.body && typeof error.body === "object" && "detail" in error.body
          ? String((error.body as { detail: unknown }).detail)
          : "Could not save the settings.";
      toast.error("Save failed", { description: detail });
    },
  });

  const changePin = useMutation({
    mutationFn: () => apiPost<AuthState>("/auth/pin", pinForm),
    onSuccess: () => {
      toast.success("Founder PIN updated", { description: "Use the new PIN the next time you sign in." });
      setPinForm({ current_pin: "", new_pin: "" });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: (error) => {
      const detail =
        error instanceof ApiError && error.body && typeof error.body === "object" && "detail" in error.body
          ? String((error.body as { detail: unknown }).detail)
          : "Could not change the PIN.";
      toast.error("PIN change failed", { description: detail });
    },
  });

  const data = settings.isError ? undefined : settings.data;

  return (
    <div>
      <PageHeader
        eyebrow="Company command"
        title="Settings & audit"
        description="The company profile, the LLM that powers the agents, your Founder PIN and the complete audit trail of everything the system did."
      />

      {settings.isPending ? (
        <LoadingRows label="Loading company settings" />
      ) : !data ? (
        <EmptyState title="Settings unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
          <div className="space-y-4">
            <Panel>
              <PanelHead title="Company profile" subtitle="Identity and the model that powers every agent" />
              <div className="space-y-4">
                <div>
                  <Label htmlFor="settings-company">Company name</Label>
                  <Input
                    id="settings-company"
                    data-testid="settings-company-input"
                    value={form.company_name}
                    onChange={(event) => setForm({ ...form, company_name: event.target.value })}
                    className="mt-1.5"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>LLM provider</Label>
                    <Select
                      value={form.llm_provider}
                      onValueChange={(value: string) =>
                        setForm({ ...form, llm_provider: value, llm_model: MODELS[value]?.[0] ?? form.llm_model })
                      }
                    >
                      <SelectTrigger data-testid="settings-provider-select" className="mt-1.5 w-full">
                        <SelectValue>{(value) => String(value)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="openai">openai</SelectItem>
                        <SelectItem value="anthropic">anthropic</SelectItem>
                        <SelectItem value="gemini">gemini</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Model</Label>
                    <Select value={form.llm_model} onValueChange={(value: string) => setForm({ ...form, llm_model: value })}>
                      <SelectTrigger data-testid="settings-model-select" className="mt-1.5 w-full">
                        <SelectValue>{(value) => String(value)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {(MODELS[form.llm_provider] ?? []).map((model) => (
                          <SelectItem key={model} value={model}>
                            {model}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="settings-budget">Monthly operating budget in ₹</Label>
                  <Input
                    id="settings-budget"
                    data-testid="settings-budget-input"
                    type="number"
                    min={0}
                    value={form.monthly_budget_inr}
                    onChange={(event) => setForm({ ...form, monthly_budget_inr: event.target.value })}
                    className="mt-1.5"
                  />
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Currently {inr(Number(form.monthly_budget_inr) || 0)} per month. Any proposed spend above this needs your approval.
                  </p>
                </div>

                <Button
                  data-testid="settings-save-button"
                  disabled={saveSettings.isPending}
                  onClick={() => saveSettings.mutate()}
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  {saveSettings.isPending ? "Saving…" : "Save company settings"}
                </Button>
              </div>
            </Panel>

            <Panel>
              <PanelHead title="Founder PIN" subtitle="One human holds the keys to the company" />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="settings-current-pin">Current PIN</Label>
                  <Input
                    id="settings-current-pin"
                    data-testid="settings-current-pin-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pinForm.current_pin}
                    onChange={(event) => setPinForm({ ...pinForm, current_pin: event.target.value.replace(/\D/g, "") })}
                    className="mt-1.5 font-mono tracking-[0.3em]"
                    placeholder="••••"
                  />
                </div>
                <div>
                  <Label htmlFor="settings-new-pin">New PIN (4–8 digits)</Label>
                  <Input
                    id="settings-new-pin"
                    data-testid="settings-new-pin-input"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pinForm.new_pin}
                    onChange={(event) => setPinForm({ ...pinForm, new_pin: event.target.value.replace(/\D/g, "") })}
                    className="mt-1.5 font-mono tracking-[0.3em]"
                    placeholder="••••"
                  />
                </div>
              </div>
              <Button
                variant="outline"
                data-testid="settings-pin-submit-button"
                disabled={changePin.isPending || pinForm.current_pin.length < 4 || pinForm.new_pin.length < 4}
                onClick={() => changePin.mutate()}
                className="mt-4"
              >
                <KeyRound className="mr-2 h-4 w-4" />
                {changePin.isPending ? "Updating…" : "Update Founder PIN"}
              </Button>
            </Panel>
          </div>

          <div className="space-y-4">
            <Panel>
              <PanelHead title="Company identity" subtitle="Read-only company record" />
              <div className="mb-3 flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-600 text-white">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-heading text-base font-extrabold text-slate-900">{data.company_name}</p>
                  <p className="text-xs text-muted-foreground">AI-powered software &amp; technology company</p>
                </div>
              </div>
              <KeyValue label="Founder" value={<span className="flex items-center gap-1.5"><UserRound className="h-3.5 w-3.5 text-slate-400" />{data.founder_name}</span>} />
              <KeyValue label="CEO" value={data.ceo_name} />
              <KeyValue label="Business model" value="B2B + B2C + SaaS" />
              <KeyValue label="Operating model" value="1 human + 14 AI agents" />
              <KeyValue label="Departments" value="15 operating units" />
              <KeyValue label="Tagline" value={data.tagline} />
              <KeyValue label="Philosophy" value={data.philosophy} />
              <KeyValue label="Last updated" value={formatDateTime(data.updated_at)} />
            </Panel>

            <Panel>
              <PanelHead
                title="System status"
                subtitle="What is live right now"
                action={
                  <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    <span className="h-2 w-2 animate-dot rounded-full bg-emerald-500" />
                    online
                  </span>
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Cpu, title: "Emergent LLM", body: `${data.llm_provider} / ${data.llm_model}` },
                  { icon: Activity, title: "Streaming", body: "Server-sent events" },
                  { icon: ShieldCheck, title: "Sessions", body: "httpOnly cookie, 14-day TTL" },
                  { icon: Building2, title: "Database", body: "MongoDB, indexed per query" },
                ].map((item) => (
                  <div key={item.title} className="rounded-lg border border-border bg-slate-50/70 p-3.5">
                    <item.icon className="h-4 w-4 text-indigo-600" />
                    <p className="mt-2 text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="font-mono text-[11px] text-muted-foreground">{item.body}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <Panel className="xl:col-span-2">
            <PanelHead
              title="Audit trail"
              subtitle="Every action taken across the company system"
              action={<span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-600">{activity.data?.length ?? 0} entries</span>}
            />
            {activity.isPending ? (
              <LoadingRows label="Loading the audit trail" />
            ) : (activity.data ?? []).length === 0 ? (
              <EmptyState title="No activity recorded yet" description="Delegate a task or dispatch an objective to start the trail." />
            ) : (
              <div className="overflow-x-auto">
                <Table data-testid="settings-activity-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Actor</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Detail</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead>When</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(activity.data ?? []).map((entry) => (
                      <TableRow key={entry.id} data-testid={`activity-row-${entry.id}`}>
                        <TableCell className="text-sm font-medium text-slate-900">{entry.actor}</TableCell>
                        <TableCell className="text-sm text-slate-800">{entry.action}</TableCell>
                        <TableCell className="max-w-[380px] truncate text-xs text-muted-foreground">{entry.detail || "—"}</TableCell>
                        <TableCell>
                          <span className="flex items-center gap-2">
                            <span className={`h-2 w-2 rounded-full ${ACTIVITY_DOT[entry.kind] ?? ACTIVITY_DOT.info}`} />
                            <StatusBadge value={entry.kind === "success" ? "approved" : entry.kind === "warning" ? "pending" : entry.kind === "error" ? "rejected" : "active"} />
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(entry.created_at)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
