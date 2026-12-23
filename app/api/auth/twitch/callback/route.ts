import { env } from "../../../../../db/sqlite";
import { CHALLENGE, SESSION, SESSION_AGE, config, cookie, hash, validToken, randomToken, redirect, errorRedirect, setCookie, safeReturn, validateProviderToken, sealProviderToken } from "../../../../twitch-auth";
export const dynamic = "force-dynamic";
export async function GET(req:Request) {
  const c=config(), q=new URL(req.url).searchParams;
  if (!c.ready) return errorRedirect("Вход через Twitch ещё настраивается.");
  const state=q.get("state")||"", code=q.get("code");
  if (!validToken(state)||state!==cookie(req,CHALLENGE)) return errorRedirect("Запрос входа устарел. Попробуйте снова.");
  // Consume the challenge atomically before exchanging the authorization code.
  const challenge=await env.DB!.prepare("DELETE FROM twitch_challenges WHERE state_hash=? AND expires>? RETURNING return_to").bind(await hash(state),Date.now()).first<{return_to:string}>();
  if(!challenge || !code || q.has("error")) return errorRedirect("Вход отменён или запрос устарел.");
  try {
    const exchange=await fetch("https://id.twitch.tv/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:c.id!,client_secret:c.secret!,code,redirect_uri:c.redirect,grant_type:"authorization_code"}),signal:AbortSignal.timeout(10000),redirect:"error"});
    if(!exchange.ok)throw Error();
    const {access_token}=await exchange.json() as {access_token?:string};
    if(typeof access_token!=="string" || !access_token)throw Error();
    const valid=await validateProviderToken(access_token);
    if(!valid)throw Error();
    const identity=await fetch("https://api.twitch.tv/helix/users",{headers:{"Client-Id":c.id!,Authorization:"Bearer "+access_token},signal:AbortSignal.timeout(10000),redirect:"error"});
    if(!identity.ok)throw Error();
    const {data}=await identity.json() as {data:{id:string,login:string,display_name:string,profile_image_url:string}[]};
    const u=data?.[0];
    if(!u||u.id!==valid.id||!/^\d+$/.test(u.id)||!u.login||!u.display_name)throw Error();
    const avatar=typeof u.profile_image_url==="string"&&u.profile_image_url.startsWith("https://")?u.profile_image_url:"";
    const token=randomToken(), old=cookie(req,SESSION), now=Date.now();
    const sessionHash=await hash(token), age=Math.min(SESSION_AGE,valid.seconds);
    const actions=[env.DB!.prepare("DELETE FROM twitch_sessions WHERE expires<=?").bind(now)];
    if(validToken(old)) actions.push(env.DB!.prepare("DELETE FROM twitch_sessions WHERE token_hash=?").bind(await hash(old)));
    actions.push(env.DB!.prepare("INSERT INTO twitch_sessions (token_hash,user_id,login,display,avatar,expires,provider_token,validated) VALUES (?,?,?,?,?,?,?,?)").bind(sessionHash,u.id,u.login,u.display_name,avatar,now+age*1000,sealProviderToken(access_token,sessionHash,u.id),now));
    await env.DB!.batch(actions);
    // No refresh token is retained; OAuth access token is encrypted server-side.
    return redirect(safeReturn(challenge.return_to),[setCookie(CHALLENGE,"",0),setCookie(SESSION,token,age)]);
  }catch { return errorRedirect("Twitch не подтвердил вход. Попробуйте снова."); }
}
