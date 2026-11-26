import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
const result=spawnSync(process.platform==='win32'?'npx.cmd':'npx',['supabase','status','-o','env'],{encoding:'utf8',shell:process.platform==='win32',windowsHide:true});
if(result.status!==0){console.error('Local Supabase is not ready. Run npm run db:start first.');process.exit(1)}
const values=Object.fromEntries([...result.stdout.matchAll(/^([A-Z_]+)="(.*)"$/gm)].map(m=>[m[1],m[2]]));
if(!values.API_URL||!values.ANON_KEY||!values.SERVICE_ROLE_KEY){console.error('CLI did not return the expected local configuration. No file was written.');process.exit(1)}
let existing=fs.existsSync('.env.local')?fs.readFileSync('.env.local','utf8'):'';
for(const[name,value]of Object.entries({NEXT_PUBLIC_SUPABASE_URL:values.API_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY:values.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:values.SERVICE_ROLE_KEY})){const pattern=new RegExp('^'+name+'=.*$','m');existing=pattern.test(existing)?existing.replace(pattern,name+'='+value):existing.trimEnd()+'\n'+name+'='+value+'\n'}
fs.writeFileSync('.env.local',existing.trimStart());console.log('Updated ignored .env.local; existing OAuth settings were preserved. Keys were not printed.');
