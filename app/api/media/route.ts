import {NextRequest,NextResponse} from 'next/server';
import sharp from 'sharp';
import {randomUUID} from 'node:crypto';
import {supabaseServer} from '@/lib/supabase-server';
import {supabaseAdmin} from '@/lib/supabase-admin';
import {MAX_UPLOAD_BYTES,MAX_UPLOAD_MB} from '@/lib/media-limits';
import {recordError} from '@/lib/monitoring';
export const runtime='nodejs';
export async function DELETE(req:NextRequest){
 try{
  const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==req.headers.get('host'))return NextResponse.json({error:'Origin not allowed.'},{status:403});
  const db=await supabaseServer(),{data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:'Sign in to continue.'},{status:401});
  const {path}=await req.json();if(typeof path!=='string'||!new RegExp('^'+user.id+'/[a-f0-9-]+\\.webp$').test(path))return NextResponse.json({error:'Invalid image.'},{status:400});
  const admin=supabaseAdmin();const [profiles,posts]=await Promise.all([admin.from('profiles').select('id').eq('avatar',path).limit(1),admin.from('posts').select('id').eq('background',path).limit(1)]);
  if(profiles.error||posts.error||profiles.data.length||posts.data.length)return NextResponse.json({retained:true});
  const result=await admin.storage.from('media').remove([path]);if(result.error)throw result.error;return NextResponse.json({removed:true});
 }catch{return NextResponse.json({error:'Could not remove image.'},{status:400})}
}
export async function POST(req:NextRequest){
 const respond=(data:Record<string,unknown>,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
 try{
  const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==req.headers.get('host'))return respond({error:'Origin not allowed.'},403);
  const db=await supabaseServer(),{data:{user}}=await db.auth.getUser();if(!user)return respond({error:'Sign in to upload.'},401);
  const allowed=await db.rpc('media_allow_upload');if(allowed.error)return respond({error:allowed.error.message},403);
  // Bound the actual stream, including chunked requests, before parsing multipart data.
  const reader=req.body?.getReader();if(!reader)throw Error('Choose a photo.');const chunks:Uint8Array[]=[];let size=0;
  // Drain rejected multipart bodies without retaining them, so keep-alive clients
  // can safely send their next upload on the same connection.
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size<=MAX_UPLOAD_BYTES+65536)chunks.push(value)}
  if(size>MAX_UPLOAD_BYTES+65536)return respond({error:'Choose an image under '+MAX_UPLOAD_MB+' MB.'},413);
  const form=await new Response(Buffer.concat(chunks),{headers:{'Content-Type':req.headers.get('content-type')||''}}).formData();const file=form.get('image');
  if(!(file instanceof File)||file.size>MAX_UPLOAD_BYTES||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP image under '+MAX_UPLOAD_MB+' MB.');
  let image:Buffer;try{const decoder=sharp(Buffer.from(await file.arrayBuffer()),{limitInputPixels:40000000,animated:false});const meta=await decoder.metadata();if(!['jpeg','png','webp'].includes(meta.format||''))throw Error('Unsupported image.');image=await decoder.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer()}catch{throw Error('This image could not be read. Try a different JPG, PNG or WebP.')}
  // Sharp can return shared-backed buffers; fetch requires ordinary ArrayBuffer bytes.
  const bytes=new Uint8Array(image.length);bytes.set(image);
  const path=user.id+'/'+randomUUID()+'.webp',admin=supabaseAdmin();const uploaded=await admin.storage.from('media').upload(path,bytes,{contentType:'image/webp',upsert:false});
  if(uploaded.error){recordError('media_upload',uploaded.error);throw Error('Photo upload failed. Check that Supabase Storage is running.');}
  return respond({path});
 }catch(e){return respond({error:e instanceof Error?e.message:'Upload failed.'},400)}
}
