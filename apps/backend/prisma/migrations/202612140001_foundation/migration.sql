CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "Tenant" (
  "id" UUID NOT NULL PRIMARY KEY,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "Tenant_slug_key" ON "Tenant"("slug");
CREATE TABLE "User" (
  "id" UUID NOT NULL PRIMARY KEY,
  "email" TEXT NOT NULL,
  "displayName" TEXT NOT NULL,
  "passwordHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "Membership" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "role" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Membership_role_allowed_check" CHECK ("role" IN ('OWNER','BUILDER','OPERATOR','AUDITOR'))
);

CREATE UNIQUE INDEX "Membership_tenantId_id_key" ON "Membership"("tenantId", "id");
CREATE UNIQUE INDEX "Membership_tenantId_userId_key" ON "Membership"("tenantId", "userId");
CREATE INDEX "Membership_userId_idx" ON "Membership"("userId");
CREATE TABLE "Agent" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "maxSteps" INTEGER NOT NULL DEFAULT 8,
  "maxTokens" INTEGER NOT NULL DEFAULT 2000,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Agent_limits_check" CHECK ("maxSteps" BETWEEN 1 AND 100 AND "maxTokens" > 0),
  CONSTRAINT "Agent_status_check" CHECK ("status" IN ('DRAFT','ACTIVE','ARCHIVED'))
);

CREATE UNIQUE INDEX "Agent_tenantId_id_key" ON "Agent"("tenantId", "id");
CREATE UNIQUE INDEX "Agent_tenantId_name_key" ON "Agent"("tenantId", "name");
CREATE TABLE "PromptVersion" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "agentId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PromptVersion_version_check" CHECK ("version" > 0)
);

CREATE UNIQUE INDEX "PromptVersion_tenantId_id_key" ON "PromptVersion"("tenantId", "id");
CREATE UNIQUE INDEX "PromptVersion_tenantId_agentId_id_key" ON "PromptVersion"("tenantId", "agentId", "id");
CREATE UNIQUE INDEX "PromptVersion_tenantId_agentId_version_key" ON "PromptVersion"("tenantId", "agentId", "version");
CREATE TABLE "Tool" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "schema" JSONB NOT NULL,
  "requiresApproval" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "Tool_tenantId_id_key" ON "Tool"("tenantId", "id");
CREATE UNIQUE INDEX "Tool_tenantId_name_key" ON "Tool"("tenantId", "name");
CREATE TABLE "AgentTool" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "agentId" UUID NOT NULL,
  "toolId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "AgentTool_tenantId_id_key" ON "AgentTool"("tenantId", "id");
CREATE UNIQUE INDEX "AgentTool_tenantId_agentId_toolId_key" ON "AgentTool"("tenantId", "agentId", "toolId");
CREATE INDEX "AgentTool_tenantId_toolId_idx" ON "AgentTool"("tenantId", "toolId");
CREATE TABLE "KnowledgeSource" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "checksum" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KnowledgeSource_status_check" CHECK ("status" IN ('PENDING','PROCESSING','READY','FAILED'))
);

CREATE UNIQUE INDEX "KnowledgeSource_tenantId_id_key" ON "KnowledgeSource"("tenantId", "id");
CREATE UNIQUE INDEX "KnowledgeSource_tenantId_checksum_key" ON "KnowledgeSource"("tenantId", "checksum");
CREATE TABLE "DocumentChunk" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "sourceId" UUID NOT NULL,
  "position" INTEGER NOT NULL,
  "content" TEXT NOT NULL,
  "metadata" JSONB NOT NULL,
  "embedding" vector(768),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentChunk_position_check" CHECK ("position" >= 0)
);

CREATE UNIQUE INDEX "DocumentChunk_tenantId_id_key" ON "DocumentChunk"("tenantId", "id");
CREATE UNIQUE INDEX "DocumentChunk_tenantId_sourceId_position_key" ON "DocumentChunk"("tenantId", "sourceId", "position");
CREATE TABLE "Workflow" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "agentId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "definition" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "Workflow_tenantId_id_key" ON "Workflow"("tenantId", "id");
CREATE UNIQUE INDEX "Workflow_tenantId_agentId_name_key" ON "Workflow"("tenantId", "agentId", "name");
CREATE TABLE "Execution" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "agentId" UUID NOT NULL,
  "promptVersionId" UUID NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "stepCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Execution_step_count_check" CHECK ("stepCount" >= 0),
  CONSTRAINT "Execution_status_check" CHECK ("status" IN ('QUEUED','RUNNING','WAITING_APPROVAL','SUCCEEDED','FAILED','CANCELLED'))
);

