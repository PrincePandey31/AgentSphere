# AgentSphere API reference

- `openapi.json`: OpenAPI 3.0.3 route inventory and request contracts for all 40 core routes plus health/readiness. Import into a local Swagger UI / Swagger Editor or Postman. Success response schemas are intentionally open; this is not a generated, exhaustive response contract.
- `AgentSphere.postman_collection.json`: manual requests; configure baseUrl and use local-only accessToken, refreshToken and demoPassword variables. Copy returned token values manually from login. Do not export populated variables or run all mutating requests together. Fill omitted example bodies from OpenAPI. Owner, builder and operator permissions differ. Scoped read keys use x-api-key, not Authorization. Use only synthetic data.
- FastAPI Swagger UI: `http://localhost:8011/docs` in host development mode; `/openapi.json` gives the generated internal contract. Docker keeps gateway private; do not publish port 8011 or its secret. `/v1/stream` is an internal SSE route, not a public Express route. The gateway key is sent via `x-gateway-key`.
- Public API: `http://localhost:8096/api/v1` (Docker) or `http://localhost:5010/api/v1` (host dev).

Workflow execution is mock-only. Its usage limits are simulated; live RAG playground does not have persistent billing or quotas. No live external tool calls. Do not expose live provider mode publicly. A human approval must be given by an owner other than the initiator.

## Response conventions

`X-Request-ID` identifies API requests. API responses use `Cache-Control: no-store`. Errors generally contain `{"error":{"code":"...","message":"..."}}`; status codes 400 invalid input, 401 credentials, 403 role, 404 missing or inaccessible, 409 conflict, 413 payload too large, 429 throttling, 502 upstream failure and 503 unavailable. Lists use `page` where documented (50 entries). Some cost fields are decimal strings because of BigInt serialization.

Streaming: gateway `POST /v1/stream` accepts question and up to five context strings. Events are `data: {JSON}` followed by a blank line; `delta`, `done` or `error`. A stream that emits an error is incomplete; discard partial output for actions. Provider health means configured, not a live health probe.
