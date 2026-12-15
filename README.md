# AgentSphere

### Multi-Tenant AI Agent, Knowledge & Workflow Automation Platform

AgentSphere is a full-stack AI SaaS platform designed to help organizations create AI agents, manage knowledge bases, configure tools, automate workflows, control AI usage and review execution activities through a centralized workspace.

The project focuses on secure multi-tenant architecture, retrieval-augmented generation (RAG), agent orchestration, human-in-the-loop approval, role-based access control and resource-efficient deployment.

It was developed as an advanced technical hands-on project covering frontend development, backend engineering, artificial intelligence, database management, security, testing and DevOps.

**Developed by:** Prince Pandey

**GitHub:** https://github.com/PrincePandey31/AgentSphere

---

## Table of Contents

- Project Overview
- Project Objectives
- Key Features
- Technology Stack
- System Architecture
- Project Structure
- User Roles
- Database Architecture
- AI and Knowledge Management
- Agent Orchestration
- Installation and Configuration
- Running the Application
- Demo Accounts
- Application Usage
- API Documentation
- Security Implementation
- Docker Infrastructure
- Testing and CI/CD
- Deployment
- Backup and Recovery
- Monitoring
- Incident Simulation
- Development Phases
- Assessment Coverage
- Known Limitations
- Future Enhancements
- Author

---

## 1. Project Overview

Organizations increasingly use AI assistants to automate business processes, retrieve information and perform repetitive tasks. However, managing multiple AI agents introduces challenges related to security, data privacy, unauthorized tool access, operational costs and reliability.

AgentSphere addresses these challenges by providing a unified platform where organizations can:

- Create and configure AI agents.
- Manage system prompts and prompt versions.
- Upload organization-specific knowledge.
- Retrieve relevant information through vector search.
- Configure tools and agent permissions.
- Design multi-step workflows.
- Execute and monitor workflows.
- Require human approval for sensitive actions.
- Monitor simulated AI token consumption and spending limits.
- Maintain audit records and execution history.

Each organization operates within its own tenant workspace, with application-level authorization and database constraints designed to protect tenant-specific records.

The platform supports hosted Gemini integration for private AI experiments without requiring local language model installations.

---

## 2. Project Objectives

The primary objectives of AgentSphere are:

- Develop a scalable and maintainable multi-tenant SaaS architecture.
- Implement secure authentication and authorization.
- Build a configurable AI agent and workflow management system.
- Integrate hosted AI providers without downloading large models.
- Implement document ingestion and vector-based retrieval.
- Provide controlled agent execution and human approval.
- Prevent unauthorized access to organization resources.
- Implement execution limits and simulated cost controls.
- Establish automated testing and CI/CD practices.
- Support reproducible deployment using Docker.
- Implement database backup, recovery and incident handling.

---

## 3. Key Features

### Authentication and Organization Management

- User registration and login.
- JWT-based authentication.
- Refresh token rotation.
- Secure password hashing using scrypt.
- Session revocation.
- Organization-specific workspaces.
- Role-based access control.
- Tenant-scoped API authorization.
- Scoped API keys.

### AI Agent Management

- Create and configure AI agents.
- Activate and manage agent status.
- Configure maximum execution steps.
- Configure token limits.
- Create and publish system prompts.
- Maintain prompt version history.
- Assign approved tools.
- Configure structured workflows.

### Knowledge Management

- Document upload and validation.
- TXT, Markdown and CSV support.
- Text extraction and document chunking.
- Hosted Gemini embeddings.
- Deterministic mock embeddings for testing.
- PostgreSQL pgvector integration.
- Tenant-specific knowledge retrieval.
- Retrieval-augmented generation.
- Document re-indexing.
- Retrieved knowledge inspection.

### Tool Management

- Organization-specific tool registry.
- JSON-based tool schemas.
- Agent-specific tool allowlists.
- Encrypted tool credentials.
- Approval-required tool configuration.
- Sandbox ECHO tool execution.
- Tool execution audit records.

### Workflow Automation

- Structured multi-step workflows.
- Model, tool and approval steps.
- Persistent execution state.
- PostgreSQL-backed background worker.
- Execution cancellation.
- Execution deadlines.
- Duplicate execution prevention.
- Human approval and rejection.
- Execution traces and result inspection.

### Usage and Subscription Management

- Organization-level usage dashboard.
- Token consumption records.
- Configurable usage limits.
- Simulated cost tracking.
- Subscription plan simulation.
- Execution quota enforcement.

### Administration and Monitoring

- Organization member management.
- Role-specific dashboard access.
- Audit history.
- Application health endpoints.
- Database readiness checks.
- Container monitoring.
- Backup and recovery scripts.
- Incident simulation and root-cause analysis documentation.

---

## 4. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| UI Styling | Tailwind CSS |
| State and Data Management | TanStack Query |
| Backend | Node.js, Express.js |
| ORM | Prisma 7 |
| Database | PostgreSQL |
| Vector Storage | pgvector |
| Infrastructure | Redis |
| Background Processing | PostgreSQL-backed worker |
| AI Microservice | Python, FastAPI |
| AI Provider | Google Gemini API |
| Testing AI Provider | Mock adapter |
| Embeddings | Gemini Embeddings / Mock Embeddings |
| Authentication | JWT and refresh tokens |
| Authorization | RBAC |
| Input Validation | Zod, Pydantic |
| HTTP Client | HTTPX |
| Encryption | AES-256-GCM |
| API Documentation | OpenAPI, Swagger, Postman |
| Backend Testing | Node.js test runner |
| Python Testing | pytest |
| Browser Testing | Playwright |
| Containerization | Docker, Docker Compose |
| Reverse Proxy | Nginx |
| CI/CD | GitHub Actions |
| HTTPS Deployment | Cloudflare Tunnel / Tailscale Funnel |
| Version Control | Git and GitHub |
| Development Environment | VS Code, PowerShell |

