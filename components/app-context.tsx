'use client';
import {createContext,useContext} from 'react';
import type {Action,AppState,FeedTab,Page,Side} from '@/lib/types';
export type ModalType='login'|'signup'|'create'|'edit'|'options'|'report'|'challenge'|'share';
export interface ModalState {type:ModalType;postId?:string;replyId?:string;error?:string}
export interface AppContextValue {state:AppState;page:Page;tab:FeedTab;category:string;query:string;camp:Side;profile:string;modal:ModalState|null;busy:boolean;setTab:(t:FeedTab)=>void;setCategory:(c:string)=>void;setQuery:(q:string)=>void;setCamp:(s:Side)=>void;setModal:(m:ModalState|null)=>void;navigate:(p:Page)=>void;openTake:(id:string,side?:Side)=>void;openProfile:(handle:string)=>void;act:(body:Action)=>Promise<boolean>;authenticate:(mode:'login'|'signup',body:Record<string,string>)=>Promise<void>;logout:()=>Promise<void>;requireAccount:()=>boolean;toast:(s:string)=>void}
export const AppContext=createContext<AppContextValue|null>(null);
export function useApp(){const value=useContext(AppContext);if(!value)throw new Error('App provider missing');return value}
