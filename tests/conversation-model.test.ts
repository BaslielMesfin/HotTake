import {test} from 'node:test';import assert from 'node:assert/strict';
import {mergeChatMessage,type ChatState,type ChatMessage} from '../lib/conversations';
const message=(id:string,time:string,userId='other'):ChatMessage=>({id,kind:'text',text:id,deleted:false,userId,name:userId,handle:userId,createdAt:time});
const base=():ChatState=>({rooms:[{id:'room',kind:'direct',name:'Other',updatedAt:'2026-01-01T00:00:00Z',unread:0}],mutuals:[],selected:null});
test('message events update inbox once and older acknowledgments cannot replace newer previews',()=>{
 const newer=message('new','2026-01-01T00:00:02Z');let state=mergeChatMessage(base(),'room',newer,'me');
 assert.equal(state.rooms[0].unread,1);state=mergeChatMessage(state,'room',newer,'me');assert.equal(state.rooms[0].unread,1);
 state=mergeChatMessage(state,'room',message('old','2026-01-01T00:00:01Z','me'),'me');assert.equal(state.rooms[0].preview,'new');assert.equal(state.rooms[0].unread,1);
});
test('an acknowledgment keeps older loaded messages and replaces its matching authoritative row',()=>{
 const state=base();state.selected={id:'room',kind:'direct',name:'Other',createdBy:'me',admin:false,canSend:true,members:[],messages:Array.from({length:60},(_,n)=>message('history-'+n,'2026-01-01T00:00:00Z')),hasMore:true};
 const next=message('new','2026-01-01T00:00:02Z','me');let result=mergeChatMessage(state,'room',next,'me',true);result=mergeChatMessage(result,'room',next,'me',true);
 assert.equal(result.selected!.messages.length,61);assert.equal(result.selected!.hasMore,true);assert.equal(result.rooms[0].unread,0);
});