### Why Hosted AI?

AgentSphere uses hosted AI services instead of downloading and running large language models locally.

This approach provides the following advantages:

- No Ollama installation.
- No local model downloads.
- No dedicated GPU requirement.
- Reduced local inference memory consumption.
- Lightweight Python dependencies.
- Easier provider configuration.
- API-based scalability.

The public demonstration environment uses mock AI to avoid unexpected API charges.

---

## 5. System Architecture

AgentSphere follows a modular architecture in which frontend, business logic, AI processing and persistence have separate responsibilities.

```mermaid
flowchart TD
    U[Users and Organizations] --> T[HTTPS Tunnel]
    T --> N[Nginx Reverse Proxy]
    N --> F[Next.js Frontend]
    N --> B[Express Backend]
    F --> N
    B --> A[Authentication and RBAC]
    B --> W[Workflow Worker]
    B --> P[(PostgreSQL and pgvector)]
    B --> R[(Redis)]
    B --> G[FastAPI AI Gateway]
    W --> P
    W --> G
    G --> M[Mock AI Provider]
    G -. Private Mode .-> L[Gemini Cloud API]
```

### Frontend

The frontend provides the organization workspace, agent management interfaces, knowledge playground, workflow configuration, execution monitoring and administration dashboards.

### Express Backend

The backend is responsible for:

- Authentication and authorization.
- Tenant isolation.
- Business logic.
- Agent configuration.
- Tool permission validation.
- Workflow management.
- Usage accounting.
- Database operations.
- Audit logging.

### FastAPI AI Gateway

The AI gateway handles:

- Document validation.
- Text extraction.
- Document chunking.
- Embedding generation.
- Model provider communication.
- AI response validation.
- Provider timeout handling.
- Internal streaming endpoints.

### PostgreSQL

PostgreSQL serves as the primary system of record for organizations, users, agents, prompts, documents, executions, approvals and usage records.

The pgvector extension allows document embeddings to be stored and searched within the same database.

### Background Worker

The project uses a PostgreSQL-backed worker to process workflow executions.

This design avoids running an additional job-processing container and provides persistent execution state with controlled job claiming.

### Nginx

Nginx acts as a reverse proxy and provides a single entry point for the frontend and backend API.

---

## 6. Project Structure

```text
AgentSphere/
│
├── apps/
│   ├── backend/
│   │   ├── prisma/
│   │   │   ├── migrations/
│   │   │   └── schema.prisma
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   ├── app.ts
│   │   │   ├── infrastructure.ts
│   │   │   ├── seed-demo.ts
│   │   │   └── server.ts
│   │   ├── tests/
│   │   └── package.json
│   │
│   └── frontend/
│       ├── src/
│       │   ├── app/
│       │   └── lib/
│       ├── public/
│       └── package.json
│
├── services/
│   └── ai-gateway/
│       ├── app/
│       ├── tests/
│       └── requirements.txt
│
├── infrastructure/
│   ├── docker/
│   └── nginx/
│
├── scripts/
│   ├── start-dev.ps1
│   ├── start-phase6.ps1
│   ├── stop-phase6.ps1
│   ├── verify-phase1.ps1
│   ├── verify-phase2.ps1
│   ├── verify-phase3.ps1
│   ├── verify-phase4.ps1
│   ├── verify-phase5.ps1
│   ├── verify-phase6.ps1
│   ├── verify-phase7.ps1
│   ├── browser-phase7.ps1
│   ├── smoke-phase6.mjs
│   ├── release-manifest.mjs
│   └── phase8/
│       ├── backup.ps1
│       ├── restore.ps1
│       ├── monitor.ps1
│       ├── incident-drill.ps1
│       ├── seed-demo.ps1
│       ├── publish.ps1
│       ├── unpublish.ps1
│       └── verify.ps1
│
├── docs/
│   ├── architecture/
│   ├── assessments/
│   ├── api/
│   ├── runbooks/
│   ├── samples/
│   ├── FINAL-README.md
│   └── PROJECT-REPORT.md
│
├── .github/
│   └── workflows/
│       └── quality.yml
│
├── .env.example
├── .gitignore
├── .dockerignore
├── compose.yml
├── compose.phase6.yml
├── compose.phase8.yml
├── package.json
├── package-lock.json
└── README.md
```

---

## 7. User Roles

AgentSphere implements four organization-level roles.

| Role | Responsibilities |
|---|---|
| Organization Owner | Manage organization settings, members, credentials, usage limits and approval decisions |
| AI Builder | Create agents, configure prompts, register tools and design workflows |
| Workflow Operator | Execute workflows and monitor execution results |
| Auditor | Review permitted organization records, audit logs and execution history |

### Role-Based Permissions

