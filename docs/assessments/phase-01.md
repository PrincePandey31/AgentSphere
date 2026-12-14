# Phase 1 — Foundation and data architecture

Roadmap: eight development phases covering fifteen mandatory assessments. This phase primarily addresses assessment 03 (data architecture) and lays foundations for the other assessments. It is not a claim that assessment 03 or the complete project is already accepted. Provider configuration, actor authorization, immutable history enforcement, execution and quota enforcement are future work.

## Verification

Run `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify-phase1.ps1` from the root after the installer starts infrastructure. Add `-BuildFrontend` for a production build check (optional because of RAM/disk). The script fails on a failing native command. Node API tests cover successful readiness, dependency failure, invalid JSON, CORS and unknown endpoints. Database integration tests verify real Prisma connectivity, pgvector operations, invalid cross-tenant relationships, invalid limits, duplicate execution keys, negative usage and Redis authentication. Database fixtures are synthetic and rolled back. Python tests cover foundation health, readiness and invalid requests. These are not full authentication or RAG tests.

## Evidence to capture

- `docker compose ps` with healthy PostgreSQL and Redis.
- `npm run db:status` showing migration applied.
- Verification output and Next.js overview screenshot with four online services.
- Git commit and GitHub URL after you review staged files.

## Known limitations

No hosted model requests yet. No provider keys needed. No authentication, document upload or agent execution routes. The schema is a baseline, not a complete security boundary. No cloud deployment or production access. No fabricated test output is included; run the verification on your machine. Dependency lockfile is produced by the installer and should be committed.
