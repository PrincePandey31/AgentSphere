# Phase 4: Knowledge and model gateway

Covers assessment 05 (document pipeline), 06 (model gateway), and the model/vector components of 08. External tool API execution remains Phase 5. The gateway uses existing FastAPI/httpx dependencies and listens on loopback. No new migrations or containers.

## Install and operate

Run the ZIP installer after Phase 3, then `scripts/start-dev.ps1`. Log in as owner or builder. Open Knowledge, upload `docs/samples/support-policy.txt`, select Ask AI, and ask about refunds. Mock mode is the default: hash vectors and an excerpt, not a real language model. Search and ask return retrieved source chunks and cosine similarities, not validated claim-level citations. Operators can search but cannot generate; auditors can list sources only. Re-upload identical bytes to re-index the same source; replacement is transactional. Failed indexing leaves previous committed state unchanged; a new failed upload is reported as an error, not persisted as a failed job.

To use Gemini, edit the root `.env` with `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL` and `GEMINI_EMBED_MODEL` as permitted by your account. Restart both backend and gateway, then re-upload documents. Embeddings from different providers/model IDs never mix. Use synthetic data only. Free access is not guaranteed; keep billing disabled if you need zero cost. No browser-exposed key. Provider health is a configuration check, not a remote probe.

## Contracts

Express authenticated routes under `/api/v1`: GET `/knowledge/provider`, POST `/knowledge/ingest` (`name`, base64 `data`), POST `/knowledge/search` and `/knowledge/ask` (`question`, optional `sourceId`). Existing GET `/knowledge` lists sources. Maximum upload 32 KiB, 12000 decoded characters, TXT/MD/CSV. Overlapping chunks of 1200 characters, stride 1000. PostgreSQL cosine distance ranks up to five same-tenant and same-model chunks. Hash mode is lexical approximation only; no ANN index or benchmark claim.

Internal FastAPI `/v1/ingest`, `/v1/embed`, `/v1/generate`, `/v1/stream`, `/v1/providers/health` require `X-Gateway-Key`. The SSE endpoint streams provider deltas or a labeled mock response; browser RAG currently uses nonstreaming `/knowledge/ask`. HTTP calls have bounded timeouts; one retry only on explicit 429/503 for nonstreaming requests; stream interruptions are errors, never silently retried. Optional `AI_MOCK_FALLBACK=true` applies only to nonstreaming generation, never embeddings. Actual token metadata returned when available; no monthly usage ledger for playground calls yet. Prompt instructions and absence of tool execution are defense-in-depth, not proof against prompt injection. Do not expose live provider mode publicly until Phase 5 quota and abuse controls are implemented. No PDF/DOCX parsing, durable ingestion worker or source deletion in Phase 4.

## Evidence

Run `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/verify-phase4.ps1` for Python tests, mock-injected PostgreSQL integration checks, TypeScript checks and frontend build. Capture results and a screenshot of upload, retrieval and answer. For live integration evidence, manually switch to Gemini using your own key and capture a successful answer with provider=gemini; do not expose secrets. The packaging environment ran Python tests and syntax checks only. No live key, Windows PowerShell, Docker/Prisma integration or full frontend build was available here.