| Permission | Owner | Builder | Operator | Auditor |
|---|---|---|---|---|
| View agents | Yes | Yes | Yes | Yes |
| Create agents | Yes | Yes | No | No |
| Configure prompts | Yes | Yes | No | No |
| Configure workflows | Yes | Yes | No | No |
| Register tools | Yes | Yes | No | No |
| Execute workflows | Yes | Yes | Yes | No |
| Approve sensitive actions | Yes | No | No | No |
| Manage members | Yes | No | No | No |
| Manage credentials | Yes | No | No | No |
| Manage usage limits | Yes | No | No | No |
| View audit logs | Yes | No | No | Yes |

Sensitive execution approval requires an authorized owner who did not initiate the execution.

---

## 8. Database Architecture

AgentSphere uses Prisma ORM with PostgreSQL and pgvector.

The final database schema contains 18 models.

| Model | Purpose |
|---|---|
| Tenant | Organization workspace |
| User | User account information |
| Membership | Organization membership and role |
| AuthSession | Refresh tokens and session management |
| ScopedApiKey | Scoped API access |
| Agent | AI agent configuration |
| PromptVersion | Versioned system prompts |
| Tool | Registered organization tools |
| AgentTool | Agent-specific tool permissions |
| ToolSecret | Encrypted tool credentials |
| KnowledgeSource | Uploaded knowledge documents |
| DocumentChunk | Text chunks and vector embeddings |
| Workflow | Structured workflow configuration |
| Execution | Workflow execution state |
| TokenUsage | AI usage records |
| ApprovalEvent | Human approval decisions |
| AuditRecord | Security and activity history |
| Subscription | Subscription and quota simulation |

### Database Relationship Overview

```mermaid
erDiagram
    TENANT ||--o{ MEMBERSHIP : contains
    USER ||--o{ MEMBERSHIP : joins
    USER ||--o{ AUTH_SESSION : has
    TENANT ||--o{ AGENT : owns
    TENANT ||--o{ TOOL : registers
    TENANT ||--o{ KNOWLEDGE_SOURCE : owns
    TENANT ||--o{ AUDIT_RECORD : records
    TENANT ||--o{ SCOPED_API_KEY : issues
    AGENT ||--o{ PROMPT_VERSION : maintains
    AGENT ||--o{ AGENT_TOOL : permits
    TOOL ||--o{ AGENT_TOOL : assigned
    KNOWLEDGE_SOURCE ||--o{ DOCUMENT_CHUNK : contains
    AGENT ||--o{ WORKFLOW : configures
    AGENT ||--o{ EXECUTION : performs
    EXECUTION ||--o{ APPROVAL_EVENT : requires
    EXECUTION ||--o{ TOKEN_USAGE : records
```

This diagram represents the main logical relationships. The complete schema and constraints are available in `apps/backend/prisma/schema.prisma`.

### Database Security and Integrity

- Tenant-scoped database queries.
- Composite foreign key constraints.
- Unique constraints.
- Transaction-based updates.
- Idempotency protection.
- Serialized prompt version creation.
- Encrypted credential storage.
- Parameterized vector search queries.

---

## 9. AI and Knowledge Management

AgentSphere implements a Retrieval-Augmented Generation pipeline that retrieves relevant organization knowledge before generating answers.

```mermaid
flowchart TD
    A[Upload Document] --> B[File Validation]
    B --> C[Text Extraction]
    C --> D[Document Chunking]
    D --> E[Embedding Generation]
    E --> F[(PostgreSQL pgvector)]
    G[User Question] --> H[Query Embedding]
    H --> I[Tenant Scoped Vector Search]
    F --> I
    I --> J[Retrieved Context]
    J --> K[Model Provider]
    K --> L[Validated Answer]
```

### Knowledge Pipeline Configuration

| Parameter | Configuration |
|---|---|
| Supported formats | TXT, Markdown, CSV |
| Maximum upload size | 32 KiB |
| Maximum decoded text | 12,000 characters |
| Chunk size | 1,200 characters |
| Chunk overlap | 200 characters |
| Embedding dimensions | 768 |
| Retrieval strategy | Cosine distance |
| Retrieved chunks | Up to 5 |
| Vector database | PostgreSQL pgvector |

Knowledge retrieval is restricted by tenant identity and embedding model identity.

### AI Provider Modes

**Mock Mode**

Mock mode provides deterministic embeddings and simulated model responses. It is used for automated testing, workflow demonstrations and public deployment.

**Gemini Mode**

Gemini mode supports private hosted model generation and semantic embeddings through the Google Gemini API.

To obtain an API key, visit:

https://aistudio.google.com/apikey

Configure the root `.env` file:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=your_private_api_key
GEMINI_MODEL=your_supported_generation_model
GEMINI_EMBED_MODEL=your_supported_embedding_model
AI_MOCK_FALLBACK=false
```

Select models supported by your account and compatible with the gateway's embedding dimensions.

Restart the private development services and re-index documents after changing embedding providers.

The public Docker configuration deliberately uses mock AI. Live Gemini playground requests are not covered by the simulated workflow spending limits.

---

## 10. Agent Orchestration

The orchestration engine allows agents to execute structured workflows containing multiple steps.

Supported step types include:

- MODEL — Generate a simulated model response.
- TOOL — Execute an approved sandbox tool.
- APPROVAL — Pause execution for human review.

### Execution Lifecycle

```mermaid
stateDiagram-v2
    [*] --> QUEUED
    QUEUED --> RUNNING
    RUNNING --> WAITING_APPROVAL
    WAITING_APPROVAL --> QUEUED: Approved
    WAITING_APPROVAL --> CANCELLED: Rejected
    RUNNING --> SUCCEEDED
    RUNNING --> FAILED
    QUEUED --> CANCELLED
    RUNNING --> CANCELLED
    SUCCEEDED --> [*]
    FAILED --> [*]
    CANCELLED --> [*]
