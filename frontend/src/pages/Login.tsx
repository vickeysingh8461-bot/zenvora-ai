import { useMutation } from "@tanstack/react-query";
import { ArrowRight, Delete, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ApiError, apiPost } from "@/lib/api";
import { beginSession, useSession } from "@/lib/session";
import type { AuthState } from "@/lib/types";
import { cn } from "@/lib/utils";

const ARCHITECTURE = ["Founder", "AI CEO", "AI Manager", "14 Department Agents", "Final Reports"];

const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

export default function Login() {
  const navigate = useNavigate();
  const session = useSession();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const login = useMutation({
    mutationFn: (value: string) => apiPost<AuthState>("/auth/login", { pin: value }),
    onSuccess: () => {
      beginSession();
      toast.success("Welcome back, Founder", { description: "Founder PIN access granted." });
      navigate("/", { replace: true });
    },
    onError: (err) => {
      const message = err instanceof ApiError && err.status === 401 ? "Galat PIN — that PIN is not correct." : "Could not reach the company server.";
      setError(message);
      setPin("");
    },
  });

  if (session.data?.authenticated) return <Navigate to="/" replace />;

  const append = (digit: string) => {
    setError("");
    setPin((prev) => (prev.length >= 4 ? prev : prev + digit));
  };

  const submit = () => {
    if (pin.length < 4) {
      setError("Enter the 4-digit Founder PIN.");
      return;
    }
    login.mutate(pin);
  };

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-sidebar px-12 py-14 lg:flex lg:flex-col lg:justify-between">
        <div className="zen-grid-bg pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-600 text-white shadow-xl shadow-indigo-900/40">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <p className="font-heading text-lg font-extrabold tracking-[0.16em] text-white">ZENVORA AI</p>
              <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">AI-powered software company</p>
            </div>
          </div>

          <h1 className="mt-12 max-w-lg font-heading text-[42px] font-extrabold leading-[1.05] text-white">
            Intelligence That
            <br />
            Builds The Future.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-slate-300">
            One human. Fourteen AI agents. Fifteen departments. The Founder sets the objective, the AI CEO
            dispatches the work, and every rupee of spend waits at the approval gate.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-2">
            {ARCHITECTURE.map((step, index) => (
              <span key={step} className="flex items-center gap-2">
                <span className="rounded-full border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-slate-200">
                  {step}
                </span>
                {index < ARCHITECTURE.length - 1 ? <ArrowRight className="h-3.5 w-3.5 text-slate-600" /> : null}
              </span>
            ))}
          </div>
        </div>

        <div className="relative grid max-w-md grid-cols-3 gap-3">
          {[
            ["14", "AI agents"],
            ["15", "Departments"],
            ["1", "Human employee"],
          ].map(([value, label]) => (
            <div key={label} className="rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3">
              <p className="font-heading text-2xl font-extrabold text-sky-300">{value}</p>
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-400">{label}</p>
            </div>
          ))}
        </div>
      </aside>

      <main className="flex items-center justify-center bg-background px-5 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-600 text-white">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <p className="mt-3 font-heading text-lg font-extrabold tracking-[0.16em] text-slate-900">ZENVORA AI</p>
            <p className="text-xs text-muted-foreground">Human Vision. Artificial Intelligence. Unlimited Possibilities.</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-600">Founder gate</p>
            </div>
            <h2 className="mt-2 font-heading text-xl font-extrabold text-slate-900">Enter your PIN</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Only the Founder holds the keys to the company console.
            </p>

            <input
              data-testid="login-pin-input"
              aria-label="Founder PIN"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              value={pin}
              onChange={(event) => {
                setError("");
                setPin(event.target.value.replace(/\D/g, "").slice(0, 4));
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") submit();
              }}
              placeholder="••••"
              className="mt-5 w-full rounded-xl border border-input bg-white px-4 py-3 text-center font-mono text-2xl tracking-[0.7em] text-slate-900 placeholder:text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            />

            {error ? (
              <p data-testid="login-error-message" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 ring-1 ring-inset ring-rose-200">
                {error}
              </p>
            ) : null}

            <div className="mt-5 grid grid-cols-3 gap-2">
              {KEYPAD.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  data-testid={`login-keypad-${digit}`}
                  onClick={() => append(digit)}
                  className="rounded-xl border border-border bg-slate-50 py-3 font-heading text-lg font-bold text-slate-800 transition-transform duration-150 ease-out hover:-translate-y-px hover:border-slate-300 hover:bg-white active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                data-testid="login-keypad-clear"
                onClick={() => {
                  setError("");
                  setPin("");
                }}
                className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-border bg-slate-50 py-3 text-sm font-semibold text-slate-600 transition-colors duration-150 hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                <Delete className="h-4 w-4" />
                Clear
              </button>
              <button
                type="button"
                data-testid="login-keypad-0"
                onClick={() => append("0")}
                className="rounded-xl border border-border bg-slate-50 py-3 font-heading text-lg font-bold text-slate-800 transition-transform duration-150 ease-out hover:-translate-y-px hover:border-slate-300 hover:bg-white active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
              >
                0
              </button>
            </div>

            <Button
              data-testid="login-submit-button"
              onClick={submit}
              disabled={login.isPending}
              className="mt-5 w-full bg-indigo-600 py-5 font-heading text-sm font-bold uppercase tracking-[0.1em] hover:bg-indigo-700"
            >
              {login.isPending ? "Verifying PIN…" : "Enter the console"}
            </Button>

            <p
              data-testid="login-demo-hint"
              className={cn(
                "mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground",
              )}
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              Demo access · Founder PIN <span className="font-mono font-bold text-slate-700">1234</span>
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Founder Vickey Singh · CEO Shipla Singh · B2B + B2C + SaaS
          </p>
        </div>
      </main>
    </div>
  );
}
