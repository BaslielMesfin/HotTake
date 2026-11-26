import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
const result=spawnSync(process.platform==='win32'?'npx.cmd':'npx',['supabase','status','-o','env'],{encoding:'utf8',shell:process.platform==='win32',windowsHide:true});
if(result.status!==0){console.error('Local Supabase is not ready. Run npm run db:start first.');process.exit(1)}
const values=Object.fromEntries([...result.stdout.matchAll(/^([A-Z_]+)="(.*)"$/gm)].map(m=>[m[1],m[2]]));
if(!values.API_URL||!values.ANON_KEY||!values.SERVICE_ROLE_KEY){console.error('CLI did not return the expected local configuration. No file was written.');process.exit(1)}
fs.writeFileSync('.env.local',`NEXT_PUBLIC_SUPABASE_URL=${values.API_URL}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${values.ANON_KEY}\nSUPABASE_SERVICE_ROLE_KEY=${values.SERVICE_ROLE_KEY}\n`);console.log('Wrote ignored .env.local for local development. Keys were not printed.');
