import {defineConfig,devices} from '@playwright/test';
import fs from 'node:fs';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
export default defineConfig({testDir:'./tests/browser',fullyParallel:false,workers:1,timeout:60000,retries:process.env.CI?1:0,forbidOnly:!!process.env.CI,reporter:process.env.CI?'github':'list',use:{baseURL:'http://127.0.0.1:4187',channel:process.env.PLAYWRIGHT_CHANNEL,trace:'retain-on-failure',screenshot:'only-on-failure'},projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'mobile',use:{...devices['Pixel 7']}}],webServer:{command:'node scripts/start.mjs',url:'http://127.0.0.1:4187/api/health',reuseExistingServer:false,timeout:60000,env:{PORT:'4187',HOTTAKES_HOST:'127.0.0.1'}}});
