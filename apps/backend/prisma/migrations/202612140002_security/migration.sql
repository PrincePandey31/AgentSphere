CREATE TABLE "AuthSession" (
  "id" UUID PRIMARY KEY, "tenantId" UUID NOT NULL, "userId" UUID NOT NULL,
  "refreshHash" TEXT NOT NULL UNIQUE, "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY ("userId") REFERENCES "User"(id) ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "AuthSession_tenantId_userId_idx" ON "AuthSession"("tenantId","userId");
CREATE TABLE "ScopedApiKey" (
  "id" UUID PRIMARY KEY, "tenantId" UUID NOT NULL, "name" TEXT NOT NULL,
  "keyHash" TEXT NOT NULL UNIQUE, "scope" TEXT NOT NULL DEFAULT 'agents:read',
  "expiresAt" TIMESTAMP(3) NOT NULL, "revokedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CHECK ("scope" = 'agents:read')
);
CREATE INDEX "ScopedApiKey_tenantId_idx" ON "ScopedApiKey"("tenantId");
CREATE TABLE "ToolSecret" (
  "tenantId" UUID NOT NULL, "toolId" UUID NOT NULL, "ciphertext" TEXT NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("tenantId","toolId"),
  FOREIGN KEY ("tenantId","toolId") REFERENCES "Tool"("tenantId",id) ON DELETE RESTRICT ON UPDATE CASCADE
);