```

### Execution Controls

| Control | Default limit |
|---|---|
| Maximum workflow steps | 20 |
| Maximum unfinished executions per tenant | 10 |
| Execution deadline | 30 minutes |
| Worker claim lease | 60 seconds |
| Worker polling interval | 1 second |

The worker uses persisted execution state and controlled job claiming to process workflows.

Execution quotas, tool permissions and approval requirements are checked on the backend.

Token and spending reservations use simulated accounting units rather than actual provider billing.

---

## 11. Installation and Configuration

### Prerequisites

Install the following tools:

- Node.js 22.18+ on the Node 22 release line, or Node.js 24 LTS.
- Python 3.11–3.13.
- Git.
- Docker Desktop with Linux containers.
- PowerShell.
- VS Code.
- Cloudflared or Tailscale for optional HTTPS deployment.

Verify your environment:

```powershell
node -v
npm -v
python --version
git --version
docker --version
docker compose version
```

### Clone the Repository

```powershell
cd P:\

git clone https://github.com/PrincePandey31/AgentSphere.git

cd AgentSphere
```

### Configure Environment Variables

```powershell
Copy-Item .env.example .env

code .env
```

Example environment configuration:

```dotenv
POSTGRES_USER=agentsphere
POSTGRES_DB=agentsphere
POSTGRES_PASSWORD=replace_with_random_hex
POSTGRES_PORT=5435

REDIS_PASSWORD=replace_with_random_hex
REDIS_PORT=6381

DATABASE_URL=postgresql://agentsphere:replace_with_random_hex@127.0.0.1:5435/agentsphere?schema=public
REDIS_URL=redis://:replace_with_random_hex@127.0.0.1:6381

PORT=5010
FRONTEND_URL=http://localhost:3010
AI_GATEWAY_URL=http://127.0.0.1:8011

AUTH_JWT_SECRET=replace_with_64_hex_chars
AUTH_ENCRYPTION_KEY=replace_with_64_hex_chars
AI_GATEWAY_SECRET=replace_with_64_hex_chars

AI_PROVIDER=mock
GEMINI_API_KEY=
GEMINI_MODEL=your_supported_model
GEMINI_EMBED_MODEL=your_supported_embedding_model
AI_MOCK_FALLBACK=false
```

Replace all placeholders with secure values. Database and Redis passwords must match their corresponding connection URLs.

Generate independent authentication, encryption and gateway secrets.

Never commit the `.env` file.

### Install Node.js Dependencies

```powershell
npm ci
```

### Create Python Virtual Environment

```powershell
python -m venv services/ai-gateway/.venv
```

Install Python dependencies:

```powershell
.\services\ai-gateway\.venv\Scripts\python.exe `
    -m pip install `
    --timeout 120 `
    -r services/ai-gateway/requirements.txt
```

### Start PostgreSQL and Redis

```powershell
docker compose up -d --wait
```

### Generate Prisma Client

```powershell
npm run db:generate
```

### Apply Database Migrations

```powershell
npm run db:migrate
```

### Create Demo Accounts

```powershell
npm run seed:demo
```

The seed script creates the initial synthetic organization and demo users and displays a generated password.

If the demo organization already exists, the script does not recreate it or reset existing passwords.

---

## 12. Running the Application

### Development Mode

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\start-dev.ps1
```

### Docker Mode

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\start-phase6.ps1
```

### Service Addresses

| Service | Address |
|---|---|
| Docker Website | http://localhost:8096 |
| Docker API | http://localhost:8096/api/v1 |
| Docker Readiness | http://localhost:8096/ready |
| Development Frontend | http://localhost:3010 |
| Development Backend | http://localhost:5010 |
| FastAPI Gateway | http://localhost:8011 |
| FastAPI Swagger | http://localhost:8011/docs |
| PostgreSQL | 127.0.0.1:5435 |
| Redis | 127.0.0.1:6381 |

Avoid running both host development workers and containerized workers during testing.

### Verify Application Readiness

```powershell
curl.exe http://localhost:8096/ready

node .\scripts\smoke-phase6.mjs
```

---

## 13. Demo Accounts

**Organization Slug:** `agentsphere-demo`

| Role | Email |
|---|---|
| Organization Owner | owner@agentsphere.example |
| AI Builder | builder@agentsphere.example |
| Workflow Operator | operator@agentsphere.example |
| Auditor | auditor@agentsphere.example |

**Password:** Use the password generated during database seeding or the current locally configured demo password.

Demo passwords are intentionally excluded from this public README. Authorized evaluators can receive credentials separately.

