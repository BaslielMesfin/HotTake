import {test}from'node:test';import assert from'node:assert/strict';import{safeReturnTo}from'../lib/auth-redirect';
import {authOrigin}from'../lib/auth-origin';
import {configuredSiteOrigin}from'../lib/site-origin.mjs';
test('OAuth only returns to a local app path',()=>{for(const bad of ['https://evil.example','//evil.example','/\\evil.example','/\nevil.example',null])assert.equal(safeReturnTo(bad),'/');assert.equal(safeReturnTo('/#take/t1'),'/#take/t1');assert.equal(safeReturnTo('/take/t1?view=debate'),'/take/t1?view=debate')});
test('OAuth keeps the browser hostname instead of the standalone internal URL',()=>{assert.equal(authOrigin({url:'http://localhost:4173/auth/google',headers:new Headers({host:'127.0.0.1:4173'})}),'http://127.0.0.1:4173');assert.throws(()=>authOrigin({url:'http://localhost/auth/google',headers:new Headers({host:'user@evil.example'})}))});
test('hosted OAuth uses the configured HTTPS origin behind a proxy',()=>{const request={url:'http://internal/auth/google',headers:new Headers({host:'preview-host.test'})};assert.equal(authOrigin(request,'https://beta.hottakes.test'),'https://beta.hottakes.test');for(const bad of ['http://beta.hottakes.test','https://beta.hottakes.test/path','https://user:password@beta.hottakes.test'])assert.throws(()=>authOrigin(request,bad))});

test('first Vercel deployment gets a canonical HTTPS origin without a guessed domain',()=>{
 const env={VERCEL_PROJECT_PRODUCTION_URL:'assigned-project.vercel.app'};
 assert.equal(configuredSiteOrigin(env),'https://assigned-project.vercel.app');
 assert.equal(configuredSiteOrigin({...env,HOTTAKES_PUBLIC_URL:'https://custom.hottakes.test'}),'https://custom.hottakes.test');
 assert.equal(configuredSiteOrigin({...env,VERCEL_ENV:'preview',VERCEL_BRANCH_URL:'isolated-preview.vercel.app'}),'https://isolated-preview.vercel.app');
 assert.equal(configuredSiteOrigin({...env,VERCEL_ENV:'preview',VERCEL_URL:'deployment-preview.vercel.app'}),'https://deployment-preview.vercel.app');
 assert.equal(configuredSiteOrigin({...env,VERCEL_ENV:'preview'}),undefined);
 assert.equal(configuredSiteOrigin({...env,VERCEL_ENV:'development'}),undefined);
 assert.equal(configuredSiteOrigin({}),undefined);
 for(const value of ['https://wrong-format.test','user:password@wrong.test','wrong.test/path','wrong.test?query=1'])assert.throws(()=>configuredSiteOrigin({VERCEL_PROJECT_PRODUCTION_URL:value}));
});
