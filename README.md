# ZENVORA AI — Agentic AI Company Console

> **Intelligence That Builds The Future.**
> _Human Vision. Artificial Intelligence. Unlimited Possibilities._

An operations console for running a software company whose workforce is AI: **1 human employee
(the Founder) + 14 AI agents across 15 departments**. The Founder sets the objective, the AI CEO
plans and delegates it, the specialist agents produce the actual deliverables, and **no agent can
spend a single rupee without the Founder's approval**.

```
Founder → AI CEO → AI Manager / Orchestrator → Department Agents → Quality Check → Final Report → Founder Approval
```

- **Founder:** Vickey Singh · **CEO:** Shipla Singh
- **Business model:** B2B + B2C + SaaS
- **Startup capital in the model:** ₹0–₹1,500/month operating budget

---

## What it does

| Module | What the Founder gets |
|---|---|
| **Founder Dashboard** | KPIs (agents, departments, open tasks, customers, revenue, pending approvals), revenue-vs-expense chart, pipeline breakdown, agent spotlight, approval queue, audit trail |
| **AI CEO Console** | Write a company objective in plain language → the AI CEO returns a strategy summary, picks 4–7 specialist agents and dispatches a prioritised task breakdown. **Execute plan** then runs every agent against its task |
| **AI Employees** | The 14-agent roster with role, designation, department, responsibilities, skills, live task, delivery count and performance score |
| **Departments** | All 15 operating units with their lead agent and budget consumption |
| **Task Management** | Five-column kanban (Pending → In Progress → Review → Approved → Completed). **Run agent** makes the owning AI employee produce the deliverable |
| **AI Assistant** | Multi-turn chat that knows the company end to end, answering in Hinglish or English, **streamed token by token** |
| **Customers & CRM** | B2B/B2C accounts with subscription tier (₹499 / ₹1,499 / ₹4,999 / custom), MRR and satisfaction |
| **Projects & Products** | Client services and the internal product line, with progress, budget and the agents staffed on each |
| **Finance & Approvals** | INR ledger, cash-flow chart, revenue streams, pricing plans and the **Founder spend gate** |
| **Final Reports** | AI-written operations, research, security, quality, financial and marketing briefs |
| **Agent Analytics** | Leaderboard, department load, task velocity and pipeline distribution |
| **Company Settings** | Company profile, LLM provider/model, monthly budget, Founder PIN rotation, full audit trail |

### The rule the whole system is built around

`requires_approval = budget_inr > 0`. Any task or expense carrying a budget starts `pending` and
parks at the Founder gate. `PATCH /api/tasks/{id}` refuses to close it (**409**) while the approval
is outstanding, and approving a linked transaction approves its task.

---

## Architecture

```
backend/    FastAPI + MongoDB (motor, async) + Pydantic v2   →  port 8001
frontend/   Vite + React 19 + TypeScript strict + Tailwind v4 + shadcn/ui  →  port 3000
            the dev server proxies /api/* to the backend
```

- Every backend route is registered on one `APIRouter(prefix="/api")` — never directly on `app`.
- The frontend calls **relative `/api/...` paths** through the typed fetch layer in
  `frontend/src/lib/api.ts` (including `apiStream` for the SSE chat).
- Nothing infers across the Python↔TypeScript boundary: each Pydantic model in
  `backend/models/schemas.py` has a hand-written mirror in `frontend/src/lib/types.ts`.
- Documents use a string `uuid4` `id`, never Mongo's `ObjectId`, and datetimes are stored
  aware-UTC and normalised on read.

```
backend/
  server.py                 app bootstrap, mounts every router under /api
  models/schemas.py         every request/response model
  routers/                  auth, agents, departments, tasks, ai_ceo, chat,
                            customers, projects, finance, reports, insights, settings
  lib/db.py                 motor handle + INDEXES applied at startup
  lib/auth.py               Founder PIN, PBKDF2 hash, httpOnly sessions
  lib/llm.py                Emergent LLM wrapper (streaming + structured JSON)
  lib/agent_runner.py       an AI employee producing a real deliverable
  lib/store.py              shared helpers, activity log, performance score
  seed.py                   rich, idempotent company seed
frontend/src/
  components/AppShell.tsx   dark executive rail + sticky header + route guard
  components/kit.tsx        status chips, KPI cards, panels, meters
  pages/                    one screen per module (12 modules + the PIN gate)
  lib/api.ts                typed fetch layer + SSE streaming
  lib/session.ts            session boundary; owns the react-query cache
  lib/types.ts              TS mirrors of every Pydantic model
```

---

## Authentication

One role: **Founder**. No signup, no email — a numeric PIN.

- `POST /api/auth/login {pin}` sets an **httpOnly cookie** (14-day TTL, backed by a `sessions`
  document with a TTL index). Tokens are never returned in JSON.
- Every other `/api` route is mounted with `Depends(require_founder)` → **401** without the cookie.
- **Default PIN: `1234`** — rotate it in Company Settings. The login screen shows a demo hint.

---

## Running it

```bash
# backend
cd backend
cp .env.example .env        # then fill it in
uvicorn server:app --host 0.0.0.0 --port 8001 --reload

# frontend
cd frontend
yarn install
yarn dev                    # http://localhost:3000
```

Seed the company (idempotent — 14 agents, 15 departments, 24 tasks, 12 customers, 9 projects,
19 transactions, 6 reports, 1 AI CEO objective):

```bash
cd backend && python seed.py
```

### Environment

| Variable | Purpose |
|---|---|
| `MONGO_URL`, `DB_NAME` | MongoDB connection and database name |
| `CORS_ORIGINS` | Allowed origins |
| `APP_URL` | Public URL of the app |
| `FOUNDER_PIN` | PIN used when the company record is first created |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` | Optional. Any one is enough to bring the AI features online; a provider key overrides the shared Emergent key |

### AI models

`backend/lib/llm.py` wraps `emergentintegrations.llm.chat.LlmChat`.

- `stream_text()` → the AI Assistant chat, served as Server-Sent Events (`X-Accel-Buffering: no`).
- `complete()` / `complete_json()` → the AI CEO planner and the report engine (structured output).
- `lib/agent_runner.py::execute_task()` → an AI employee writing its actual work product.
- Provider/model are switchable in Company Settings; `friendly_error()` turns auth, quota and
  model-not-found failures into actionable text instead of a stack trace.
- Conversation history lives in MongoDB and is inlined into the prompt, so no server-side session
  state is kept by the client library.

---

## Tests

```bash
cd backend && pytest     # pytest-xdist, hits the live uvicorn process
```

Playwright scaffolding for the frontend lives in `tests/`.

---

## Notes on the product model

- The 14 agents are **roles**, not 14 separate autonomous systems. Several roles can be served by
  one workflow — the roster is the company's organisational map.
- Pricing tiers (₹499 / ₹1,499 / ₹4,999 / custom) are **proposed** figures, not market-validated.
- The ₹0–₹1,500 startup budget is an operating assumption for infrastructure, not a revenue forecast.
