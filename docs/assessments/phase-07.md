# Phase 7 - Safety, reliability and API documentation

## What changed

Provider responses are structurally checked at both Python and Express boundaries. Unsupported parts (including function calls), invalid counts and oversized outputs are rejected. Thought parts are not returned. The prompt keeps instructions separate from untrusted question/evidence. The gateway does not send tool definitions and model text is never interpreted as executable commands. API responses are marked non-cacheable. The existing worker checks tenant membership, tool allowlists, independent approval and simulated quotas. The updated lifecycle test proves failed steps are not automatically replayed, malformed provider output fails safely, and expired claims are failed. No real external tool or live model calls occur during tests.

## Run and evidence

From the project root, with Docker Desktop running and Phase 6 installed:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\verify-phase7.ps1
```

Stop host application terminals and stop the Phase 6 API/web/gateway before testing. Database tests create synthetic tenants and delete their records in finally blocks. Use only the local development database, not production. The script leaves database/Redis running and stores evidence under `.cache/phase7-evidence/` (ignored by Git). It does not build images automatically. Rebuild/start with `scripts/start-phase6.ps1`, then run `node scripts/smoke-phase6.mjs`. Optional browser checks use `scripts/browser-phase7.ps1 -InstallBrowser`; Chromium downloads into `.cache` and consumes additional disk space. Password is entered interactively and never stored in the package. Review test logs before sharing; do not upload secrets or real data.

## Assessment 12 matrix

| Risk | Mechanism / evidence |
|---|---|
| Prompt injection | Instruction/data separation test; no tool definitions; sandbox tool policy. Not a guarantee against live model manipulation. |
| Tenant isolation | Existing Phase 2 integration tests verify foreign-resource denial and tenant-scoped retrieval. |
| Unauthorized tools | Phase 2 allowlist tests and Phase 5 runtime allowlist; ECHO only. |
| Malformed output | New Python tests and Express output validator; Phase 5 integration failure scenario. |
| Provider outage | Simulated gateway 502, explicit fallback and failed workflow step with no automatic replay. |
| Infinite loop | Bounded linear workflow, no dynamic steps; deadline and stale claim test. |
| Cost limits | Simulated token reservations; Phase 5 zero-quota test. Live RAG is not metered. |
| Retries | Gateway retries explicit 429/503 only; worker fails expired/ambiguous claims. No automatic job retry. |

## Assessment 13 evidence

See `docs/api/README.md`, OpenAPI JSON, Postman collection, internal FastAPI Swagger and generated schema. Public response schemas are intentionally open. No secret values are included. Run CI and record actual local results; do not report unrun tests as passed.

## Known limitations

Full Docker/Prisma/browser execution needs local verification. No live LLM adversarial evaluation, no proof of universal prompt injection resistance, no production-grade distributed rate limiting or live billing, and no real tool integration. Docker mock-only. Deployment and incident exercise are Phase 8. Phase 7 adds no migration and preserves Phase 6 requirements and Dockerfile changes.
