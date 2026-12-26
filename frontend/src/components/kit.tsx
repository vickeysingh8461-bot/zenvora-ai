// The console's shared building blocks: status chips, KPI cards, panels, meters.
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "danger" | "info" | "violet" | "sky" | "neutral";

const TONE_CLASS: Record<Tone, string> = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  danger: "bg-rose-50 text-rose-700 ring-rose-200",
  info: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
};

const STATUS_TONE: Record<string, Tone> = {
  active: "success",
  completed: "success",
  approved: "success",
  final: "success",
  operational: "success",
  online: "success",
  live: "success",
  pending: "warning",
  planning: "warning",
  standby: "neutral",
  review: "violet",
  in_progress: "info",
  working: "info",
  dispatched: "info",
  rejected: "danger",
  churned: "danger",
  on_hold: "danger",
  error: "danger",
  lead: "sky",
  idle: "neutral",
  not_required: "neutral",
};

export function toneFor(value: string): Tone {
  return STATUS_TONE[value?.toLowerCase()] ?? "neutral";
}

export function StatusBadge({ value, className }: { value: string; className?: string }) {
  const label = value === "not_required" ? "no approval" : value.replace(/_/g, " ");
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] ring-1 ring-inset",
        TONE_CLASS[toneFor(value)],
        className,
      )}
    >
      {label}
    </span>
  );
}

const PRIORITY_TONE: Record<string, string> = {
  critical: "bg-rose-600 text-white",
  high: "bg-amber-500 text-white",
  medium: "bg-indigo-500 text-white",
  low: "bg-slate-300 text-slate-800",
};

export function PriorityChip({ value }: { value: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em]",
        PRIORITY_TONE[value] ?? PRIORITY_TONE.low,
      )}
    >
      {value}
    </span>
  );
}

export function Panel({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
        padded && "p-5",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PanelHead({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        <h3 className="font-heading text-base font-bold text-slate-900">{title}</h3>
        {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-600">{eyebrow}</p>
        <h1 className="mt-1 font-heading text-2xl font-extrabold text-slate-900 md:text-3xl">{title}</h1>
        {description ? <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = "info",
  testId,
  delay = 0,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: LucideIcon;
  tone?: Tone;
  testId: string;
  delay?: number;
}) {
  return (
    <motion.div
      data-testid={testId}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className="group rounded-xl border border-border bg-card p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        <span className={cn("rounded-lg p-1.5 ring-1 ring-inset", TONE_CLASS[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 font-heading text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
      {sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
    </motion.div>
  );
}

export function Meter({ value, max = 100, tone = "info" }: { value: number; max?: number; tone?: Tone }) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const bar: Record<Tone, string> = {
    success: "bg-emerald-500",
    warning: "bg-amber-500",
    danger: "bg-rose-500",
    info: "bg-indigo-500",
    violet: "bg-violet-500",
    sky: "bg-sky-500",
    neutral: "bg-slate-400",
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div
        className={cn("h-full rounded-full transition-[width] duration-500 ease-out", bar[tone])}
        style={{ width: `${ratio * 100}%` }}
      />
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-slate-50/60 px-5 py-9 text-center">
      <p className="font-heading text-sm font-bold text-slate-700">{title}</p>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
    </div>
  );
}

export function LoadingRows({ label = "Loading company data" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
      <span className="h-2 w-2 animate-dot rounded-full bg-indigo-500" />
      {label}…
    </div>
  );
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-border py-2 last:border-0">
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium text-slate-900">{value}</span>
    </div>
  );
}
