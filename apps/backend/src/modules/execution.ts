import {createHash} from 'node:crypto';
import type {PrismaClient,Prisma} from '../generated/prisma/client.js';
import {GatewayError,parseAnswer,type Gateway} from './knowledge.js';
import {quotaAllows,simulatedUnits,canApprove,toolKind,terminal,type Runtime,type Step} from './run-policy.js';
const fault=(status:number,message:string):never=>{throw new GatewayError(status,message);};
const asJson=(x:Runtime)=>x as unknown as Prisma.InputJsonObject;
const runtime=(x:unknown)=>x as Runtime;
const now=()=>new Date();
const month=()=>{const d=now();return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));};
const trace=(state:Runtime,step:number,type:string,status:string,output?:string)=>state.trace.push({step,type,status,at:now().toISOString(),...(output===undefined?{}:{output})});
const select={id:true,tenantId:true,agentId:true,promptVersionId:true,idempotencyKey:true,status:true,stepCount:true,createdAt:true} as const;
async function lock(tx:Prisma.TransactionClient,tenantId:string,id:string){await tx.$queryRaw`SELECT id FROM "Execution" WHERE id=${id}::uuid AND "tenantId"=${tenantId}::uuid FOR UPDATE`;return tx.execution.findFirst({where:{tenantId,id}});}
export async function startRun(db:PrismaClient,tenantId:string,userId:string,agentId:string,workflowId:string,input:string,key:string){
 const hash=createHash('sha256').update(JSON.stringify([agentId,workflowId,input,userId])).digest('hex');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "Subscription" WHERE "tenantId"=${tenantId}::uuid FOR UPDATE`;
  const existing=await tx.execution.findUnique({where:{tenantId_idempotencyKey:{tenantId,idempotencyKey:key}}});
  if(existing){if(existing.requestHash!==hash)return fault(409,'Idempotency key already used for another request');return {id:existing.id,status:existing.status,reused:true};}
  const agent=await tx.agent.findFirst({where:{tenantId,id:agentId}}), flow=await tx.workflow.findFirst({where:{tenantId,agentId,id:workflowId}});
  if(!agent||!flow)return fault(404,'Agent or workflow not found');
  if(agent.status!=='ACTIVE')return fault(409,'Activate the agent first');
  const prompt=await tx.promptVersion.findFirst({where:{tenantId,agentId},orderBy:{version:'desc'}});
  if(!prompt)return fault(409,'Publish a prompt version first');
  const steps=(flow.definition as unknown as {steps:Step[]}).steps;
  if(!Array.isArray(steps)||!steps.length||steps.length>Math.min(agent.maxSteps,20))return fault(400,'Choose at most 20 workflow steps within the agent limit');
  for(const s of steps){if(s.type==='TOOL'){const allowed=await tx.agentTool.findFirst({where:{tenantId,agentId,toolId:s.toolId},include:{tool:true}});if(!allowed||!toolKind(allowed.tool.schema))return fault(403,'Only allowlisted ECHO sandbox tools can execute');}else if(!['MODEL','APPROVAL'].includes(s.type))return fault(400,'Unsupported step');}
  if(await tx.execution.count({where:{tenantId,status:{in:['QUEUED','RUNNING','WAITING_APPROVAL']}}})>=10)return fault(429,'Too many unfinished executions');
  const state:Runtime={workflowId,input,initiator:userId,steps,maxTokens:agent.maxTokens,trace:[],used:0,output:input};
  const run=await tx.execution.create({data:{tenantId,agentId,promptVersionId:prompt.id,idempotencyKey:key,requestHash:hash,runtime:asJson(state),deadlineAt:new Date(Date.now()+30*60_000)},select});
  await tx.auditRecord.create({data:{tenantId,actorRef:userId,action:'EXECUTION_QUEUED',metadata:{executionId:run.id}}});
  return {id:run.id,status:run.status,reused:false};
 },{timeout:10000});
}
export async function cancelRun(db:PrismaClient,tenantId:string,userId:string,id:string){return db.$transaction(async tx=>{const run=await lock(tx,tenantId,id);if(!run||!run.runtime)return fault(404,'Execution not found');if(terminal(run.status))return fault(409,'Execution already finished');const s=runtime(run.runtime);trace(s,run.stepCount,'RUN','CANCELLED');await tx.execution.update({where:{id},data:{status:'CANCELLED',runtime:asJson(s),leaseUntil:null}});await tx.auditRecord.create({data:{tenantId,actorRef:userId,action:'EXECUTION_CANCELLED',metadata:{executionId:id}}});return {id,status:'CANCELLED'};});}
export async function decideRun(db:PrismaClient,tenantId:string,userId:string,role:string,id:string,decision:'APPROVED'|'REJECTED'){return db.$transaction(async tx=>{const run=await lock(tx,tenantId,id);if(!run||!run.runtime)return fault(404,'Execution not found');const s=runtime(run.runtime);if(!canApprove(role,s.initiator,userId))return fault(403,'A different organization owner must approve or reject');if(run.status!=='WAITING_APPROVAL'||!run.deadlineAt||run.deadlineAt<=now())return fault(409,'No active approval');const eventKey=`step-${run.stepCount}`;const updated=await tx.approvalEvent.updateMany({where:{tenantId,executionId:id,eventKey,decision:'PENDING'},data:{decision}});if(!updated.count)return fault(409,'Approval already decided');trace(s,run.stepCount,'APPROVAL',decision);const status=decision==='REJECTED'?'CANCELLED':'QUEUED';await tx.execution.update({where:{id},data:{status,runtime:asJson(s),leaseUntil:null}});await tx.auditRecord.create({data:{tenantId,actorRef:userId,action:`EXECUTION_${decision}`,metadata:{executionId:id,eventKey}}});return {id,status};});}
export function runDetail(value:unknown){if(!value)return null;const s=runtime(value);return {workflowId:s.workflowId,trace:s.trace,output:s.output,used:s.used,maxTokens:s.maxTokens,failure:s.failure??null};}
export async function workerTick(db:PrismaClient,gateway:Gateway,rate=0,scope?:string){
 // Expired claims are failed, never replayed; stale remote outcomes are uncertain.
 const expired=await db.execution.findMany({where:{...(scope?{tenantId:scope}:{}),OR:[{status:'RUNNING',leaseUntil:{lt:now()}},{status:{in:['QUEUED','WAITING_APPROVAL','RUNNING']},deadlineAt:{lt:now()}}]},select:{id:true,tenantId:true},take:10});
 for(const e of expired)await db.$transaction(async tx=>{const r=await lock(tx,e.tenantId,e.id);if(!r||!r.runtime||terminal(r.status))return;if(!(r.deadlineAt&&r.deadlineAt<now())&&!(r.status==='RUNNING'&&r.leaseUntil&&r.leaseUntil<now()))return;const s=runtime(r.runtime);s.failure='Execution deadline or worker lease expired; not replayed';trace(s,r.stepCount,'RUN','FAILED');await tx.execution.update({where:{id:r.id},data:{status:'FAILED',leaseUntil:null,runtime:asJson(s)}});});
 const next=await db.execution.findFirst({where:{...(scope?{tenantId:scope}:{}),status:'QUEUED',requestHash:{not:null},deadlineAt:{gt:now()}},orderBy:{createdAt:'asc'},select:{id:true,tenantId:true}});if(!next)return false;
 const claimed=await db.execution.updateMany({where:{id:next.id,tenantId:next.tenantId,status:'QUEUED',deadlineAt:{gt:now()}},data:{status:'RUNNING',leaseUntil:new Date(Date.now()+60_000)}});if(!claimed.count)return false;
 const finish=async(status:string,message?:string,output?:string)=>db.$transaction(async tx=>{const r=await lock(tx,next.tenantId,next.id);if(!r||r.status!=='RUNNING'||!r.runtime)return;const s=runtime(r.runtime);if(r.deadlineAt&&r.deadlineAt<=now()){status='FAILED';message='Execution deadline expired';output=undefined;}if(message)s.failure=message;if(output!==undefined)s.output=output;const step=s.steps[r.stepCount];trace(s,r.stepCount,step?.type??'RUN',status==='FAILED'?'FAILED':'DONE',output);const count=status==='FAILED'?r.stepCount:r.stepCount+1;await tx.execution.update({where:{id:r.id},data:{runtime:asJson(s),stepCount:count,status:status==='FAILED'?'FAILED':count>=s.steps.length?'SUCCEEDED':'QUEUED',leaseUntil:null}});});
 try{
  const action=await db.$transaction(async tx=>{
   const r=await lock(tx,next.tenantId,next.id);if(!r||r.status!=='RUNNING'||!r.runtime)return null;const s=runtime(r.runtime), step=s.steps[r.stepCount];
   const agent=await tx.agent.findFirst({where:{tenantId:r.tenantId,id:r.agentId}});if(!agent||agent.status!=='ACTIVE'||!step||s.steps.length>Math.min(agent.maxSteps,20))throw new Error('Agent disabled or step limit changed');
   const member=await tx.membership.findUnique({where:{tenantId_userId:{tenantId:r.tenantId,userId:s.initiator}}});if(!member||!['OWNER','BUILDER','OPERATOR'].includes(member.role))throw new Error('Initiator access revoked');
   let requires=step.type==='APPROVAL';
   if(step.type==='TOOL'){const allowed=await tx.agentTool.findFirst({where:{tenantId:r.tenantId,agentId:r.agentId,toolId:step.toolId},include:{tool:true}});if(!allowed||!toolKind(allowed.tool.schema))throw new Error('Tool not allowed');requires=allowed.tool.requiresApproval;}
   if(requires){const eventKey=`step-${r.stepCount}`;const approval=await tx.approvalEvent.findUnique({where:{tenantId_executionId_eventKey:{tenantId:r.tenantId,executionId:r.id,eventKey}}});if(approval?.decision!=='APPROVED'){await tx.approvalEvent.upsert({where:{tenantId_executionId_eventKey:{tenantId:r.tenantId,executionId:r.id,eventKey}},create:{tenantId:r.tenantId,executionId:r.id,eventKey},update:{}});trace(s,r.stepCount,step.type,'WAITING_APPROVAL',step.type==='APPROVAL'?step.instruction:'Sandbox tool requires review');await tx.execution.update({where:{id:r.id},data:{status:'WAITING_APPROVAL',runtime:asJson(s),leaseUntil:null}});return null;}}
   if(step.type==='APPROVAL')return {kind:'local' as const,output:s.output};
   if(step.type==='TOOL')return {kind:'local' as const,output:`[SANDBOX ECHO] ${s.output.slice(0,500)}`};
   if(step.type!=='MODEL')throw new Error('Unknown step');
   const prompt=await tx.promptVersion.findFirstOrThrow({where:{id:r.promptVersionId,tenantId:r.tenantId,agentId:r.agentId}});
   const question=step.instruction,context=[s.output.slice(0,500),s.input.slice(0,500),prompt.content.slice(0,500)];const units=simulatedUnits(question,context),charge=BigInt(units)*BigInt(rate);
   await tx.$queryRaw`SELECT id FROM "Subscription" WHERE "tenantId"=${r.tenantId}::uuid FOR UPDATE`;
   const sub=await tx.subscription.findUnique({where:{tenantId:r.tenantId}});if(!sub)throw new Error('Missing subscription');
   const totals=await tx.tokenUsage.aggregate({where:{tenantId:r.tenantId,createdAt:{gte:month()}},_sum:{inputTokens:true,outputTokens:true,costMicros:true}});
   if(s.used+units>Math.min(s.maxTokens,agent.maxTokens)||!quotaAllows((totals._sum.inputTokens??0)+(totals._sum.outputTokens??0),units,sub.monthlyTokenLimit,totals._sum.costMicros??0n,charge,sub.monthlyCostLimitMicros))throw new Error('Token or simulated spending limit reached');
   await tx.tokenUsage.create({data:{tenantId:r.tenantId,executionId:r.id,eventKey:`step-${r.stepCount}`,provider:'mock-reserved',inputTokens:units-600,outputTokens:600,costMicros:charge}});s.used+=units;await tx.execution.update({where:{id:r.id},data:{runtime:asJson(s)}});return {kind:'model' as const,question,context};
  },{timeout:10000});
  if(!action)return true;
  if(action.kind==='local')await finish('DONE',undefined,action.output);
  else {const result=parseAnswer(await gateway('workflow-mock',{question:action.question,context:action.context}));if(result.provider!=='mock')throw new Error('Unexpected provider');await finish('DONE',undefined,result.answer.slice(0,600));}
 }catch(e){const safe=e instanceof Error&&['Agent disabled or step limit changed','Initiator access revoked','Tool not allowed','Token or simulated spending limit reached','Missing subscription'].includes(e.message)?e.message:'Step failed; no automatic retry';await finish('FAILED',safe);}
 return true;
}
export function startWorker(db:PrismaClient,gateway:Gateway){let busy=false,stopped=false;const rate=Number(process.env.WORKFLOW_MOCK_COST_PER_TOKEN_MICROS||'0');if(!Number.isSafeInteger(rate)||rate<0||rate>1000)throw new Error('Invalid simulated cost rate');const timer=setInterval(async()=>{if(busy||stopped)return;busy=true;try{await workerTick(db,gateway,rate);}catch{console.error('AgentSphere worker tick failed');}finally{busy=false;}},1000);return ()=>{stopped=true;clearInterval(timer);};}
