import assert from "node:assert/strict";
import {GET} from "../app/api/live/route.ts";

let time=1000000;
Date.now=()=>time;
let tokens=0, checks=0, mode="live";
const status=async()=> (await GET()).json();
delete process.env.TWITCH_CLIENT_SECRET;
assert.deepEqual(await status(),{live:null});
Object.assign(process.env,{TWITCH_CLIENT_ID:"mock",TWITCH_CLIENT_SECRET:"test-only",TWITCH_OWNER_ID:"123"});
globalThis.fetch=async (url,options)=>{
  if(url==="https://id.twitch.tv/oauth2/token"){
    tokens++;
    assert.equal(options.body.get("grant_type"),"client_credentials");
    return Response.json({access_token:"test-bearer",expires_in:3600});
  }
  checks++;
  assert.equal(url,"https://api.twitch.tv/helix/streams?user_id=123");
  assert.equal(options.headers.Authorization,"Bearer test-bearer");
  if(mode==="error")return new Response(null,{status:401});
  return Response.json({data:mode==="offline"?[]:[{user_id:mode==="wrong"?"321":"123",user_login:"tob_bee",title:"not returned"}]});
};
time+=31000;
for(const result of await Promise.all([status(),status(),status()]))assert.deepEqual(result,{live:true,login:"tob_bee"});
assert.equal(checks,1);
time+=31000;mode="offline";
assert.deepEqual(await status(),{live:false,login:""});
assert.equal(tokens,1);
time+=31000;mode="error";
assert.deepEqual(await status(),{live:null});
time+=31000;mode="wrong";
assert.deepEqual(await status(),{live:null});
assert.equal(tokens,2);
console.log("PASS Twitch live, offline, owner isolation, caching, failed token renewal and fallback");
