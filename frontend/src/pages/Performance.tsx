import { useQuery } from "@tanstack/react-query";
import { Activity, BarChart3, Gauge, ListChecks, Trophy } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { EmptyState, LoadingRows, Meter, PageHeader, Panel, PanelHead, StatCard, StatusBadge } from "@/components/kit";
import { apiGet } from "@/lib/api";
import type { PerformanceSummary } from "@/lib/types";

const STATUS_COLORS = ["#94A3B8", "#4338CA", "#7C3AED", "#0284C7", "#059669"];

export default function Performance() {
  const performance = useQuery({
    queryKey: ["performance"],
    queryFn: () => apiGet<PerformanceSummary>("/performance/summary"),
    retry: false,
  });

  const data = performance.isError ? undefined : performance.data;

  const leaderboardData = (data?.leaderboard ?? [])
    .slice(0, 10)
    .map((agent) => ({ name: agent.name.replace("AI ", ""), score: agent.performance_score }));

  return (
    <div>
      <PageHeader
        eyebrow="Agent analytics"
        title="Performance observatory"
        description="How the fleet is actually doing: completion rate, task velocity and a department-by-department efficiency leaderboard."
      />

      {performance.isPending ? (
        <LoadingRows label="Crunching agent performance" />
      ) : !data ? (
        <EmptyState title="Analytics unavailable" description="The console is up — the company database did not answer this time." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard testId="performance-avg-score" label="Avg performance" value={data.avg_score.toFixed(1)} sub="Across all 14 agents" icon={Gauge} tone="info" />
            <StatCard testId="performance-completion-rate" label="Completion rate" value={`${data.completion_rate.toFixed(1)}%`} sub={`${data.tasks_completed} of ${data.tasks_total} tasks`} icon={Activity} tone="success" delay={0.04} />
            <StatCard testId="performance-tasks" label="Tasks tracked" value={String(data.tasks_total)} sub="All time" icon={ListChecks} tone="violet" delay={0.08} />
            <StatCard testId="performance-top-agent" label="Top agent" value={(data.leaderboard[0]?.name ?? "—").replace("AI ", "")} sub={data.leaderboard[0] ? `${data.leaderboard[0].performance_score.toFixed(1)} score` : undefined} icon={Trophy} tone="warning" delay={0.12} />
          </div>

          <div className="mt-6 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <Panel>
              <PanelHead title="Agent leaderboard" subtitle="Performance score by role" />
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leaderboardData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11, fill: "#334155" }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: number) => [`${value.toFixed(1)} / 100`, "Score"]} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Bar dataKey="score" fill="#4338CA" radius={[0, 4, 4, 0]} maxBarSize={16} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel>
              <PanelHead title="Department load" subtitle="Tasks handled per department" />
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.tasks_by_department} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 9, fill: "#64748B" }} axisLine={false} tickLine={false} interval={0} angle={-32} textAnchor="end" height={78} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip formatter={(value: number) => [`${value} tasks`, "Load"]} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Bar dataKey="value" fill="#0284C7" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
            <Panel>
              <PanelHead title="Task velocity" subtitle="Completed tasks per month" />
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.velocity_series} margin={{ top: 4, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip formatter={(value: number) => [`${value} completed`, "Velocity"]} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Line type="monotone" dataKey="value" stroke="#4338CA" strokeWidth={2.5} dot={{ r: 3, fill: "#4338CA" }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel>
              <PanelHead title="Pipeline distribution" subtitle="Where tasks currently sit" />
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.tasks_by_status} margin={{ top: 4, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64748B" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip formatter={(value: number) => [`${value} tasks`, "Count"]} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={44}>
                      {data.tasks_by_status.map((entry, index) => (
                        <Cell key={entry.label} fill={STATUS_COLORS[index % STATUS_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <Panel className="mt-4">
            <PanelHead title="Full roster ranking" subtitle="Every agent with its delivery record" />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    <th className="py-2 pr-3 font-semibold">Agent</th>
                    <th className="py-2 pr-3 font-semibold">Department</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 pr-3 font-semibold">Tasks</th>
                    <th className="py-2 font-semibold">Performance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.leaderboard.map((agent, index) => (
                    <tr key={agent.id} data-testid={`leaderboard-row-${agent.key}`} className="border-b border-dashed border-border last:border-0">
                      <td className="py-3 pr-3 font-mono text-xs text-slate-500">{index + 1}</td>
                      <td className="py-3 pr-3">
                        <span className="flex items-center gap-2">
                          <BarChart3 className="h-3.5 w-3.5" style={{ color: agent.color }} />
                          <span className="font-medium text-slate-900">{agent.name}</span>
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-xs text-slate-600">{agent.department}</td>
                      <td className="py-3 pr-3">
                        <StatusBadge value={agent.status} />
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs text-slate-700">{agent.tasks_completed}</td>
                      <td className="w-[190px] py-3">
                        <div className="flex items-center gap-3">
                          <Meter value={agent.performance_score} tone={index === 0 ? "success" : "info"} />
                          <span className="font-mono text-xs font-semibold text-slate-800">{agent.performance_score.toFixed(1)}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
