import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IndianRupee, Plus, Star, Users, UserRoundCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState, LoadingRows, PageHeader, StatCard, StatusBadge } from "@/components/kit";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { formatDate, inr, inrCompact } from "@/lib/format";
import type { Customer } from "@/lib/types";

const PLANS = ["Basic", "Professional", "Business", "Enterprise"];
const PLAN_PRICE: Record<string, number> = { Basic: 499, Professional: 1499, Business: 4999, Enterprise: 15000 };
const STATUSES = ["lead", "active", "churned"];

const emptyDraft = {
  name: "",
  company: "",
  kind: "B2B",
  plan: "Professional",
  city: "",
  contact_email: "",
  notes: "",
};

export default function Customers() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [statusFilter, setStatusFilter] = useState("all");

  const customers = useQuery({
    queryKey: ["customers"],
    queryFn: () => apiGet<Customer[]>("/customers"),
    retry: false,
  });

  const createCustomer = useMutation({
    mutationFn: () =>
      apiPost<Customer>("/customers", {
        ...draft,
        mrr_inr: draft.plan === "Enterprise" ? 0 : PLAN_PRICE[draft.plan] ?? 0,
        status: "lead",
      }),
    onSuccess: (customer) => {
      toast.success(`${customer.name} added to the CRM`, { description: "AI Sales Agent will follow up." });
      setDialogOpen(false);
      setDraft(emptyDraft);
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: () => toast.error("Could not add the customer"),
  });

  const updateCustomer = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      apiPatch<Customer>(`/customers/${id}`, patch),
    onSuccess: (customer) => {
      toast.success(`${customer.name} updated`, { description: "Record saved to the CRM." });
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
      void queryClient.invalidateQueries({ queryKey: ["finance"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["activity"] });
    },
    onError: () => toast.error("Could not update the customer"),
  });

  const data = customers.isError ? undefined : customers.data;

  const rows = useMemo(
    () => (data ?? []).filter((customer) => statusFilter === "all" || customer.status === statusFilter),
    [data, statusFilter],
  );

  const mrr = (data ?? []).filter((c) => c.status === "active").reduce((sum, c) => sum + c.mrr_inr, 0);
  const active = (data ?? []).filter((c) => c.status === "active").length;
  const rated = (data ?? []).filter((c) => c.satisfaction > 0);
  const avgSatisfaction = rated.length ? rated.reduce((sum, c) => sum + c.satisfaction, 0) / rated.length : 0;

  return (
    <div>
      <PageHeader
        eyebrow="Customers & CRM"
        title="B2B + B2C accounts"
        description="Every account the AI Sales and Customer Support agents look after, with its subscription tier, monthly value and satisfaction score."
        actions={
          <Button data-testid="customer-create-open-button" onClick={() => setDialogOpen(true)} className="bg-indigo-600 hover:bg-indigo-700">
            <Plus className="mr-2 h-4 w-4" />
            Add customer
          </Button>
        }
      />

      {customers.isPending ? (
        <LoadingRows label="Loading the CRM" />
      ) : !data ? (
        <EmptyState title="CRM unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard testId="customers-total" label="Accounts" value={String(data.length)} sub="B2B and B2C" icon={Users} tone="info" />
            <StatCard testId="customers-active" label="Active subscribers" value={String(active)} sub="Paying accounts" icon={UserRoundCheck} tone="success" delay={0.04} />
            <StatCard testId="customers-mrr" label="Monthly recurring" value={inrCompact(mrr)} sub="From active plans" icon={IndianRupee} tone="violet" delay={0.08} />
            <StatCard testId="customers-csat" label="Satisfaction" value={`${avgSatisfaction.toFixed(1)}/5`} sub={`${rated.length} rated accounts`} icon={Star} tone="warning" delay={0.12} />
          </div>

          <div className="mt-5 flex items-center gap-3 rounded-xl border border-border bg-card p-4">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</span>
            <Select value={statusFilter} onValueChange={(value: string) => setStatusFilter(value)}>
              <SelectTrigger data-testid="customers-status-filter" className="w-[170px]">
                <SelectValue>{(value) => (value === "all" ? "All accounts" : String(value))}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All accounts</SelectItem>
                {STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="ml-auto text-xs text-muted-foreground">{rows.length} shown</span>
          </div>

          <div className="mt-4 rounded-xl border border-border bg-card p-1">
            {rows.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No accounts match that filter" />
              </div>
            ) : (
              <Table data-testid="customers-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Account</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead className="text-right">MRR</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>CSAT</TableHead>
                    <TableHead>Since</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((customer) => (
                    <TableRow key={customer.id} data-testid={`customer-row-${customer.id}`}>
                      <TableCell>
                        <p className="font-medium text-slate-900">{customer.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {customer.company || "Individual"} {customer.city ? `· ${customer.city}` : ""}
                        </p>
                      </TableCell>
                      <TableCell>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{customer.kind}</span>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={customer.plan}
                          onValueChange={(value: string) =>
                            updateCustomer.mutate({
                              id: customer.id,
                              patch: { plan: value, mrr_inr: value === "Enterprise" ? customer.mrr_inr : PLAN_PRICE[value] ?? 0 },
                            })
                          }
                        >
                          <SelectTrigger data-testid={`customer-plan-${customer.id}`} size="sm" className="w-[150px]">
                            <SelectValue>{(value) => String(value)}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {PLANS.map((plan) => (
                              <SelectItem key={plan} value={plan}>
                                {plan}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-slate-800">
                        {customer.mrr_inr > 0 ? inr(customer.mrr_inr) : "Custom"}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={customer.status}
                          onValueChange={(value: string) => updateCustomer.mutate({ id: customer.id, patch: { status: value } })}
                        >
                          <SelectTrigger data-testid={`customer-status-${customer.id}`} size="sm" className="w-[140px]">
                            <SelectValue>
                              {(value) => (
                                <span className="flex items-center gap-2">
                                  <StatusBadge value={String(value)} />
                                </span>
                              )}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((status) => (
                              <SelectItem key={status} value={status}>
                                {status}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-700">
                        {customer.satisfaction > 0 ? `${customer.satisfaction.toFixed(1)}` : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">{formatDate(customer.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg" data-testid="customer-create-dialog">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg font-extrabold">Add a customer</DialogTitle>
            <DialogDescription>
              New accounts enter the CRM as leads. The AI Sales Agent picks them up for qualification.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="customer-name">Contact name</Label>
              <Input
                id="customer-name"
                data-testid="customer-name-input"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                className="mt-1.5"
                placeholder="Rohit Mehra"
              />
            </div>
            <div>
              <Label htmlFor="customer-company">Company</Label>
              <Input
                id="customer-company"
                data-testid="customer-company-input"
                value={draft.company}
                onChange={(event) => setDraft({ ...draft, company: event.target.value })}
                className="mt-1.5"
                placeholder="Nimbus Retail"
              />
            </div>
            <div>
              <Label htmlFor="customer-email">Contact email</Label>
              <Input
                id="customer-email"
                data-testid="customer-email-input"
                value={draft.contact_email}
                onChange={(event) => setDraft({ ...draft, contact_email: event.target.value })}
                className="mt-1.5"
                placeholder="rohit@nimbusretail.in"
              />
            </div>
            <div>
              <Label htmlFor="customer-city">City</Label>
              <Input
                id="customer-city"
                data-testid="customer-city-input"
                value={draft.city}
                onChange={(event) => setDraft({ ...draft, city: event.target.value })}
                className="mt-1.5"
                placeholder="Mumbai"
              />
            </div>
            <div>
              <Label>Business type</Label>
              <Select value={draft.kind} onValueChange={(value: string) => setDraft({ ...draft, kind: value })}>
                <SelectTrigger data-testid="customer-kind-select" className="mt-1.5 w-full">
                  <SelectValue>{(value) => String(value)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="B2B">B2B</SelectItem>
                  <SelectItem value="B2C">B2C</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Plan</Label>
              <Select value={draft.plan} onValueChange={(value: string) => setDraft({ ...draft, plan: value })}>
                <SelectTrigger data-testid="customer-plan-select" className="mt-1.5 w-full">
                  <SelectValue>{(value) => `${String(value)} · ₹${PLAN_PRICE[String(value)] ?? 0}/mo`}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PLANS.map((plan) => (
                    <SelectItem key={plan} value={plan}>
                      {plan} · ₹{PLAN_PRICE[plan]}/mo
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="customer-notes">Notes</Label>
              <Textarea
                id="customer-notes"
                data-testid="customer-notes-input"
                value={draft.notes}
                onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
                className="mt-1.5"
                rows={2}
                placeholder="What did they ask for?"
              />
            </div>
          </div>

          <DialogFooter className="mt-5">
            <Button variant="outline" data-testid="customer-create-cancel-button" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              data-testid="customer-create-submit-button"
              disabled={createCustomer.isPending || draft.name.trim().length < 2}
              onClick={() => createCustomer.mutate()}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {createCustomer.isPending ? "Saving…" : "Add to CRM"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
