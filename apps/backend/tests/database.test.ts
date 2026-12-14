import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { settings } from "../src/config.js";
import { db, redis, checkRedis } from "../src/infrastructure.js";
const { Client } = pg;
test("database and tenant constraints (rolled back)", async () => {
  const client = new Client({ connectionString: settings.databaseUrl, connectionTimeoutMillis: 3000 });
  await client.connect();
  try {
    assert.equal(await db.tenant.count() >= 0, true);
    await client.query("BEGIN");
    const [a,b,agent,tool,source,chunk,prompt,execution] = Array.from({length:8}, () => randomUUID());
    await client.query('INSERT INTO "Tenant" (id, slug, name) VALUES ($1,$2,$2),($3,$4,$4)', [a,a,b,b]);
    await client.query('INSERT INTO "Agent" (id,"tenantId",name) VALUES ($1,$2,$3)', [agent,a,"Test agent"]);
    await client.query('INSERT INTO "Tool" (id,"tenantId",name,schema) VALUES ($1,$2,$3,$4)', [tool,b,"Test tool",{}]);
    async function rejectsSql(name: string, sql: string, params: unknown[], code: string) {
      await client.query(`SAVEPOINT ${name}`);
      try { await assert.rejects(client.query(sql,params), (err: unknown) => (err as {code:string}).code === code); }
      finally { await client.query(`ROLLBACK TO SAVEPOINT ${name}`); await client.query(`RELEASE SAVEPOINT ${name}`); }
    }
    await rejectsSql("cross_tool", 'INSERT INTO "AgentTool" (id,"tenantId","agentId","toolId") VALUES ($1,$2,$3,$4)', [randomUUID(),a,agent,tool], "23503");
    await client.query('INSERT INTO "KnowledgeSource" (id,"tenantId",name,checksum) VALUES ($1,$2,$3,$4)', [source,b,"Synthetic notes","sha-test"]);
    await rejectsSql("cross_chunk", 'INSERT INTO "DocumentChunk" (id,"tenantId","sourceId",position,content,metadata) VALUES ($1,$2,$3,0,$4,$5)', [chunk,a,source,"test",{}], "23503");
    const vector = `[${Array.from({length:768}, (_,i) => i === 0 ? 1 : 0).join(",")}]`;
    await client.query('INSERT INTO "DocumentChunk" (id,"tenantId","sourceId",position,content,metadata,embedding) VALUES ($1,$2,$3,0,$4,$5,$6::vector)', [chunk,b,source,"test",{},vector]);
    const result = await client.query('SELECT vector_dims(embedding) AS dims, embedding <=> $2::vector AS distance FROM "DocumentChunk" WHERE id=$1 AND "tenantId"=$3', [chunk,vector,b]);
    assert.equal(result.rows[0].dims,768); assert.equal(Number(result.rows[0].distance),0);
    await rejectsSql("bad_limit", 'INSERT INTO "Agent" (id,"tenantId",name,"maxSteps") VALUES ($1,$2,$3,0)', [randomUUID(),a,"bad"], "23514");
    await client.query('INSERT INTO "PromptVersion" (id,"tenantId","agentId",version,content) VALUES ($1,$2,$3,1,$4)', [prompt,a,agent,"Synthetic prompt"]);
    await client.query('INSERT INTO "Execution" (id,"tenantId","agentId","promptVersionId","idempotencyKey") VALUES ($1,$2,$3,$4,$5)', [execution,a,agent,prompt,"same-key"]);
    await rejectsSql("duplicate_execution", 'INSERT INTO "Execution" (id,"tenantId","agentId","promptVersionId","idempotencyKey") VALUES ($1,$2,$3,$4,$5)', [randomUUID(),a,agent,prompt,"same-key"], "23505");
    await rejectsSql("negative_usage", 'INSERT INTO "TokenUsage" (id,"tenantId","executionId","eventKey",provider,"inputTokens") VALUES ($1,$2,$3,$4,$5,-1)', [randomUUID(),a,execution,"test","mock"], "23514");
    await client.query("ROLLBACK");
  } finally { await client.end(); await db.$disconnect(); }
});
test("Redis accepts authenticated commands", async () => {
  try {
    assert.equal(await checkRedis(),true);
    const key = `agentsphere:test:${randomUUID()}`;
    await redis.set(key,"ok","EX",15);
    assert.equal(await redis.get(key),"ok");
    await redis.del(key);
  } finally { redis.disconnect(); }
});
