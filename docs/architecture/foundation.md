# Foundation architecture

```mermaid
flowchart LR
  U[Browser] --> W[Next.js]
  W --> A[Express API]
  W --> G[FastAPI gateway health]
  A --> P[(PostgreSQL + pgvector)]
  A --> R[(Redis)]
  G -. Phase 4 .-> M[Hosted AI provider]
```

Express owns the relational business data. FastAPI will perform document processing and model requests through a bounded interface; it does not own tenants, membership or billing. Redis is transient coordination infrastructure, not the authoritative system of record. Next.js server-rendered health data is fetched from the local services, not fabricated. The model provider is deliberately absent in Phase 1.

```mermaid
erDiagram
  TENANT ||--o{ MEMBERSHIP : contains
  USER ||--o{ MEMBERSHIP : joins
  TENANT ||--o{ AGENT : owns
  TENANT ||--o{ TOOL : owns
  AGENT ||--o{ PROMPT_VERSION : versions
  AGENT ||--o{ AGENT_TOOL : allows
  TOOL ||--o{ AGENT_TOOL : assigned
  TENANT ||--o{ KNOWLEDGE_SOURCE : owns
  KNOWLEDGE_SOURCE ||--o{ DOCUMENT_CHUNK : contains
  AGENT ||--o{ WORKFLOW : configures
  AGENT ||--o{ EXECUTION : runs
  PROMPT_VERSION ||--o{ EXECUTION : pins
  EXECUTION ||--o{ TOKEN_USAGE : records
  EXECUTION ||--o{ APPROVAL_EVENT : pauses
  TENANT ||--o{ AUDIT_RECORD : records
  TENANT ||--o| SUBSCRIPTION : limits
```

All tenant-owned rows reference a tenant. Composite foreign keys additionally prevent relationships across tenants and prevent an execution from referencing a different agent's prompt. The unique tenant + idempotency key and per-execution event keys are the foundation for retry safety. Database CHECK constraints enforce valid statuses, positive limits and nonnegative usage. These constraints do NOT enforce read isolation or authorization; Phase 2 must enforce tenant-scoped queries and RBAC, and subsequent tests must cover cross-tenant reads. A development database owner is used locally; a least-privilege deployment role is required before exposing the service. Global users and membership roles are separate. Platform administrator privileges will be designed in Phase 2.

Embeddings are nullable 768-dimensional vectors; Phase 4 must request compatible embeddings or migrate dimensions deliberately. No fake embeddings are stored outside the rolled-back database tests. Vector comparisons use parameterized SQL because Prisma does not directly support vector types. Exact searches are sufficient for small synthetic fixtures; add a vector index only when measured and ensure tenant filters are applied. Costs use integer micros (currency definition to be fixed in billing phase); quotas here are data, not yet enforced. No sensitive documents or real keys are included.

Prisma 7 is the typed SQL access layer, using a checked-in SQL baseline migration for pgvector and constraints. The `uuid()` defaults are Prisma-side; SQL fixtures supply IDs explicitly. `RESTRICT` prevents accidental cascade deletion of dependent records; retention/deletion policy comes later. No tenant data endpoints are exposed at this stage.
