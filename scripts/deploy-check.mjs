import fs from 'node:fs';
import {deploymentChecks} from './lib/deployment.mjs';
const args=process.argv.slice(2);if(args.length){if(args.length!==2||args[0]!=='--env-file')throw Error('Usage: npm run deploy:check -- [--env-file .env.production.local]');if(!fs.existsSync(args[1]))throw Error('Environment file not found.');process.loadEnvFile(args[1])}
const result=deploymentChecks(process.env);for(const c of result.checks)console.log(`${c.status.toUpperCase()} ${c.name}: ${c.message}`);
console.log(result.ok?'Configuration checks passed. Complete hosted checks before inviting users.':'Deployment configuration is incomplete. No deployment was attempted.');process.exitCode=result.ok?0:1;
