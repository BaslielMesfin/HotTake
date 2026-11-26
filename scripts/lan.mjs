import os from 'node:os';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
const interfaces=Object.entries(os.networkInterfaces()).sort(([a],[b])=>Number(/wi-?fi|wlan/i.test(b))-Number(/wi-?fi|wlan/i.test(a)));
const ipv4=process.env.HOTTAKES_LAN_IP||interfaces.filter(([name])=>!/vmware|vethernet|loopback/i.test(name)).flatMap(([,addresses])=>addresses||[]).find(a=>a.family==='IPv4'&&!a.internal)?.address;
if(!ipv4){console.error('No LAN address found. Connect to Wi-Fi or set HOTTAKES_LAN_IP.');process.exit(1)}
const env={...process.env},url=new URL(env.NEXT_PUBLIC_SUPABASE_URL||'http://127.0.0.1:54321');
env.HOTTAKES_LAN_IP=ipv4;
if(['127.0.0.1','localhost'].includes(url.hostname)){url.hostname=ipv4;env.NEXT_PUBLIC_SUPABASE_URL=url.origin}
console.log(`Phone preview: http://${ipv4}:4174 (same Wi-Fi). Supabase Realtime: ${env.NEXT_PUBLIC_SUPABASE_URL}`);
const next=fileURLToPath(new URL('../node_modules/next/dist/bin/next',import.meta.url));const child=spawn(process.execPath,[next,'dev','--hostname','0.0.0.0','--port','4174'],{stdio:'inherit',env,windowsHide:true});child.on('exit',code=>process.exit(code||0));