### Generate Complete Demo Data

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\phase8\seed-demo.ps1
```

The script generates synthetic demonstration data, including:

- Phase 8 Support Assistant.
- Customer support system prompt.
- Phase 8 Review Echo tool.
- Phase 8 Reviewed Support workflow.
- Synthetic customer support knowledge document.

The script is designed to avoid duplicating unchanged demo records when rerun.

---

## 14. How to Use AgentSphere

### Step 1: Sign In

Open:

http://localhost:8096

Enter the organization slug, email and current demo password.

### Step 2: Create an AI Agent

Navigate to the Agents section and configure:

| Field | Example |
|---|---|
| Agent name | Customer Support Assistant |
| Status | ACTIVE |
| Maximum steps | 8 |
| Maximum tokens | 10000 |

### Step 3: Publish a Prompt

Example system prompt:

```text
You are a professional customer support assistant.

Help customers with refunds, product information,
complaints and account-related questions.

Use approved organization knowledge and request
human approval before sensitive operations.
```

Publish the prompt version.

### Step 4: Upload Knowledge

Navigate to the Knowledge section and upload a supported document.

The repository contains sample customer support documents under `docs/samples/`.

Once indexing completes, ask a question in the knowledge playground.

Example:

```text
What is the refund policy for customers?
```

Inspect the answer and retrieved document chunks.

### Step 5: Register a Tool

Navigate to Tools and create a tool named:

```text
Customer Refund Processor
```

Enable the approval requirement.

Tool schema:

```json
{
  "kind": "ECHO"
}
```

Assign the tool to the agent's allowlist.

The ECHO tool is a sandbox implementation. It does not perform real refunds or external operations.

### Step 6: Create a Workflow

Configure a workflow with the following steps:

```text
MODEL
  |
  v
TOOL - Customer Refund Processor
  |
  v
Human Approval
  |
  v
MODEL
  |
  v
Execution Result
```

The approval pause occurs before the approval-required tool action is executed.

### Step 7: Execute the Workflow

Sign in as the workflow operator and open Executions.

Select the configured agent and workflow.

Enter a sample request:

```text
I purchased a product worth Rs. 2500 ten days ago.
The product arrived damaged and I would like
to request a refund.
```

Queue the execution.

### Step 8: Approve the Execution

Sign in as the organization owner when the execution enters `WAITING_APPROVAL`.

Review and approve the pending action.

Refresh the execution status and inspect the result.

### Step 9: Review Usage and Audit History

Open the Usage and Audit sections using an authorized role.

Review execution records, simulated token consumption, usage limits and activity history.

---

## 15. API Documentation

### Base URL

```text
http://localhost:8096/api/v1
```

### Authentication APIs

| Method | Endpoint |
|---|---|
| POST | `/auth/register` |
| POST | `/auth/login` |
| POST | `/auth/refresh` |
| POST | `/auth/logout` |
| GET | `/me` |

Registration is disabled in the public demonstration configuration.

### Agent APIs

| Method | Endpoint |
|---|---|
| GET | `/agents` |
| POST | `/agents` |
| GET | `/agents/:id/prompts` |
| POST | `/agents/:id/prompts` |
| GET | `/agents/:id/workflows` |
| POST | `/agents/:id/workflows` |
| PATCH | `/agents/:id/workflows/:workflowId` |
| PUT | `/agents/:id/tools/:toolId` |
| DELETE | `/agents/:id/tools/:toolId` |

### Tool APIs

| Method | Endpoint |
|---|---|
| GET | `/tools` |
| POST | `/tools` |

### Knowledge APIs

| Method | Endpoint |
|---|---|
| GET | `/knowledge/provider` |
| GET | `/knowledge` |
| POST | `/knowledge/ingest` |
| POST | `/knowledge/search` |
| POST | `/knowledge/ask` |

### Execution APIs

| Method | Endpoint |
|---|---|
| POST | `/agents/:id/executions` |
| GET | `/executions` |
| GET | `/executions/:id` |
| POST | `/executions/:id/cancel` |
| POST | `/executions/:id/decision` |

### Usage and Governance APIs

| Method | Endpoint |
|---|---|
| GET | `/usage` |
| GET | `/subscription` |
| GET | `/audit` |

### Internal AI Gateway APIs

| Method | Endpoint |
|---|---|
| GET | `/health` |
| GET | `/v1/providers/health` |
| POST | `/v1/ingest` |
| POST | `/v1/embed` |
| POST | `/v1/generate` |
| POST | `/v1/stream` |

Internal AI endpoints require gateway authentication.

### OpenAPI and Postman

Complete API reference files are available at:

```text
docs/api/openapi.json
docs/api/AgentSphere.postman_collection.json
docs/api/README.md
```

The OpenAPI specification can be imported into Swagger Editor or Postman.

---

## 16. Security Implementation

Security is an important part of AgentSphere because organizations may configure sensitive knowledge, tools and credentials.

### Authentication Security

- Scrypt password hashing.
- Signed JWT access tokens.
- Rotating refresh tokens.
- Session expiry and revocation.
- Short-lived access credentials.

### Tenant Isolation

Tenant identity is derived from authenticated sessions or authorized scoped API keys.

Backend queries are restricted to the current organization. Composite database relationships help prevent invalid cross-tenant associations.

### Credential Security

External tool credentials are protected using AES-256-GCM encryption.

Encryption keys are stored outside the source code.

### API Security

- Server-side request validation.
- Role and resource-level authorization.
- Request size limits.
- Safe error responses.
- Request identifiers.
- Rate limiting.
- Cache protection for authenticated responses.

### AI Safety

- Tool allowlist enforcement.
- Human approval for sensitive operations.
- Separation of instructions and retrieved content.
- Validation of model output.
- Bounded execution steps.
- Provider timeout handling.
- Simulated token and cost limits.
- Rejection of unsupported model-generated tool actions.

These safeguards reduce risk but do not guarantee that a live language model will resist every prompt-injection attack.

---

## 17. Docker Infrastructure

The application is containerized using Docker Compose.

| Service | Responsibility | Memory limit |
|---|---|---:|
| postgres | Database and vector storage | 512 MiB |
| redis | Infrastructure services | 192 MiB |
| api | Express backend and worker | 512 MiB |
| web | Next.js frontend | 512 MiB |
| ai | FastAPI gateway | 192 MiB |
| nginx | Reverse proxy | 64 MiB |

Combined configured running container limits: **1,984 MiB**.

Docker Desktop, migration jobs and image builds require additional resources.

Local AI model storage requirement: **0 GB**.

### View Container Status

```powershell
docker compose `
    -f compose.yml `
    -f compose.phase6.yml `
    ps -a
```

