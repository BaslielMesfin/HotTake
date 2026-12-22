export type Side='agree'|'disagree';
export type Page='feed'|'explore'|'saved'|'profile'|'detail'|'activity'|'challenges'|'moderation'|'people'|'settings'|'chats';
export type FeedTab='For you'|'Following'|'Trending'|'Newest';
export interface User {id:string;handle:string;name:string;bio:string;role:'user'|'admin';sample:boolean;suspended?:boolean;avatar?:string;googleAvatar?:string;onboardingRequired?:boolean;mutual?:boolean}
export interface PageCursor {score:number;time:string;id:string}
export interface Reply {id:string;name:string;side:Side;text:string;userId:string;likes:number;convinced:number;cursor?:PageCursor}
export interface Take {parent?:{id:string;text:string};id:string;authorId?:string;handle:string;name:string;text:string;category:string;created:number;time:string;sample:boolean;a:number;d:number;viral:boolean;replies:Reply[];flips:number;avatar?:string;googleAvatar?:string;background?:string;replyCount?:number;replyCounts?:Record<Side,number>;repostCount?:number;reposted?:boolean;repostedBy?:{id:string;handle:string;name:string;created:number}[]}
export interface Notice {id:string;text:string;kind:string;seen:boolean;created:number;post_id:string|null;actor?:User|null}
export interface Challenge {id:string;sender_id:string;recipient_id:string;post_id:string;sender:string;recipient:string;sender_side:Side|null;recipient_side:Side|null;created:number}
export interface Report {id:string;post_id:string;reply_id:string|null;handle:string;text:string;reason:string;status:string;resolution_note?:string;resolved_at?:string;created_at?:string;appeal?:string|null}
export interface ReviewPost {id:string;text:string;handle?:string}
export interface Moderation {reports:Report[];pending:ReviewPost[];hidden:ReviewPost[];hiddenReplies:{id:string;text:string;post_id:string}[];users:User[];log:unknown[]}
export interface Preferences {interests:string[];muted:string[];quiet:string[]}
export interface DailyDebate {id:string;text:string;sample:boolean;category:string;endsAt:string;agree:number;disagree:number;replies:number}
export interface AppState {canCompare?:boolean;impact?:number;counters?:{id:string;text:string}[];preferences?:Preferences;daily?:DailyDebate|null;user:User|null;users:User[];posts:Take[];votes:Record<string,Side>;likes:string[];saved:string[];following:string[];blocked:string[];bio:string;featuredId:string|null;featuredCounts:Record<string,number>;followerCounts:Record<string,number>;notifications:Notice[];challenges:Challenge[];moderation:Moderation|null;pageInfo?:{hasMore:boolean;nextCursor:PageCursor|null};needsConsent?:boolean;myReports?:Report[];profileStats?:{takes:number;votes:number;following:number;followers:number}}
export const emptyState:AppState={user:null,users:[],posts:[],votes:{},likes:[],saved:[],following:[],blocked:[],bio:'',featuredId:null,featuredCounts:{},followerCounts:{},notifications:[],challenges:[],moderation:null};
export type Action=Partial<Preferences>&{type:string;postId?:string;replyId?:string;side?:Side;text?:string;category?:string;handle?:string;enabled?:boolean;bio?:string;reason?:string;decision?:string;targetId?:string;reportId?:string;name?:string;avatar?:string;background?:string;note?:string;version?:string;skip?:boolean};
