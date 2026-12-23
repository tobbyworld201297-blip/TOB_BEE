import { registerHooks } from 'node:module';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const root=process.cwd();
const tmp=mkdtempSync(join(tmpdir(),'tobbee-test-'));
process.env.TOBBEE_DB_PATH=join(tmp,'test.sqlite');
process.env.TWITCH_CLIENT_ID='test-client';
process.env.TWITCH_CLIENT_SECRET='test-secret';
process.env.TWITCH_OWNER_ID='123';
process.env.TWITCH_REDIRECT_URI='https://test.example/api/auth/twitch/callback';
registerHooks({resolve(spec,ctx,next){
if(spec.startsWith('.')&&ctx.parentURL?.startsWith('file:')){let u=new URL(spec,ctx.parentURL);if(existsSync(u.pathname+'.ts'))return next(u.href+'.ts',ctx);if(existsSync(u.pathname+'.json'))return next(u.href+'.json',ctx);}
return next(spec,ctx)},load(url,ctx,next){if(url.endsWith('.json')&&url.includes('/app/'))return {format:'module',source:'export default '+readFileSync(new URL(url),'utf8'),shortCircuit:true};return next(url,ctx)}});
const get=path=>import(pathToFileURL(root+'/app/'+path).href);
const auth=await get('twitch-auth.ts'), start=await get('api/auth/twitch/route.ts'), callback=await get('api/auth/twitch/callback/route.ts'), logout=await get('api/auth/twitch/logout/route.ts'), hub=await get('api/hub/route.ts'), catalog=await get('api/catalog/route.ts');
const { getSqlite } = await import('../db/sqlite.ts');
const sqlite = getSqlite();
const origin='https://test.example';
const request=(path,headers={},method='GET',body)=>new Request(origin+path,{headers,method,body});
const post=(body,cookie='',site=origin)=>hub.POST(request('/api/hub',{'content-type':'application/json',origin:site,cookie},'POST',JSON.stringify(body)));
const guest=await hub.GET(request('/api/hub',{'oai-authenticated-user-id':'123'})).then(r=>r.json());assert.equal(guest.admin,false);assert.equal(guest.signed,false);assert.equal((await post({action:'save'})).status,401);assert.equal((await catalog.GET(request('/api/catalog?q=portal'))).status,403);
let currentId='456';globalThis.fetch=async (url,options)=>new Response(JSON.stringify(url.includes('/validate')?{client_id:'test-client',user_id:currentId,expires_in:3600}:url.includes('/token')?{access_token:'test-token'}:{data:[{id:currentId,login:'tobbee',display_name:'TOB',profile_image_url:'https://example.com/avatar.png'}]}),{status:200});
async function signin(id){currentId=id;const r=await start.GET(request('/api/auth/twitch?return_to=/%23archive'));assert.equal(r.status,303);const nonce=new URL(r.headers.get('location')).searchParams.get('state'),cc=r.headers.getSetCookie()[0].split(';')[0];const bad=await callback.GET(request('/api/auth/twitch/callback?state='+nonce+'&code=mock'));assert.match(bad.headers.get('location'),/auth_error/);const path='/api/auth/twitch/callback?state='+nonce+'&code=mock';const res=await callback.GET(request(path,{cookie:cc}));assert.equal(res.headers.get('location'),'/#archive');const replay=await callback.GET(request(path,{cookie:cc}));assert.match(replay.headers.get('location'),/auth_error/);return res.headers.getSetCookie().find(c=>c.startsWith(auth.SESSION+'=')).split(';')[0];}
const viewer=await signin('456'), info=await hub.GET(request('/api/hub',{cookie:viewer})).then(r=>r.json());assert.equal(info.signed,true);assert.equal(info.admin,false);assert.equal((await post({action:'save',data:info.data,rev:info.rev},viewer)).status,403);assert.equal((await catalog.GET(request('/api/catalog?q=portal',{cookie:viewer}))).status,200);assert.equal((await post({action:'vote',id:info.data.poll.id,choice:0},viewer)).status,200);assert.equal((await post({action:'vote',id:info.data.poll.id,choice:0},viewer)).status,400);
const owner=await signin('123'), own=await hub.GET(request('/api/hub',{cookie:owner})).then(r=>r.json());assert.equal(own.admin,true);assert.equal((await post({action:'save',data:own.data,rev:own.rev},owner,'https://evil.example')).status,403);assert.equal((await post({action:'save',data:own.data,rev:own.rev},owner)).status,200);assert.equal((await catalog.GET(request('/api/catalog?q=x',{cookie:owner}))).status,400);
const getHub=cookie=>hub.GET(request('/api/hub',{cookie})).then(r=>r.json())
const details={year:"2011",description:"puzzle",cover:"https://example.com/cover.jpg",shots:["https://example.com/shot.jpg"]}
const pitch=await post({action:"suggest",name:"Portal 2",details},viewer).then(r=>r.json())
assert.equal(pitch.ideas[0].details.cover,details.cover)
assert.equal((await getHub("")).ideas.length,0)
const id=pitch.ideas[0].id
assert.equal((await post({action:"suggest",name:"portal    2"},viewer)).status,400)
assert.equal((await post({action:"moderate",id,approve:true},viewer)).status,403)
await post({action:"moderate",id,approve:true},owner)
for(let j=0;j<2;j++)await post({action:"like",id},viewer)
assert.equal((await getHub("")).ideas[0].likes,1)
await post({action:"unlike",id},viewer)
assert.equal((await getHub("")).ideas[0].likes,0)
const secret='DEMO-PRIVATE-0123'
const submitted=await post({action:"developer",name:"Test Studio",details,secret,platform:"Steam"},viewer).then(r=>r.json())
assert(!JSON.stringify(submitted).includes(secret))
assert(!sqlite.prepare("SELECT sealed FROM developer_games").get().sealed.includes(secret))
assert.equal((await getHub("")).developers.length,0)
const other=await signin('890')
assert.equal((await getHub(other)).developers.length,0)
const dev=(await getHub(owner)).developers[0]
assert(!JSON.stringify(dev).includes(secret))
for(const cookie of [viewer,other])for(const action of ["reveal","dismiss"])assert.equal((await post({action,id:dev.id},cookie)).status,403)
assert.equal((await post({action:"reveal",id:dev.id},owner).then(r=>r.json())).secret,secret)
await post({action:"dismiss",id:dev.id},owner)
assert.equal((await getHub(owner)).developers.length,0)
console.log("PASS viewer search, moderation, duplicates, reversible votes, private key storage and access")
assert.equal((await logout.POST(request('/api/auth/twitch/logout',{cookie:owner,origin},'POST'))).status,303);assert.equal((await hub.GET(request('/api/hub',{cookie:owner})).then(r=>r.json())).admin,false);
const sealed = sqlite.prepare("SELECT provider_token FROM twitch_sessions WHERE user_id='456'").get().provider_token;
assert(!sealed.includes('test-token'));
sqlite.exec("UPDATE twitch_sessions SET validated=0 WHERE user_id='456'");
const originalFetch=globalThis.fetch;
globalThis.fetch=async()=>new Response('{}',{status:401});
assert.equal((await getHub(viewer)).signed,false);
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM twitch_sessions WHERE user_id='456'").get().n,0);
globalThis.fetch=originalFetch;
sqlite.exec('UPDATE twitch_sessions SET expires=0');assert.equal((await hub.GET(request('/api/hub',{cookie:viewer})).then(r=>r.json())).signed,false);
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM _tobbee_migrations").get().n,6);
assert.equal(sqlite.prepare("PRAGMA integrity_check").get().integrity_check,'ok');
assert.equal((await post({action:'suggest',name:'NEW GAME'},viewer)).status,401);
sqlite.close();
rmSync(tmp,{recursive:true,force:true});
console.log('PASS guest, forged header, viewer role, owner role, one vote, origin checks, CSRF state, replay, logout, expiration (mock OAuth)');
