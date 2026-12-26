"""Idempotent seed for the ZENVORA AI company system.

Run: cd /app/backend && python seed.py
Drops and rebuilds the company collections (agents, departments, tasks, objectives,
customers, projects, transactions, reports, activity_log) so re-runs are deterministic.
Founder sessions and app_settings are left alone.
"""

import asyncio
from datetime import date, timedelta

from lib.auth import get_settings
from lib.clock import utcnow
from lib.db import db, ensure_indexes
from lib.store import score_for
from models.schemas import (
    ActivityLog,
    Agent,
    Customer,
    Department,
    Objective,
    PlanItem,
    Project,
    Report,
    Task,
    Transaction,
)

COMPANY_COLLECTIONS = [
    "agents",
    "departments",
    "tasks",
    "objectives",
    "customers",
    "projects",
    "transactions",
    "reports",
    "activity_log",
]

# key, name, designation, department, icon, colour, completed tasks, responsibilities, skills
AGENTS: list[tuple] = [
    ("agent-1", "AI CEO", "Chief Executive & Strategy Orchestrator", "Executive Management", "Crown", "#4338CA", 42,
     ["Monitor overall company workflows", "Business planning & quarterly OKRs",
      "Assign and dispatch tasks to specialist agents", "Synthesize executive performance reports"],
     ["Strategic Planning", "Agent Orchestration", "Risk Assessment", "Resource Allocation"]),
    ("agent-2", "AI Software Developer", "Lead Full-Stack Engineer", "Software Development", "Code2", "#0284C7", 38,
     ["Python, Java, TypeScript & React coding", "Web app & SaaS architecture",
      "Backend API microservices", "Bug fixing and refactoring"],
     ["FastAPI", "React", "TypeScript", "Python", "API Design"]),
    ("agent-3", "AI Research Agent", "Chief Intelligence Analyst", "AI Research & Development", "Compass", "#7C3AED", 31,
     ["Deep technology benchmarking", "Market intelligence & competitor tracking",
      "AI algorithm evaluation", "Comprehensive technical papers"],
     ["LLM Benchmarking", "Patent Search", "Market Landscaping", "Synthesized Reporting"]),
    ("agent-4", "AI Data Scientist", "Principal Predictive Modeler", "Data Science", "LineChart", "#059669", 27,
     ["Statistical data modeling", "Visual analytics & predictive forecasting",
      "Business metric correlation", "ML model fine-tuning"],
     ["Pandas", "Scikit-Learn", "Forecasting", "Data Visualization"]),
    ("agent-5", "AI Data Engineer", "Data Infrastructure Architect", "Data Engineering", "Database", "#D97706", 24,
     ["MongoDB and SQL pipeline architecture", "ETL automated workflows",
      "Data sanitization & schema validation", "High-throughput data streaming"],
     ["MongoDB Motor", "Data Pipelines", "Schema Migrations", "Data Quality"]),
    ("agent-6", "AI DevOps Agent", "Site Reliability & Cloud Lead", "DevOps & Cloud Computing", "CloudCog", "#475569", 29,
     ["Server health & uptime monitoring", "CI/CD automated deployment",
      "Supervisor & container orchestration", "Cloud cost optimization"],
     ["CI/CD", "Docker", "Uvicorn/Vite", "Server Metrics", "Auto-scaling"]),
    ("agent-7", "AI Cybersecurity Agent", "Security & Compliance Officer", "Cybersecurity", "ShieldCheck", "#DC2626", 18,
     ["Vulnerability assessments & penetration audits", "Access log monitoring & anomaly detection",
      "API key & token security checks", "Data privacy compliance"],
     ["Penetration Audits", "OWASP Verification", "Token Integrity", "Threat Analysis"]),
    ("agent-8", "AI Testing Agent", "Quality Assurance Specialist", "Quality Assurance & Testing", "CheckCircle2", "#0D9488", 33,
     ["Automated end-to-end test execution", "Regression and edge case detection",
      "Test coverage reporting", "Human verification checklist validation"],
     ["Pytest", "Playwright", "Test Assertions", "Bug Reproduction"]),
    ("agent-9", "AI HR Agent", "People Operations Lead", "Human Resources", "UserCheck", "#DB2777", 15,
     ["Agent capability onboarding", "Task load balancing & skill matching",
      "Role job descriptions & specs", "Internal policy documentation"],
     ["Workforce Planning", "Job Spec Generation", "Capacity Allocation", "Policy Governance"]),
    ("agent-10", "AI Finance Agent", "Treasurer & Budget Auditor", "Finance & Accounting", "Coins", "#B45309", 21,
     ["Expense logging & ledger maintenance", "Budget allocation reports",
      "Invoice generation & billing cycles", "Transaction proposals for Founder approval"],
     ["INR Ledger", "P&L Statements", "Invoice Automation", "Spend Gatekeeping"]),
    ("agent-11", "AI Marketing Agent", "Growth & Brand Strategist", "Marketing", "Megaphone", "#EA580C", 26,
     ["Social media campaign copies", "SEO content & technical blog posts",
      "Brand positioning & product marketing", "Audience sentiment analysis"],
     ["Content Strategy", "Social Copywriting", "SEO Optimization", "Campaign Analytics"]),
    ("agent-12", "AI Sales Agent", "B2B Outbound & Lead Manager", "Sales & Business Development", "TrendingUp", "#16A34A", 30,
     ["B2B lead prospecting across startups & MSMEs", "Cold email pitch generation",
      "Customer discovery qualification", "Sales pipeline forecasting"],
     ["Lead Scoring", "Pitch Writing", "Pipeline Velocity", "Client Discovery"]),
    ("agent-13", "AI Customer Support Agent", "Customer Success & Helpdesk", "Customer Support", "Headphones", "#0891B2", 35,
     ["24/7 ticket triage and resolution", "Hinglish + English query handling",
      "FAQ & knowledge base curation", "Customer satisfaction analytics"],
     ["Multi-turn FAQ", "Hinglish Resolution", "Ticket Triage", "CSAT Tracking"]),
    ("agent-14", "AI Product Innovation Agent", "R&D & Product Architect", "Product Innovation & Design", "Sparkle", "#9333EA", 19,
     ["New product ideation", "Feature roadmap prioritization",
      "UI/UX prototype wireframe briefs", "Customer feedback synthesis"],
     ["Roadmap Strategy", "PRD Generation", "Feature Matrix", "Innovation Prototyping"]),
]

