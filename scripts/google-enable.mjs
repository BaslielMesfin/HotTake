import fs from 'node:fs';
import ts from 'typescript';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
const id=process.env.SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID,secret=process.env.SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET;
if(!id||!secret||!id.endsWith('.apps.googleusercontent.com')){console.error('Add your Google OAuth web client ID and secret to ignored .env.local first. See docs/GOOGLE_AUTH.md.');process.exit(1)}
const file='supabase/config.jsonc',parsed=ts.parseConfigFileTextToJson(file,fs.readFileSync(file,'utf8'));if(parsed.error)throw Error('Could not read Supabase config.');
const config=parsed.config;config.auth.external.google={enabled:true,client_id:'env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)',secret:'env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)',skip_nonce_check:false,redirect_uri:''};
fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');console.log('Google provider enabled in local config. No credentials were written to tracked files. Restart Supabase with npm run db:stop then npm run db:start.');
