import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSession, request, validateSteps, ApiError} from '../src/lib/api.ts';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}});
test('valid workflow and invalid instructions, tool and count',()=>{
 assert.equal(validateSteps([{type:'MODEL',instruction:'Answer'},{type:'TOOL',toolId:'allowed'}],2,['allowed']),null);
 assert.match(validateSteps([],2,[]),/steps/);
 assert.match(validateSteps([{type:'MODEL',instruction:' '}],2,[]),/instruction/);
 assert.match(validateSteps([{type:'TOOL',toolId:'foreign'}],2,[]),/allowed/);
 assert.match(validateSteps([{type:'APPROVAL',instruction:'x'.repeat(501)}],2,[]),/instruction/);
 assert.match(validateSteps([{type:'MODEL',instruction:'x'},{type:'MODEL',instruction:'y'}],1,[]),/steps/);
});
test('auth client sends bearer, handles API errors and empty response',async t=>{
 t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(url,'/api/v1/tools');assert.equal(options.headers.Authorization,'Bearer token');return json({error:{message:'Permission denied'}},403);});
 await assert.rejects(request('/tools','POST',{},'token'),e=>e instanceof ApiError&&e.status===403&&e.message==='Permission denied');
 t.mock.restoreAll();t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:204}));
 assert.equal(await request('/auth/logout','POST'),undefined);
});
test('concurrent expired requests share one refresh',async t=>{
 let refresh=0;const calls=[];
 t.mock.method(globalThis,'fetch',async(url,opts)=>{if(url.endsWith('/auth/refresh')){refresh++;assert.equal(JSON.parse(opts.body).refreshToken,'old-refresh');return json({accessToken:'new',refreshToken:'new-refresh'});}calls.push(opts.headers.Authorization);return opts.headers.Authorization==='Bearer old'?json({},401):json({ok:true});});
 const s=createSession({accessToken:'old',refreshToken:'old-refresh'},()=>assert.fail('unexpected expiration'));
 assert.deepEqual(await Promise.all([s.call('/agents'),s.call('/usage')]),[{ok:true},{ok:true}]);assert.equal(refresh,1);assert.equal(calls.filter(x=>x==='Bearer new').length,2);
});
test('failed refresh closes session and reports expiration',async t=>{
 let expired=0;t.mock.method(globalThis,'fetch',async()=>json({},401));const s=createSession({accessToken:'old',refreshToken:'old-refresh'},()=>expired++);
 await assert.rejects(s.call('/agents'));assert.equal(expired,1);await assert.rejects(s.call('/agents'),/closed/);
});
test('logout revokes current server session and closes client',async t=>{
 t.mock.method(globalThis,'fetch',async(url,opts)=>{assert.equal(url,'/api/v1/auth/logout');assert.equal(opts.headers.Authorization,'Bearer a');return new Response(null,{status:204});});
 const s=createSession({accessToken:'a',refreshToken:'r'},()=>{});await s.logout();await assert.rejects(s.call('/agents'),/closed/);
});