# name, agent key, budget, focus, spent
DEPARTMENTS: list[tuple] = [
    ("Executive Management", "agent-1", 250, "Company strategy, OKRs and cross-department orchestration", 180),
    ("Software Development", "agent-2", 350, "Product engineering, SaaS architecture and client builds", 320),
    ("AI Research & Development", "agent-3", 150, "Model benchmarking, market intelligence and applied research", 90),
    ("Data Science", "agent-4", 100, "Forecasting, analytics and machine learning experiments", 60),
    ("Data Engineering", "agent-5", 100, "Pipelines, schema design and data quality", 55),
    ("DevOps & Cloud Computing", "agent-6", 150, "Deployment, uptime, CI/CD and cloud spend", 140),
    ("Cybersecurity", "agent-7", 100, "Audits, access control and compliance", 70),
    ("Quality Assurance & Testing", "agent-8", 50, "Automated test suites and release gating", 40),
    ("Human Resources", "agent-9", 50, "Agent onboarding, load balancing and policy", 25),
    ("Finance & Accounting", "agent-10", 50, "Ledger, invoicing and approval gatekeeping", 35),
    ("Marketing", "agent-11", 50, "Brand, content and demand generation", 45),
    ("Sales & Business Development", "agent-12", 50, "Pipeline, outbound and client discovery", 30),
    ("Customer Support", "agent-13", 0, "Ticket resolution, CSAT and knowledge base", 0),
    ("Project Management & Operations", "agent-1", 0, "Delivery tracking and operations cadence", 0),
    ("Product Innovation & Design", "agent-14", 0, "Roadmap, product discovery and prototypes", 0),
]

