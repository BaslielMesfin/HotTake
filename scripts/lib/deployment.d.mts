export const contactDefaults:{operatorName:string;supportEmail:string;privacyEmail:string};
export interface DeploymentCheck {name:string;status:'pass'|'warn'|'fail';message:string}
export function deploymentChecks(env:Record<string,string|undefined>):{stage:string;target:string;site:URL|null;supabase:URL|null;checks:DeploymentCheck[];ok:boolean};
