# Phase 8 - Deployment and incident assessment

## Scope

Assessment 14: local Docker stack exposed through Tailscale Funnel HTTPS, secret configuration, bounded logging, mock-only inference, registration guard, rate limits, readiness, backup/restore and cost controls. Assessment 15: reproducible synthetic incident suites and RCA template. These are educational controls; a cloud VM, permanent uptime, live model cost accounting, external tool execution, production observability and a full disaster recovery test are not completed.

| Incident | Reproduction | Expected prevention / evidence |
|---|---|---|
| Cross-tenant retrieval | `npm run test:phase2` | Other tenant receives no chunks / 404 for explicit foreign source; tenant predicates and composite keys |
| Incorrect tool execution | `npm run test:phase2`, `npm run test:phase5` | Unauthorized tool rejected; independent approval and sandbox-only action |
| Runaway steps / stale worker | `npm run test:phase2`, `npm run test:phase5` | Oversized workflow rejected; expired lease fails without replay |
| Provider outage / malformed output | `npm run test:phase5`, Phase 7 tests | Failed state, one attempt, safe error; reservation retained |
| Token cost spike | `npm run test:policy`, `npm run test:phase5` | Simulated cost boundary unit test, zero quota integration failure; no actual Gemini spend measured |

`incident-drill.ps1` records suite results, not individual production incidents. All PASS claims must come from actual executed tests. No test results are prefilled.

## RCA template (fill after each run)

- Incident ID / date / UTC start and end:
- Scope and affected synthetic tenant(s):
- Detection signal / request IDs:
- Reproduction command and actual outcome:
- Expected behavior / actual behavior:
- Root cause supported by logs or code:
- Containment / recovery actions:
- Regression test and result:
- Preventive action, owner and follow-up:

## Evidence checklist

- GitHub URL and actual successful quality workflow link
- Public HTTPS URL, external smoke and login screenshots
- Phase 7 and 8 local logs, incident JSON and RCA
- Restore report (redacted; not database dumps)
- Architecture and schema, OpenAPI and Postman files
- Demo recording with synthetic data; private credential handoff
- Known limitations and deployment availability statement
