// Next's standalone server can expose localhost in req.url even when the browser uses 127.0.0.1.
// Keep OAuth and its verifier cookie on the hostname the browser actually requested.
import {configuredSiteOrigin} from './site-origin.mjs';
export function authOrigin(req:{url:string;headers:Headers},configured=configuredSiteOrigin()){
 if(configured){const origin=new URL(configured);if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw Error('Configure a canonical HTTPS app origin.');return origin.origin}
 const url=new URL(req.url),host=req.headers.get('host')||url.host;const origin=new URL(url.protocol+'//'+host);if(origin.host!==host||origin.username||origin.password)throw new Error('Invalid request host.');return origin.origin;
}