### View Container Logs

```powershell
docker compose `
    -f compose.yml `
    -f compose.phase6.yml `
    logs --tail 100
```

### Stop the Application

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\stop-phase6.ps1
```

Database volumes are preserved when stopping the application.

Do not use `docker compose down -v` unless you intentionally want to delete the stored database.

---

## 18. Testing

AgentSphere includes automated tests covering backend behavior, database integrity, frontend logic, security and AI gateway functionality.

### Test Coverage Areas

- Authentication and authorization.
- Password hashing.
- Refresh token rotation.
- Cross-tenant access prevention.
- Agent configuration.
- Prompt version creation.
- Tool permissions.
- Document validation.
- Vector embedding generation.
- Provider failure handling.
- Model output validation.
- Workflow execution policies.
- Human approval restrictions.
- Execution cancellation.
- Simulated usage limits.
- Frontend session handling.
- Demo data idempotency.

### Run Backend Tests

```powershell
npm test
```

### Run TypeScript Checks

```powershell
npm run typecheck
```

### Run Python Tests

```powershell
cd services/ai-gateway

.\.venv\Scripts\python.exe -m pytest -v
```

### Run Full Verification

From the project root:

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\verify-phase7.ps1
```

### Run Browser Tests

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\browser-phase7.ps1 `
    -InstallBrowser
```

Browser installation is optional because it requires additional disk space.

### Recorded Package Validation

| Test suite | Recorded result |
|---|---|
| Foundation Python tests | 5 passed |
| Cryptographic unit tests | 4 passed |
| Frontend logic tests | 5 passed |
| Execution policy tests | 5 passed |
| Latest packaged Python regression suite | 32 passed |
| Standalone TypeScript assertions | 17 passed |
| Synthetic demo data test | Passed |
| Duplicate demo data prevention | Passed |
| JSON and YAML parsing | Passed |
| Archive integrity validation | Passed |

These results were recorded during phase package preparation. They are not cumulative test counts and do not establish that the latest installed application or GitHub Actions workflow has passed.

---

## 19. CI/CD Pipeline

GitHub Actions is used to automate the project's quality checks.

Workflow file:

```text
.github/workflows/quality.yml
```

The pipeline includes:

1. Repository checkout.
2. Node.js and Python configuration.
3. Dependency installation.
4. Dependency security audits.
5. PostgreSQL and Redis setup.
6. Prisma Client generation.
7. Database migrations.
8. Backend and frontend testing.
9. Python regression testing.
10. Docker image builds.
11. Application smoke testing.
12. Test evidence collection.

### Security Audits

```powershell
npm audit --audit-level=high
```

Python dependency audit:

```powershell
$python = ".\services\ai-gateway\.venv\Scripts\python.exe"

& $python -m pip install pip-audit

& $python -m pip_audit `
    -r services/ai-gateway/requirements.txt
```

### CI Workflow

https://github.com/PrincePandey31/AgentSphere/actions

Previous workflow runs reported dependency security failures. Dependency remediation was prepared, but the final successful CI result must be confirmed before release.

---

## 20. Deployment

AgentSphere supports Docker-based deployment with an HTTPS tunnel.

The public demonstration configuration uses mock AI, restricted registration and additional request limits.

### Local Deployment

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\start-phase6.ps1
```

Local application:

http://localhost:8096

### Public Deployment Using Cloudflare Tunnel

Cloudflare Tunnel is the selected deployment approach because it allows the project to be exposed without releasing existing Tailscale ports.

Before public deployment:

- Complete security audits.
- Verify CI and integration tests.
- Verify local login.
- Use synthetic data only.
- Rotate predictable demo passwords.
- Confirm public registration is disabled.

Install Cloudflared if required:

```powershell
winget install --id Cloudflare.cloudflared -e
```

Start the public demonstration configuration:

```powershell
docker compose `
    -f compose.yml `
    -f compose.phase6.yml `
    -f compose.phase8.yml `
    up -d --build --wait
```

Verify readiness:

```powershell
curl.exe http://localhost:8096/ready
```

Verify that public registration returns HTTP 403:

```powershell
curl.exe -i -X POST `
    -H "Content-Type: application/json" `
    -d "{}" `
    http://localhost:8096/api/v1/auth/register
```