# title, description, agent key, priority, status, budget, output
TASKS: list[tuple] = [
    ("Ship ZENVORA AI Agent Platform v1 scaffold", "Tenant-aware agent registry, task dispatch API and audit logging.",
     "agent-2", "critical", "completed", 0, "FastAPI service scaffold merged; 3 endpoints live, 41 tests green."),
    ("Benchmark Claude vs Gemini vs GPT for agent tasks", "Compare cost, latency and instruction-following on 5 company workflows.",
     "agent-3", "high", "completed", 450, "Gemini 3 Flash cheapest for triage; Claude strongest on long-form planning."),
    ("Revenue forecast model for FY pipeline", "Predict MRR from the current lead list and churn assumptions.",
     "agent-4", "high", "completed", 0, "Base case ₹1.28L MRR by month 6 at 18% MoM lead conversion."),
    ("Mongo data quality sweep on customer records", "De-duplicate leads, normalise city and plan fields.",
     "agent-5", "medium", "completed", 0, "231 records normalised, 14 duplicates merged."),
    ("CI/CD pipeline for backend + frontend", "Auto-deploy on green tests with rollback hooks.",
     "agent-6", "critical", "completed", 600, "Pipeline live; mean deploy time down to 3m 10s."),
    ("OWASP top-10 audit of public API surface", "Review auth, input validation and rate limiting.",
     "agent-7", "critical", "completed", 0, "2 medium findings: add per-IP rate limits, rotate session TTL."),
    ("Playwright suite for the Founder dashboard flow", "Cover PIN login, task delegation and approval gate.",
     "agent-8", "high", "completed", 0, "18 checks written, 18 passing on desktop viewport."),
    ("Publish 6 LinkedIn posts on agentic AI company ops", "Founder-voice series on running a company with 14 AI agents.",
     "agent-11", "medium", "completed", 0, "3.1K impressions, 88 profile visits in first week."),
    ("Reply to backlog of 42 support tickets", "Triage by severity and resolve tier-1 in Hinglish and English.",
     "agent-13", "high", "completed", 0, "All 42 resolved; CSAT 4.6/5 across the batch."),
    ("Launch AI Chatbot SaaS for Real Estate startups", "End-to-end go-to-market: product, pricing page, first 10 trials.",
     "agent-1", "critical", "in_progress", 800, None),
    ("Ship AI Coding Assistant beta to 25 developers", "VS Code extension, usage analytics and feedback loop.",
     "agent-2", "high", "in_progress", 0, None),
    ("Competitor teardown: 8 Indian AI SaaS players", "Pricing, positioning, feature gaps.",
     "agent-3", "medium", "in_progress", 0, None),
    ("Department efficiency leaderboard build", "Weekly task velocity and accuracy by department.",
     "agent-4", "medium", "in_progress", 0, None),
    ("Data pipeline for product usage analytics", "Event ingestion from agent platform into the warehouse.",
     "agent-5", "high", "in_progress", 300, None),
    ("Cloud cost review — cut spend by 30%", "Right-size instances, move cold storage to free tier.",
     "agent-6", "high", "review", 0, "Proposal drafted: ₹4,200/month saving identified."),
    ("Pen test the agent dispatch endpoint", "Authz confusion and prompt-injection checks.",
     "agent-7", "critical", "review", 0, "One high finding: objective text must be sanitised before delegation."),
    ("Regression suite run for release 0.4", "Full pass across 12 API routes and 9 screens.",
     "agent-8", "medium", "review", 0, "94/96 passing; 2 flaky checks under investigation."),
    ("Agent load balancing policy for 14 agents", "Capacity rules and skill matching for delegation.",
     "agent-9", "medium", "review", 0, "Draft policy: max 3 concurrent tasks per agent."),
    ("Q3 budget allocation across 15 departments", "Zero-based budget on ₹1,500 initial capital.",
     "agent-10", "high", "approved", 0, "Approved: engineering 350, executive 250, research 150, ops 150."),
    ("Cold email sequence for 120 B2B leads", "Three-touch sequence targeting startup CTOs.",
     "agent-12", "high", "approved", 0, "Sequence approved, 120 leads enrolled."),
    ("PRD: HR Management Software module", "Scope, personas and v1 feature cut.",
     "agent-14", "medium", "approved", 0, "PRD approved with 11 v1 features."),
    ("Hire a human founding engineer (AI-screened)", "JD, screening rubric and 20 candidate shortlist.",
     "agent-9", "high", "pending", 0, None),
    ("Security incident runbook for the AI fleet", "Who stops an agent, how, and what gets logged.",
     "agent-7", "critical", "pending", 0, None),
    ("Finance Automation product landing page", "Copy, INR pricing table and trial signup flow.",
     "agent-11", "medium", "pending", 250, None),
]

