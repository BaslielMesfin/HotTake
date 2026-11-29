import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
export function safeMediaPath(value){if(typeof value!=='string'||value.length>500||value.includes('\\')||value.includes('\0')||value.startsWith('/')||value.split('/').some(p=>!p||p==='.'||p==='..')||!value.split('/').every(p=>/^[a-zA-Z0-9._-]+$/.test(p)))throw Error('Unsafe storage path.');return value}
export function mediaHash(bytes){return createHash('sha256').update(bytes).digest('hex')}
export async function exportMedia(storage,directory){
 await fs.mkdir(directory,{recursive:false});const manifest={version:1,bucket:'media',status:'incomplete',startedAt:new Date().toISOString(),files:[]};
 const save=()=>fs.writeFile(path.join(directory,'manifest.json'),JSON.stringify(manifest,null,2));await save();
 async function visit(prefix='',depth=0){if(depth>8)throw Error('Unexpected storage folder depth.');for(let offset=0;;offset+=100){const listed=await storage.list(prefix,{limit:100,offset,sortBy:{column:'name',order:'asc'}});if(listed.error)throw Error('Storage listing failed. Backup remains incomplete.');for(const entry of listed.data){const key=safeMediaPath(prefix?prefix+'/'+entry.name:entry.name);if(!entry.id){await visit(key,depth+1);continue}const download=await storage.download(key);if(download.error)throw Error('Storage download failed. Backup remains incomplete.');const bytes=Buffer.from(await download.data.arrayBuffer());if(bytes.length>6*1024*1024)throw Error('Unexpected media size. Backup remains incomplete.');const target=path.join(directory,'files',...key.split('/'));await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes,{flag:'wx'});manifest.files.push({path:key,bytes:bytes.length,sha256:mediaHash(bytes)});await save()}if(listed.data.length<100)break}}
 await visit();manifest.status='complete';manifest.completedAt=new Date().toISOString();await save();return manifest;
}
export async function verifyMedia(directory){
 const manifest=JSON.parse(await fs.readFile(path.join(directory,'manifest.json'),'utf8'));if(manifest.version!==1||manifest.bucket!=='media'||manifest.status!=='complete'||!Array.isArray(manifest.files))throw Error('This media backup is incomplete or unsupported.');const seen=new Set();
 for(const file of manifest.files){const key=safeMediaPath(file.path);if(seen.has(key))throw Error('Duplicate media path.');seen.add(key);const bytes=await fs.readFile(path.join(directory,'files',...key.split('/')));if(bytes.length!==file.bytes||mediaHash(bytes)!==file.sha256)throw Error('Media backup integrity check failed.');}
 return {files:manifest.files.length,completedAt:manifest.completedAt};
}
