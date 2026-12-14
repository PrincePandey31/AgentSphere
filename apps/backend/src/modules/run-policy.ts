export type Step={type:'MODEL'|'APPROVAL';instruction:string}|{type:'TOOL';toolId:string};
export type Trace={step:number;type:string;status:string;at:string;output?:string};
export type Runtime={workflowId:string;input:string;initiator:string;steps:Step[];maxTokens:number;trace:Trace[];used:number;output:string;failure?:string};
export function quotaAllows(used:number,requested:number,limit:number,cost:bigint,charge:bigint,costLimit:bigint){return Number.isSafeInteger(requested)&&requested>=0&&used+requested<=limit&&charge>=0n&&cost+charge<=costLimit;}
export function simulatedUnits(question:string,context:string[]){return Buffer.byteLength(question+context.join(''),'utf8')+600;}
export function canApprove(role:string,initiator:string,actor:string){return role==='OWNER'&&initiator!==actor;}
export function toolKind(schema:unknown){return typeof schema==='object'&&schema!==null&&'kind' in schema&&schema.kind==='ECHO'?'ECHO':null;}
export function terminal(status:string){return ['SUCCEEDED','FAILED','CANCELLED'].includes(status);}
