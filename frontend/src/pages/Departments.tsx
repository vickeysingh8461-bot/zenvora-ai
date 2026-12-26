import { useQuery } from "@tanstack/react-query";
import { Building2, IndianRupee, UserCheck, Users } from "lucide-react";

import { EmptyState, LoadingRows, Meter, PageHeader, Panel, StatCard, StatusBadge } from "@/components/kit";
import { apiGet } from "@/lib/api";
import { inr } from "@/lib/format";
import type { Department } from "@/lib/types";

export default function Departments() {
  const departments = useQuery({
    queryKey: ["departments"],
    queryFn: () => apiGet<Department[]>("/departments"),
    retry: false,
  });

  const data = departments.isError ? undefined : departments.data;
  const totalBudget = (data ?? []).reduce((sum, dept) => sum + dept.budget_inr, 0);
  const totalSpent = (data ?? []).reduce((sum, dept) => sum + dept.spent_inr, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Operating units"
        title="15 departments"
        description="The company's organisational map. Each department is led by an AI agent and carries its own budget allocation out of the ₹1,500 starting capital."
      />

      {departments.isPending ? (
        <LoadingRows label="Loading the department directory" />
      ) : !data ? (
        <EmptyState title="Department directory unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard testId="departments-total" label="Departments" value={String(data.length)} sub="Operating units" icon={Building2} tone="violet" />
            <StatCard testId="departments-budget" label="Budget allocated" value={inr(totalBudget)} sub="Across the company" icon={IndianRupee} tone="info" delay={0.04} />
            <StatCard testId="departments-spent" label="Budget consumed" value={inr(totalSpent)} sub={`${totalBudget ? Math.round((totalSpent / totalBudget) * 100) : 0}% of allocation`} icon={Users} tone="warning" delay={0.08} />
            <StatCard testId="departments-leads" label="Agent leads" value={String(new Set(data.map((d) => d.lead_agent_name)).size)} sub="Distinct lead agents" icon={UserCheck} tone="success" delay={0.12} />
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.map((dept, index) => (
              <Panel key={dept.id} className="animate-rise transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md" >
                <div style={{ animationDelay: `${Math.min(index * 30, 300)}ms` }}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-heading text-base font-bold text-slate-900">{dept.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <UserCheck className="h-3.5 w-3.5" />
                        Led by {dept.lead_agent_name}
                      </p>
                    </div>
                    <StatusBadge value={dept.status} />
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{dept.focus}</p>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span className="font-semibold uppercase tracking-wider">Budget</span>
                      <span className="font-mono tabular-nums">
                        {inr(dept.spent_inr)} / {inr(dept.budget_inr)}
                      </span>
                    </div>
                    <Meter
                      value={dept.spent_inr}
                      max={dept.budget_inr || 1}
                      tone={dept.budget_inr === 0 ? "neutral" : dept.spent_inr / dept.budget_inr > 0.9 ? "warning" : "info"}
                    />
                  </div>
                </div>
              </Panel>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
