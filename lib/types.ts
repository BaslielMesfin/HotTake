export type Side='agree'|'disagree';
export type Page='feed'|'explore'|'saved'|'profile'|'detail'|'activity'|'challenges'|'moderation'|'people'|'settings';
export type FeedTab='For you'|'Following'|'Trending'|'Newest';
export interface User {id:string;handle:string;name:string;bio:string;role:'user'|'admin';sample:boolean;suspended?:boolean;pic?:number}
export interface Reply {id:string;name:string;side:Side;text:string;userId:string;likes:number;convinced:number}
export interface Take {id:string;handle:string;name:string;text:string;category:string;created:number;time:string;sample:boolean;pic?:number;a:number;d:number;viral:boolean;replies:Reply[];flips:number}
export interface Notice {id:string;text:string;kind:string;seen:boolean;created:number;post_id:string|null}
export interface Challenge {id:string;sender_id:string;recipient_id:string;post_id:string;sender:string;recipient:string;sender_side:Side|null;recipient_side:Side|null;created:number}
export interface Report {id:string;post_id:string;reply_id:string|null;handle:string;text:string;reason:string;status:string}
export interface ReviewPost {id:string;text:string;handle?:string}
export interface Moderation {reports:Report[];pending:ReviewPost[];hidden:ReviewPost[];hiddenReplies:{id:string;text:string;post_id:string}[];users:User[];log:unknown[]}
export interface AppState {user:User|null;users:User[];posts:Take[];votes:Record<string,Side>;likes:string[];saved:string[];following:string[];blocked:string[];bio:string;featuredId:string|null;featuredCounts:Record<string,number>;followerCounts:Record<string,number>;notifications:Notice[];challenges:Challenge[];moderation:Moderation|null}
export const emptyState:AppState={user:null,users:[],posts:[],votes:{},likes:[],saved:[],following:[],blocked:[],bio:'',featuredId:null,featuredCounts:{},followerCounts:{},notifications:[],challenges:[],moderation:null};
export type Action={type:string;postId?:string;replyId?:string;side?:Side;text?:string;category?:string;handle?:string;enabled?:boolean;bio?:string;reason?:string;decision?:string;targetId?:string;reportId?:string};
