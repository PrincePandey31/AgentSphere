# AgentSphere

Multi-tenant AI agent, knowledge and workflow automation platform built for an advanced hands-on software assessment.

## Stack

Next.js, React, TypeScript, Express, Prisma 7, PostgreSQL + pgvector, Redis, FastAPI, Docker Compose and Nginx. The private gateway supports Gemini over HTTPS; the Docker assessment demo uses mock AI and no local inference. PostgreSQL-backed worker replaces a separate BullMQ process to limit memory use.

## Run locally (Windows)

Prerequisites: Node 22.18+ (22 line) or 24 LTS, Python 3.11-3.13, Git, Docker Desktop with Linux containers, PowerShell. Install phases 1-8 in order on `P:\AgentSphere`; retain `.env`, package-lock and existing secrets. If starting from source, copy `.env.example` to `.env`, replace database/Redis placeholders and the URL passwords with strong random hex values; generate independent 64-character hex secrets for JWT, encryption and gateway. Never use example values. From project root:

```powershell
npm ci
python -m venv services/ai-gateway/.venv
& .\services\ai-gateway\.venv\Scripts\python.exe -m pip install -r services/ai-gateway/requirements.txt
docker compose up -d --wait
npm run db:generate
npm run db:migrate
npm run seed:demo
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-phase6.ps1
```

Seed demo once only; if tenant already exists, use its existing password. Local website `http://localhost:8096`; host development `scripts/start-dev.ps1` uses 3010/5010/8011. DB and Redis bind loopback 5435/6381. Do not run duplicate host and container workers during tests.

## Phase 8 commands

From project root (PowerShell with execution policy allowing local scripts):

```powershell
.\scripts\phase8\seed-demo.ps1
.\scripts\phase8\backup.ps1
$dump = Get-ChildItem .\.cache\backups\*.dump | Sort-Object LastWriteTime -Descending | Select-Object -First 1
.\scripts\phase8\restore.ps1 -BackupFile $dump.FullName
.\scripts\phase8\monitor.ps1
.\scripts\phase8\verify.ps1
```

Before public deployment, run Phase 7 verification and incident drill privately. Restart app afterward. Ensure successful CI and security audits; no real data or paid provider keys. Inspect existing Tailscale listeners before choosing a free supported HTTPS port.

```powershell
.\scripts\phase8\publish.ps1 -HttpsPort 10000 -SecurityVerified -SyntheticDataOnly
.\scripts\phase8\unpublish.ps1 -HttpsPort 10000 -StopContainers
```

The publish script prompts for confirmation; URL comes from your current Tailscale DNS. Laptop, Docker and Tailscale must remain running. Funnel is public internet exposure, not cloud hosting. Public mode disables registration, uses mock AI and caps request rate. Keep credentials private.

## Demo users

Slug `agentsphere-demo`; `owner@agentsphere.example`, `builder@agentsphere.example`, `operator@agentsphere.example`, `auditor@agentsphere.example`. Use previously generated passwords. Do not publish them. Phase 8 synthetic data: Support Assistant, approval-required ECHO, reviewed workflow and support policy. Run as operator/builder, approve as a different owner.

## Documentation and checks

- `docs/PROJECT-REPORT.md` - scope, architecture, assessment coverage, demo accounts and limitations.
- `docs/runbooks/phase8-operations.md` - publishing, backup, restore and monitoring.
- `docs/assessments/phase-08.md` - incident mapping and RCA template.
- `docs/api/openapi.json` and `docs/api/AgentSphere.postman_collection.json` - API reference.
- `scripts/verify-phase7.ps1` - full host quality tests; `scripts/phase8/incident-drill.ps1` - incident suites; `scripts/phase8/verify.ps1` - audit, guard and local smoke checks.

Phase 8 also adds `apps/backend/tests/phase8.test.ts`; to add it to CI without overwriting your existing workflow, insert `npm exec -w @agentsphere/backend -- tsx --test tests/phase8.test.ts` after the Phase 7 test in `.github/workflows/quality.yml`. Public registration returns 403 (`REGISTRATION_DISABLED`); private mode retains the original OpenAPI behavior.

Evidence stays under `.cache/`; never commit backup files or credentials. Test status and public URL must be verified by the operator. No claims of production readiness or completed evaluation: live workflow model usage, real external tools, live LLM safety, cloud VM hosting, and continuous monitoring remain limited or pending. Public model requests are simulated; private Gemini knowledge calls are not protected by workflow cost controls.
