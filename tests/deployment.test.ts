import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {deploymentChecks} from '../scripts/lib/deployment.mjs';
function token(role:string,ref='abcdef'){return 'header.'+Buffer.from(JSON.stringify({role,ref,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.test-signature'}
function configured(){return {HOTTAKES_RELEASE_STAGE:'beta',HOTTAKES_HOSTING_TARGET:'vercel',HOTTAKES_PUBLIC_URL:'https://hottakes-beta.vercel.app',NEXT_PUBLIC_SUPABASE_URL:'https://abcdef.supabase.co',NEXT_PUBLIC_SUPABASE_ANON_KEY:token('anon'),SUPABASE_SERVICE_ROLE_KEY:token('service_role'),SUPABASE_PROJECT_REF:'abcdef',NEXT_PUBLIC_MAX_UPLOAD_MB:'4',HOTTAKES_OPERATOR_NAME:'Test operator',HOTTAKES_SUPPORT_EMAIL:'support@hottakes.test',HOTTAKES_PRIVACY_EMAIL:'privacy@hottakes.test',HOTTAKES_DATA_REGION:'Test region',HOTTAKES_RETENTION_NOTICE:'Test retention settings',NEXT_PUBLIC_ERROR_REPORTING:'true'}}
test('deployment preflight accepts complete configuration and keeps manual checks explicit',()=>{const result=deploymentChecks(configured());assert.equal(result.ok,true);assert.ok(result.checks.some(c=>c.name==='operational checks'&&c.status==='warn'))});

test('preflight accepts Vercel assigned domains and rejects missing or invalid first-deploy origins',()=>{
 const env={...configured(),HOTTAKES_PUBLIC_URL:'',VERCEL_PROJECT_PRODUCTION_URL:'assigned-project.vercel.app'};
 assert.equal(deploymentChecks(env).ok,true);assert.equal(deploymentChecks(env).site?.origin,'https://assigned-project.vercel.app');
 for(const value of ['', 'localhost', 'wrong.test/path', 'user:password@wrong.test'])assert.equal(deploymentChecks({...env,VERCEL_PROJECT_PRODUCTION_URL:value}).ok,false);
});
test('preflight rejects local URLs, leaked secrets, mismatched roles/projects and oversized Vercel uploads',()=>{
 for(const change of [{HOTTAKES_PUBLIC_URL:'http://localhost:4173'},{NEXT_PUBLIC_SUPABASE_URL:'https://192.168.1.4'},{HOTTAKES_PUBLIC_URL:'https://name:password@host.test'},{HOTTAKES_PUBLIC_URL:'https://host.test/path'},{NEXT_PUBLIC_SECRET_KEY:'sensitive'},{SUPABASE_SERVICE_ROLE_KEY:token('service_role','other')},{SUPABASE_SERVICE_ROLE_KEY:token('anon')},{NEXT_PUBLIC_MAX_UPLOAD_MB:'5'},{HOTTAKES_OPERATOR_NAME:'YOUR-NAME'},{HOTTAKES_DATA_REGION:''},{HOTTAKES_RELEASE_STAGE:'unknown'}])assert.equal(deploymentChecks({...configured(),...change}).ok,false,JSON.stringify(Object.keys(change)));
 assert.equal(deploymentChecks({...configured(),HOTTAKES_HOSTING_TARGET:'docker',NEXT_PUBLIC_MAX_UPLOAD_MB:'5'}).ok,true);
});
test('deploy-check CLI never prints credential values',()=>{const env={...process.env,...configured()};const result=spawnSync(process.execPath,['scripts/deploy-check.mjs'],{env,encoding:'utf8',windowsHide:true});assert.equal(result.status,0);assert.ok(!result.stdout.includes(env.SUPABASE_SERVICE_ROLE_KEY));assert.ok(!result.stdout.includes(env.NEXT_PUBLIC_SUPABASE_ANON_KEY));assert.match(result.stdout,/Configuration checks passed/)});