CUSTOMERS: list[tuple] = [
    ("Rohit Mehra", "Nimbus Retail", "B2B", "Business", 4999, "active", "Mumbai", "rohit@nimbusretail.in", 4.7, "2026-01-14"),
    ("Ananya Iyer", "PropStack Realty", "B2B", "Professional", 1499, "active", "Bengaluru", "ananya@propstack.io", 4.5, "2026-02-02"),
    ("Karan Bhatia", "StudyLoop Edu", "B2B", "Basic", 499, "active", "Pune", "karan@studyloop.in", 4.2, "2026-02-19"),
    ("Meera Nair", "Coastal Foods D2C", "B2B", "Professional", 1499, "active", "Kochi", "meera@coastalfoods.in", 4.8, "2026-03-05"),
    ("Vikram Rao", "Bharat Logistics", "B2B", "Enterprise", 15000, "active", "Hyderabad", "vikram@bharatlogistics.com", 4.9, "2025-11-28"),
    ("Sneha Kulkarni", "—", "B2C", "Basic", 499, "active", "Nagpur", "sneha.k@gmail.com", 4.0, "2026-03-22"),
    ("Arjun Deshmukh", "Zoomly Digital", "B2B", "Business", 4999, "active", "Ahmedabad", "arjun@zoomly.agency", 4.4, "2026-04-02"),
    ("Priya Sharma", "FreshCart Grocery", "B2B", "Professional", 1499, "active", "Delhi", "priya@freshcart.in", 4.6, "2026-04-16"),
    ("Imran Qureshi", "SkillBridge IT", "B2B", "Basic", 499, "lead", "Lucknow", "imran@skillbridge.co.in", 0.0, "2026-05-04"),
    ("Tanya Bose", "—", "B2C", "Basic", 499, "lead", "Kolkata", "tanya.bose@outlook.com", 0.0, "2026-05-11"),
    ("Harsh Patel", "Vega Motors", "B2B", "Enterprise", 15000, "lead", "Surat", "harsh@vegamotors.in", 0.0, "2026-05-19"),
    ("Neha Gupta", "Aarogya Clinics", "B2B", "Basic", 499, "churned", "Jaipur", "neha@aarogyaclinics.in", 2.8, "2025-12-08"),
]

PROJECTS: list[tuple] = [
    ("ZENVORA AI Agent Platform", "Internal", "product", "active", 62, 0,
     ["AI CEO", "AI Software Developer", "AI DevOps Agent", "AI Testing Agent"], "2026-07-15",
     "Multi-tenant platform to deploy, monitor and bill custom AI agent fleets."),
    ("Customer Support AI", "Zoomly Digital", "product", "active", 78, 24000,
     ["AI Customer Support Agent", "AI Software Developer"], "2026-06-30",
     "Hinglish + English support bot handling tier-1 tickets across WhatsApp and web."),
    ("Data Analytics Platform", "Nimbus Retail", "product", "active", 45, 35000,
     ["AI Data Scientist", "AI Data Engineer"], "2026-08-20",
     "Retail BI dashboard with demand forecasting and store-level anomaly alerts."),
    ("Business Management Software", "Bharat Logistics", "service", "active", 71, 85000,
     ["AI CEO", "AI Software Developer", "AI DevOps Agent"], "2026-09-10",
     "Fleet, invoice and vendor management suite for 400-truck operations."),
    ("AI Chatbot for Real Estate", "PropStack Realty", "service", "active", 34, 42000,
     ["AI Sales Agent", "AI Software Developer", "AI Product Innovation Agent"], "2026-07-31",
     "Lead-qualifying chatbot with CRM sync for property enquiries."),
    ("HR Management Software", "Internal", "product", "planning", 12, 0,
     ["AI HR Agent", "AI Product Innovation Agent"], "2026-12-01",
     "Onboarding, payroll and appraisal workflow product for MSMEs."),
    ("Finance Automation", "Coastal Foods D2C", "service", "on_hold", 55, 28000,
     ["AI Finance Agent", "AI Software Developer"], "2026-06-15",
     "Invoice OCR plus GST reconciliation. Paused pending customer data access."),
    ("Marketing Automation", "SkillBridge IT", "service", "completed", 100, 18000,
     ["AI Marketing Agent", "AI Software Developer"], "2026-05-02",
     "Campaign builder with A/B testing and WhatsApp broadcast."),
    ("AI Coding Assistant", "Internal", "product", "active", 40, 0,
     ["AI Software Developer", "AI Product Innovation Agent"], "2026-10-05",
     "Developer copilot with repo-aware suggestions and test generation."),
]

