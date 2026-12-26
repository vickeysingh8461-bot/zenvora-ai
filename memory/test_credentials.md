# Test credentials — ZENVORA AI

Single role: **Founder**. No email/password, no signup.

| Account | Credential | How to use |
|---|---|---|
| Founder (Vickey Singh) | PIN `1234` | `/login` → type `1234` into `login-pin-input` (or tap the on-screen keypad) → **Enter the console** (`login-submit-button`) |

The login page shows a demo hint line (`login-demo-hint`) with the PIN, because the app is a demo.

Changing the PIN is done in **Company Settings** (`/settings`, `settings-current-pin-input` +
`settings-new-pin-input` + `settings-pin-submit-button`). If a test changes it, change it back to
`1234` or note the new value here.

## API-only access (curl / pytest)

```
curl -s -c /tmp/z.jar -X POST localhost:8001/api/auth/login \
  -H 'Content-Type: application/json' -d '{"pin":"1234"}'
curl -s -b /tmp/z.jar localhost:8001/api/dashboard/summary
```

A wrong PIN returns **401**. Any guarded route without the cookie returns **401**.

Default state after `python seed.py`: 14 agents, 15 departments, 24 tasks, 12 customers (8 active),
9 projects, 19 transactions (3 pending approvals), 6 reports, 14 audit entries, 1 AI CEO objective.

## AI model in use

`app_settings.llm_provider = gemini`, `llm_model = gemini-3-flash-preview` — the only key on this
install that serves requests. The shared Emergent key is over its platform budget; the OpenAI and
Anthropic keys entered were rejected as invalid. Change it in Company Settings (`/settings`).
