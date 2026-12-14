import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";
process.env.NODE_ENV = "test";
const healthy = async () => true;
const app = createApp({ database: healthy, redis: healthy });
test("liveness returns service and request ID", async () => {
  const res = await request(app).get("/health").expect(200);
  assert.equal(res.body.status, "healthy");
  assert.match(res.headers["x-request-id"], /^[0-9a-f-]{36}$/);
});
test("readiness checks both dependencies", async () => {
  const res = await request(app).get("/ready").expect(200);
  assert.deepEqual(res.body.checks, { database: true, redis: true });
});
test("readiness safely handles rejected dependency", async () => {
  const res = await request(createApp({ database: async () => { throw new Error("secret"); }, redis: healthy })).get("/ready").expect(503);
  assert.equal(res.body.checks.database, false);
  assert.ok(!JSON.stringify(res.body).includes("secret"));
});
test("readiness fails if Redis is unavailable", async () => {
  await request(createApp({ database: healthy, redis: async () => false })).get("/ready").expect(503);
});
test("unknown route is a safe 404", async () => {
  const res = await request(app).get("/private").expect(404);
  assert.equal(res.body.error.code, "NOT_FOUND");
});
test("malformed JSON returns a safe 400", async () => {
  const res = await request(app).post("/unknown").set("Content-Type", "application/json").send("{bad").expect(400);
  assert.equal(res.body.error.code, "INVALID_JSON");
});
test("unlisted web origin is not granted CORS", async () => {
  const res = await request(app).get("/health").set("Origin", "https://untrusted.example").expect(200);
  assert.equal(res.headers["access-control-allow-origin"], undefined);
});
