import assert from 'node:assert/strict';
const base = new URL(process.argv[2] || 'http://127.0.0.1:8096');
async function get(path) {
  return fetch(new URL(path, base), { signal: AbortSignal.timeout(15000), redirect: 'error' });
}
const home = await get('/');
assert.equal(home.status, 200);
assert.match(home.headers.get('content-type') ?? '', /text\/html/);
assert.match(await home.text(), /AgentSphere/i);
const ready = await get('/ready');
assert.equal(ready.status, 200);
assert.deepEqual((await ready.json()).checks, { database: true, redis: true });
assert.ok(ready.headers.get('x-request-id'));
const denied = await get('/api/v1/agents');
assert.equal(denied.status, 401);
const internal = await get('/v1/providers/health');
assert.equal(internal.status, 404);
console.log('Phase 6 smoke passed: frontend, DB/Redis readiness, authorization, gateway route not exposed.');