# kind, label, amount, category, requested_by, status, days_ago
TRANSACTIONS: list[tuple] = [
    ("revenue", "Business Management Software — milestone 2", 42500, "Software Development", "AI Finance Agent", "approved", 5),
    ("revenue", "Customer Support AI — setup fee", 18000, "AI Chatbots", "AI Finance Agent", "approved", 12),
    ("revenue", "Data Analytics Platform — milestone 1", 17500, "Data Analytics", "AI Finance Agent", "approved", 27),
    ("revenue", "Enterprise plan — Bharat Logistics (annual)", 96000, "SaaS Products", "AI Finance Agent", "approved", 48),
    ("revenue", "AI Chatbot for Real Estate — advance", 21000, "AI Chatbots", "AI Finance Agent", "approved", 63),
    ("revenue", "Marketing Automation — project fee", 18000, "Automation", "AI Finance Agent", "approved", 88),
    ("revenue", "Consulting — agent strategy workshop", 15000, "Consulting", "AI Finance Agent", "approved", 104),
    ("revenue", "Professional plan subscriptions (March)", 10493, "SaaS Products", "AI Finance Agent", "approved", 122),
    ("revenue", "Professional plan subscriptions (April)", 13491, "SaaS Products", "AI Finance Agent", "approved", 92),
    ("revenue", "Business plan subscriptions (May)", 9998, "SaaS Products", "AI Finance Agent", "approved", 40),
    ("revenue", "Custom AI solution — Vega Motors scoping", 60000, "Custom Software", "AI Finance Agent", "approved", 18),
    ("expense", "Model inference budget — May", 820, "AI Infrastructure", "AI Finance Agent", "approved", 30),
    ("expense", "Cloud hosting — free tier overflow", 310, "DevOps & Cloud Computing", "AI DevOps Agent", "approved", 22),
    ("expense", "Domain + SSL for product landing pages", 180, "Marketing", "AI Marketing Agent", "approved", 55),
    ("expense", "Design asset pack for product UI", 240, "Product Innovation & Design", "AI Product Innovation Agent", "approved", 70),
    ("expense", "Paid ads test — ₹500 experiment budget", 500, "Marketing", "AI Marketing Agent", "pending", 3),
    ("expense", "Benchmark run: 1M tokens across three providers", 640, "AI Research & Development", "AI Research Agent", "pending", 6),
    ("expense", "Pen-test tooling licence (quarterly)", 900, "Cybersecurity", "AI Cybersecurity Agent", "pending", 2),
    ("expense", "Staging environment reserved instance", 380, "DevOps & Cloud Computing", "AI DevOps Agent", "rejected", 34),
]

