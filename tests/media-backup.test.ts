import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {exportMedia,verifyMedia,safeMediaPath} from '../scripts/lib/media-backup.mjs';
test('media paths cannot escape a backup folder',()=>{for(const key of ['../secret','/absolute','C:/secret','a/../secret','a\\secret','a//file','a/./file','a\0file'])assert.throws(()=>safeMediaPath(key));assert.equal(safeMediaPath('user-id/photo.webp'),'user-id/photo.webp')});
test('media backup exports bytes, verifies hashes, refuses overwrite and detects corruption',async()=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'hottakes-phase4-')),directory=path.join(temp,'backup');
 try{
  const files={'owner/a.webp':Buffer.from('first image'),'owner/b.webp':Buffer.from('second image')};
  const storage={list:async(prefix:string)=>({data:prefix===''?[{name:'owner',id:null}]:[{name:'a.webp',id:'a'},{name:'b.webp',id:'b'}],error:null}),download:async(key:string)=>({data:new Blob([files[key as keyof typeof files]]),error:null})};
  const manifest=await exportMedia(storage,directory);assert.equal(manifest.status,'complete');assert.equal(manifest.files.length,2);assert.equal((await verifyMedia(directory)).files,2);await assert.rejects(()=>exportMedia(storage,directory));
  await fs.writeFile(path.join(directory,'files/owner/a.webp'),'corrupted');await assert.rejects(()=>verifyMedia(directory),/integrity/);
  const partial=path.join(temp,'partial');await assert.rejects(()=>exportMedia({list:async()=>({data:[],error:Error('offline')})},partial));await assert.rejects(()=>verifyMedia(partial),/incomplete/);
 }finally{const resolved=path.resolve(temp);assert.ok(resolved.startsWith(path.resolve(os.tmpdir())+path.sep)&&path.basename(resolved).startsWith('hottakes-phase4-'));await fs.rm(resolved,{recursive:true,force:true})}
});
