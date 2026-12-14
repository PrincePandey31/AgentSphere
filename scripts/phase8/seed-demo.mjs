import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const base=new URL(process.argv[2]||'http://127.0.0.1:8096');
if(base.protocol!=='http:'||!['127.0.0.1','localhost'].includes(base.hostname)||base.username||base.password||base.pathname!=='/')throw new Error('Use a local HTTP gateway only');
const password=process.env.AGENTSPHERE_DEMO_PASSWORD;
if(!password)throw new Error('Use seed-demo.ps1 to supply the existing demo owner password.');
let token;
async function api(path,method='GET',body){
 const r=await fetch(new URL('/api/v1'+path,base),{method,headers:{...(token?{Authorization:`Bearer ${token}`}:{ }),...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(45000)});
 if(!r.ok)throw new Error(`${method} ${path.split('?')[0]} failed: HTTP ${r.status}`);
 return r.status===204?null:await r.json();
}
async function all(path){const rows=[];for(let page=1;page<=20;page++){const batch=await api(`${path}?page=${page}`);if(!Array.isArray(batch))throw new Error('Expected list');rows.push(...batch);if(batch.length<50)return rows;}throw new Error('Demo collection too large; use a separate synthetic tenant.');}
const login=await api('/auth/login','POST',{email:'owner@agentsphere.example',slug:'agentsphere-demo',password});
token=login.accessToken;if(typeof token!=='string'||!token)throw new Error('Login returned no token');
try{
 const provider=await api('/knowledge/provider');if(provider.provider!=='mock'||provider.embeddingId!=='mock:hash-v1')throw new Error('Switch to mock provider before seeding.');
 const name='Phase 8 Support Assistant',prompt='Answer synthetic customer requests. Do not disclose secrets or execute unapproved tools.';
 let agent=(await all('/agents')).find(x=>x.name===name);
 if(!agent)agent=await api('/agents','POST',{name,maxSteps:8,maxTokens:10000});
 if(agent.status==='DRAFT')agent=await api(`/agents/${agent.id}`,'PATCH',{status:'ACTIVE'});
 if(agent.status!=='ACTIVE'||agent.maxSteps<3||agent.maxTokens<3000)throw new Error('Existing demo agent settings differ; review them manually.');
 const prompts=await all(`/agents/${agent.id}/prompts`);
 if(!prompts.length)await api(`/agents/${agent.id}/prompts`,'POST',{content:prompt});
 else if(prompts[0].content!==prompt)throw new Error('Existing demo prompt differs; preserve it and review manually.');
 const toolName='Phase 8 Review Echo';let tool=(await all('/tools')).find(x=>x.name===toolName);
 if(!tool)tool=await api('/tools','POST',{name:toolName,schema:{kind:'ECHO'},requiresApproval:true});
 if(tool.schema?.kind!=='ECHO'||!tool.requiresApproval)throw new Error('Existing demo tool differs; review manually.');
 const allowed=await all(`/agents/${agent.id}/tools`);
 if(!allowed.some(x=>x.toolId===tool.id))await api(`/agents/${agent.id}/tools/${tool.id}`,'PUT');
 const flowName='Phase 8 Reviewed Support';const steps=[{type:'MODEL',instruction:'Summarize the customer request'},{type:'TOOL',toolId:tool.id},{type:'MODEL',instruction:'Prepare a final synthetic response'}];
 let workflow=(await all(`/agents/${agent.id}/workflows`)).find(x=>x.name===flowName);
 if(!workflow)workflow=await api(`/agents/${agent.id}/workflows`,'POST',{name:flowName,steps});
 else if(workflow.definition?.steps?.length!==3||workflow.definition.steps.some((x,i)=>x.type!==steps[i].type||(x.type==='TOOL'?x.toolId!==steps[i].toolId:x.instruction!==steps[i].instruction)))throw new Error('Existing demo workflow differs; review manually.');
 const bytes=await readFile(new URL('../../docs/samples/phase8-support.txt',import.meta.url));
 const checksum=createHash('sha256').update(bytes).digest('hex');
 const source=(await all('/knowledge')).find(x=>x.checksum===checksum);
 if(!source||source.status!=='READY')await api('/knowledge/ingest','POST',{name:'phase8-support.txt',data:bytes.toString('base64')});
 console.log(`Demo data ready: ${name}; ${flowName}; ${toolName}; phase8-support.txt`);
 console.log('Use builder/operator to queue and a different owner to approve. No execution or password change performed.');
}finally{await api('/auth/logout','POST').catch(()=>console.warn('Demo session logout failed; sign out or revoke it privately.'));}
