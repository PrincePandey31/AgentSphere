import {test, expect} from '@playwright/test';

test('owner login, workspace navigation and logout',async({page,request})=>{
 const password=process.env.AGENTSPHERE_DEMO_PASSWORD;
 test.skip(!password,'Set AGENTSPHERE_DEMO_PASSWORD to test demo login.');
 const denied=await request.get('/api/v1/agents');
 expect(denied.status()).toBe(401);
 await page.goto('/');
 await page.getByLabel('Organization slug').fill('agentsphere-demo');
 await page.getByLabel('Email',{exact:true}).fill('owner@agentsphere.example');
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Overview',exact:true})).toBeVisible({timeout:20000});
 const nav=page.getByRole('navigation',{name:'Workspace'});
 for(const tab of ['Agents','Knowledge','Executions','Usage','Audit']){
  await nav.getByRole('button',{name:tab,exact:true}).click();
  await expect(page.getByRole('heading',{name:tab,exact:true})).toBeVisible();
 }
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible({timeout:20000});
});

test('login page has accessible form and public API refuses anonymous access',async({page,request})=>{
 await page.goto('/');
 await expect(page.getByLabel('Organization slug')).toBeVisible();
 await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','password');
 expect((await request.get('/api/v1/agents')).status()).toBe(401);
});
