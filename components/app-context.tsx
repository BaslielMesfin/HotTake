'use client';
import {createContext,useContext} from 'react';
import type {Action,AppState,FeedTab,Page,Side,Reply} from '@/lib/types';
export type ModalType='login'|'signup'|'recover'|'reset'|'verify-email'|'delete-account'|'create'|'edit'|'background'|'options'|'report'|'challenge'|'share';
export interface ModalState {type:ModalType;postId?:string;replyId?:string;error?:string;email?:string}
export interface AppContextValue {state:AppState;page:Page;tab:FeedTab;category:string;query:string;camp:Side;profile:string;modal:ModalState|null;busy:boolean;profileMode:'takes'|'reposts';setProfileMode:(mode:'takes'|'reposts')=>void;loadingMore:boolean;loadMore:()=>Promise<void>;refreshPage:()=>void;finishAuthentication:()=>Promise<void>;appendReplies:(id:string,replies:Reply[],liked:string[])=>void;setTab:(t:FeedTab)=>void;setCategory:(c:string)=>void;setQuery:(q:string)=>void;setCamp:(s:Side)=>void;setModal:(m:ModalState|null)=>void;navigate:(p:Page)=>void;openTake:(id:string,side?:Side)=>void;openProfile:(handle:string)=>void;act:(body:Action)=>Promise<boolean>;authenticate:(mode:'login',body:Record<string,string>)=>Promise<void>;logout:()=>Promise<void>;requireAccount:()=>boolean;toast:(s:string)=>void}
export const AppContext=createContext<AppContextValue|null>(null);
export function useApp(){const value=useContext(AppContext);if(!value)throw new Error('App provider missing');return value}