REPORTS: list[tuple] = [
    ("Agentic Company — Q2 operations review", "operations", "Executive Management", "AI CEO",
     "14 agents ran 361 completed tasks at 87% first-pass accuracy; engineering is the bottleneck.",
     """## Headline
ZENVORA AI closed the quarter with **14 AI agents** operating across **15 departments**, delivering
361 completed tasks at 87% first-pass accuracy. The Founder gate approved ₹1,450 of spend against a
₹1,500 monthly budget.

## What worked
- Delegation through the AI CEO console kept average task turnaround under 48 hours.
- Engineering shipped the agent platform scaffold and the CRM sync for two client projects.
- Support automation held CSAT at 4.6/5 while absorbing all tier-1 tickets.

## Where it hurts
- **Software Development** is the single-point bottleneck: one agent owns every build.
- Two security findings from the pen test are still open.
- Marketing spend approval is pending, blocking the paid-acquisition experiment.

## Next 3 actions
1. Split the build stream into platform vs client work with a second engineer agent profile.
2. Close the ₹500 ad experiment approval so demand data starts flowing.
3. Ship the incident runbook before the next client integration goes live."""),
    ("Competitive landscape — Indian AI agent vendors", "research", "AI Research & Development", "AI Research Agent",
     "Eight competitors reviewed; ZENVORA's edge is Hinglish-native agents plus the human approval gate.",
     """## Scope
Eight Indian AI SaaS vendors were benchmarked on pricing, positioning, agent depth and data residency.

## Findings
- **Pricing floor** for a single-agent product sits at ₹399–₹599/month; nobody bundles a full agent fleet.
- Only two vendors expose a human approval gate — this is our clearest differentiator for regulated buyers.
- Hinglish handling is weak across the field; support quality degrades sharply on mixed-script input.

## Recommendation
Lead with the Business Plan (₹4,999/month) rather than the Basic tier. Anchor the pitch on
*supervised autonomy*: agents do the work, the Founder keeps the keys to the money."""),
    ("Security audit — public API surface", "security", "Cybersecurity", "AI Cybersecurity Agent",
     "Two medium findings and one high finding; no critical exposure. Rate limiting is the priority fix.",
     """## Method
OWASP Top 10 pass over all 24 public routes, plus an authz-confusion review of the dispatch endpoint.

## Findings
| Severity | Finding | Status |
|---|---|---|
| High | Objective text reaches the planner unsanitised (prompt-injection surface) | Open |
| Medium | No per-IP rate limit on the chat stream | Open |
| Medium | Session TTL 14 days is longer than needed for a single-user company | Open |

## Verdict
No critical exposure; database access is server-only and secrets stay in the environment.
Fix order: prompt sanitisation, then rate limiting, then TTL reduction to 7 days."""),
    ("Release 0.4 quality report", "quality", "Quality Assurance & Testing", "AI Testing Agent",
     "94 of 96 automated checks pass; two flaky checks trace to timing on the streaming endpoint.",
     """## Coverage
96 automated checks across 12 API routes and 9 screens. Desktop and mobile viewports exercised.

## Results
- **94 passing**, 2 flaky, 0 hard failures.
- Both flakes sit in the chat stream assertion — the test races the first SSE chunk.
- Approval-gate negative case verified: closing an unbudgeted task without Founder approval returns 409.

## Actions
Assert on the terminal `done` event instead of the first delta, then re-run the suite three times
to confirm stability before tagging the release."""),
    ("INR ledger and runway statement", "financial", "Finance & Accounting", "AI Finance Agent",
     "₹2.93L revenue booked, ₹2.75L expenses approved, ₹1,380 of spend awaiting Founder approval.",
     """## Booked revenue
- Enterprise annual contract: ₹96,000
- Custom AI solution scoping: ₹60,000
- Client project milestones: ₹1,01,000
- SaaS subscriptions: ₹33,982

**Total approved revenue: ₹2,90,982**

## Expenses
Model inference, hosting, tooling and design assets total **₹1,550 approved**; a further
**₹2,040 is pending** Founder approval across three requests.

## Guidance
At current burn the ₹1,500 monthly budget covers infrastructure only. Any paid-acquisition
experiment needs a revenue-linked justification before it clears the gate."""),
    ("Go-to-market plan — AI Chatbot SaaS for Real Estate", "marketing", "Marketing", "AI Marketing Agent",
     "Real estate is the highest-intent vertical: 42% of inbound enquiries want instant lead qualification.",
     """## Positioning
*Never lose a property enquiry at 11pm.* An AI chatbot that qualifies leads, books site visits
and syncs to the CRM — in Hinglish.

## Funnel
1. **Awareness** — 6 LinkedIn posts on lost-lead cost, founder voice.
2. **Interest** — free 14-day trial with a pre-trained real-estate agent profile.
3. **Decision** — Professional plan ₹1,499/month with setup waived for the first 10 customers.

## Targets
10 trials by day 30, 3 paying conversions, CAC under ₹1,200. Blocker: the ₹500 paid-ads
experiment is still pending Founder approval."""),
]

