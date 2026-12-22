'use client';
import {useLabels} from './app-options';
import {useEffect,useRef,type CSSProperties} from 'react';
import {Icon} from './icons';
import {motion,pop} from '@/lib/motion';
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

 useEffect(()=>{
  const prior=previousSlot.current;previousSlot.current=slot;
  const lens=lensRef.current;
  if(!lens||prior===null||prior===slot||!matchMedia('(max-width:700px)').matches)return;
  lens.getAnimations().forEach(a=>a.cancel());
  const delta=prior-slot,dir=Math.sign(slot-prior),travel=Math.min(Math.abs(delta)/2,1);
  const offset=(fraction=1)=>`calc(${delta*fraction} * (100% + 2px))`;
  motion(lens,[
   {transform:`translateX(${offset()}) scale(1)`,borderRadius:'32px'},
   {transform:`translateX(${offset(.65)}) scale(${1.22+travel*.2},.78) skewX(${-dir*7}deg)`,borderRadius:dir>0?'45% 62% 58% 42% / 55% 45% 55% 45%':'62% 45% 42% 58% / 45% 55% 45% 55%',offset:.3},
   {transform:`translateX(${-dir*4}px) scale(.91,1.07)`,borderRadius:'46% 54% 48% 52%',offset:.7},
   {transform:`translateX(${dir*1.5}px) scale(1.035,.98)`,borderRadius:'32px',offset:.87},
   {transform:'translateX(0) scale(1)',borderRadius:'32px'},
  ],{duration:720});
  motion(lens.querySelector('.lens-glint'),[
   {opacity:.25,transform:`translateX(${-dir*35}%) rotate(-18deg)`},
   {opacity:.9,offset:.45},
   {opacity:.4,transform:`translateX(${dir*35}%) rotate(-18deg)`},
  ],{duration:720});
  pop(navRef.current?.querySelector('[aria-current="page"] svg'));
 },[slot]);

 return <>
  <svg className="glass-filter-defs" aria-hidden="true"><defs><filter id="liquid-refraction" x="-15%" y="-25%" width="130%" height="150%" colorInterpolationFilters="sRGB"><feImage href={navRefraction} width="100%" height="100%" preserveAspectRatio="none" result="lens-map"/><feDisplacementMap in="SourceGraphic" in2="lens-map" scale="18" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>
  <nav ref={navRef} className="mobile-nav" aria-label="Main navigation" style={{'--nav-slot':slot} as CSSProperties} onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--light-x',Math.round((e.clientX-r.left)/r.width*100)+'%')}} onPointerDown={e=>{if((e.target as Element).closest('[data-page]'))motion(lensRef.current,[{filter:'brightness(1)'},{filter:'brightness(1.25)'}],{duration:150})}}>
   <span ref={lensRef} className="nav-lens" style={{left:'calc(4px + var(--nav-slot) * ((100% - 16px) / 5 + 2px))',width:'calc((100% - 16px) / 5)'}} aria-hidden="true"><span className="lens-glint"/></span>
   {navItems.map(([id,icon,label],i)=><NavSlot key={id} index={i} id={id} icon={icon} label={tr(label)} active={active} navigate={navigate} create={create}/>)}
  </nav>
 </>;
}

function NavSlot({index,id,icon,label,active,navigate,create}:{index:number;id:Page;icon:string;label:string;active:string;navigate:(p:Page)=>void;create:()=>void}){
 return <>{index===2&&<button className="add" onClick={create} aria-label="Post a take"><Icon name="plus"/></button>}<button data-page={id} className={active===id?'active':''} aria-current={active===id?'page':undefined} aria-label={label} onClick={()=>navigate(id)}><Icon name={icon}/><span>{label}</span></button></>;
}
