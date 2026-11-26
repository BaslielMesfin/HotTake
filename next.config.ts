import type { NextConfig } from 'next';
import { isIP } from 'node:net';
const lanHost = process.env.HOTTAKES_LAN_IP;
const config: NextConfig = { allowedDevOrigins: lanHost && isIP(lanHost) ? [lanHost] : [], output: 'standalone', outputFileTracingRoot: process.cwd(), turbopack: { root: process.cwd() }, poweredByHeader: false, devIndicators: false };
export default config;
