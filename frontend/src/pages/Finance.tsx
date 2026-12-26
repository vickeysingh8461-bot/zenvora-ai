import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeIndianRupee, CheckCircle2, Plus, ShieldAlert, TrendingDown, TrendingUp, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, LoadingRows, Meter, PageHeader, Panel, PanelHead, StatCard, StatusBadge } from "@/components/kit";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { formatDateTime, inr, inrCompact } from "@/lib/format";
import type { FinanceSummary, Transaction } from "@/lib/types";

const PIE_COLORS = ["#4338CA", "#0284C7", "#059669", "#D97706", "#DB2777", "#7C3AED", "#0D9488"];

const emptyDraft = {
  kind: "expense",
  label: "",
  amount_inr: "",
  category: "",
  requested_by: "AI Finance Agent",
  note: "",
};

export default function Finance() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState("all");
  const [draft, setDraft] = useState(emptyDraft);

  const summary = useQuery({
    queryKey: ["finance", "summary"],
    queryFn: () => apiGet<FinanceSummary>("/finance/summary"),
    retry: false,
  });

  const ledger = useQuery({
    queryKey: ["finance", "transactions"],
    queryFn: () => apiGet<Transaction[]>("/finance/transactions"),
    retry: false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["finance"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["activity"] });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };

  const decide = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiPatch<Transaction>(`/finance/transactions/${id}`, { approval_status: status }),
    onSuccess: (_tx, variables) => {
      toast.success(variables.status === "approved" ? "Spend approved" : "Spend rejected", {
        description: variables.status === "approved" ? "The agent may now proceed." : "The agent has been told to stop.",
      });
      invalidate();
    },
    onError: () => toast.error("Could not record the decision"),
  });

  const createTransaction = useMutation({
    mutationFn: () =>
      apiPost<Transaction>("/finance/transactions", {
        ...draft,
        amount_inr: Number(draft.amount_inr) || 0,
      }),
    onSuccess: (tx) => {
      toast.success("Transaction recorded", {
        description: tx.approval_status === "pending" ? "Spend is parked at the Founder gate." : "Revenue booked.",
      });
      setDialogOpen(false);
      setDraft(emptyDraft);
      invalidate();
    },
    onError: () => toast.error("Could not record the transaction"),
  });

  const data = summary.isError ? undefined : summary.data;
  const rows = useMemo(() => {
    const all = ledger.isError ? [] : ledger.data ?? [];
    if (ledgerFilter === "all") return all;
    return all.filter((tx) => tx.kind === ledgerFilter);
  }, [ledger.data, ledger.isError, ledgerFilter]);

  return (
    <div>
      <PageHeader
        eyebrow="Finance & approvals"
        title="The Founder gate"
        description="Every rupee in and out of ZENVORA AI. No AI agent can spend money or take a major external action without your approval — that rule lives on this screen."
        actions={
          <Button data-testid="finance-create-open-button" onClick={() => setDialogOpen(true)} className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="mr-2 h-4 w-4" />
            Record transaction
          </Button>
        }
      />

      {summary.isPending ? (
        <LoadingRows label="Loading the ledger" />
      ) : !data ? (
        <EmptyState title="Ledger unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard testId="finance-revenue" label="Revenue booked" value={inrCompact(data.revenue_inr)} sub="Founder-approved" icon={TrendingUp} tone="success" />
            <StatCard testId="finance-expenses" label="Approved spend" value={inrCompact(data.expenses_inr)} sub={`${data.budget_used_inr.toFixed(0)} of ${data.budget_total_inr.toFixed(0)} budget`} icon={TrendingDown} tone="warning" delay={0.04} />
            <StatCard testId="finance-net" label="Net position" value={inrCompact(data.net_inr)} sub="Revenue minus spend" icon={BadgeIndianRupee} tone="info" delay={0.08} />
            <StatCard testId="finance-pending" label="Awaiting gate" value={String(data.pending_approvals)} sub="Blocked until you decide" icon={ShieldAlert} tone="danger" delay={0.12} />
          </div>

          <Panel className="mt-6 border-amber-200 bg-amber-50/50">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-800">
                  <ShieldAlert className="h-4 w-4" />
                  Human approval required
                </p>
                <p className="mt-1 max-w-2xl text-sm text-amber-900">
                  {data.pending.length > 0
                    ? `${data.pending.length} expense${data.pending.length === 1 ? "" : "s"} worth ${inr(data.pending.reduce((sum, tx) => sum + tx.amount_inr, 0))} cannot proceed until you decide.`
                    : "No expense is waiting for you. Every spend on the books has been decided."}
                </p>
              </div>
              <div className="w-full max-w-sm">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-amber-900">
                  <span className="uppercase tracking-wider">Monthly budget</span>
                  <span className="font-mono tabular-nums">
                    {inr(data.budget_used_inr)} / {inr(data.budget_total_inr)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-amber-100">
                  <div
                    className="h-full rounded-full bg-amber-500 transition-[width] duration-500 ease-out"
                    style={{ width: `${data.budget_total_inr ? Math.min(100, (data.budget_used_inr / data.budget_total_inr) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </Panel>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <Panel>
              <PanelHead title="Cash flow" subtitle="Approved revenue vs spend, last six months" />
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthly_series} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} tickFormatter={(value: number) => inrCompact(value)} />
                    <Tooltip formatter={(value: number) => inr(value)} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="revenue" name="Revenue" fill="#4338CA" radius={[4, 4, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="expense" name="Expense" fill="#D97706" radius={[4, 4, 0, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel>
              <PanelHead title="Revenue streams" subtitle="Share of approved revenue" />
              {data.revenue_by_stream.length === 0 ? (
                <EmptyState title="No revenue booked yet" />
              ) : (
                <>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={data.revenue_by_stream} dataKey="value" nameKey="label" innerRadius={46} outerRadius={78} paddingAngle={2}>
                          {data.revenue_by_stream.map((entry, index) => (
                            <Cell key={entry.label} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number) => inr(value)} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {data.revenue_by_stream.map((stream, index) => (
                      <li key={stream.label} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 text-slate-600">
                          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                          {stream.label}
                        </span>
                        <span className="font-mono font-semibold text-slate-800">{inr(stream.value)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Panel>
          </div>

          <Panel className="mt-4">
            <PanelHead title="Approval queue" subtitle="Expenses blocked at the Founder gate" />
            {data.pending.length === 0 ? (
              <EmptyState title="The gate is clear" description="Every proposed expense has been approved or rejected." />
            ) : (
              <div className="overflow-x-auto">
                <Table data-testid="finance-approval-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Request</TableHead>
                      <TableHead>Requested by</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Decision</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.pending.map((tx) => (
                      <TableRow key={tx.id} data-testid={`finance-approval-${tx.id}`}>
                        <TableCell>
                          <p className="font-medium text-slate-900">{tx.label}</p>
                          <p className="text-xs text-muted-foreground">{formatDateTime(tx.created_at)}</p>
                        </TableCell>
                        <TableCell className="text-sm text-slate-700">{tx.requested_by}</TableCell>
                        <TableCell className="text-xs text-slate-600">{tx.category || "—"}</TableCell>
                        <TableCell className="text-right font-mono text-sm font-bold text-amber-700">{inr(tx.amount_inr)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              size="xs"
                              data-testid={`finance-approve-${tx.id}`}
                              disabled={decide.isPending}
                              onClick={() => decide.mutate({ id: tx.id, status: "approved" })}
                              className="bg-emerald-600 hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                              Approve
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              data-testid={`finance-reject-${tx.id}`}
                              disabled={decide.isPending}
                              onClick={() => decide.mutate({ id: tx.id, status: "rejected" })}
                            >
                              <XCircle className="mr-1 h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Panel>

          <Panel className="mt-4">
            <PanelHead title="Subscription plans" subtitle="Proposed pricing — not yet market-validated" />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {data.plans.map((plan) => (
                <div key={plan.tier} className="rounded-xl border border-border bg-slate-50/60 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-600">{plan.tier}</p>
                  <p className="mt-1.5 font-heading text-2xl font-extrabold text-slate-900">
                    {plan.interval === "custom" ? "Custom" : inr(plan.price_inr)}
                    {plan.interval === "monthly" ? <span className="text-sm font-medium text-muted-foreground">/mo</span> : null}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{plan.description}</p>
                  <p className="mt-3 font-mono text-xs font-semibold text-slate-700">{plan.subscribers} active subscribers</p>
                  <div className="mt-2">
                    <Meter value={plan.subscribers} max={6} tone="info" />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="mt-4">
            <PanelHead
              title="Ledger"
              subtitle="Every recorded transaction"
              action={
                <Select value={ledgerFilter} onValueChange={(value: string) => setLedgerFilter(value)}>
                  <SelectTrigger data-testid="finance-ledger-filter" size="sm" className="w-[150px]">
                    <SelectValue>{(value) => (value === "all" ? "All entries" : String(value))}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All entries</SelectItem>
                    <SelectItem value="revenue">Revenue</SelectItem>
                    <SelectItem value="expense">Expense</SelectItem>
                  </SelectContent>
                </Select>
              }
            />
            {rows.length === 0 ? (
              <EmptyState title="No ledger entries" description="Record a transaction or approve the pending queue." />
            ) : (
              <div className="overflow-x-auto">
                <Table data-testid="finance-ledger-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Entry</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Recorded</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((tx) => (
                      <TableRow key={tx.id}>
                        <TableCell>
                          <p className="font-medium text-slate-900">{tx.label}</p>
                          <p className="text-xs text-muted-foreground">{tx.requested_by}</p>
                        </TableCell>
                        <TableCell>
                          <span className={tx.kind === "revenue" ? "text-sm font-semibold text-emerald-700" : "text-sm font-semibold text-amber-700"}>
                            {tx.kind}
                          </span>
                        </TableCell>
                        <TableCell className="text-xs text-slate-600">{tx.category || "—"}</TableCell>
                        <TableCell>
                          <StatusBadge value={tx.approval_status} />
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">{formatDateTime(tx.created_at)}</TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-slate-800">{inr(tx.amount_inr)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Panel>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg" data-testid="finance-create-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-extrabold">Record a transaction</DialogTitle>
            <DialogDescription>
              Expenses always park at the Founder gate. Revenue is booked immediately against the ledger.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Type</Label>
              <Select value={draft.kind} onValueChange={(value: string) => setDraft({ ...draft, kind: value })}>
                <SelectTrigger data-testid="finance-kind-select" className="mt-1.5 w-full">
                  <SelectValue>{(value) => String(value)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">expense</SelectItem>
                  <SelectItem value="revenue">revenue</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="finance-amount">Amount in ₹</Label>
              <Input
                id="finance-amount"
                data-testid="finance-amount-input"
                type="number"
                min={0}
                value={draft.amount_inr}
                onChange={(event) => setDraft({ ...draft, amount_inr: event.target.value })}
                className="mt-1.5"
                placeholder="500"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="finance-label">Description</Label>
              <Input
                id="finance-label"
                data-testid="finance-label-input"
                value={draft.label}
                onChange={(event) => setDraft({ ...draft, label: event.target.value })}
                className="mt-1.5"
                placeholder="Paid ads test — ₹500 experiment budget"
              />
            </div>
            <div>
              <Label htmlFor="finance-category">Category</Label>
              <Input
                id="finance-category"
                data-testid="finance-category-input"
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                className="mt-1.5"
                placeholder="Marketing"
              />
            </div>
            <div>
              <Label htmlFor="finance-requested-by">Requested by</Label>
              <Input
                id="finance-requested-by"
                data-testid="finance-requested-by-input"
                value={draft.requested_by}
                onChange={(event) => setDraft({ ...draft, requested_by: event.target.value })}
                className="mt-1.5"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="finance-note">Justification</Label>
              <Input
                id="finance-note"
                data-testid="finance-note-input"
                value={draft.note}
                onChange={(event) => setDraft({ ...draft, note: event.target.value })}
                className="mt-1.5"
                placeholder="Why does the company need this spend?"
              />
            </div>
          </div>

          <DialogFooter className="mt-5">
            <Button variant="outline" data-testid="finance-create-cancel-button" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              data-testid="finance-create-submit-button"
              disabled={createTransaction.isPending || draft.label.trim().length < 3 || !Number(draft.amount_inr)}
              onClick={() => createTransaction.mutate()}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {createTransaction.isPending ? "Recording…" : "Record entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
