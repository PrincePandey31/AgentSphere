# AgentSphere

Multi-tenant AI agent, knowledge and workflow automation platform — Phase 1 of 8.

The first phase establishes a working development foundation, typed relational data model, pgvector storage, Redis, Express, FastAPI and a Next.js infrastructure status dashboard. Cloud AI integration is planned for Phase 4. No local model runtime or AI API key is required in this phase.

## Prerequisites

Windows PowerShell 5.1+; Node.js 22.18+ on the 22 line or Node.js 24 LTS recommended; npm; Python 3.11–3.13; Git; Docker Desktop using Linux containers and Compose v2. Internet access is required for dependency and container downloads. Run only AgentSphere's services if RAM is limited.

## Setup

Extract the Phase 1 ZIP outside the destination project and run its `install.ps1`. Default destination: `P:\AgentSphere`. The installer generates a random local PostgreSQL and Redis password in an ignored `.env`, installs shared npm workspaces, creates the Python virtual environment, starts PostgreSQL and Redis, generates Prisma Client and applies the baseline migration. It runs verification unless `-SkipTests` is supplied. Use `-Resume` only after the first copy completed; it will not overwrite your files or regenerate existing credentials. If Docker ports are already in use, stop the conflicting project or change the port and matching connection URL in `.env` before resuming. Do not publish `.env`.

## Run locally

From the project root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-dev.ps1
```

This opens three separate PowerShell windows. Alternatively run `npm run dev:api` and `npm run dev:web` in separate root terminals, and from `services/ai-gateway` run `.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8011` in a third terminal.

| Service | Address |
|---|---|
| Web | http://localhost:3010 |
| API health | http://127.0.0.1:5010/health |
| API readiness | http://127.0.0.1:5010/ready |
| Python health | http://127.0.0.1:8011/health |
| Python Swagger | http://127.0.0.1:8011/docs |
| PostgreSQL | 127.0.0.1:5435 |
| Redis | 127.0.0.1:6381 |

## Verify

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify-phase1.ps1
# Optional build check when sufficient RAM and disk are available:
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify-phase1.ps1 -BuildFrontend
```

Stop the three application terminals with Ctrl+C. `docker compose stop` stops the databases while retaining their volumes. `docker compose up -d --wait` restarts them. Do not use `docker compose down -v` unless intentionally destroying local project data. Docker's images and volumes normally live on Docker Desktop's configured disk, not necessarily P:.

## Git

The installer initializes Git if needed but does not commit or push automatically. Review `git status` and `git diff --cached` after staging. Commit the npm lockfile created by installation. The `.env`, virtual environment, caches and generated Prisma client must remain ignored. Run `npm audit` to review advisories before publishing; do not use force upgrades without testing.

## Design and phase evidence

- [Foundation architecture and ER diagram](docs/architecture/foundation.md)
- [Phase 1 assessment and verification](docs/assessments/phase-01.md)
- Prisma schema: `apps/backend/prisma/schema.prisma`
- Initial SQL migration: `apps/backend/prisma/migrations/202612140001_foundation/migration.sql`

All data in this educational project must be synthetic. This phase is local-only and must not be exposed to the public internet. Authentication, business APIs, provider integration, RAG, workflows, usage enforcement, CI/CD and deployment come in later phases.
