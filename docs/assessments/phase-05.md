# Phase 5 - Workflow execution

The Express process polls PostgreSQL every second (one active step per process). Execution is the durable queue. Atomic claims, row locks and lease expiration avoid replaying uncertain work. This replaces planned BullMQ to reduce dependencies; Redis is still used for existing health checks. No extra process is required. Restart the API to restart the worker. A crash during a claim eventually fails that run; create a new run deliberately rather than retrying uncertain work. Runs expire after 30 minutes, including approval waiting. At most 20 configured steps and 10 unfinished runs per tenant. There is no external side-effecting tool or dynamic model-driven tool selection.

## Demo

1. Seed demo accounts if needed (`npm run seed:demo`), log in as builder.
2. Create or activate an agent, set maxTokens to 10000 and publish a short prompt. Register a tool with schema `{"kind":"ECHO"}`, approval required, and allow it for the agent.
3. Save a workflow with MODEL (Summarize), TOOL (select Echo), then MODEL (Finalize). In Executions, choose the agent/workflow, enter synthetic text, and queue. Refresh status. Sign out as builder, sign in as owner, open the run and approve. Refresh to see SUCCEEDED. An initiator cannot approve their own run; a single-owner org should start as builder/operator for an approval demo.
4. Test cancellation, disallowed tools and quota failure. Use only synthetic data.

## APIs

POST `/api/v1/agents/:id/executions` {workflowId,input,idempotencyKey} returns 202, or 200 for the same key and request; different request with same key returns 409. GET `/api/v1/executions/:id` includes trace, output and approval/usage events. POST `/api/v1/executions/:id/cancel`, POST `/api/v1/executions/:id/decision` with `{"decision":"APPROVED"}` or `REJECTED`. Tenant and role enforced. All human tenant members can view execution history. Owner/builder/operator can cancel. Only a non-initiating owner can decide. Tool allowlist and initiating member permissions rechecked before each step.

## Limits and accounting

Workflow MODEL calls the private `/v1/workflow-mock` gateway endpoint, independent of configured Gemini mode. The prompt, previous output and input are truncated to 500 characters each. Responses are explicitly simulated. Input units are UTF-8 bytes and output reservation 600 units, NOT actual model token counts. Reservations are committed before work, retained even on failure/cancellation. Subscription row lock serializes reservations and quota updates. `WORKFLOW_MOCK_COST_PER_TOKEN_MICROS` defaults to 0, integer 0..1000; positive values simulate charges, never actual billing. Monthly cost and token limits and per-run token limit apply only to workflow reservations. Phase 4 knowledge playground is separate and unmetered; its live Gemini mode is for private development only. Do not publicly expose live mode. Real external tools, real workflow Gemini inference, precise billing, queue retries and distributed recovery remain incomplete. No external network request is initiated by mock runs. Do not treat mock results as live integrations or production security guarantees.

## Tests

Stop API before running `scripts/verify-phase5.ps1`; tests insert synthetic tenants and remove them afterward. This runs Prisma checks, policy tests, database/API integration, previous platform tests, frontend tests, Python tests, and frontend build. No real API keys required. Do not run tests against production data. Type checking, migrations, Windows installer and DB integration must be verified locally.
