// Only operator/hosting configuration can choose the canonical origin.
export function configuredSiteOrigin(env=process.env){
 const domain=env.VERCEL_ENV==='development'?undefined:env.VERCEL_ENV==='preview'?(env.VERCEL_BRANCH_URL||env.VERCEL_URL):env.VERCEL_PROJECT_PRODUCTION_URL;
 const value=env.HOTTAKES_PUBLIC_URL||(domain?'https://'+domain:undefined);
 if(!value)return undefined;
 const url=new URL(value);
 if(url.protocol!=='https:'||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Configure a canonical HTTPS app origin.');
 return url.origin;
}
