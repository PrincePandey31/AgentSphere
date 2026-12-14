import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {parseAnswer, vectorLiteral, GatewayError} from '../src/modules/knowledge.js';
import {toolKind,quotaAllows} from '../src/modules/run-policy.js';

test('reject malformed, empty or non-text provider responses',()=>{
 for(const x of [null, [], {provider:['mock'],answer:'x',usage:null}, {provider:'mock',answer:'',usage:null}, {provider:'mock',answer:'x',usage:{totalTokens:1}}, {provider:'gemini',answer:'x',usage:{inputTokens:-1,outputTokens:0,totalTokens:0}}, {provider:'gemini',answer:'x',usage:null}, {provider:'mock',answer:'x'.repeat(32001),usage:null}]){
  assert.throws(()=>parseAnswer(x), GatewayError);
 }
 assert.deepEqual(parseAnswer({provider:'mock',answer:'synthetic',usage:null}),{provider:'mock',answer:'synthetic',usage:null});
 assert.deepEqual(parseAnswer({provider:'gemini',answer:'synthetic',usage:{inputTokens:1,outputTokens:2,totalTokens:3,secret:'discard'}}).usage,{inputTokens:1,outputTokens:2,totalTokens:3});
});
test('invalid vectors and tool suggestions do not become executable',()=>{
 for(const x of [[1],Array(768).fill(0),[NaN,...Array(767).fill(0)],['1',...Array(767).fill(0)]])assert.throws(()=>vectorLiteral(x),GatewayError);
 assert.equal(toolKind({kind:'HTTP',url:'https://example.com'}),null);
 assert.equal(toolKind({kind:'ECHO'}),'ECHO');
 assert.equal(quotaAllows(10,1,10,0n,0n,100n),false);
});
test('API errors are non-cacheable and do not disclose internal errors',async()=>{
 const app=createApp({database:async()=>{throw new Error('synthetic secret');},redis:async()=>true});
 const api=request(app);
 const r=await api.get('/api/v1/unknown').expect(404);
 assert.equal(r.headers['cache-control'],'no-store');
 const readiness=await api.get('/ready').expect(503);
 assert.ok(!JSON.stringify(readiness.body).includes('synthetic secret'));
 const malformed=await api.post('/api/v1/unknown').set('Content-Type','application/json').send('{bad').expect(400);
 assert.equal(malformed.body.error.code,'INVALID_JSON');
 assert.equal(malformed.headers['cache-control'],'no-store');
});
