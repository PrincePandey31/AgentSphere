# AgentSphere | Final project report

**Project:** Multi-tenant AI agent, knowledge and workflow automation platform  
**Learner:** Prince Pandey  
**Repository:** https://github.com/PrincePandey31/AgentSphere (verify availability)  
**Deployment URL:** Record the actual verified Tailscale URL after publication.

## Overview

AgentSphere provides organizations with a workspace for AI agents, versioned prompts, approved tools, knowledge ingestion, retrieval, structured workflows, human approvals, usage simulation and execution traces. Next.js provides the browser UI, Express owns business data and authorization, FastAPI encapsulates processing and provider calls, PostgreSQL with pgvector stores durable data and embeddings, and Redis supports infrastructure readiness and caching foundation. No local model weights are required. The private gateway supports a Gemini REST adapter; the public Docker demo uses deterministic mock AI. Worker execution uses a PostgreSQL queue rather than BullMQ to reduce footprint.

## Architecture

```mermaid
flowchart LR
  U[Browser] --> T[Tailscale Funnel HTTPS]
  T --> N[Nginx loopback gateway]
  N --> W[Next.js]
  N --> A[Express API and worker]
  A --> D[(PostgreSQL + pgvector)]
  A --> R[(Redis)]
  A --> G[FastAPI mock gateway]
```

PostgreSQL owns tenant data; composite relations constrain cross-tenant references. Application authorization derives tenant identity from sessions or scoped API keys. Prompt versions, workflow definitions, execution state, token reservations and approval records are persisted. Tools are restricted to sandbox ECHO and approval policies; model output does not become executable tool calls. See `apps/backend/prisma/schema.prisma` for the 18-model schema and earlier assessment docs for detailed ER and data flows. Example execution: builder creates active agent and prompt; creates workflow with approved tool; operator queues execution; worker claims job and reserves simulated units; owner approves; worker completes; audit and trace are available for review.

## Assessment coverage (implementation scope, not score)

| Assessment | Phase | Evidence / limitation |
|---|---|---|
| 01 AI SaaS frontend | 3-5 | Dashboard, forms, workflow editor, knowledge, execution UI; browser checks optional |
| 02 AI platform backend | 2-5 | Tenant, agent, prompt, usage and execution APIs |
| 03 AI data architecture | 1-5 | Prisma migrations and pgvector |
| 04 AI platform security | 2,7-8 | JWT, RBAC, isolation, encrypted secrets, scoped keys, bounded public demo |
| 05 Python document pipeline | 4 | TXT/MD/CSV; small upload limits; no PDF/DOCX |
| 06 FastAPI gateway | 4,7 | Mock and Gemini adapters, streaming internal; live verification required |
| 07 orchestration | 5 | Mock inference and ECHO; no real external action |
| 08 provider integrations | 4-5 | Gemini adapter requires actual key/test; mock adapter and pgvector; external tools incomplete |
| 09 Docker infrastructure | 6 | Dockerfiles, Compose, health and limits |
| 10 governance | 6 | Versioned prompts, review guidance, release manifest; branch protection manual |
| 11 CI/CD and evaluations | 6-7 | Security gates, mock evaluation datasets; CI status must be recorded; automated cloud deploy not implemented |
| 12 safety and reliability | 7 | Synthetic injection, outage, quota and isolation tests; not proof of live LLM resistance |
| 13 API documentation | 7 | OpenAPI and Postman; not exhaustive response schemas |
| 14 deployment | 8 | Laptop Funnel, mock-only public demo, operational scripts; not a cloud VM |
| 15 incident simulation | 8 | Test-based incident drills, restore verification and RCA template |

## Demo accounts

Organization slug: `agentsphere-demo`. Owner: `owner@agentsphere.example`; builder: `builder@agentsphere.example`; operator: `operator@agentsphere.example`; auditor: `auditor@agentsphere.example`. Passwords are generated or reset locally and intentionally not included. Share only privately with authorized evaluators; never publish owner credentials. Phase 8 seed uses existing owner account and adds synthetic support agent, prompt, approval-required ECHO tool, workflow and knowledge document. Initiate a run as builder/operator and approve as a different owner. Seed does not start executions or reset passwords.

## Validation and submission

Record actual npm audit, pip audit, Phase 7 tests, Phase 8 guard test, Docker health, public smoke, incident and restore reports. Do not claim a passing score or deployment until evidence exists. Follow `docs/runbooks/phase8-operations.md`. Public demo is laptop-dependent; use only synthetic data and shut Funnel off after evaluation. A permanently available cloud deployment and live integration evidence may still be required by the evaluator; obtain approval for equivalent hosting and mock scope.
