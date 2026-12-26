// The console shell: dark executive rail + sticky light header. Founder PIN gate wraps it.
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  BellRing,
  Bot,
  Building2,
  ChevronLeft,
  FolderGit2,
  FileText,
  Cpu,
  IndianRupee,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessagesSquare,
  Settings2,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Navigate, Outlet, useLocation } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { apiGet } from "@/lib/api";
import { cn } from "@/lib/utils";
import { endSession, useSession } from "@/lib/session";
import type { DashboardSummary } from "@/lib/types";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  hint?: string;
  testId: string;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Founder Dashboard", icon: LayoutDashboard, testId: "nav-dashboard" },
  { to: "/ai-ceo", label: "AI CEO Console", icon: Cpu, hint: "Strategic", testId: "nav-ai-ceo" },
  { to: "/agents", label: "AI Employees", icon: Bot, hint: "14", testId: "nav-agents" },
  { to: "/departments", label: "Departments", icon: Building2, hint: "15", testId: "nav-departments" },
  { to: "/tasks", label: "Task Management", icon: ListChecks, testId: "nav-tasks" },
  { to: "/chat", label: "AI Assistant", icon: MessagesSquare, testId: "nav-chat" },
  { to: "/customers", label: "Customers & CRM", icon: Users, testId: "nav-customers" },
  { to: "/projects", label: "Projects & Products", icon: FolderGit2, testId: "nav-projects" },
  { to: "/finance", label: "Finance & Approvals", icon: IndianRupee, hint: "Gate", testId: "nav-finance" },
  { to: "/reports", label: "Final Reports", icon: FileText, testId: "nav-reports" },
  { to: "/performance", label: "Agent Analytics", icon: BarChart3, testId: "nav-performance" },
  { to: "/settings", label: "Company Settings", icon: Settings2, testId: "nav-settings" },
];

function BrandMark({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5 px-1", collapsed && "justify-center")}>
      <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white shadow-lg shadow-indigo-900/40">
        <ShieldCheck className="h-5 w-5" />
        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-dot rounded-full bg-sky-400 ring-2 ring-slate-900" />
      </span>
      {!collapsed ? (
        <span className="min-w-0">
          <span className="block font-heading text-sm font-extrabold tracking-[0.14em] text-white">ZENVORA AI</span>
          <span className="block truncate text-[10px] uppercase tracking-[0.16em] text-slate-400">Intelligence builds the future</span>
        </span>
      ) : null}
    </div>
  );
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto zen-scroll-dark">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === "/"}
          onClick={onNavigate}
          data-testid={item.testId}
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            cn(
              "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ease-out",
              collapsed && "justify-center px-2",
              isActive
                ? "bg-sidebar-accent text-sky-300 ring-1 ring-inset ring-slate-700"
                : "text-slate-300 hover:bg-sidebar-accent/60 hover:text-white",
            )
          }
        >
          <item.icon className="h-[18px] w-[18px] shrink-0" />
          {!collapsed ? (
            <>
              <span className="truncate">{item.label}</span>
              {item.hint ? (
                <span className="ml-auto rounded-full bg-indigo-900 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                  {item.hint}
                </span>
              ) : null}
            </>
          ) : null}
        </NavLink>
      ))}
    </nav>
  );
}

function RailFooter({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={cn("mt-4 rounded-lg bg-slate-900/70 p-3 ring-1 ring-inset ring-slate-800", collapsed && "hidden")}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Operating model</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-300">
        1 human employee · 14 AI agents · 15 departments. No agent spends money without the Founder gate.
      </p>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const session = useSession();
  const summary = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: () => apiGet<DashboardSummary>("/dashboard/summary"),
    retry: false,
    staleTime: 30_000,
  });

  const pending = summary.data?.pending_approvals ?? 0;
  const founder = session.data?.founder_name ?? "Founder";
  const active = NAV_ITEMS.find((item) => (item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to)));

  return (
    <div className="min-h-svh bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col bg-sidebar px-3 py-5 transition-[width] duration-200 ease-out lg:flex",
          collapsed ? "w-[76px]" : "w-[264px]",
        )}
      >
        <BrandMark collapsed={collapsed} />
        <NavList collapsed={collapsed} />
        <RailFooter collapsed={collapsed} />
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          data-testid="sidebar-collapse-toggle"
          className="mt-3 flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-400 transition-colors duration-150 hover:bg-sidebar-accent hover:text-white"
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform duration-200", collapsed && "rotate-180")} />
          {!collapsed ? "Collapse rail" : null}
        </button>
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] border-0 bg-sidebar p-4 text-sidebar-foreground">
          <SheetTitle className="sr-only">ZENVORA AI navigation</SheetTitle>
          <BrandMark collapsed={false} />
          <NavList collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className={cn("transition-[padding] duration-200 ease-out", collapsed ? "lg:pl-[76px]" : "lg:pl-[264px]")}>
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-white/85 px-4 py-3 backdrop-blur-md md:px-6">
          <Button
            variant="outline"
            size="icon-sm"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            data-testid="mobile-nav-open-button"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </Button>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              ZENVORA AI / {active?.label ?? "Console"}
            </p>
            <p className="truncate font-heading text-sm font-bold text-slate-900">
              {active ? active.label : "Founder Dashboard"}
            </p>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 md:flex">
            <span className="h-2 w-2 animate-dot rounded-full bg-emerald-500" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald-700">Emergent LLM online</span>
          </div>

          <div
            data-testid="header-pending-approvals"
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1.5",
              pending > 0 ? "border-amber-200 bg-amber-50" : "border-border bg-slate-50",
            )}
            title="Financial approvals waiting for the Founder"
          >
            <BellRing className={cn("h-3.5 w-3.5", pending > 0 ? "text-amber-600" : "text-slate-400")} />
            <span className={cn("text-[11px] font-bold tabular-nums", pending > 0 ? "text-amber-800" : "text-slate-500")}>
              {pending}
            </span>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  data-testid="founder-menu-button"
                  className="flex items-center gap-2 rounded-full border border-border bg-white py-1 pl-1 pr-3 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50"
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                    VS
                  </span>
                  <span className="hidden text-xs font-semibold text-slate-700 sm:block">{founder}</span>
                </button>
              }
            />
            <DropdownMenuContent align="end" className="w-56">
              {/* base-ui menu labels only work inside a Menu.Group */}
              <DropdownMenuGroup>
                <DropdownMenuLabel>Founder access</DropdownMenuLabel>
                <div className="px-2 pb-2 text-xs text-muted-foreground">{founder} · ZENVORA AI</div>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem data-testid="founder-menu-signout" onClick={() => void endSession()}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6 md:py-8">{children}</main>
      </div>
    </div>
  );
}

/** Route guard: no Founder session, no company data. */
export function ProtectedShell() {
  const session = useSession();
  const location = useLocation();

  if (session.isPending) {
    return (
      <div className="grid min-h-svh place-items-center bg-background">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span className="h-2.5 w-2.5 animate-dot rounded-full bg-indigo-500" />
          Opening the ZENVORA AI console…
        </div>
      </div>
    );
  }

  if (session.isError || !session.data?.authenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
