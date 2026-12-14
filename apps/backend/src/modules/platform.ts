import {startRun,cancelRun,decideRun,runDetail} from './execution.js';
import { createHash } from 'node:crypto';
import { callGateway, GatewayError, parseIngest, retrieve, parseAnswer, type Gateway } from './knowledge.js';
import { Router, type Request, type Response, type NextFunction } from 'express';
import type { PrismaClient, Prisma } from '../generated/prisma/client.js';
import { digest, hashPassword, verifyPassword, randomToken, signAccess, verifyAccess, seal, uuid } from './security.js';
class Fault extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }
const fail = (status:number, code:string, message:string): never => { throw new Fault(status,code,message); };
const bad = (message:string): never => fail(400,'INVALID_INPUT',message);
const missing = (): never => fail(404,'NOT_FOUND','Resource not found');
const forbidden = (): never => fail(403,'FORBIDDEN','Permission denied');
const unauthorized = (): never => fail(401,'UNAUTHORIZED','Invalid or expired credentials');
const roles = ['OWNER','BUILDER','OPERATOR','AUDITOR'] as const;
type Role = typeof roles[number];
type Actor = { tenantId:string; userId:string; role:Role; sessionId:string } | {tenantId:string; userId:null; role:'API_KEY'; sessionId:null};
function text(value:unknown, field:string, min=1, max=120) { if(typeof value!=='string'||value.trim().length<min||value.length>max) return bad(`Invalid ${field}`); return value.trim(); }
function password(v:unknown) { if(typeof v!=='string'||v.length<12||v.length>128) return bad('Password must contain 12 to 128 characters'); return v; }
function email(v:unknown) { const e=text(v,'email',3,254).toLowerCase(); if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return bad('Invalid email'); return e; }
function slug(v:unknown) { const s=text(v,'slug',3,63).toLowerCase(); if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) return bad('Invalid organization slug'); return s; }
function id(v:unknown) { if(!uuid(v)) return bad('Invalid resource ID'); return v; }
function int(v:unknown, field:string,min:number,max:number, fallback?:number) { if(v===undefined&&fallback!==undefined) return fallback; if(typeof v!=='number'||!Number.isInteger(v)||v<min||v>max) return bad(`Invalid ${field}`); return v; }
function obj(v:unknown): Prisma.InputJsonObject { if(!v||typeof v!=='object'||Array.isArray(v)) return bad('Expected JSON object'); return v as Prisma.InputJsonObject; }
function boolean(v:unknown, fallback=true) { if(v===undefined) return fallback; if(typeof v!=='boolean') return bad('Expected boolean'); return v; }
function page(req:Request) { const raw=req.query.page??'1'; if(typeof raw!=='string'||!/^\d{1,4}$/.test(raw)||Number(raw)<1) return bad('Invalid page'); return {skip:(Number(raw)-1)*50,take:50}; }
function monthStart() { const n=new Date(); return new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),1)); }
const publicUser={id:true,email:true,displayName:true,createdAt:true} as const;
const expires = () => new Date(Date.now()+7*86400000);
export function createPlatformRouter(db:PrismaClient,jwtKey:string,encryptionKey:string,gateway:Gateway=callGateway) {
 const r=Router();
 const actors = new WeakMap<Request,Actor>();
 const actor=(req:Request):Actor=>actors.get(req)??unauthorized();
 const only=(req:Request,...allowed:Role[])=> {const a=actor(req); if(a.role==='API_KEY'||!allowed.includes(a.role)) return forbidden(); return a;};
 const human=(req:Request)=>only(req,...roles);
 const builder=(req:Request)=>only(req,'OWNER','BUILDER');
 const owner=(req:Request)=>only(req,'OWNER');
 const audit=(tx:Prisma.TransactionClient,a:Actor,action:string,metadata:Prisma.InputJsonObject)=>tx.auditRecord.create({data:{tenantId:a.tenantId,actorRef:a.userId,action,metadata}});
 const sessionResponse=(s:{id:string;tenantId:string;userId:string},refreshToken:string)=>({accessToken:signAccess(jwtKey,{sub:s.userId,tid:s.tenantId,sid:s.id}),refreshToken,expiresIn:900,tenantId:s.tenantId});
 async function issue(tx:Prisma.TransactionClient,tenantId:string,userId:string) { const token=randomToken(); const session=await tx.authSession.create({data:{tenantId,userId,refreshHash:digest(token),expiresAt:expires()}}); return sessionResponse(session,token); }
 // Bounded, single-process throttling; replace with shared limiter before public deployment.
 const buckets=new Map<string,{n:number;until:number}>();
 function throttle(req:Request,_res:Response,next:NextFunction) {const now=Date.now(); const key=req.ip||'local'; let b=buckets.get(key); if(!b||b.until<=now){if(buckets.size>=4096){for(const [k,v] of buckets)if(v.until<=now)buckets.delete(k);if(buckets.size>=4096)return next(new Fault(429,'RATE_LIMIT','Try again later'));}b={n:0,until:now+60000};buckets.set(key,b);} if(++b.n>20)return next(new Fault(429,'RATE_LIMIT','Try again later'));next();}
 r.post('/auth/register',throttle,async(req,res)=>{
  const b=req.body??{}; const e=email(b.email), name=text(b.displayName,'display name'), org=text(b.organizationName,'organization name'), s=slug(b.slug), pw=await hashPassword(password(b.password));
  const result=await db.$transaction(async tx=>{const user=await tx.user.create({data:{email:e,displayName:name,passwordHash:pw},select:publicUser}); const tenant=await tx.tenant.create({data:{slug:s,name:org}}); await tx.membership.create({data:{tenantId:tenant.id,userId:user.id,role:'OWNER'}}); await tx.subscription.create({data:{tenantId:tenant.id}}); await audit(tx,{tenantId:tenant.id,userId:user.id,role:'OWNER',sessionId:''},'TENANT_CREATED',{tenantId:tenant.id}); return {...await issue(tx,tenant.id,user.id),user,tenant};}); res.status(201).json(result);
 });
 r.post('/auth/login',throttle,async(req,res)=>{const b=req.body??{};const e=email(b.email), s=slug(b.slug), pw=password(b.password); const u=await db.user.findUnique({where:{email:e}}); const valid=await verifyPassword(pw,u?.passwordHash??null); if(!u||!valid)return unauthorized(); const tenant=await db.tenant.findUnique({where:{slug:s}}); if(!tenant)return unauthorized(); const m=await db.membership.findUnique({where:{tenantId_userId:{tenantId:tenant.id,userId:u.id}}}); if(!m)return unauthorized(); res.json(await db.$transaction(tx=>issue(tx,tenant.id,u.id))); });
 r.post('/auth/refresh',throttle,async(req,res)=>{const token=text(req.body?.refreshToken,'refresh token',43,43); const replacement=randomToken(); const result=await db.$transaction(async tx=>{const s=await tx.authSession.findUnique({where:{refreshHash:digest(token)}}); if(!s||s.revokedAt||s.expiresAt<=new Date())return unauthorized(); const m=await tx.membership.findUnique({where:{tenantId_userId:{tenantId:s.tenantId,userId:s.userId}}}); if(!m)return unauthorized(); const updated=await tx.authSession.updateMany({where:{id:s.id,refreshHash:digest(token),revokedAt:null,expiresAt:{gt:new Date()}},data:{refreshHash:digest(replacement)}}); if(updated.count!==1)return unauthorized(); return sessionResponse(s,replacement);});res.json(result);});
 r.use(async(req,_res,next)=>{
  const key=req.get('x-api-key'); const auth=req.get('authorization');
  if(key){if(auth||!/^as_[A-Za-z0-9_-]{43}$/.test(key))return unauthorized(); const k=await db.scopedApiKey.findUnique({where:{keyHash:digest(key)}}); if(!k||k.revokedAt||k.expiresAt<=new Date()||k.scope!=='agents:read')return unauthorized(); if(req.method!=='GET'||!/^\/agents(?:\/[0-9a-f-]+)?$/i.test(req.path))return forbidden(); actors.set(req,{tenantId:k.tenantId,userId:null,role:'API_KEY',sessionId:null}); return next();}
  if(!auth?.startsWith('Bearer '))return unauthorized(); const c=verifyAccess(jwtKey,auth.slice(7)); if(!c)return unauthorized(); const s=await db.authSession.findFirst({where:{id:c.sid,tenantId:c.tid,userId:c.sub,revokedAt:null,expiresAt:{gt:new Date()}}}); if(!s)return unauthorized(); const m=await db.membership.findUnique({where:{tenantId_userId:{tenantId:c.tid,userId:c.sub}}}); if(!m||!roles.includes(m.role as Role))return unauthorized(); actors.set(req,{tenantId:c.tid,userId:c.sub,role:m.role as Role,sessionId:c.sid}); next();
 });
 r.post('/auth/logout',async(req,res)=>{const a=human(req);await db.authSession.updateMany({where:{id:a.sessionId,tenantId:a.tenantId,userId:a.userId},data:{revokedAt:new Date()}});res.status(204).end();});
 r.get('/me',async(req,res)=>{const a=human(req);res.json({user:await db.user.findUnique({where:{id:a.userId},select:publicUser}),tenant:await db.tenant.findUnique({where:{id:a.tenantId}}),role:a.role});});
 r.get('/members',async(req,res)=>{const a=owner(req);res.json(await db.membership.findMany({where:{tenantId:a.tenantId},include:{user:{select:publicUser}},orderBy:{createdAt:'desc'},...page(req)}));});
 r.post('/members',async(req,res)=>{const a=owner(req),b=req.body??{},role=text(b.role,'role'); if(!['BUILDER','OPERATOR','AUDITOR'].includes(role))return bad('Choose BUILDER, OPERATOR or AUDITOR');const e=email(b.email),displayName=text(b.displayName,'display name'),passwordHash=await hashPassword(password(b.password));const m=await db.$transaction(async tx=>{const user=await tx.user.create({data:{email:e,displayName,passwordHash},select:publicUser});const member=await tx.membership.create({data:{tenantId:a.tenantId,userId:user.id,role}});await audit(tx,a,'MEMBER_CREATED',{memberId:member.id,role});return {...member,user};});res.status(201).json(m);});
 r.delete('/members/:id',async(req,res)=>{const a=owner(req),memberId=id(req.params.id);await db.$transaction(async tx=>{const m=await tx.membership.findFirst({where:{id:memberId,tenantId:a.tenantId}});if(!m)return missing();if(m.role==='OWNER')return forbidden();await tx.membership.deleteMany({where:{id:memberId,tenantId:a.tenantId}});await tx.authSession.updateMany({where:{tenantId:a.tenantId,userId:m.userId,revokedAt:null},data:{revokedAt:new Date()}});await audit(tx,a,'MEMBER_REMOVED',{memberId});});res.status(204).end();});
 r.get('/agents',async(req,res)=>{const a=actor(req);res.json(await db.agent.findMany({where:{tenantId:a.tenantId},orderBy:{createdAt:'desc'},...page(req)}));});
 r.post('/agents',async(req,res)=>{const a=builder(req),b=req.body??{};const data={tenantId:a.tenantId,name:text(b.name,'name'),maxSteps:int(b.maxSteps,'maxSteps',1,100,8),maxTokens:int(b.maxTokens,'maxTokens',1,100000,2000)};const result=await db.$transaction(async tx=>{const x=await tx.agent.create({data});await audit(tx,a,'AGENT_CREATED',{agentId:x.id});return x;});res.status(201).json(result);});
 r.get('/agents/:id',async(req,res)=>{const a=actor(req);const x=await db.agent.findFirst({where:{tenantId:a.tenantId,id:id(req.params.id)}});if(!x)return missing();res.json(x);});
 r.patch('/agents/:id',async(req,res)=>{const a=builder(req),agentId=id(req.params.id),b=req.body??{};const data:Prisma.AgentUpdateManyMutationInput={};if(b.name!==undefined)data.name=text(b.name,'name');if(b.maxSteps!==undefined)data.maxSteps=int(b.maxSteps,'maxSteps',1,100);if(b.maxTokens!==undefined)data.maxTokens=int(b.maxTokens,'maxTokens',1,100000);if(b.status!==undefined){if(!['DRAFT','ACTIVE','ARCHIVED'].includes(b.status))return bad('Invalid status');data.status=b.status;}if(!Object.keys(data).length)return bad('No changes');const x=await db.$transaction(async tx=>{const count=await tx.agent.updateMany({where:{tenantId:a.tenantId,id:agentId},data});if(!count.count)return missing();await audit(tx,a,'AGENT_UPDATED',{agentId});return tx.agent.findFirst({where:{tenantId:a.tenantId,id:agentId}});});res.json(x);});
 r.get('/agents/:id/prompts',async(req,res)=>{const a=human(req),agentId=id(req.params.id);if(!await db.agent.findFirst({where:{tenantId:a.tenantId,id:agentId}}))return missing();res.json(await db.promptVersion.findMany({where:{tenantId:a.tenantId,agentId},orderBy:{version:'desc'},...page(req)}));});
 r.post('/agents/:id/prompts',async(req,res)=>{const a=builder(req),agentId=id(req.params.id),content=text(req.body?.content,'prompt',1,16000);const x=await db.$transaction(async tx=>{const locked=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "Agent" WHERE id=${agentId}::uuid AND "tenantId"=${a.tenantId}::uuid FOR UPDATE`;if(!locked.length)return missing();const prev=await tx.promptVersion.aggregate({where:{tenantId:a.tenantId,agentId},_max:{version:true}});const prompt=await tx.promptVersion.create({data:{tenantId:a.tenantId,agentId,content,version:(prev._max.version??0)+1}});await audit(tx,a,'PROMPT_VERSION_CREATED',{agentId,version:prompt.version});return prompt;});res.status(201).json(x);});
 r.get('/tools',async(req,res)=>{const a=human(req);res.json(await db.tool.findMany({where:{tenantId:a.tenantId},orderBy:{createdAt:'desc'},...page(req)}));});
 r.post('/tools',async(req,res)=>{const a=builder(req),b=req.body??{};const data={tenantId:a.tenantId,name:text(b.name,'name'),schema:obj(b.schema),requiresApproval:boolean(b.requiresApproval)};const x=await db.$transaction(async tx=>{const t=await tx.tool.create({data});await audit(tx,a,'TOOL_CREATED',{toolId:t.id});return t;});res.status(201).json(x);});
 r.put('/tools/:id/secret',async(req,res)=>{const a=owner(req),toolId=id(req.params.id),secret=text(req.body?.secret,'secret',1,4096);await db.$transaction(async tx=>{if(!await tx.tool.findFirst({where:{tenantId:a.tenantId,id:toolId}}))return missing();const ciphertext=seal(encryptionKey,secret,`${a.tenantId}:${toolId}`);await tx.toolSecret.upsert({where:{tenantId_toolId:{tenantId:a.tenantId,toolId}},create:{tenantId:a.tenantId,toolId,ciphertext},update:{ciphertext}});await audit(tx,a,'TOOL_SECRET_UPDATED',{toolId});});res.status(204).end();});
 r.get('/agents/:id/tools',async(req,res)=>{const a=human(req),agentId=id(req.params.id);if(!await db.agent.findFirst({where:{id:agentId,tenantId:a.tenantId}}))return missing();res.json(await db.agentTool.findMany({where:{tenantId:a.tenantId,agentId},include:{tool:true},orderBy:{createdAt:'desc'},...page(req)}));});
 r.put('/agents/:id/tools/:toolId',async(req,res)=>{const a=builder(req),agentId=id(req.params.id),toolId=id(req.params.toolId);await db.$transaction(async tx=>{if(!await tx.agent.findFirst({where:{id:agentId,tenantId:a.tenantId}})||!await tx.tool.findFirst({where:{id:toolId,tenantId:a.tenantId}}))return missing();await tx.agentTool.upsert({where:{tenantId_agentId_toolId:{tenantId:a.tenantId,agentId,toolId}},create:{tenantId:a.tenantId,agentId,toolId},update:{}});await audit(tx,a,'TOOL_ALLOWED',{agentId,toolId});});res.status(204).end();});
 r.delete('/agents/:id/tools/:toolId',async(req,res)=>{const a=builder(req),agentId=id(req.params.id),toolId=id(req.params.toolId);await db.$transaction(async tx=>{const x=await tx.agentTool.deleteMany({where:{tenantId:a.tenantId,agentId,toolId}});if(!x.count)return missing();await audit(tx,a,'TOOL_DISALLOWED',{agentId,toolId});});res.status(204).end();});
 r.get('/agents/:id/workflows',async(req,res)=>{const a=human(req),agentId=id(req.params.id);if(!await db.agent.findFirst({where:{id:agentId,tenantId:a.tenantId}}))return missing();res.json(await db.workflow.findMany({where:{tenantId:a.tenantId,agentId},orderBy:{createdAt:'desc'},...page(req)}));});
 type WorkflowStep={type:'MODEL'|'APPROVAL';instruction:string}|{type:'TOOL';toolId:string};
 function workflowData(b:Record<string,unknown>) {
  const name=text(b.name,'workflow name');
  if(!Array.isArray(b.steps)||b.steps.length<1||b.steps.length>100)return bad('Choose 1 to 100 steps');
  const steps:WorkflowStep[]=b.steps.map((raw:unknown):WorkflowStep=>{const step=obj(raw);if(step.type==='MODEL')return {type:'MODEL',instruction:text(step.instruction,'instruction',1,2000)};if(step.type==='TOOL')return {type:'TOOL',toolId:id(step.toolId)};if(step.type==='APPROVAL')return {type:'APPROVAL',instruction:text(step.instruction,'approval instruction',1,500)};return bad('Unknown step type');});
  return {name,steps};
 }
 async function checkWorkflow(tx:Prisma.TransactionClient,tenantId:string,agentId:string,steps:ReturnType<typeof workflowData>['steps']) {
  const agent=await tx.agent.findFirst({where:{tenantId,id:agentId}});if(!agent)return missing();if(steps.length>agent.maxSteps)return bad('Workflow exceeds agent step limit');
  for(const step of steps)if(step.type==='TOOL'&&!await tx.agentTool.findFirst({where:{tenantId,agentId,toolId:step.toolId}}))return forbidden();
 }
 r.post('/agents/:id/workflows',async(req,res)=>{const a=builder(req),agentId=id(req.params.id),{name,steps}=workflowData(req.body??{});const x=await db.$transaction(async tx=>{await checkWorkflow(tx,a.tenantId,agentId,steps);const w=await tx.workflow.create({data:{tenantId:a.tenantId,agentId,name,definition:{version:1,steps}}});await audit(tx,a,'WORKFLOW_CREATED',{workflowId:w.id,agentId});return w;});res.status(201).json(x);});
 r.patch('/agents/:id/workflows/:workflowId',async(req,res)=>{const a=builder(req),agentId=id(req.params.id),workflowId=id(req.params.workflowId),{name,steps}=workflowData(req.body??{});const x=await db.$transaction(async tx=>{await checkWorkflow(tx,a.tenantId,agentId,steps);const result=await tx.workflow.updateMany({where:{tenantId:a.tenantId,agentId,id:workflowId},data:{name,definition:{version:1,steps}}});if(!result.count)return missing();await audit(tx,a,'WORKFLOW_UPDATED',{workflowId,agentId});return tx.workflow.findFirst({where:{tenantId:a.tenantId,agentId,id:workflowId}});});res.json(x);});
 r.post('/agents/:id/executions',async(req,res)=>{const a=only(req,'OWNER','BUILDER','OPERATOR');const key=text(req.body?.idempotencyKey,'idempotency key',8,120);const result=await startRun(db,a.tenantId,a.userId!,id(req.params.id),id(req.body?.workflowId),text(req.body?.input,'input',1,2000),key);res.status(result.reused?200:202).json(result);});
 r.post('/executions/:id/cancel',async(req,res)=>{const a=only(req,'OWNER','BUILDER','OPERATOR');res.json(await cancelRun(db,a.tenantId,a.userId!,id(req.params.id)));});
 r.post('/executions/:id/decision',async(req,res)=>{const a=owner(req),decision=req.body?.decision;if(decision!=='APPROVED'&&decision!=='REJECTED')return bad('Invalid decision');res.json(await decideRun(db,a.tenantId,a.userId!,a.role,id(req.params.id),decision));});
 r.get('/executions/:id',async(req,res)=>{const a=human(req),executionId=id(req.params.id);const x=await db.execution.findFirst({where:{tenantId:a.tenantId,id:executionId},include:{approvalEvents:{orderBy:{createdAt:'asc'},take:100},tokenUsages:{orderBy:{createdAt:'asc'},take:100}}});if(!x)return missing();const {runtime,requestHash,leaseUntil,...publicRun}=x;res.json({...publicRun,detail:runDetail(runtime),tokenUsages:x.tokenUsages.map(u=>({...u,costMicros:u.costMicros.toString()}))});});
 r.get('/knowledge',async(req,res)=>{const a=human(req);res.json(await db.knowledgeSource.findMany({where:{tenantId:a.tenantId},orderBy:{createdAt:'desc'},...page(req)}));});
 r.get('/knowledge/provider',async(req,res)=>{human(req);res.json(await gateway('providers/health'));});
 r.post('/knowledge/ingest',async(req,res)=>{
  const a=builder(req),b=req.body??{},name=text(b.name,'filename',1,120);
  if(!/^[^/\\\x00-\x1f]+\.(txt|md|csv)$/i.test(name))return bad('Supported formats: TXT, MD, CSV');
  if(typeof b.data!=='string'||b.data.length>43700||!/^([A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(b.data))return bad('Invalid base64 document');
  const raw=Buffer.from(b.data,'base64');if(!raw.length||raw.length>32768)return bad('Document must be 1 to 32768 bytes');
  const checksum=createHash('sha256').update(raw).digest('hex');
  const result=parseIngest(await gateway('ingest',{name,data:b.data}),checksum);
  const source=await db.$transaction(async tx=>{
   const s=await tx.knowledgeSource.upsert({where:{tenantId_checksum:{tenantId:a.tenantId,checksum}},create:{tenantId:a.tenantId,name,checksum,status:'READY'},update:{name,status:'READY'}});
   await tx.documentChunk.deleteMany({where:{tenantId:a.tenantId,sourceId:s.id}});
   for(const [position,c] of result.chunks.entries()){
    const chunk=await tx.documentChunk.create({data:{tenantId:a.tenantId,sourceId:s.id,position,content:c.content,metadata:{embeddingId:result.model}}});
    await tx.$executeRaw`UPDATE "DocumentChunk" SET embedding=${c.vector}::vector WHERE id=${chunk.id}::uuid AND "tenantId"=${a.tenantId}::uuid`;
   }
   await audit(tx,a,'KNOWLEDGE_INDEXED',{sourceId:s.id,chunkCount:result.chunks.length,embeddingId:result.model});return s;
  },{timeout:15000});res.status(201).json({...source,chunkCount:result.chunks.length,embeddingId:result.model});
 });
 r.post('/knowledge/search',async(req,res)=>{
  const a=only(req,'OWNER','BUILDER','OPERATOR'),question=text(req.body?.question,'question',1,2000),sourceId=req.body?.sourceId===undefined?null:id(req.body.sourceId);
  if(sourceId&&!await db.knowledgeSource.findFirst({where:{tenantId:a.tenantId,id:sourceId}}))return missing();
  res.json({sources:await retrieve(db,gateway,a.tenantId,question,sourceId)});
 });
 r.post('/knowledge/ask',async(req,res)=>{
  const a=builder(req),question=text(req.body?.question,'question',1,2000),sourceId=req.body?.sourceId===undefined?null:id(req.body.sourceId);
  if(sourceId&&!await db.knowledgeSource.findFirst({where:{tenantId:a.tenantId,id:sourceId}}))return missing();
  const sources=await retrieve(db,gateway,a.tenantId,question,sourceId);
  if(!sources.length){res.json({answer:'No matching indexed evidence. Upload or re-index documents with the current provider.',provider:'none',usage:null,sources:[]});return;}
  const answer=parseAnswer(await gateway('generate',{question,context:sources.map(s=>s.content)}));res.json({...answer,sources});
 });
 r.get('/executions',async(req,res)=>{const a=human(req);res.json(await db.execution.findMany({where:{tenantId:a.tenantId},select:{id:true,agentId:true,status:true,stepCount:true,createdAt:true},orderBy:{createdAt:'desc'},...page(req)}));});
 r.get('/audit',async(req,res)=>{const a=only(req,'OWNER','AUDITOR');res.json(await db.auditRecord.findMany({where:{tenantId:a.tenantId},orderBy:{createdAt:'desc'},...page(req)}));});
 r.get('/subscription',async(req,res)=>{const a=human(req);const s=await db.subscription.findUnique({where:{tenantId:a.tenantId}});if(!s)return missing();res.json({...s,monthlyCostLimitMicros:s.monthlyCostLimitMicros.toString()});});
 r.patch('/subscription',async(req,res)=>{const a=owner(req),b=req.body??{};const monthlyTokenLimit=int(b.monthlyTokenLimit,'monthlyTokenLimit',0,100000000);const monthlyCostLimitMicros=BigInt(int(b.monthlyCostLimitMicros,'monthlyCostLimitMicros',0,1000000000));const s=await db.$transaction(async tx=>{const x=await tx.subscription.update({where:{tenantId:a.tenantId},data:{monthlyTokenLimit,monthlyCostLimitMicros}});await audit(tx,a,'QUOTA_UPDATED',{monthlyTokenLimit,monthlyCostLimitMicros:monthlyCostLimitMicros.toString()});return x;});res.json({...s,monthlyCostLimitMicros:s.monthlyCostLimitMicros.toString()});});
 r.get('/usage',async(req,res)=>{const a=human(req);const v=await db.tokenUsage.aggregate({where:{tenantId:a.tenantId,createdAt:{gte:monthStart()}},_sum:{inputTokens:true,outputTokens:true,costMicros:true}});res.json({inputTokens:v._sum.inputTokens??0,outputTokens:v._sum.outputTokens??0,costMicros:(v._sum.costMicros??0n).toString(),periodStart:monthStart()});});
 r.get('/api-keys',async(req,res)=>{const a=owner(req);res.json(await db.scopedApiKey.findMany({where:{tenantId:a.tenantId},select:{id:true,name:true,scope:true,expiresAt:true,revokedAt:true,createdAt:true},orderBy:{createdAt:'desc'},...page(req)}));});
 r.post('/api-keys',async(req,res)=>{const a=owner(req),name=text(req.body?.name,'name'),days=int(req.body?.days,'days',1,30,7),key=`as_${randomToken()}`;const x=await db.$transaction(async tx=>{const k=await tx.scopedApiKey.create({data:{tenantId:a.tenantId,name,keyHash:digest(key),expiresAt:new Date(Date.now()+days*86400000)},select:{id:true,name:true,scope:true,expiresAt:true}});await audit(tx,a,'API_KEY_CREATED',{keyId:k.id});return k;});res.status(201).json({...x,key});});
 r.delete('/api-keys/:id',async(req,res)=>{const a=owner(req),keyId=id(req.params.id);await db.$transaction(async tx=>{const x=await tx.scopedApiKey.updateMany({where:{tenantId:a.tenantId,id:keyId},data:{revokedAt:new Date()}});if(!x.count)return missing();await audit(tx,a,'API_KEY_REVOKED',{keyId});});res.status(204).end();});
 r.use((err:unknown,_req:Request,res:Response,next:NextFunction)=>{if(err instanceof GatewayError){res.status(err.status).json({error:{code:"AI_GATEWAY_ERROR",message:err.message}});return;}if(err instanceof Fault){res.status(err.status).json({error:{code:err.code,message:err.message}});return;}const code=(err as {code?:string})?.code;if(code==='P2002'){res.status(409).json({error:{code:'CONFLICT',message:'Resource already exists'}});return;}if(code==='P2025'){res.status(404).json({error:{code:'NOT_FOUND',message:'Resource not found'}});return;}next(err);});
 return r;
}
