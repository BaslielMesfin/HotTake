import {ImageResponse} from 'next/og';
import {publicTake} from '@/lib/public-take';
import {mediaUrl} from '@/lib/media';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const take=await publicTake((await params).id);if(!take)return new Response('Take unavailable.',{status:404,headers:{'Cache-Control':'no-store'}});
 let photo:string|undefined;
 if(take.background){try{const response=await fetch(mediaUrl(take.background)!,{cache:'no-store',signal:AbortSignal.timeout(8000)});if(response.ok&&response.headers.get('content-type')?.startsWith('image/'))photo='data:image/webp;base64,'+Buffer.from(await response.arrayBuffer()).toString('base64')}catch{}}
 return new ImageResponse(<div style={{display:'flex',position:'relative',flexDirection:'column',justifyContent:'space-between',width:'100%',height:'100%',background:'#18191d',color:'#fff4f7',padding:52,fontFamily:'sans-serif'}}>
  {photo&&<img src={photo} alt="" width={1200} height={630} style={{position:'absolute',left:0,top:0,width:'100%',height:'100%',objectFit:'cover'}}/>}
  {photo&&<div style={{display:'flex',position:'absolute',inset:0,background:'linear-gradient(180deg,rgba(12,13,17,.8),rgba(12,13,17,.5) 35%,rgba(12,13,17,.95))'}}/>}
  <div style={{display:'flex',position:'relative',justifyContent:'space-between',alignItems:'center'}}><span style={{fontSize:34,fontWeight:700,color:'#ecabc0'}}>hot takes</span><span style={{fontSize:18,color:'#d9c7ce'}}>{take.category}{take.author.sample?' · Sample':''}</span></div>
  <div style={{display:'flex',position:'relative',flexDirection:'column',gap:22}}><div style={{display:'flex',fontSize:take.text.length>130?43:53,fontWeight:700,lineHeight:1.14,letterSpacing:-1}}>{take.text}</div><div style={{display:'flex',fontSize:23,color:'#d9c7ce'}}>@{take.author.handle}</div></div>
  <div style={{display:'flex',position:'relative',gap:16}}><div style={{display:'flex',width:260,padding:'17px 28px',borderRadius:20,fontSize:25,background:'linear-gradient(135deg,#214b65,#0b253a)'}}>Agree</div><div style={{display:'flex',width:260,padding:'17px 28px',borderRadius:20,fontSize:25,background:'linear-gradient(135deg,#92465e,#59213b)'}}>Disagree</div></div>
 </div>,{width:1200,height:630,headers:{'Cache-Control':'no-store'}});
}
