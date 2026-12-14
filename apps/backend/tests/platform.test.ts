import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import request from 'supertest';
import {db,redis} from '../src/infrastructure.js';
import {createApp} from '../src/app.js';
import {createPlatformRouter} from '../src/modules/platform.js';
const key=randomBytes(32).toString('hex');
const app=createApp({database:async()=>true,redis:async()=>true},'http://localhost:3010',createPlatformRouter(db,key,key));
process.env.NODE_ENV='test';
const api=request(app);const base='/api/v1';const suffix=randomUUID();const tenants:string[]=[];const emails:string[]=[];
const pw='synthetic-test-password';
const auth=(token:string)=>`Bearer ${token}`;
async function register(label:string){const email=`${label}-${suffix}@test.example`,slug=`${label}-${suffix}`;emails.push(email);const x=await api.post(`${base}/auth/register`).send({email,slug,password:pw,displayName:label,organizationName:label}).expect(201);tenants.push(x.body.tenantId);return x.body as {tenantId:string;accessToken:string;refreshToken:string};}
test('tenant isolation, RBAC, refresh rotation, encrypted secrets, scoped keys and audit',async()=>{
 try {
  await api.get(`${base}/agents`).expect(401);
  const a=await register('a'),b=await register('b');const ha=auth(a.accessToken),hb=auth(b.accessToken);
  await api.post(`${base}/agents`).set('Authorization',ha).send({name:'bad',maxSteps:0}).expect(400);
  const agent=(await api.post(`${base}/agents`).set('Authorization',ha).send({name:'Test agent',tenantId:b.tenantId}).expect(201)).body;
  assert.equal(agent.tenantId,a.tenantId);
  await api.get(`${base}/agents/${agent.id}`).set('Authorization',hb).expect(404);
  assert.deepEqual((await api.get(`${base}/agents`).set('Authorization',hb).expect(200)).body,[]);
  const prompts=await Promise.all([1,2].map(i=>api.post(`${base}/agents/${agent.id}/prompts`).set('Authorization',ha).send({content:`Prompt ${i}`}).expect(201)));
  assert.deepEqual(prompts.map(x=>x.body.version).sort(),[1,2]);
  const tool=(await api.post(`${base}/tools`).set('Authorization',ha).send({name:'Read notes',schema:{type:'object'}}).expect(201)).body;
  const otherTool=(await api.post(`${base}/tools`).set('Authorization',hb).send({name:'Other tool',schema:{}}).expect(201)).body;
  await api.put(`${base}/agents/${agent.id}/tools/${otherTool.id}`).set('Authorization',ha).expect(404);
  await api.put(`${base}/agents/${agent.id}/tools/${tool.id}`).set('Authorization',ha).expect(204);
  await api.put(`${base}/tools/${tool.id}/secret`).set('Authorization',ha).send({secret:'synthetic-secret'}).expect(204);
  const stored=await db.toolSecret.findUniqueOrThrow({where:{tenantId_toolId:{tenantId:a.tenantId,toolId:tool.id}}});assert.ok(!stored.ciphertext.includes('synthetic-secret'));
  assert.ok(!JSON.stringify((await api.get(`${base}/tools`).set('Authorization',ha)).body).includes('ciphertext'));
  const e=`auditor-${suffix}@test.example`;emails.push(e);
  await api.post(`${base}/members`).set('Authorization',ha).send({email:e,password:pw,displayName:'Auditor',role:'AUDITOR'}).expect(201);
  const auditor=(await api.post(`${base}/auth/login`).send({email:e,password:pw,slug:`a-${suffix}`}).expect(200)).body;
  await api.post(`${base}/agents`).set('Authorization',auth(auditor.accessToken)).send({name:'Denied'}).expect(403);
  await api.get(`${base}/audit`).set('Authorization',auth(auditor.accessToken)).expect(200);
  const path=`${base}/agents/${agent.id}/workflows`;
  await api.post(path).set('Authorization',ha).send({name:'Bad',steps:[]}).expect(400);
  await api.post(path).set('Authorization',ha).send({name:'Bad tool',steps:[{type:'TOOL',toolId:otherTool.id}]}).expect(403);
  await api.post(path).set('Authorization',ha).send({name:'Too many',steps:Array.from({length:9},()=>({type:'MODEL',instruction:'Test'}))}).expect(400);
  const definition={name:'Support flow',steps:[{type:'MODEL',instruction:'Summarize'},{type:'TOOL',toolId:tool.id},{type:'APPROVAL',instruction:'Review'}]};
  const flow=(await api.post(path).set('Authorization',ha).send(definition).expect(201)).body;
  assert.equal(flow.definition.steps.length,3);
  await api.get(path).set('Authorization',hb).expect(404);
  await api.post(path).set('Authorization',auth(auditor.accessToken)).send(definition).expect(403);
  await api.patch(`${path}/${flow.id}`).set('Authorization',ha).send({...definition,name:'Updated'}).expect(200);
  assert.equal((await api.get(path).set('Authorization',ha).expect(200)).body[0].name,'Updated');
  await api.get(`${base}/executions/${randomUUID()}`).set('Authorization',ha).expect(404);
  const k=(await api.post(`${base}/api-keys`).set('Authorization',ha).send({name:'Read test'}).expect(201)).body;
  await api.get(`${base}/agents`).set('x-api-key',k.key).expect(200);
  await api.get(`${base}/agents/${agent.id}`).set('x-api-key',k.key).expect(200);
  await api.get(`${base}/tools`).set('x-api-key',k.key).expect(403);
  await api.post(`${base}/agents`).set('x-api-key',k.key).send({name:'Denied'}).expect(403);
  await api.delete(`${base}/api-keys/${k.id}`).set('Authorization',ha).expect(204);
  await api.get(`${base}/agents`).set('x-api-key',k.key).expect(401);
  const attempts=await Promise.all([1,2].map(()=>api.post(`${base}/auth/refresh`).send({refreshToken:a.refreshToken})));
  assert.deepEqual(attempts.map(x=>x.status).sort(),[200,401]);
  const renewed=attempts.find(x=>x.status===200)!;
  await api.post(`${base}/auth/logout`).set('Authorization',auth(renewed.body.accessToken)).expect(204);
  await api.get(`${base}/agents`).set('Authorization',ha).expect(401);
  await api.post(`${base}/auth/refresh`).send({refreshToken:renewed.body.refreshToken}).expect(401);
 } finally {
  const where={tenantId:{in:tenants}};
  try {await db.$transaction(async tx=>{await tx.toolSecret.deleteMany({where});await tx.agentTool.deleteMany({where});await tx.workflow.deleteMany({where});await tx.promptVersion.deleteMany({where});await tx.tool.deleteMany({where});await tx.agent.deleteMany({where});await tx.scopedApiKey.deleteMany({where});await tx.authSession.deleteMany({where});await tx.auditRecord.deleteMany({where});await tx.subscription.deleteMany({where});await tx.membership.deleteMany({where});await tx.tenant.deleteMany({where:{id:{in:tenants}}});await tx.user.deleteMany({where:{email:{in:emails},memberships:{none:{}}}});});}finally{redis.disconnect();await db.$disconnect();}
 }
});
