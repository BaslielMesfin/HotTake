import {counts} from './model';
import type {AppState,Take} from './types';
export function drawShareCard(canvas:HTMLCanvasElement,p:Take,format:"square"|"story",showResults:boolean,votes:AppState["votes"]){
 const w=1080,h=format==='story'?1920:1080;canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d')!;const c=counts(p,votes);
 ctx.fillStyle='#121315';ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#1b1c20';ctx.fillRect(0,0,w,h);
 const titleGradient=ctx.createLinearGradient(76,0,320,0);titleGradient.addColorStop(0,'#b96682');titleGradient.addColorStop(1,'#ffb2ac');ctx.fillStyle=titleGradient;ctx.font='700 45px "IBM Plex Sans",sans-serif';ctx.fillText('hot takes',76,115);
 ctx.fillStyle='#b4b1bc';ctx.font='500 24px "IBM Plex Sans",sans-serif';ctx.textAlign='right';ctx.fillText(p.category.toUpperCase(),1004,110);ctx.textAlign='left';
 const top=format==='story'?420:230,maxHeight=format==='story'?690:410;let fontSize=format==='story'?86:70,lines:string[]=[];
 function wrap(text:string,maxWidth:number){const result=[];let line='';for(const char of Array.from(text)){if(char==='\n'){result.push(line);line='';continue}const next=line+char;if(ctx.measureText(next).width>maxWidth&&line){const space=line.lastIndexOf(' ');if(space>line.length*.4){result.push(line.slice(0,space));line=line.slice(space+1)+char}else{result.push(line);line=char}}else line=next}if(line)result.push(line);return result}
 do{ctx.font=`600 ${fontSize}px "IBM Plex Sans",sans-serif`;lines=wrap(p.text,928);if(lines.length*fontSize*1.22<=maxHeight)break;fontSize-=2}while(fontSize>32);
 ctx.fillStyle='#f6f5f1';lines.forEach((line,i)=>ctx.fillText(line,76,top+i*fontSize*1.22));
 const authorY=top+lines.length*fontSize*1.22+38;ctx.font='400 27px "IBM Plex Sans",sans-serif';ctx.fillStyle='#aaa8b3';ctx.fillText('@'+p.handle,76,authorY);
 const voteY=format==='story'?1390:820;
 function box(x:number,y:number,width:number,height:number,start:string,end:string){const gradient=ctx.createLinearGradient(x,y,x+width,y+height);gradient.addColorStop(0,start);gradient.addColorStop(1,end);ctx.fillStyle=gradient;ctx.beginPath();ctx.roundRect(x,y,width,height,24);ctx.fill()}
 box(76,voteY,452,104,'#214b65','#0b253a');box(552,voteY,452,104,'#74334b','#3a1428');
 ctx.fillStyle='#f0f7fc';ctx.font='600 33px "IBM Plex Sans",sans-serif';ctx.fillText('Agree',108,voteY+65);ctx.fillStyle='#fff1f5';ctx.fillText('Disagree',584,voteY+65);
 if(showResults&&c.total){ctx.textAlign='right';ctx.fillText((100-c.pct)+'%',972,voteY+65);ctx.fillStyle='#f0f7fc';ctx.fillText(c.pct+'%',496,voteY+65);ctx.textAlign='left';const a=928*c.pct/100;ctx.fillStyle='#8bbbd8';ctx.fillRect(76,voteY+127,a,7);ctx.fillStyle='#dca0b5';ctx.fillRect(76+a,voteY+127,928-a,7)}
 ctx.fillStyle='#aaa8b3';ctx.font='400 23px "IBM Plex Sans",sans-serif';ctx.fillText(showResults?`${c.total.toLocaleString()} votes`:'Where do you stand?',76,voteY+181);
 ctx.fillStyle='#f6f5f1';ctx.font='500 25px "IBM Plex Sans",sans-serif';ctx.textAlign='right';ctx.fillText('Pick your side.',1004,h-65);ctx.textAlign='left';
 canvas.setAttribute('aria-label',`Share card: ${p.text}. ${showResults&&c.total?`Agree ${c.pct}%, Disagree ${100-c.pct}%.`:'Agree or Disagree.'}`);
}
