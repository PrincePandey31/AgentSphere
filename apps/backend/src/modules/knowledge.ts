import type {PrismaClient} from '../generated/prisma/client.js';
export class GatewayError extends Error { constructor(public status:number,message:string){super(message);} }
export type Gateway = (path:string,body?:unknown)=>Promise<unknown>;
let active=0;
export const callGateway:Gateway=async(path,body)=>{
 const key=process.env.AI_GATEWAY_SECRET;
 if(!key)throw new GatewayError(503,'Run the Phase 4 installer to configure the gateway');
 if(active>=2)throw new GatewayError(429,'AI gateway busy; try again shortly');
 active++;
 try {
  const url=process.env.AI_GATEWAY_URL||'http://127.0.0.1:8011';
  const r=await fetch(`${url}/v1/${path}`,{method:body===undefined?'GET':'POST',headers:{'x-gateway-key':key,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(35000)});
  if(!r.ok)throw new GatewayError(r.status===400||r.status===422?400:r.status===429?429:r.status===503?503:502,r.status===400||r.status===422?'Invalid document or request (UTF-8 TXT, MD, CSV; maximum 12000 characters)':r.status===429?'AI provider quota or concurrency limit reached':'AI gateway unavailable or misconfigured');
  return await r.json();
 } catch(e){if(e instanceof GatewayError)throw e;throw new GatewayError(502,'AI gateway request failed');} finally{active--;}
};
function record(x:unknown):Record<string,unknown>{if(!x||typeof x!=='object'||Array.isArray(x))throw new GatewayError(502,'Invalid gateway response');return x as Record<string,unknown>;}
function embeddingId(x:unknown):string{if(typeof x!=='string'||!(/^(mock:hash-v1|gemini:gemini-[\w.-]+:768)$/.test(x)))throw new GatewayError(502,'Invalid embedding model');return x;}
export function vectorLiteral(x:unknown):string{if(!Array.isArray(x)||x.length!==768||x.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1.00001)||!x.some(v=>v!==0))throw new GatewayError(502,'Invalid embedding vector');return `[${x.join(',')}]`;}
export function parseIngest(x:unknown,checksum:string){const r=record(x);if(r.checksum!==checksum||!Array.isArray(r.chunks)||r.chunks.length<1||r.chunks.length>12)throw new GatewayError(502,'Invalid ingestion response');const model=embeddingId(r.embeddingId);const chunks=r.chunks.map(x=>{const c=record(x);if(typeof c.content!=='string'||!c.content.trim()||c.content.length>2400)throw new GatewayError(502,'Invalid chunk');return {content:c.content,vector:vectorLiteral(c.vector)};});return {model,chunks};}
export type Hit={sourceId:string;name:string;position:number;content:string;score:number};
export async function retrieve(db:PrismaClient,gateway:Gateway,tenantId:string,question:string,sourceId:string|null):Promise<Hit[]>{
 const e=record(await gateway('embed',{text:question}));const v=vectorLiteral(e.vector),model=embeddingId(e.embeddingId);
 return db.$queryRaw<Hit[]>`SELECT c."sourceId", s.name, c.position, c.content, (1 - (c.embedding <=> ${v}::vector))::float8 AS score FROM "DocumentChunk" c JOIN "KnowledgeSource" s ON s.id=c."sourceId" AND s."tenantId"=c."tenantId" WHERE c."tenantId"=${tenantId}::uuid AND s.status='READY' AND c.embedding IS NOT NULL AND c.metadata->>'embeddingId'=${model} AND (${sourceId}::uuid IS NULL OR c."sourceId"=${sourceId}::uuid) AND (1 - (c.embedding <=> ${v}::vector)) > 0.01 ORDER BY c.embedding <=> ${v}::vector, c.id LIMIT 5`;
}
export function parseAnswer(x:unknown){
 const r=record(x);
 if((r.provider!=='gemini'&&r.provider!=='mock')||typeof r.answer!=='string'||!r.answer.trim()||r.answer.length>32000)throw new GatewayError(502,'Invalid generation response');
 if(r.provider==='mock'&&r.usage!==null)throw new GatewayError(502,'Invalid mock usage');
 let usage:null|{inputTokens:number|null;outputTokens:number|null;totalTokens:number|null}=null;
 if(r.provider==='gemini'){
  const u=record(r.usage);
  const count=(v:unknown):number|null=>{if(v===null)return null;if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>100000000)throw new GatewayError(502,'Invalid generation usage');return v;};
  usage={inputTokens:count(u.inputTokens),outputTokens:count(u.outputTokens),totalTokens:count(u.totalTokens)};
 }
 return {provider:r.provider,answer:r.answer,usage};
}
