'use client';
import {useLabels} from './app-options';
import {Fragment,useLayoutEffect,useRef,type CSSProperties} from 'react';
import {Icon} from './icons';
import {pop} from '@/lib/motion';
import {navRefraction} from '@/lib/nav-refraction';
import type {Page} from '@/lib/types';

export const navItems:[Page,string,string][]=[['feed','home','Home'],['chats','chat','Chats'],['explore','explore','Explore'],['profile','user','Profile']];

export default function GlassNav({page,navigate,create}:{page:Page;navigate:(p:Page)=>void;create:()=>void}){
 const navRef=useRef<HTMLElement>(null),lensRef=useRef<HTMLSpanElement>(null);
 const previousSlot=useRef<number|null>(null),lastSlot=useRef(0);
 const tr=useLabels();
 const active=page==='detail'?'feed':page,index=navItems.findIndex(([id])=>id===active);
 if(index>=0)lastSlot.current=index>=2?index+1:index;
 const slot=lastSlot.current;

 const velocity=useRef(0);
 const position=useRef(slot);
 useLayoutEffect(()=>{
  const lens=lensRef.current,prior=previousSlot.current;
  previousSlot.current=slot;
  if(!lens||prior===null||!matchMedia('(max-width:700px)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches){
   position.current=slot;velocity.current=0;return;
  }
  if(prior===slot)return;
  const pitch=lens.offsetWidth+2;
  let x=position.current-slot,v=velocity.current;
  const frames:Keyframe[]=[],samples:number[]=[];
  // Integrate a damped spring in slot units. A second tap inherits the moving lens's velocity.
  for(let i=0;i<=90;i++){
   const stretch=Math.min(1,Math.abs(v)/18);
   samples.push(x);
   frames.push({transform:'translate3d('+(x*pitch)+'px,0,0) scale('+(1+.32*stretch)+','+(1-.17*stretch)+') skewX('+(-Math.sign(v)*stretch*5)+'deg)'});
   v+=(-380*x-27*v)/120;x+=v/120;
  }
  frames[90]={transform:'none'};
  const animation=lens.animate(frames,{duration:750,easing:'linear'});
  pop(navRef.current?.querySelector('[aria-current="page"] svg'));
  return()=>{
   const i=Math.min(90,Math.round(Number(animation.currentTime||0)*.12));
   position.current=slot+(i===90?0:samples[i]);
   velocity.current=i===90?0:(samples[i+1]-samples[i])*120;
   animation.cancel();
  };
 },[slot]);

 return <>
  <svg className="glass-filter-defs" aria-hidden="true"><defs><filter id="liquid-refraction" x="-15%" y="-25%" width="130%" height="150%" colorInterpolationFilters="sRGB"><feImage href={navRefraction} width="100%" height="100%" preserveAspectRatio="none" result="lens-map"/>{[14,18,22].map((scale,i)=><Fragment key={i}><feDisplacementMap in="SourceGraphic" in2="lens-map" scale={scale} xChannelSelector="R" yChannelSelector="G" result={'d'+i}/><feColorMatrix in={'d'+i} values={['1 0 0 0 0  0 0 0 0 0  0 0 0 0 0','0 0 0 0 0  0 1 0 0 0  0 0 0 0 0','0 0 0 0 0  0 0 0 0 0  0 0 1 0 0'][i]+'  0 0 0 1 0'} result={'c'+i}/></Fragment>)}<feBlend in="c0" in2="c1" mode="screen" result="rg"/><feBlend in="rg" in2="c2" mode="screen"/></filter></defs></svg>
  <nav ref={navRef} className="mobile-nav" aria-label="Main navigation" style={{'--nav-slot':slot} as CSSProperties}>
   <span ref={lensRef} className="nav-lens" style={{left:'calc(4px + var(--nav-slot) * ((100% - 16px) / 5 + 2px))',width:'calc((100% - 16px) / 5)'}} aria-hidden="true"></span>
   {navItems.map(([id,icon,label],i)=><NavSlot key={id} index={i} id={id} icon={icon} label={tr(label)} active={active} navigate={navigate} create={create}/>)}
  </nav>
 </>;
}

function NavSlot({index,id,icon,label,active,navigate,create}:{index:number;id:Page;icon:string;label:string;active:string;navigate:(p:Page)=>void;create:()=>void}){
 return <>{index===2&&<button className="add" onClick={create} aria-label="Post a take"><Icon name="plus"/></button>}<button data-page={id} className={active===id?'active':''} aria-current={active===id?'page':undefined} aria-label={label} onClick={()=>navigate(id)}><Icon name={icon}/><span>{label}</span></button></>;
}
