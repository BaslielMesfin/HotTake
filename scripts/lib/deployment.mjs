import fs from 'node:fs';
import {configuredSiteOrigin} from '../../lib/site-origin.mjs';
export const contactDefaults=JSON.parse(fs.readFileSync(new URL('../../config/public-contact.json',import.meta.url),'utf8'));
export function deploymentChecks(env){
 const checks=[],add=(name,status,message)=>checks.push({name,status,message});
 const placeholder=value=>!value||/replace[-_ ]|your[-_ ]|changeme|example\.(com|org)|\.invalid/i.test(value);
 let siteOrigin;try{siteOrigin=configuredSiteOrigin(env)}catch{}
 function hostedOrigin(name){const value=name==='HOTTAKES_PUBLIC_URL'?siteOrigin:env[name];if(placeholder(value)){add(name,'fail','Set a real hosted HTTPS origin, or enable Vercel system variables for the app URL.');return null}try{const url=new URL(value),host=url.hostname.toLowerCase();if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/'||host==='localhost'||host.endsWith('.localhost')||host.endsWith('.local')||host==='[::1]'||/^(127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host))throw Error();add(name,'pass','Hosted HTTPS origin configured.');return url}catch{add(name,'fail','Use a public HTTPS origin without a path, query or credentials.');return null}}
 const stage=env.HOTTAKES_RELEASE_STAGE||'preview',target=env.HOTTAKES_HOSTING_TARGET||'vercel';
 add('release stage',['preview','beta','production'].includes(stage)?'pass':'fail','Use preview, beta or production.');
 add('hosting target',['vercel','docker'].includes(target)?'pass':'fail','Use vercel or docker.');
 const site=hostedOrigin('HOTTAKES_PUBLIC_URL'),supabase=hostedOrigin('NEXT_PUBLIC_SUPABASE_URL');
 function key(name,role,prefix){const value=env[name];if(placeholder(value)){add(name,'fail','Configure this key in the host environment.');return null}if(value.startsWith(prefix)){add(name,'pass','Opaque key format recognized; hosted checks still required.');return null}try{const parts=value.split('.');if(parts.length!==3)throw Error();const payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));if(payload.role!==role||payload.exp&&payload.exp*1000<Date.now())throw Error();add(name,'pass','Expected JWT role found; signature is not verified by this local check.');return payload.ref||null}catch{add(name,'fail','Key format or role is incorrect.');return null}}
 const publicRef=key('NEXT_PUBLIC_SUPABASE_ANON_KEY','anon','sb_publishable_'),serverRef=key('SUPABASE_SERVICE_ROLE_KEY','service_role','sb_secret_');
 if(publicRef&&serverRef&&publicRef!==serverRef)add('key projects','fail','Public and server keys must belong to the same project.');
 const urlRef=supabase?.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];
 for(const ref of [publicRef,serverRef,env.SUPABASE_PROJECT_REF])if(ref&&urlRef&&ref!==urlRef)add('project reference','fail','The configured project reference does not match the Supabase origin.');
 for(const name of Object.keys(env))if(/^NEXT_PUBLIC_.*(SERVICE_ROLE|SECRET|PASSWORD|PRIVATE_KEY|ACCESS_TOKEN|DB_URL)/i.test(name)&&env[name])add(name,'fail','Server credentials must not have a NEXT_PUBLIC_ prefix.');
 const mb=Number(env.NEXT_PUBLIC_MAX_UPLOAD_MB||5);add('upload size',Number.isFinite(mb)&&mb>=1&&mb<=5&&(target!=='vercel'||mb<=4)?'pass':'fail',target==='vercel'?'Set NEXT_PUBLIC_MAX_UPLOAD_MB to 4 or less for the default Vercel request limit.':'Use an upload limit from 1 to 5 MB.');
 const launch=stage==='beta'||stage==='production';
 const operator=env.HOTTAKES_OPERATOR_NAME||contactDefaults.operatorName;add('operator name',!placeholder(operator)?'pass':launch?'fail':'warn','Set the actual person or business responsible before sharing the beta.');
 for(const [key,defaultKey]of [['HOTTAKES_SUPPORT_EMAIL','supportEmail'],['HOTTAKES_PRIVACY_EMAIL','privacyEmail']]){const email=env[key]||contactDefaults[defaultKey];add(key,/^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(email||'')&&!placeholder(email)?'pass':'fail','A public contact email is required.');}
 for(const name of ['HOTTAKES_DATA_REGION','HOTTAKES_RETENTION_NOTICE'])add(name,!placeholder(env[name])?'pass':launch?'fail':'warn','Describe the actual hosted setup before a public beta.');
 if(env.NEXT_PUBLIC_ERROR_REPORTING&&!['true','false'].includes(env.NEXT_PUBLIC_ERROR_REPORTING))add('browser diagnostics','fail','Use true or false.');
 add('operational checks','warn','This checks configuration only. Verify SMTP, Google, backups, moderation, access protection and alerts separately.');
 return {stage,target,site,supabase,checks,ok:checks.every(c=>c.status!=='fail')};
}
