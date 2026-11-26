import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
const root=path.resolve('.next/standalone');
if(!fs.existsSync(path.join(root,'server.js'))){console.error('Run npm run build before npm start.');process.exit(1)}
fs.cpSync('public',path.join(root,'public'),{recursive:true});
fs.cpSync('.next/static',path.join(root,'.next/static'),{recursive:true});
const child=spawn(process.execPath,[path.join(root,'server.js')],{stdio:'inherit',env:{...process.env,HOSTNAME:process.env.HOTTAKES_HOST||'127.0.0.1',PORT:process.env.PORT||'4173'},windowsHide:true});
child.on('exit',code=>process.exit(code||0));
