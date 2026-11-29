import HotTakes from '@/components/hot-takes';
import type {Metadata} from 'next';
import {headers} from 'next/headers';
import {publicTake} from '@/lib/public-take';
import {configuredSiteOrigin} from '@/lib/site-origin.mjs';
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
 const {id}=await params,take=await publicTake(id);if(!take)return {title:'Take unavailable | HotTakes',robots:{index:false,follow:false}};
 const h=await headers(),origin=configuredSiteOrigin()||new URL((h.get('x-forwarded-proto')==='https'?'https':'http')+'://'+(h.get('host')||'localhost:4173')).origin;
 const url=origin+'/take/'+encodeURIComponent(id),image=url+'/image?layout=2&v='+encodeURIComponent(take.updated_at),description='@'+take.author.handle+' · Pick a side on HotTakes.';
 return {title:take.text+' | HotTakes',description,alternates:{canonical:url},openGraph:{type:'article',siteName:'HotTakes',title:take.text,description,url,images:[{url:image,width:1200,height:630,alt:take.text}]},twitter:{card:'summary_large_image',title:take.text,description,images:[image]}};
}
export default async function Take({params}:{params:Promise<{id:string}>}){const {id}=await params;return <HotTakes initialTake={id}/>}
