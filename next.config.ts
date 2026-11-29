import type { NextConfig } from 'next';
import { isIP } from 'node:net';
const lanHost = process.env.HOTTAKES_LAN_IP;
const config: NextConfig = {
 allowedDevOrigins: ['127.0.0.1',...(lanHost&&isIP(lanHost)?[lanHost]:[])],
 output:'standalone',outputFileTracingRoot:process.cwd(),turbopack:{root:process.cwd()},poweredByHeader:false,devIndicators:false,
 async headers(){return [{source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},{key:'X-Frame-Options',value:'DENY'},{key:'Permissions-Policy',value:'camera=(), microphone=(), geolocation=()'}]}]}
};
export default config;
