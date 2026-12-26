# ZENVORA AI — living spec

Agentic AI company console. Founder → AI CEO → 14 AI agents → 15 departments → products → revenue.

## What the app does

A single-founder operations console for a company whose workforce is AI. The Founder holds the
PIN, sets company objectives, watches the 14-agent workforce deliver, and is the only entity that
can authorise spend. The AI CEO console turns a plain-language objective into a delegated,
prioritised task breakdown using the Emergent LLM (Universal key).

Tagline: "Intelligence That Builds The Future."
Philosophy: "Human Vision. Artificial Intelligence. Unlimited Possibilities."
Founder: Vickey Singh · CEO: Shipla Singh · Business model: B2B + B2C + SaaS.

## Auth roles + how login works

One role only: **founder**. No signup, no email — a numeric PIN.

- `POST /api/auth/login {pin}` verifies a PBKDF2 hash (salt + hash live in the `app_settings`
  singleton) and sets an **httpOnly cookie** `zenvora_session`, backed by a `sessions` document
  with a 14-day TTL index. Tokens are never returned in JSON.
- `GET /api/auth/me` → `{authenticated, founder_name, company_name, role}` (always 200).
- `POST /api/auth/logout` deletes the session doc and clears the cookie.
- `POST /api/auth/pin` changes the PIN (current PIN + new 4–8 digit PIN).
- Every other `/api` route is mounted with `dependencies=[Depends(require_founder)]` — an
  unauthenticated call gets **401**.
- Frontend: `useSession()` guards routes through `ProtectedShell` in `components/AppShell.tsx`;
  `/login` is the only public page. Sign-out goes through `endSession()` in `lib/session.ts`
  (clears the react-query cache before redirecting).

Default PIN `1234`. Rotating it in Settings invalidates nothing else — existing sessions survive.

## Data model (Mongo, string uuid4 `id`, aware-UTC datetimes)

| Collection | Purpose |
|---|---|
| `app_settings` | company singleton: name, founder, CEO, tagline, philosophy, llm_provider, llm_model, monthly_budget_inr, pin_salt, pin_hash |
| `sessions` | founder sessions (`token`, `expires_at` with TTL index) |
| `agents` | the 14 AI employees: key, name, designation, department, icon, color, responsibilities, skills, status, tasks_completed, performance_score, current_task |
| `departments` | the 15 operating units: name, lead agent, budget_inr, spent_inr, focus, status |
| `tasks` | delegation pipeline: title, description, agent, department, priority, status (pending/in_progress/review/approved/completed), source (founder/ai_ceo), budget_inr, requires_approval, approval_status, output, objective_id |
| `objectives` | AI CEO runs: objective text, summary, plan[] (per-agent PlanItem), task_ids, model |
| `customers` | CRM: name, company, kind B2B/B2C, plan (Basic/Professional/Business/Enterprise), mrr_inr, status (lead/active/churned), city, satisfaction |
| `projects` | client services + internal products: status, progress, budget_inr, team, deadline |
| `transactions` | INR ledger: kind (revenue/expense), label, amount_inr, category, requested_by, approval_status (pending/approved/rejected), task_id (when raised by an AI CEO plan) |
| `reports` | generated briefs: type, department, agent, summary, markdown content |
| `chat_sessions` / `chat_messages` | AI Assistant conversation history (the LLM itself is stateless) |
| `activity_log` | audit trail shown on the dashboard and in Settings |

`performance_score` is derived by one deterministic formula in `lib/store.py::score_for`
(`62 + 2.4 × tasks_completed`, capped at 99) so seeded and live numbers always agree.

## Endpoints (all on `api_router`, prefix `/api`)

Public: `GET /`, `POST|GET /status` (template probe), `/auth/*`.
Founder-guarded:
- `GET /dashboard/summary` — KPIs, pipeline, revenue series, agent spotlight, pending approvals, activity, open tasks
- `GET /performance/summary`, `GET /performance/uptime`
- `GET /agents`, `GET /agents/{id}`, `PATCH /agents/{id}`
- `GET /departments`, `GET /departments/{id}/agents`
- `GET /tasks`, `POST /tasks`, `PATCH /tasks/{id}`, `DELETE /tasks/{id}`
- `POST /tasks/{id}/run` — **the owning AI employee actually does the work** and writes the deliverable
  into `task.output`, moving the task to `review` (409 if already completed, 502 if the LLM is unavailable)
- `POST /ai-ceo/plan` (Emergent LLM → structured JSON plan), `GET /ai-ceo/objectives`, `GET /ai-ceo/objectives/{id}`
- `POST /ai-ceo/objectives/{id}/run` — executes every task of a dispatched plan sequentially and returns the deliverables
- `POST /chat/stream` (SSE, token streaming), `GET|POST /chat/sessions`, `GET /chat/sessions/{id}/messages`, `DELETE /chat/sessions/{id}`
- `GET|POST /customers`, `PATCH|DELETE /customers/{id}`
- `GET|POST /projects`, `PATCH|DELETE /projects/{id}`
- `GET /finance/summary`, `GET|POST /finance/transactions`, `PATCH /finance/transactions/{id}`
- `GET /reports`, `GET /reports/{id}`, `POST /reports/generate`, `DELETE /reports/{id}`
- `GET /settings`, `PATCH /settings`, `GET /settings/activity`

## LLM integration

`lib/llm.py` wraps `emergentintegrations.llm.chat.LlmChat`.
- `stream_text()` → AI Assistant chat, served as SSE with `X-Accel-Buffering: no`.
- `complete()` / `complete_json()` → one-shot structured output (AI CEO plan, report generation).
- `lib/agent_runner.py::execute_task()` → an AI employee producing a real deliverable for a task.
- **Active model**: `gemini/gemini-3-flash-preview`. This is the combination that actually serves
  requests on this install — the shared `EMERGENT_LLM_KEY` is over its platform budget, and the
  OpenAI / Anthropic keys entered were rejected as invalid. Provider and model are switchable in
  Company Settings (`PATCH /api/settings`); `friendly_error()` maps auth / quota / model-not-found
  failures onto actionable text.
- **Key resolution**: a provider-specific key the Founder supplies (`OPENAI_API_KEY`,
  `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`) wins over the shared `EMERGENT_LLM_KEY`.
- Conversation history lives in Mongo and is inlined into the prompt; each LLM call gets a fresh
  session id so the library keeps no server-side state.
- Failures degrade honestly: the chat stream renders the reason in the thread, the AI CEO / report
  generators / agent runs return **502** with the same actionable text (`friendly_error`).

## Key flows

1. **Login** → `/login`, PIN 1234 → dashboard.
2. **AI CEO dispatch** → `/ai-ceo`, write an objective, `Dispatch objective` → plan table + tasks
   created with `source=ai_ceo`; any non-zero budget also creates a `pending` transaction.
3. **Task delegation** → `/tasks` kanban, `Delegate a task` → agent gets `current_task`,
   `status=Working`. Budgeted tasks cannot reach completed without an approved `approval_status`
   (409 otherwise).
4. **Founder gate** → `/finance` and the dashboard: approve/reject a pending expense. Approving a
   transaction linked to a task also approves the task.
5. **AI Assistant** → `/chat`, streams tokens, persists both turns.
6. **Agent execution** → `Run agent` on any task card (or `Execute plan` in the AI CEO console): the
   assigned employee produces its deliverable and the task lands in the Review column.

## Human approval rule

`requires_approval = budget_inr > 0`. Any such task/transaction starts `pending`;
`PATCH /tasks/{id}` refuses `approved`/`completed` while the approval is pending.
