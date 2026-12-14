# Phase 6 — Containerization, governance and CI

## Scope
Assessment 09: Docker infrastructure. Assessment 10: Git and prompt governance. Assessment 11: CI and evaluation foundation. Deployment approvals and real deployment remain Phase 8 work; see limitations.

## Start on Windows
Stop Phase 5 app terminals (do not stop unrelated projects). Docker Desktop must be running Linux containers. From the project root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-phase6.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify-phase6.ps1
```

Open http://localhost:8096; API `/api/v1`, readiness `/ready`. PostgreSQL and Redis reuse Phase 1 volumes and loopback ports. The worker runs inside the API (no separate worker or vector service). FastAPI, frontend and API do not publish host ports. Nginx is loopback-only and HTTP only, not a public deployment. The gateway uses mock mode regardless of local `.env` Gemini settings. No cloud calls are made by this configuration. Credentials are passed at runtime; none are copied into build context. If changing database passwords manually, update the existing DB role and Redis configuration consistently before starting.

`migrate` exits 0 on success; this is expected. Build images sequentially to reduce peak load. The two Node runtime images share dependency layers but include dev dependencies for Prisma/tsx; this trades image size for simple reproducibility. Runtime container limits total 1984 MiB, excluding the one-shot migration (512 MiB), Docker VM and builds. Docker Desktop may store images on C:. Stop with `scripts/stop-phase6.ps1`; never run `down -v` on the local project unless intentionally destroying data.

## Demo data
Use your previous demo accounts. For a new database only, `docker compose -f compose.yml -f compose.phase6.yml exec api npm run seed:demo`. A preexisting demo tenant causes the seed to refuse to change passwords. No need to seed again.

## CI
Commit the root package-lock.json from the existing npm installation; npm ci and Docker builds require it. On pull requests and main pushes, the workflow creates an isolated database on the runner, installs dependencies, runs npm/pip security gates, executes tests, builds images and smoke-tests the proxy. It does not publish images or deploy. High/critical dependency findings fail CI intentionally; review and update compatible dependencies rather than disabling the gate. npm dependencies use the committed lockfile; Python requirements and Docker base tags are not digest-pinned. A Windows lockfile missing Linux optional binaries may need regeneration in a clean environment and review. CI cleanup deletes only the ephemeral runner volumes.

## Governance
See `docs/governance/prompt-review.md`. Record a clean committed release with `node scripts/release-manifest.mjs` (write output outside the repository). The release manifest is source provenance, not a signed SBOM or deployed image attestation.

## Evidence to collect
- `docker compose -f compose.yml -f compose.phase6.yml ps -a` with migration exit 0, other services healthy.
- Browser screenshot of dashboard at 8096 and readiness JSON.
- Local smoke and pytest output.
- GitHub Actions success and independent review evidence.
- Reviewed release commit/tag and manifest. Do not publish secrets or private data.

## Limitations
No production TLS, image registry publishing, automatic deployment, real tool integrations or live AI spending control. Live provider remains private Phase 4 development only. Docker builds and CI must be verified locally/remotely. The mock prompt contract tests do not prove LLM safety. Phase 7 adds further safety/API docs; Phase 8 covers deployment, operational evidence and incident drills.