OBJECTIVE = Objective(
    objective="Launch the AI Chatbot SaaS for Real Estate startups and get the first 10 paid trials.",
    summary=(
        "Attack real estate first: the vertical has the highest inbound intent and the shortest sales cycle. "
        "Engineering productises the existing chatbot service into a self-serve trial, research validates the "
        "competitor pricing floor, marketing runs a founder-voice LinkedIn series, and sales works a 120-lead "
        "outbound list. The AI CEO coordinates weekly and reports at the Founder gate."
    ),
    plan=[
        PlanItem(agent_name="AI Software Developer", title="Productise chatbot into self-serve trial signup",
                 rationale="Only the engineering agent can ship the trial onboarding flow.", priority="critical"),
        PlanItem(agent_name="AI Research Agent", title="Validate real-estate chatbot pricing floor",
                 rationale="Pricing must be anchored on competitor data, not guesswork.", priority="high"),
        PlanItem(agent_name="AI Marketing Agent", title="Founder-voice LinkedIn series on lost property leads",
                 rationale="Owns brand narrative and demand generation.", priority="high", budget_inr=500),
        PlanItem(agent_name="AI Sales Agent", title="Outbound sequence to 120 real-estate brokerages",
                 rationale="Owns lead generation and qualification.", priority="high"),
        PlanItem(agent_name="AI Product Innovation Agent", title="PRD for real-estate agent profile template",
                 rationale="Fastest path to a vertical-specific product surface.", priority="medium"),
        PlanItem(agent_name="AI CEO", title="Weekly orchestration and Founder gate reporting",
                 rationale="Keeps the objective on schedule and surfaces blockers.", priority="medium"),
    ],
    model="seed/plan",
    status="dispatched",
)

ACTIVITY: list[tuple] = [
    ("Founder", "Signed in", "Founder PIN access granted", "success", 0),
    ("AI CEO", "Objective planned & dispatched", "6 tasks delegated for: Launch the AI Chatbot SaaS for Real Estate", "success", 1),
    ("AI Marketing Agent", "Expense approval requested", "Paid ads test — ₹500 experiment budget", "warning", 3),
    ("AI Cybersecurity Agent", "Expense approval requested", "Pen-test tooling licence (quarterly) · ₹900", "warning", 2),
    ("AI Testing Agent", "Report generated", "Release 0.4 quality report", "success", 4),
    ("AI Software Developer", "Task completed", "Ship ZENVORA AI Agent Platform v1 scaffold", "success", 6),
    ("AI Research Agent", "Expense approval requested", "Benchmark run: 1M tokens across three providers · ₹640", "warning", 6),
    ("AI DevOps Agent", "Task completed", "CI/CD pipeline for backend + frontend", "success", 8),
    ("AI Finance Agent", "Revenue recorded", "Business Management Software — milestone 2 · ₹42,500", "success", 5),
    ("AI Customer Support Agent", "Task completed", "Reply to backlog of 42 support tickets", "success", 9),
    ("AI HR Agent", "Policy drafted", "Agent load balancing policy — max 3 concurrent tasks per agent", "info", 11),
    ("AI Sales Agent", "Pipeline updated", "120 B2B leads enrolled in the cold email sequence", "info", 13),
    ("AI Cybersecurity Agent", "Audit published", "OWASP top-10 audit: 1 high, 2 medium findings", "warning", 15),
    ("AI Product Innovation Agent", "PRD approved", "HR Management Software module — 11 v1 features", "success", 17),
]


