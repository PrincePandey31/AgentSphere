import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import request from 'supertest';
import {db,redis} from '../src/infrastructure.js';
import {createApp} from '../src/app.js';
import {createPlatformRouter} from '../src/modules/platform.js';
import {workerTick} from '../src/modules/execution.js';
import type {Gateway} from '../src/modules/knowledge.js';
const key=randomBytes(32).toString('hex'),suffix=randomUUID(),pw='synthetic-test-password';
const tenants:string[]=[],emails:string[]=[];
const gateway:Gateway=async(path)=>{assert.equal(path,'workflow-mock');return {provider:'mock',answer:'synthetic result',usage:null};};
const api=request(createApp({database:async()=>true,redis:async()=>true},'http://localhost:3010',createPlatformRouter(db,key,key,gateway)));
const root='/api/v1';const h=(x:string)=>`Bearer ${x}`;
async function register(label:string){const email=`${label}-${suffix}@test.example`,slug=`${label}-${suffix}`;emails.push(email);const r=await api.post(root+'/auth/register').send({email,slug,password:pw,displayName:label,organizationName:label}).expect(201);tenants.push(r.body.tenantId);return r.body as {tenantId:string;accessToken:string};}
test('workflow execution lifecycle, tenant checks, independent approval and reservation limits',async()=>{
 try{
  const a=await register('owner'),b=await register('other'),ha=h(a.accessToken),hb=h(b.accessToken);
  const email=`operator-${suffix}@test.example`;emails.push(email);
  await api.post(root+'/members').set('Authorization',ha).send({email,password:pw,displayName:'Operator',role:'OPERATOR'}).expect(201);
  const op=h((await api.post(root+'/auth/login').send({email,password:pw,slug:`owner-${suffix}`}).expect(200)).body.accessToken);
  const agent=(await api.post(root+'/agents').set('Authorization',ha).send({name:'Runner',maxTokens:5000}).expect(201)).body;
  await api.patch(root+`/agents/${agent.id}`).set('Authorization',ha).send({status:'ACTIVE'}).expect(200);
  await api.post(root+`/agents/${agent.id}/prompts`).set('Authorization',ha).send({content:'Synthetic prompt'}).expect(201);
  const tool=(await api.post(root+'/tools').set('Authorization',ha).send({name:'Echo',schema:{kind:'ECHO'},requiresApproval:true}).expect(201)).body;
  await api.put(root+`/agents/${agent.id}/tools/${tool.id}`).set('Authorization',ha).expect(204);
  const flow=(await api.post(root+`/agents/${agent.id}/workflows`).set('Authorization',ha).send({name:'Flow',steps:[{type:'MODEL',instruction:'Summarize'},{type:'TOOL',toolId:tool.id}]}).expect(201)).body;
  const path=root+`/agents/${agent.id}/executions`,body={workflowId:flow.id,input:'test',idempotencyKey:randomUUID()};
  await api.post(path).set('Authorization',hb).send(body).expect(404);
  const run=(await api.post(path).set('Authorization',op).send(body).expect(202)).body;
  assert.equal((await api.post(path).set('Authorization',op).send(body).expect(200)).body.id,run.id);
  await api.post(path).set('Authorization',op).send({...body,input:'changed'}).expect(409);
  await api.get(root+`/executions/${run.id}`).set('Authorization',hb).expect(404);
  await workerTick(db,gateway,0,a.tenantId);await workerTick(db,gateway,0,a.tenantId);
  const url=root+`/executions/${run.id}`;
  assert.equal((await api.get(url).set('Authorization',ha).expect(200)).body.status,'WAITING_APPROVAL');
  await api.post(url+'/decision').set('Authorization',op).send({decision:'APPROVED'}).expect(403);
  await api.post(url+'/decision').set('Authorization',ha).send({decision:'APPROVED'}).expect(200);
  await workerTick(db,gateway,0,a.tenantId);
  const done=(await api.get(url).set('Authorization',ha).expect(200)).body;assert.equal(done.status,'SUCCEEDED');assert.equal(done.tokenUsages.length,1);assert.equal(done.stepCount,2);assert.match(done.detail.output,/SANDBOX ECHO/);
  await api.patch(root+'/subscription').set('Authorization',ha).send({monthlyTokenLimit:0,monthlyCostLimitMicros:0}).expect(200);
  const denied=(await api.post(path).set('Authorization',op).send({...body,idempotencyKey:randomUUID()}).expect(202)).body;
  await workerTick(db,gateway,0,a.tenantId);assert.equal((await api.get(root+`/executions/${denied.id}`).set('Authorization',ha).expect(200)).body.status,'FAILED');
  const cancelled=(await api.post(path).set('Authorization',op).send({...body,idempotencyKey:randomUUID()}).expect(202)).body;
  await api.post(root+`/executions/${cancelled.id}/cancel`).set('Authorization',hb).expect(404);
  await api.post(root+`/executions/${cancelled.id}/cancel`).set('Authorization',op).expect(200);
  assert.equal((await api.get(root+`/executions/${cancelled.id}`).set('Authorization',ha).expect(200)).body.status,'CANCELLED');
 }finally{const where={tenantId:{in:tenants}};try{await db.$transaction(async tx=>{await tx.approvalEvent.deleteMany({where});await tx.tokenUsage.deleteMany({where});await tx.execution.deleteMany({where});await tx.agentTool.deleteMany({where});await tx.workflow.deleteMany({where});await tx.promptVersion.deleteMany({where});await tx.tool.deleteMany({where});await tx.agent.deleteMany({where});await tx.authSession.deleteMany({where});await tx.auditRecord.deleteMany({where});await tx.subscription.deleteMany({where});await tx.membership.deleteMany({where});await tx.tenant.deleteMany({where:{id:{in:tenants}}});await tx.user.deleteMany({where:{email:{in:emails},memberships:{none:{}}}});});}finally{redis.disconnect();await db.$disconnect();}}
});
