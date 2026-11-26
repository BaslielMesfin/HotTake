import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bestReply,counts,filterTakes} from '../lib/model';
import {emptyState,type Take} from '../lib/types';
const p:Take={id:'a',name:'A',handle:'alice',text:'A take',category:'Life',created:1,time:'1h',sample:false,a:0,d:0,viral:false,flips:0,replies:[{id:'1',name:'B',userId:'b',text:'One',side:'agree',likes:1,convinced:0},{id:'2',name:'C',userId:'c',text:'Two',side:'agree',likes:1,convinced:0}]};
test('each current-user vote contributes once and can change sides',()=>{assert.equal(counts(p,{}).total,0);assert.deepEqual(counts(p,{a:'agree'}),{a:1,d:0,total:1,pct:100});assert.deepEqual(counts(p,{a:'disagree'}),{a:0,d:1,total:1,pct:0})});
test('top argument uses helpful votes on the requested side',()=>{assert.equal(bestReply(p,'agree',['2'])?.id,'2');assert.equal(bestReply(p,'disagree',[]),undefined)});
test('Following excludes other authors while Explore remains independent',()=>{const state={...emptyState,posts:[p,{...p,id:'b',handle:'bob'}],following:['alice']};assert.equal(filterTakes(state,'Following','All takes','').length,1);assert.equal(filterTakes(state,'Following','All takes','',false).length,2);assert.equal(filterTakes(state,'Following','Food','').length,0)});
