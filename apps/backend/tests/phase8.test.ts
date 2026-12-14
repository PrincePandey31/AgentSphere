import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import {createApp} from '../src/app.js';
test('public demo disables registration, including case variants, without changing private mode',async()=>{
 const old=process.env.AGENTSPHERE_PUBLIC_DEMO;
 const router=express.Router();router.post('/auth/register',(_,res)=>res.status(201).json({created:true}));
 const checks={database:async()=>true,redis:async()=>true};
 try{
  process.env.AGENTSPHERE_PUBLIC_DEMO='true';
  const publicApp=request(createApp(checks,'https://demo.example',router));
  for(const path of ['/api/v1/auth/register','/API/V1/AUTH/REGISTER/']){
   const response=await publicApp.post(path).send({}).expect(403);
   assert.equal(response.body.error.code,'REGISTRATION_DISABLED');assert.equal(response.headers['cache-control'],'no-store');
  }
  await publicApp.get('/ready').expect(200);
  delete process.env.AGENTSPHERE_PUBLIC_DEMO;
  await request(createApp(checks,'http://localhost:3010',router)).post('/api/v1/auth/register').send({}).expect(201);
 } finally {if(old===undefined)delete process.env.AGENTSPHERE_PUBLIC_DEMO;else process.env.AGENTSPHERE_PUBLIC_DEMO=old;}
});
