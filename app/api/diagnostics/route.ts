import {NextRequest,NextResponse} from 'next/server';
import {recordError} from '@/lib/monitoring';
let windowStart=0,count=0;
export async function POST(req:NextRequest){
 if(process.env.NEXT_PUBLIC_ERROR_REPORTING!=='true')return new NextResponse(null,{status:204});
 const origin=req.headers.get('origin');try{if(!origin||new URL(origin).host!==req.headers.get('host'))return new NextResponse(null,{status:403})}catch{return new NextResponse(null,{status:403})}
 if(Date.now()-windowStart>60000){windowStart=Date.now();count=0}if(++count>100)return new NextResponse(null,{status:429});
 if(!req.headers.get('content-type')?.startsWith('application/json'))return new NextResponse(null,{status:415});
 try{const raw=await req.text();if(raw.length>100)return new NextResponse(null,{status:413});const body=JSON.parse(raw);if(body.kind==='first-take'){
  if(!Number.isInteger(body.ms)||body.ms<0||body.ms>=120000||typeof body.mobile!=='boolean')return new NextResponse(null,{status:400});
  console.info(JSON.stringify({event:'first-take',ms:body.ms,mobile:body.mobile}));
  return new NextResponse(null,{status:204});
 }
 if(body.kind!=='runtime'&&body.kind!=='promise')return new NextResponse(null,{status:400});const reference=recordError('browser_'+body.kind,{name:'BrowserError'});return NextResponse.json({reference},{headers:{'Cache-Control':'no-store'}})}catch{return new NextResponse(null,{status:400})}
}
