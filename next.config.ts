import type { NextConfig } from 'next';
const config: NextConfig = { output: 'standalone', outputFileTracingRoot: process.cwd(), turbopack: { root: process.cwd() }, poweredByHeader: false, devIndicators: false };
export default config;
