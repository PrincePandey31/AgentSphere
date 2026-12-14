# Phase 3 - AI SaaS frontend

## Scope
Assessment 01 implementation begins here: authenticated workspace, agent settings, prompt versions, tool configuration, saved structured workflows, knowledge source list, execution history and monthly usage. Knowledge upload/indexing requires Phase 4; live inference, step traces and approval actions require Phase 5. No fake AI responses, usage records or execution histories are created. Full assessment 01 is not complete until those features work end to end. Platform-admin UI and full browser automation are not included yet.

## Setup
Install and verify Phases 1 and 2 first. Stop dev terminals, leave Docker Desktop running. Extract Phase 3, then run `install.ps1 -Destination P:\AgentSphere` from the extracted package. It uses hash checks, makes source backups in ignored `.cache`, preserves the database and secrets, and can be rerun after dependency/test failures. There is no new migration. Run `npm run seed:demo` if demo accounts do not already exist. Existing seed passwords are not reset. Run `scripts/start-dev.ps1`, browse http://localhost:3010 and sign in using your existing credentials or create a new synthetic organization.

## Architecture
Next.js App Router client UI uses React and TanStack Query. Queries are scoped to a separate per-session QueryClient. Login/refresh tokens remain in memory; a reload requires another login. Refresh is single-flight with one retry, and logout calls the server before clearing client state. The Next rewrite proxies `/api/v1` to the Express API (`AGENTSPHERE_API_ORIGIN`, default `http://127.0.0.1:5010`). Set this before Next starts/builds if needed. Do not expose the dev server publicly; production HTTPS, cookie/session hardening, reverse proxy and distributed rate limits are deferred.

Express remains authoritative. UI role restrictions improve usability but do not replace authorization. New routes use authenticated tenant ID and existing composite relationships. Workflow steps are limited by the agent's configured maximum; tool steps must reference currently allowed tools when saving. Execution must revalidate tool grants and limits in Phase 5. Workflow definitions are stored as version 1 JSON in the existing Workflow table; this is a schema format version, not release history. Updates are last-write-wins in this phase. Existing execution detail returns up to 100 approval and usage events each; per-step traces are not yet available. Most lists paginate in 50-record pages; nested prompts, allowlists and workflows show the first page only. Overview counts explicitly refer to first-page records.

## Routes added
- GET /api/v1/agents/:id/workflows
- POST /api/v1/agents/:id/workflows, body {name,steps}
- PATCH /api/v1/agents/:id/workflows/:workflowId, body {name,steps}
- GET /api/v1/executions/:id

Steps: MODEL {instruction}, TOOL {toolId}, APPROVAL {instruction}, each with type. Agent ownership is checked; owner/builder can write. Cross-tenant access returns 404 or 403. No external tools are invoked.

## Demonstration
1. Register a synthetic owner or log in with a seeded account.
2. Create an agent with 8 steps and 2000 tokens. Open it and publish two prompt versions.
3. Register a tool in Tools. Open the agent and allow it.
4. Save a workflow with MODEL, TOOL and APPROVAL steps. Reopen and edit/reorder it. Refresh the browser, sign in again and verify persisted data.
5. Open Usage, change quota as owner, inspect Audit and Team. Sign out and sign in as auditor; verify read-only access.
6. Open Knowledge and Executions; explain the pending capabilities and honest empty states.

## Tests and evidence
`npm run test:web` uses Node's test runner to check workflow validation, API errors, refresh concurrency, session expiration and logout. `npm run test:phase2` now also covers workflow creation/update, tenant boundaries, tool allowlist rejection, step limits and role checks. Run `scripts/verify-phase3.ps1` for type checks, tests and frontend build. Capture actual terminal results and UI screenshots. The archive creator could not run the full build, Docker integration suite or Windows installer; do not present them as passed without local evidence. React component tests, Playwright, full browser/accessibility testing and runtime workflow controls are deferred.
