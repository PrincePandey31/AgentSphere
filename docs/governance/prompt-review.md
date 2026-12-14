# Prompt and tool review

Prompt versions are append-only in the API; a new version creates a new database row.
Executions snapshot prompt and workflow configuration. Tool schema changes require a review of their effect on permissions. The runtime currently supports only the ECHO sandbox tool. No automatic approval or external actions are authorized by model output.

For changes to prompt templates, tool schemas, evaluation fixtures or execution policy:
1. Create a feature branch and explain the behavior change, risk and rollback plan in a pull request.
2. Add synthetic positive and negative cases under `services/ai-gateway/evaluations/` or tests. Run pytest and relevant API tests.
3. Have an independent reviewer check authorization, privacy and spending limits. Never put live tenant prompts, credentials or documents in Git.
4. Require the `AgentSphere quality and images / verify` check and at least one approval in GitHub Settings > Rules > Rulesets (or branch protection). Actual settings require repository owner action; this package cannot apply them.
5. Merge only after successful tests. Tag the reviewed commit and record its source manifest using `node scripts/release-manifest.mjs`. The manifest covers Git objects, not mutable image tags or uncommitted database prompts. Record actual image digests separately if releasing images.
6. Roll back code by redeploying the previous reviewed commit/image; do not roll back database migrations blindly. Restore a validated backup if necessary. To restore an earlier prompt, publish its reviewed content as a new version rather than rewriting history.

CI checks are mock contract regressions, not a measurement of live LLM quality. The untrusted-context fixture verifies mock behavior, not prompt injection resistance. Live provider evaluations, deployment approvals and incident evidence remain pending. GitHub branch rules and environment approval availability depend on the repository settings and plan.
