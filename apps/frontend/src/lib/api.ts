export type Tokens = {accessToken:string;refreshToken:string};
export class ApiError extends Error { status:number; constructor(status:number,message:string){super(message);this.status=status;} }
export async function request<T>(path:string,method='GET',body?:unknown,token?:string):Promise<T> {
 const response=await fetch(`/api/v1${path}`,{method,cache:'no-store',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(response.status===204)return undefined as T;
 const data=await response.json().catch(()=>null);
 if(!response.ok)throw new ApiError(response.status,data?.error?.message||`Request failed (${response.status})`);
 if(data===null)throw new Error('Invalid server response');
 return data as T;
}
export function createSession(initial:Tokens,onExpired:()=>void){
 let tokens=initial, closed=false, refreshing:Promise<void>|null=null;
 async function refresh(){if(closed)throw new Error('Session closed');if(!refreshing)refreshing=request<Tokens>('/auth/refresh','POST',{refreshToken:tokens.refreshToken}).then(next=>{if(!closed)tokens=next;}).catch(error=>{if(!closed){closed=true;onExpired();}throw error;}).finally(()=>{refreshing=null;});await refreshing;}
 async function call<T>(path:string,method='GET',body?:unknown):Promise<T>{if(closed)throw new Error('Session closed');const used=tokens.accessToken;try{return await request<T>(path,method,body,used);}catch(error){if(!(error instanceof ApiError)||error.status!==401)throw error;if(used===tokens.accessToken)await refresh();if(closed)throw new Error('Session closed');return request<T>(path,method,body,tokens.accessToken);}}
 return {call,close:()=>{closed=true;},async logout(){try{await call('/auth/logout','POST');}finally{closed=true;}}};
}
export type Session=ReturnType<typeof createSession>;
export type Step={type:'MODEL'|'APPROVAL';instruction:string}|{type:'TOOL';toolId:string};
export function validateSteps(steps:Step[],max:number,allowed:string[]):string|null{if(!steps.length||steps.length>max)return `Choose 1 to ${max} steps`;for(const s of steps){if(s.type==='TOOL'){if(!allowed.includes(s.toolId))return 'Select an allowed tool';}else if(!s.instruction.trim()||s.instruction.length>(s.type==='APPROVAL'?500:2000))return 'Enter a valid step instruction';}return null;}
