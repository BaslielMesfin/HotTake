import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {recordError} from '../lib/monitoring';
test('error diagnostics emit a reference and category without private exception contents',()=>{
 const lines:string[]=[];const logger=mock.method(console,'error',(line:string)=>{lines.push(line)});
 try{const error=Object.assign(new Error('password=private-token email=private@example.test'),{code:'XX000',digest:'safe_digest'});const reference=recordError('api_state',error);assert.match(reference,/^[a-f0-9-]{36}$/);assert.equal(lines.length,1);const event=JSON.parse(lines[0]);assert.equal(event.id,reference);assert.equal(event.code,'XX000');assert.equal(event.area,'api_state');assert.equal(event.digest,'safe_digest');assert.equal(event.message,undefined);assert.ok(!lines[0].includes('private-token'));assert.ok(!lines[0].includes('private@example.test'))}finally{logger.mock.restore()}
});