Start the tunnel:

```powershell
cloudflared tunnel --url http://127.0.0.1:8096
```

Cloudflare generates a public HTTPS address.

### Alternative: Tailscale Funnel

If an unused supported HTTPS listener is available:

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\phase8\publish.ps1 `
    -HttpsPort 10000 `
    -SecurityVerified `
    -SyntheticDataOnly
```

Do not overwrite an existing Tailscale deployment.

### Deployment Information

| Property | Value |
|---|---|
| Local URL | http://localhost:8096 |
| API base path | /api/v1 |
| Deployment type | Laptop-hosted Docker application |
| HTTPS provider | Cloudflare Tunnel / Tailscale Funnel |
| Public AI provider | Mock |
| Live project URL | Pending verified URL |

The Cloudflare Quick Tunnel URL is temporary and may change when the tunnel restarts.

The application requires the host laptop, Docker Desktop, internet connection and tunnel process to remain running.

---

## 21. Database Backup and Recovery

AgentSphere includes PostgreSQL backup and restore scripts.

### Create a Database Backup

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\phase8\backup.ps1
```

Backup files are stored under:

```text
.cache/backups/
```

The backup process produces a PostgreSQL dump and SHA-256 integrity information.

### Verify Database Recovery

```powershell
$backup = Get-ChildItem .\.cache\backups\*.dump |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\phase8\restore.ps1 `
    -BackupFile $backup.FullName
```

The recovery script restores data into an isolated temporary database and verifies:

- Backup integrity.
- Database accessibility.
- Migration records.
- pgvector availability.
- Tenant relationships.

The active application database is not overwritten during the recovery drill.

Database backups are not automatically encrypted and must be stored privately.

---

## 22. Monitoring and Observability

AgentSphere includes lightweight operational monitoring without requiring a separate Prometheus or Grafana installation.

Monitoring covers:

- Application health.
- Database readiness.
- Redis connectivity.
- Response latency.
- Execution counts.
- Expired executions.
- Simulated monthly token usage.
- Simulated operational costs.

### Run Monitoring

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\phase8\monitor.ps1
```

### Run Multiple Monitoring Samples

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\phase8\monitor.ps1 `
    -Samples 10 `
    -IntervalSeconds 15
```

Monitoring evidence is stored under:

```text
.cache/phase8-evidence/
```

The monitoring implementation is sampled rather than an always-on alerting service.

---

## 23. Incident Simulation

AgentSphere includes controlled incident simulations to evaluate reliability, security and recovery behavior.

| Incident | Expected protection |
|---|---|
| Cross-tenant retrieval | Tenant authorization and scoped queries |
| Unauthorized tool execution | Tool allowlists |
| Incorrect sensitive action | Independent human approval |
| Runaway workflow | Execution step and time limits |
| AI provider outage | Controlled failure handling |
| Malformed model response | Output validation |
| Simulated token-cost spike | Usage reservations and quota checks |
| Expired worker lease | Controlled execution failure |
| Database recovery | Isolated restore verification |

### Run Incident Simulation

Stop public exposure and host development services before running the drill.

```powershell
powershell -NoProfile `
    -ExecutionPolicy Bypass `
    -File .\scripts\phase8\incident-drill.ps1
```

Enter the required confirmation when prompted.

The incident drill stops application containers. Restart the application after reviewing the results.

### Root Cause Analysis

Incident documentation includes:

- Incident description.
- Reproduction steps.
- Affected components.
- Root cause.
- Expected and observed behavior.
- Recovery actions.
- Regression test evidence.
- Preventive measures.

Actual recovery and incident drill results must be collected from the installed environment.

---

## 24. Development Phases

The project was organized into eight development phases.

| Phase | Implementation |
|---|---|
| Phase 1 | Project foundation, PostgreSQL, Redis, Prisma and data architecture |
| Phase 2 | Authentication, security, tenant management and backend APIs |
| Phase 3 | Frontend dashboard, agent builder and workflow editor |
| Phase 4 | Gemini integration, document ingestion, embeddings and RAG |
| Phase 5 | Agent orchestration, background processing and human approval |
| Phase 6 | Docker infrastructure, Nginx, CI/CD and prompt governance |
| Phase 7 | AI safety, reliability testing, Playwright and API documentation |
| Phase 8 | Public deployment, monitoring, backup, recovery and incident simulation |

All eight development packages have been prepared. Final installation, integration, deployment and assessment verification are separate requirements.

---

## 25. Assessment Coverage

AgentSphere was developed according to the Orion LMS advanced technical project assessment handbook.

| Assessment | Implementation area |
|---|---|
| Assessment 01 | AI SaaS frontend |
| Assessment 02 | AI platform backend |
| Assessment 03 | AI data architecture |
| Assessment 04 | AI platform security |
| Assessment 05 | Python document pipeline |
| Assessment 06 | FastAPI model gateway |
| Assessment 07 | Agent orchestration engine |
| Assessment 08 | AI provider integrations |
| Assessment 09 | Docker AI infrastructure |
| Assessment 10 | Git and prompt version governance |
| Assessment 11 | AI CI/CD and evaluations |
| Assessment 12 | AI safety and reliability testing |
| Assessment 13 | AI API documentation |
| Assessment 14 | AI SaaS deployment |
| Assessment 15 | AI incident simulation |

