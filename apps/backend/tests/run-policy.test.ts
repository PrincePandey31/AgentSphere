import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quotaAllows,simulatedUnits,canApprove,toolKind,terminal} from '../src/modules/run-policy.js';
test('quota boundary and cost cap',()=>{assert.ok(quotaAllows(9,1,10,0n,1n,1n));assert.ok(!quotaAllows(9,2,10,0n,0n,1n));assert.ok(!quotaAllows(0,1,10,0n,1n,0n));assert.ok(!quotaAllows(0,-1,10,0n,0n,0n));});
test('units use UTF8 bytes and reserved output',()=>{assert.equal(simulatedUnits('é',['x']),603);});
test('independent approval',()=>{assert.ok(canApprove('OWNER','a','b'));assert.ok(!canApprove('OWNER','a','a'));assert.ok(!canApprove('BUILDER','a','b'));});
test('only explicit sandbox kind accepted',()=>{assert.equal(toolKind({kind:'ECHO'}),'ECHO');assert.equal(toolKind({kind:'HTTP',url:'https://example.com'}),null);assert.equal(toolKind(null),null);});
test('terminal states',()=>{assert.ok(terminal('CANCELLED'));assert.ok(!terminal('WAITING_APPROVAL'));});
