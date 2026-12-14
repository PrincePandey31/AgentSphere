import {db,redis} from './infrastructure.js';
import {hashPassword,randomToken} from './modules/security.js';
const slug='agentsphere-demo';
const accounts=[['owner','OWNER'],['builder','BUILDER'],['operator','OPERATOR'],['auditor','AUDITOR']] as const;
async function seed(){
 if(await db.tenant.findUnique({where:{slug}}))throw new Error('Demo tenant already exists. Existing passwords were not changed.');
 const password=randomToken();const passwordHash=await hashPassword(password);
 await db.$transaction(async tx=>{const tenant=await tx.tenant.create({data:{slug,name:'AgentSphere Demo'}});await tx.subscription.create({data:{tenantId:tenant.id}});for(const [name,role] of accounts){const user=await tx.user.create({data:{email:`${name}@agentsphere.example`,displayName:`Demo ${name}`,passwordHash}});await tx.membership.create({data:{tenantId:tenant.id,userId:user.id,role}});}const agent=await tx.agent.create({data:{tenantId:tenant.id,name:'Knowledge Assistant'}});await tx.promptVersion.create({data:{tenantId:tenant.id,agentId:agent.id,version:1,content:'Answer questions using approved synthetic knowledge only.'}});});
 console.log('Demo organization:',slug);for(const [name,role] of accounts)console.log(`${name}@agentsphere.example (${role})`);console.log('Shared local demo password (save privately):',password);
}
seed().catch(e=>{console.error(e instanceof Error?e.message:'Seed failed');process.exitCode=1;}).finally(async()=>{redis.disconnect();await db.$disconnect();});
