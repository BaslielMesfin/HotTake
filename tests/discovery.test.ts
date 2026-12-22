import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rankPage} from '../lib/discovery';
import type {Take} from '../lib/types';

test('discovery prioritizes unread posts and decays past topic interests',()=>{
 const now=Date.now();
 const posts=['Life','Music','Food','Tech'].map((category,i)=>({category,id:String(i),handle:'creator'+i} as Take));
 const signal={kind:'reply' as const,topic:'Food',id:'older',at:now};
 assert.equal(rankPage(posts,[signal],now)[0].category,'Food');
 assert.equal(rankPage(posts,[{...signal,at:now-13*86400000}],now)[0].category,'Life');
 assert.equal(rankPage(posts,[{...signal,kind:'read',id:'0'}],now)[0].category,'Music');
 assert.equal(rankPage(posts,[{...signal,kind:'hide',topic:'Life'}],now)[0].category,'Music');
 assert.equal(posts[0].category,'Life');
});
test('diversity preserves every item, with another author between repeated posts',()=>{
 const items=['a','a','b'].map((handle,i)=>({handle,id:String(i),category:'Life'} as Take));
 assert.deepEqual(rankPage(items,[]).map(p=>p.id),['0','2','1']);
});
