import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emailAddress,accountPassword,accountCode,signupProfile,isLegacyEmail} from '../lib/account-validation';
test('new accounts require real email syntax while legacy aliases remain recognizable',()=>{
 assert.equal(emailAddress(' Alice@Example.com '),'alice@example.com');
 for(const bad of ['alice','alice@','alice @example.com','alice@accounts.hottakes.test',''])assert.throws(()=>emailAddress(bad));
 assert.ok(isLegacyEmail('Alice@accounts.hottakes.test'));assert.equal(isLegacyEmail('alice@example.com'),false);
});
test('credential validation bounds passwords, OTPs and reserved usernames',()=>{
 assert.equal(accountPassword('a long password'),'a long password');assert.throws(()=>accountPassword('short'));assert.throws(()=>accountPassword('x'.repeat(129)));
 assert.equal(accountCode(' 001234 '),'001234');for(const bad of ['12345','12a456','1234567'])assert.throws(()=>accountCode(bad));
 assert.deepEqual(signupProfile({handle:'Alice_1',name:' Alice '}),{handle:'alice_1',name:'Alice'});
 for(const handle of ['admin123','system_user','sample_1','ab','1alice'])assert.throws(()=>signupProfile({handle,name:'Alice'}));
});
