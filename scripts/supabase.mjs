import fs from 'node:fs';
import {spawn} from 'node:child_process';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
const args=process.argv.slice(2);if(args.some(a=>!/^[-a-zA-Z0-9_,:.=]+$/.test(a)))throw Error('Unexpected CLI argument.');
const child=spawn(process.platform==='win32'?'npx.cmd':'npx',['supabase',...args],{stdio:'inherit',shell:process.platform==='win32',windowsHide:true,env:process.env});child.on('exit',code=>process.exit(code||0));