CREATE UNIQUE INDEX "Execution_tenantId_id_key" ON "Execution"("tenantId", "id");
CREATE UNIQUE INDEX "Execution_tenantId_idempotencyKey_key" ON "Execution"("tenantId", "idempotencyKey");
CREATE INDEX "Execution_tenantId_agentId_createdAt_idx" ON "Execution"("tenantId", "agentId", "createdAt");
CREATE INDEX "Execution_tenantId_agentId_promptVersionId_idx" ON "Execution"("tenantId", "agentId", "promptVersionId");
CREATE TABLE "TokenUsage" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "executionId" UUID NOT NULL,
  "eventKey" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "inputTokens" INTEGER NOT NULL DEFAULT 0,
  "outputTokens" INTEGER NOT NULL DEFAULT 0,
  "costMicros" BIGINT NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TokenUsage_nonnegative_check" CHECK ("inputTokens" >= 0 AND "outputTokens" >= 0 AND "costMicros" >= 0)
);

CREATE UNIQUE INDEX "TokenUsage_tenantId_id_key" ON "TokenUsage"("tenantId", "id");
CREATE UNIQUE INDEX "TokenUsage_tenantId_executionId_eventKey_key" ON "TokenUsage"("tenantId", "executionId", "eventKey");
CREATE TABLE "ApprovalEvent" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "executionId" UUID NOT NULL,
  "eventKey" TEXT NOT NULL,
  "decision" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApprovalEvent_decision_check" CHECK ("decision" IN ('PENDING','APPROVED','REJECTED'))
);

CREATE UNIQUE INDEX "ApprovalEvent_tenantId_id_key" ON "ApprovalEvent"("tenantId", "id");
CREATE UNIQUE INDEX "ApprovalEvent_tenantId_executionId_eventKey_key" ON "ApprovalEvent"("tenantId", "executionId", "eventKey");
CREATE TABLE "AuditRecord" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "action" TEXT NOT NULL,
  "actorRef" TEXT,
  "metadata" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "AuditRecord_tenantId_id_key" ON "AuditRecord"("tenantId", "id");
CREATE INDEX "AuditRecord_tenantId_createdAt_idx" ON "AuditRecord"("tenantId", "createdAt");
CREATE TABLE "Subscription" (
  "id" UUID NOT NULL PRIMARY KEY,
  "tenantId" UUID NOT NULL,
  "plan" TEXT NOT NULL DEFAULT 'FREE',
  "monthlyTokenLimit" INTEGER NOT NULL DEFAULT 100000,
  "monthlyCostLimitMicros" BIGINT NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Subscription_limits_check" CHECK ("monthlyTokenLimit" >= 0 AND "monthlyCostLimitMicros" >= 0)
);

CREATE UNIQUE INDEX "Subscription_tenantId_key" ON "Subscription"("tenantId");
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Agent" ADD CONSTRAINT "Agent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PromptVersion" ADD CONSTRAINT "PromptVersion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PromptVersion" ADD CONSTRAINT "PromptVersion_tenantId_agentId_fkey" FOREIGN KEY ("tenantId", "agentId") REFERENCES "Agent"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Tool" ADD CONSTRAINT "Tool_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AgentTool" ADD CONSTRAINT "AgentTool_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AgentTool" ADD CONSTRAINT "AgentTool_tenantId_agentId_fkey" FOREIGN KEY ("tenantId", "agentId") REFERENCES "Agent"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AgentTool" ADD CONSTRAINT "AgentTool_tenantId_toolId_fkey" FOREIGN KEY ("tenantId", "toolId") REFERENCES "Tool"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "KnowledgeSource" ADD CONSTRAINT "KnowledgeSource_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentChunk" ADD CONSTRAINT "DocumentChunk_tenantId_sourceId_fkey" FOREIGN KEY ("tenantId", "sourceId") REFERENCES "KnowledgeSource"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Workflow" ADD CONSTRAINT "Workflow_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Workflow" ADD CONSTRAINT "Workflow_tenantId_agentId_fkey" FOREIGN KEY ("tenantId", "agentId") REFERENCES "Agent"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Execution" ADD CONSTRAINT "Execution_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Execution" ADD CONSTRAINT "Execution_tenantId_agentId_fkey" FOREIGN KEY ("tenantId", "agentId") REFERENCES "Agent"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Execution" ADD CONSTRAINT "Execution_tenantId_agentId_promptVersionId_fkey" FOREIGN KEY ("tenantId", "agentId", "promptVersionId") REFERENCES "PromptVersion"("tenantId", "agentId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TokenUsage" ADD CONSTRAINT "TokenUsage_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TokenUsage" ADD CONSTRAINT "TokenUsage_tenantId_executionId_fkey" FOREIGN KEY ("tenantId", "executionId") REFERENCES "Execution"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApprovalEvent" ADD CONSTRAINT "ApprovalEvent_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApprovalEvent" ADD CONSTRAINT "ApprovalEvent_tenantId_executionId_fkey" FOREIGN KEY ("tenantId", "executionId") REFERENCES "Execution"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AuditRecord" ADD CONSTRAINT "AuditRecord_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
