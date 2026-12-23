import { env } from "../../../../db/sqlite";
import { CHALLENGE, CHALLENGE_AGE, config, errorRedirect, hash, randomToken, redirect, safeReturn, setCookie } from "../../../twitch-auth";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const c = config();
  if (!c.ready) return errorRedirect("Вход через Twitch ещё настраивается.");
  // Host-only cookies must be created on the same host as the callback.
  const url = new URL(req.url);
  if (url.hostname === "www.tobbee.ru") return redirect("https://tobbee.ru/api/auth/twitch?"+new URLSearchParams({return_to:safeReturn(url.searchParams.get("return_to"))}));
  const state = randomToken();
  const now = Date.now();
  await env.DB!.batch([
    env.DB!.prepare("DELETE FROM twitch_challenges WHERE expires<=?").bind(now),
    env.DB!.prepare("INSERT INTO twitch_challenges (state_hash,return_to,expires) VALUES (?,?,?)").bind(await hash(state),safeReturn(new URL(req.url).searchParams.get("return_to")),now+CHALLENGE_AGE*1000)
  ]);
  const target = new URL("https://id.twitch.tv/oauth2/authorize");
  target.search = new URLSearchParams({client_id:c.id!,redirect_uri:c.redirect,response_type:"code",scope:"",state}).toString();
  return redirect(target.toString(),[setCookie(CHALLENGE,state,CHALLENGE_AGE)]);
}
