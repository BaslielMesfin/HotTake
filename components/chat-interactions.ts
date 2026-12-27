'use client';
import {useLayoutEffect,useRef,type TouchEvent} from 'react';
import {reducedMotion} from '@/lib/motion';

export function useComposer(text:string,open:boolean){
 const field=useRef<HTMLTextAreaElement>(null);
 useLayoutEffect(()=>{
  const el=field.current;
  if(!el||!open)return;
  const thread=el.closest<HTMLElement>('.thread-open');
  const history=thread?.querySelector<HTMLElement>('.chat-messages');
  if(!thread||!history)return;
  const viewport=window.visualViewport;
  const pin=()=>{if(history.scrollHeight-history.scrollTop-history.clientHeight<85)history.scrollTop=history.scrollHeight};
  const fit=()=>{
   const keyboard=viewport&&viewport.scale===1&&window.innerHeight-viewport.height>130&&thread.contains(document.activeElement);
   if(keyboard){
    const top=Math.max(0,thread.getBoundingClientRect().top-viewport.offsetTop);
    thread.style.setProperty('--chat-space',Math.max(200,viewport.height-top-10)+'px');
    thread.dataset.keyboard='open';
   }else{
    delete thread.dataset.keyboard;
    thread.style.removeProperty('--chat-space');
   }
   pin();
  };
  fit();
  viewport?.addEventListener('resize',fit);
  thread.addEventListener('focusin',fit);
  return ()=>{
   viewport?.removeEventListener('resize',fit);
   thread.removeEventListener('focusin',fit);
   delete thread.dataset.keyboard;
   thread.style.removeProperty('--chat-space');
  };
 },[open]);
 useLayoutEffect(()=>{
  const el=field.current;
  if(!open||!el)return;
  el.style.height='auto';
  el.style.height=el.scrollHeight+2+'px';
 },[text,open]);
 return field;
}

// Swipe inward on either side. Leave vertical scrolling and interactive controls alone.
export function useSwipeReply(mine:boolean,reply?:()=>void){
 const gesture=useRef<{x:number;y:number;distance:number}|null>(null);
 function reset(el:HTMLElement){
  gesture.current=null;
  el.style.removeProperty('translate');
  delete el.dataset.swiping;
 }
 return {
  onTouchStart(e:TouchEvent<HTMLElement>){
   reset(e.currentTarget);
   if(!reply||e.touches.length!==1||(e.target as HTMLElement).closest('button,input,textarea,a,form'))return;
   const {clientX:x,clientY:y}=e.touches[0];
   gesture.current={x,y,distance:0};
  },
  onTouchMove(e:TouchEvent<HTMLElement>){
   const start=gesture.current;
   if(!start)return;
   const el=e.currentTarget;
   if(e.touches.length!==1)return reset(el);
   const {clientX,clientY}=e.touches[0];
   const dx=(clientX-start.x)*(mine?-1:1),dy=Math.abs(clientY-start.y);
   if(dy>10&&dy>dx*.65||dx< -10)return reset(el);
   if(dx<9){start.distance=0;el.style.removeProperty('translate');delete el.dataset.swiping;return}
   start.distance=dx;
   el.dataset.swiping=dx>=52?'ready':'moving';
   if(!reducedMotion())el.style.translate=(mine?-1:1)*Math.min(dx*.65,44)+'px';
  },
  onTouchEnd(e:TouchEvent<HTMLElement>){
   const ready=(gesture.current?.distance??0)>=52;
   reset(e.currentTarget);
   if(ready&&!window.getSelection()?.toString())reply?.();
  },
  onTouchCancel(e:TouchEvent<HTMLElement>){reset(e.currentTarget)}
 };
}