The handbook contains 15 mandatory assessments with a maximum evaluation score of 1,500 marks.

The development phases map to all assessment areas. This mapping does not represent an awarded score or confirmation that every acceptance criterion has been satisfied.

---

## 26. Troubleshooting

### Login Shows "Failed to fetch"

Check backend and gateway readiness:

```powershell
curl.exe -i http://localhost:8096/ready
```

Check application containers:

```powershell
docker compose `
    -f compose.yml `
    -f compose.phase6.yml `
    -f compose.phase8.yml `
    ps -a
```

Inspect logs:

```powershell
docker compose `
    -f compose.yml `
    -f compose.phase6.yml `
    -f compose.phase8.yml `
    logs --tail 80 api nginx web
```

If local access works but public access fails, restart the Cloudflare tunnel and use its newly generated URL.

### Demo Tenant Already Exists

This indicates that the demo organization has already been created.

Use the existing credentials. Running the seed script again does not reset passwords.

### Docker Build Fails

Check dependency compatibility, internet connectivity and available disk space.

Rebuild the affected service rather than deleting the entire project.

```powershell
docker compose `
    -f compose.yml `
    -f compose.phase6.yml `
    build ai
```

### Dependency Security Errors

Run npm audit and pip-audit.

Avoid forcing breaking dependency changes or downgrading Prisma without reviewing compatibility.

### Tailscale Port Already Configured

Use an available HTTPS listener or Cloudflare Tunnel.

Do not reset Tailscale or remove other project mappings unnecessarily.

---

## 27. Known Limitations

AgentSphere is an educational engineering project and not a production-certified SaaS service.

Current limitations include:

- Public AI generation uses a mock provider.
- Live Gemini integration requires private API configuration and verification.
- Workflow inference is simulated.
- External tool execution is limited to the sandbox ECHO implementation.
- Billing and token consumption are simulated.
- Document upload supports only small TXT, Markdown and CSV files.
- PDF and DOCX ingestion are not implemented.
- Browser authentication state is held in memory.
- Browser-based RAG responses are non-streaming.
- A separate global platform administrator interface is not implemented.
- Public HTTPS tunneling depends on the host laptop.
- Continuous monitoring and alerting are not implemented.
- Live prompt-injection resistance is not guaranteed.
- Final CI, public login, database recovery and deployment evidence require confirmation.

Only synthetic data should be used in the assessment environment.

---

## 28. Future Enhancements

Planned improvements include:

- Real AI inference during workflow execution.
- Additional hosted AI providers.
- Real external API integrations.
- Email and notification tools.
- PDF and DOCX document ingestion.
- Advanced visual workflow editor.
- Streaming frontend responses.
- Real provider token and cost accounting.
- Distributed rate limiting.
- Advanced semantic retrieval and reranking.
- Organization-specific provider configuration.
- Centralized platform administration.
- Continuous monitoring and alerts.
- Independent cloud hosting.
- Advanced production security reviews.

---

## 29. Project Documentation

Additional technical documentation is available in the repository.

| File | Description |
|---|---|
| `docs/PROJECT-REPORT.md` | Complete project report |
| `docs/FINAL-README.md` | Final operational README |
| `docs/api/openapi.json` | OpenAPI specification |
| `docs/api/AgentSphere.postman_collection.json` | Postman API collection |
| `docs/runbooks/phase8-operations.md` | Deployment and recovery guide |
| `docs/assessments/phase-08.md` | Final assessment and incident documentation |

---

## 30. Learning Outcomes

Through the development of AgentSphere, I gained practical experience in:

- Designing multi-tenant SaaS applications.
- Developing full-stack applications using Next.js and Express.
- Building Python-based AI microservices.
- Implementing secure authentication and authorization.
- Designing relational databases using PostgreSQL and Prisma.
- Working with vector embeddings and RAG pipelines.
- Integrating hosted AI services.
- Building persistent workflow orchestration.
- Implementing human-in-the-loop approval systems.
- Applying AI security and reliability principles.
- Writing automated tests.
- Containerizing applications using Docker.
- Configuring CI/CD pipelines with GitHub Actions.
- Deploying applications using HTTPS tunnels.
- Implementing database backup and recovery.
- Investigating application failures and dependency vulnerabilities.

---

## 31. Author

**Prince Pandey**

B.Tech — Computer Science and Engineering (Artificial Intelligence)

Medi-Caps University, Indore

Areas of interest:

- Python Development
- Backend Engineering
- Artificial Intelligence
- Machine Learning
- Generative AI
- Full-Stack Development
- Database Engineering
- Cloud and DevOps

**GitHub Profile:**  
https://github.com/PrincePandey31

**Project Repository:**  
https://github.com/PrincePandey31/AgentSphere

---

## 32. Conclusion

AgentSphere demonstrates how AI agents, organization-specific knowledge, tool permissions and structured workflows can be combined within a secure multi-tenant platform.

The project integrates full-stack development, hosted artificial intelligence, database architecture, security, testing, containerization and operational recovery practices into a single application.

Its lightweight architecture avoids local model downloads while providing a foundation for AI workflow automation and future production-oriented enhancements.

---

**AgentSphere — Secure, Controlled and Resource-Efficient AI Workflow Automation.**