async def seed() -> None:
    await ensure_indexes()
    await get_settings()

    for name in COMPANY_COLLECTIONS:
        await db[name].delete_many({})

    now = utcnow()

    # --- 14 AI agents -------------------------------------------------------
    agents: list[Agent] = []
    agent_id_by_key: dict[str, str] = {}
    for index, (key, name, designation, department, icon, colour, completed, resp, skills) in enumerate(AGENTS):
        agent = Agent(
            key=key,
            name=name,
            designation=designation,
            department=department,
            icon=icon,
            color=colour,
            responsibilities=resp,
            skills=skills,
            status="Working" if index % 3 == 0 else "Active",
            tasks_completed=completed,
            performance_score=score_for(completed),
            created_at=now - timedelta(days=120 - index),
        )
        agents.append(agent)
        agent_id_by_key[key] = agent.id
    await db.agents.insert_many([a.model_dump() for a in agents])

    # --- 15 departments ----------------------------------------------------
    departments = [
        Department(
            name=name,
            lead_agent_id=agent_id_by_key[key],
            lead_agent_name=next(a.name for a in agents if a.key == key),
            budget_inr=budget,
            spent_inr=spent,
            focus=focus,
            status="Operational" if budget else "Standby",
        )
        for name, key, budget, focus, spent in DEPARTMENTS
    ]
    await db.departments.insert_many([d.model_dump() for d in departments])

    # --- tasks -------------------------------------------------------------
    tasks: list[Task] = []
    for index, (title, description, key, priority, status, budget, output) in enumerate(TASKS):
        agent = next(a for a in agents if a.key == key)
        created = now - timedelta(days=max(1, len(TASKS) - index))
        tasks.append(
            Task(
                title=title,
                description=description,
                agent_id=agent.id,
                agent_name=agent.name,
                department=agent.department,
                priority=priority,
                status=status,
                source="ai_ceo" if index % 4 == 0 else "founder",
                budget_inr=float(budget),
                requires_approval=budget > 0,
                approval_status="pending" if budget > 0 else "not_required",
                output=output,
                created_at=created,
                updated_at=created + timedelta(hours=6),
            )
        )
    await db.tasks.insert_many([t.model_dump() for t in tasks])

    # --- customers ---------------------------------------------------------
    customers = [
        Customer(
            name=name,
            company="" if company == "—" else company,
            kind=kind,
            plan=plan,
            mrr_inr=float(mrr),
            status=status,
            city=city,
            contact_email=email,
            satisfaction=satisfaction,
            owner_agent="AI Sales Agent" if status == "lead" else "AI Customer Support Agent",
            created_at=now - timedelta(days=max(1, (now.date() - date.fromisoformat(since)).days)),
        )
        for name, company, kind, plan, mrr, status, city, email, satisfaction, since in CUSTOMERS
    ]
    await db.customers.insert_many([c.model_dump() for c in customers])

    # --- projects ----------------------------------------------------------
    projects = [
        Project(
            name=name,
            client_name="" if client == "Internal" else client,
            kind=kind,
            status=status,
            progress=progress,
            budget_inr=float(budget),
            team=team,
            deadline=deadline,
            description=description,
            created_at=now - timedelta(days=index * 9 + 4),
        )
        for index, (name, client, kind, status, progress, budget, team, deadline, description) in enumerate(PROJECTS)
    ]
    await db.projects.insert_many([p.model_dump() for p in projects])

    # --- transactions ------------------------------------------------------
    transactions = [
        Transaction(
            kind=kind,
            label=label,
            amount_inr=float(amount),
            category=category,
            requested_by=requested_by,
            approval_status=status,
            note=f"{category} — recorded by {requested_by}",
            created_at=now - timedelta(days=days_ago),
            decided_at=now - timedelta(days=max(0, days_ago - 1)) if status != "pending" else None,
        )
        for kind, label, amount, category, requested_by, status, days_ago in TRANSACTIONS
    ]
    await db.transactions.insert_many([t.model_dump() for t in transactions])

    # --- reports -----------------------------------------------------------
    reports = [
        Report(
            title=title,
            report_type=report_type,
            department=department,
            agent_id=next((a.id for a in agents if a.name == agent_name), None),
            agent_name=agent_name,
            summary=summary,
            content=content,
            status="final",
            created_at=now - timedelta(days=index * 4 + 2),
        )
        for index, (title, report_type, department, agent_name, summary, content) in enumerate(REPORTS)
    ]
    await db.reports.insert_many([r.model_dump() for r in reports])

    # --- the seeded AI CEO objective ---------------------------------------
    objective = OBJECTIVE.model_copy(deep=True)
    by_name = {a.name: a for a in agents}
    for item in objective.plan:
        agent = by_name.get(item.agent_name)
        if agent:
            item.agent_id = agent.id
            item.department = agent.department
    objective.summary = OBJECTIVE.summary
    objective.created_at = now - timedelta(days=1)
    objective.task_ids = [t.id for t in tasks if t.source == "ai_ceo"][:6]
    await db.objectives.insert_one(objective.model_dump())

    # --- audit trail -------------------------------------------------------
    activity = [
        ActivityLog(actor=actor, action=action, detail=detail, kind=kind, created_at=now - timedelta(days=days, hours=2))
        for actor, action, detail, kind, days in ACTIVITY
    ]
    await db.activity_log.insert_many([a.model_dump() for a in activity])

    print(
        f"Seeded ZENVORA AI: {len(agents)} agents, {len(departments)} departments, {len(tasks)} tasks, "
        f"{len(customers)} customers, {len(projects)} projects, {len(transactions)} transactions, "
        f"{len(reports)} reports, {len(activity)} activity entries."
    )


if __name__ == "__main__":
    asyncio.run(seed())
