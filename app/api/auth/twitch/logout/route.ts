import { env } from "../../../../../db/sqlite";
import { SESSION, CHALLENGE, cookie, hash, validToken, sameOrigin, setCookie, redirect } from "../../../../twitch-auth";
export const dynamic="force-dynamic";
export async function POST(req:Request) {
  if(!sameOrigin(req))return new Response("Forbidden",{status:403});
  const t=cookie(req,SESSION);
  if(validToken(t))await env.DB!.prepare("DELETE FROM twitch_sessions WHERE token_hash=?").bind(await hash(t)).run();
  return redirect("/",[setCookie(SESSION,"",0),setCookie(CHALLENGE,"",0)]);
}
