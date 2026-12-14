# Phase 2 - Authentication, tenancy and platform API

This phase extends Phase 1 without recreating the database. It contributes to assessments 02 and 04. The application is still a local educational development system, not a completed production security solution.

## Run

Stop the API process, run the Phase 2 installer and then `npm run seed:demo` (optional). Start with `scripts/start-dev.ps1`. The demo password is randomly generated and printed only when the demo organization is created; repeated runs refuse to change it. Keep credentials private. No API key from an AI provider is needed.

## API

Base URL: `http://localhost:5010/api/v1`. JSON bodies, `Authorization: Bearer <accessToken>` unless noted. The login response contains a short-lived access token (15 minutes) and a refresh token (7-day absolute session lifetime). Refresh tokens rotate on use; only one concurrent refresh can succeed. Logout revokes the session, including outstanding access tokens. Clients must protect both tokens. Phase 3 will add the actual login/dashboard UI and browser session strategy. The existing Phase 1 frontend is unchanged.

| Method | Path | Body or purpose |
|---|---|---|
| POST | /auth/register | email, password (12-128 chars), displayName, organizationName, slug; creates tenant/owner/subscription atomically |
| POST | /auth/login | email, password, slug |
| POST | /auth/refresh | refreshToken; no access token required |
| POST | /auth/logout | revoke current session |
| GET | /me | current user, tenant, role |
| GET, POST | /members | owner only; create new user with email, password, displayName, role (BUILDER/OPERATOR/AUDITOR) |
| DELETE | /members/:id | remove non-owner membership and revoke sessions |
| GET, POST | /agents | list or create (name, maxSteps, maxTokens) |
| GET, PATCH | /agents/:id | read or update name, limits, status |
| GET, POST | /agents/:id/prompts | list versions or append content (immutable history) |
| GET, POST | /tools | list or create name, schema (JSON object), requiresApproval |
| PUT | /tools/:id/secret | owner only; secret (write only, encrypted) |
| GET | /agents/:id/tools | list allowed tools |
| PUT, DELETE | /agents/:id/tools/:toolId | allow/disallow a tenant-owned tool |
| GET | /knowledge | metadata only; ingestion comes later |
| GET | /executions | read-only execution listing |
| GET | /audit | owner/auditor |
| GET, PATCH | /subscription | quota display and owner updates (monthlyTokenLimit, monthlyCostLimitMicros, both integers) |
| GET | /usage | UTC current-month totals, cost in micros as string |
| GET, POST | /api-keys | owner only; create name, days (1-30); returns raw key only once |
| DELETE | /api-keys/:id | revoke key |

List endpoints accept `?page=1` with 50 records per page. Read-only API keys use `X-API-Key` and are limited to GET /agents and GET /agents/:id. They cannot be used for other operations. Errors have `{error:{code,message}}`; resource IDs from other tenants return 404. The owner can configure quotas but runtime enforcement belongs to the orchestration phase.

## Design choices

- The tenant comes from a verified JWT session or hashed API key, never from a body or a caller-supplied tenant header. Membership is rechecked on each authenticated request. All resource queries include tenant ID; composite foreign keys from Phase 1 additionally prevent cross-tenant links.
- Node crypto scrypt with per-password random salt; HS256 JWT with fixed algorithm, issuer, audience, expiration and signature validation; refresh tokens and API keys are stored as SHA-256 hashes of high-entropy random values. The small JWT implementation is educational and should be replaced with a maintained, independently reviewed library before production.
- AES-256-GCM secret storage uses random IVs and tenant/tool IDs as authenticated associated data. The encryption key stays in ignored `.env`. Back it up securely, separately from the database. Losing it makes stored credentials unreadable. Never insert credentials into tool schema or prompt content.
- Prompt versions allocate a sequence number under a row lock. Sensitive mutations and their audit records are in one transaction. Audit metadata deliberately excludes passwords, tokens and tool secrets. Audit records are not tamper-proof against privileged database users.
- The initial registration creates a new identity and tenant. Owner provisioning currently creates only new identities, not invitations for existing users. No global platform administrator role yet. Builders can edit agents, tools, prompts and allowlists; operators/auditors can read tenant data but cannot write those resources. Auditor can inspect audit logs.
- Local single-process throttling protects auth endpoints; a shared distributed limiter, managed secrets/key rotation, HTTPS, stricter schema validation, frontend CSRF/session design, prompt injection and output defenses, execution-time tool enforcement and quota reservation are outstanding. Tool definitions are configuration only: no URL is called and no external tool executes in this phase.

## Evidence

Run `scripts/verify-phase2.ps1`. Tests cover Phase 1 regressions, pure crypto functions and actual database-backed API requests. The integration test uses randomly named synthetic tenants, cleans them up in `finally`, and tests cross-tenant requests, auditor denial, concurrent prompt versions, secret handling, restricted API keys and concurrent refresh. Run only on a local development database; a crash could leave synthetic test records. Save the actual terminal output as assessment evidence. Do not claim unexecuted tests passed.
