import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'*.spec.mjs',workers:1,retries:0,timeout:60000,reporter:'line',use:{baseURL:process.env.AGENTSPHERE_TEST_URL||'http://127.0.0.1:8096',browserName:'chromium',trace:'off',video:'off',screenshot:'off'}});
