import {counts} from './model';
import type {AppState,Take} from './types';
import {mediaUrl} from './media';
async function photo(path:string,signal?:AbortSignal):Promise<HTMLImageElement>{
 return new Promise((resolve,reject)=>{
  const img=new Image();img.crossOrigin='anonymous';
  const finish=(error?:Error)=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);img.onload=null;img.onerror=null;if(error)reject(error);else resolve(img)};
  const abort=()=>{finish(new DOMException('Cancelled','AbortError'));img.src=''};
  const timer=setTimeout(()=>finish(Error('Photo unavailable.')),8000);
  if(signal?.aborted){abort();return}signal?.addEventListener('abort',abort,{once:true});
  img.onload=()=>finish();img.onerror=()=>finish(Error('Photo unavailable.'));img.src=mediaUrl(path)!;
 });
}
export async function drawShareCard(canvas:HTMLCanvasElement,p:Take,format:"square"|"story"|"portrait"|"wide"|"sticker",showResults:boolean,votes:AppState["votes"],signal?:AbortSignal){
 let image:HTMLImageElement|undefined;
 if(p.background){try{image=await photo(p.background,signal)}catch(e){if(signal?.aborted)throw e}}
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 const qr=document.createElement('canvas');
 const QR=await import('qrcode');
 await QR.toCanvas(qr,location.origin+'/take/'+encodeURIComponent(p.id),{margin:4,scale:4,errorCorrectionLevel:'M'});
 if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
 const portrait=format==='portrait',wide=format==='wide';
 const w=wide?1920:1080,h=format==='story'?1920:portrait?1350:1080;canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d')!;const c=counts(p,votes);
 if(format==='sticker'){ctx.beginPath();ctx.roundRect(28,28,w-56,h-56,85);ctx.clip()}
 const wash=ctx.createLinearGradient(0,0,w,h);wash.addColorStop(0,'#39202a');wash.addColorStop(.48,'#17191e');wash.addColorStop(1,'#142a3c');ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
 ctx.imageSmoothingEnabled=false;ctx.drawImage(qr,w-224,52,148,148);ctx.imageSmoothingEnabled=true;
 if(wide&&!image){ctx.font='600 58px "IBM Plex Sans",sans-serif';ctx.fillStyle='#a8cadd';ctx.fillText('Where do',1180,525);ctx.fillStyle='#edacc0';ctx.fillText('you stand?',1180,600)}
 if(image){const x=wide?1080:76,y=wide?255:format==='story'?810:portrait?610:510,pw=wide?764:928,ph=wide?700:format==='story'?490:portrait?405:260;ctx.save();ctx.beginPath();ctx.roundRect(x,y,pw,ph,22);ctx.clip();const scale=Math.max(pw/image.naturalWidth,ph/image.naturalHeight),sw=pw/scale,sh=ph/scale;ctx.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x,y,pw,ph);ctx.restore()}
 const titleGradient=ctx.createLinearGradient(76,0,320,0);titleGradient.addColorStop(0,'#b96682');titleGradient.addColorStop(1,'#ffb2ac');ctx.fillStyle=titleGradient;ctx.font='700 45px "IBM Plex Sans",sans-serif';ctx.fillText('hot takes',76,115);
 ctx.fillStyle='#b4b1bc';ctx.font='500 24px "IBM Plex Sans",sans-serif';ctx.textAlign='right';ctx.fillText(p.category.toUpperCase()+(p.sample?' · SAMPLE':''),wide?1004:820,110);ctx.textAlign='left';
 const top=image?(format==='story'?285:260):(format==='story'?420:305),maxHeight=image&&!wide?(format==='story'?410:portrait?300:205):(format==='story'?690:portrait?580:400);let fontSize=image?(format==='story'?70:50):(format==='story'?86:70),lines:string[]=[];
 function wrap(text:string,maxWidth:number){const result=[];let line='';for(const char of Array.from(text)){if(char==='\n'){result.push(line);line='';continue}const next=line+char;if(ctx.measureText(next).width>maxWidth&&line){const space=line.lastIndexOf(' ');if(space>line.length*.4){result.push(line.slice(0,space));line=line.slice(space+1)+char}else{result.push(line);line=char}}else line=next}if(line)result.push(line);return result}
 do{ctx.font=`600 ${fontSize}px "IBM Plex Sans",sans-serif`;lines=wrap(p.text.replace(/\s+/g,' '),928);if(lines.length*fontSize*1.22<=maxHeight)break;fontSize-=2}while(fontSize>22);
 ctx.fillStyle='#f6f5f1';lines.forEach((line,i)=>ctx.fillText(line,76,top+i*fontSize*1.22));
 const authorY=top+lines.length*fontSize*1.22+38;ctx.font='400 27px "IBM Plex Sans",sans-serif';ctx.fillStyle='#aaa8b3';ctx.fillText('@'+p.handle,76,authorY);
 const voteY=format==='story'?1390:portrait?1060:820;
 function box(x:number,y:number,width:number,height:number,start:string,end:string){const gradient=ctx.createLinearGradient(x,y,x+width,y+height);gradient.addColorStop(0,start);gradient.addColorStop(1,end);ctx.fillStyle=gradient;ctx.beginPath();ctx.roundRect(x,y,width,height,24);ctx.fill()}
 box(76,voteY,452,104,'#214b65','#0b253a');box(552,voteY,452,104,'#74334b','#3a1428');
 ctx.fillStyle='#f0f7fc';ctx.font='600 33px "IBM Plex Sans",sans-serif';ctx.fillText('Agree',108,voteY+65);ctx.fillStyle='#fff1f5';ctx.fillText('Disagree',584,voteY+65);
 if(showResults&&c.total){ctx.textAlign='right';ctx.fillText((100-c.pct)+'%',972,voteY+65);ctx.fillStyle='#f0f7fc';ctx.fillText(c.pct+'%',496,voteY+65);ctx.textAlign='left';const a=928*c.pct/100;ctx.fillStyle='#8bbbd8';ctx.fillRect(76,voteY+127,a,7);ctx.fillStyle='#dca0b5';ctx.fillRect(76+a,voteY+127,928-a,7)}
 ctx.fillStyle='#aaa8b3';ctx.font='400 23px "IBM Plex Sans",sans-serif';ctx.fillText(showResults?`${c.total.toLocaleString()} votes`:'Where do you stand?',76,voteY+181);
 ctx.fillStyle='#f6f5f1';ctx.font='500 25px "IBM Plex Sans",sans-serif';ctx.textAlign='right';ctx.fillText('Scan to join',1004,voteY+181);ctx.textAlign='left';
 canvas.setAttribute('aria-label',`Share card: ${p.text}. ${showResults&&c.total?`Agree ${c.pct}%, Disagree ${100-c.pct}%.`:'Agree or Disagree.'}`);
 canvas.dataset.photoIncluded=String(!!image);
 return {photoIncluded:!!image};
}
