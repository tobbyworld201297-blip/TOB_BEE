export const dynamic = "force-dynamic";
type Status = { live: boolean; login: string } | null;
let bearer = "", expires = 0, nextCheck = 0;
let cached: Status = null;
let pending: Promise<Status> | undefined;

// Only app credentials and the configured broadcaster ID are used. No viewer data.
async function check(): Promise<Status> {
  const id = process.env.TWITCH_CLIENT_ID?.trim();
  const secret = process.env.TWITCH_CLIENT_SECRET?.trim();
  const owner = process.env.TWITCH_OWNER_ID?.trim();
  if (!id || !secret || !owner || !/^\d+$/.test(owner)) return null;
  if (!bearer || Date.now() >= expires) {
    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ client_id:id, client_secret:secret, grant_type:"client_credentials" })
    });
    if (!response.ok) return null;
    const token = await response.json() as {access_token:unknown; expires_in:number};
    if (typeof token.access_token !== "string" || !Number.isFinite(token.expires_in)) return null;
    bearer = token.access_token;
    expires = Date.now() + (token.expires_in - 60) * 1000;
  }
  const response = await fetch("https://api.twitch.tv/helix/streams?user_id=" + owner, {
    headers: { "Client-Id":id, Authorization:"Bearer " + bearer },
    redirect:"error", cache:"no-store", signal:AbortSignal.timeout(5000)
  });
  if (response.status === 401) bearer = "";
  if (!response.ok) return null;
  const {data} = await response.json() as {data:unknown};
  if (!Array.isArray(data)) return null;
  if (!data.length) return {live:false, login:""};
  const row = data[0];
  if (row.user_id !== owner || !/^[a-z0-9_]{1,25}$/.test(row.user_login || "")) return null;
  return {live:true, login:row.user_login};
}

export async function GET() {
  if (Date.now() >= nextCheck) {
    pending ??= check().catch(()=>null).then(status=>{
      cached = status;
      nextCheck = Date.now() + 30000;
      pending = undefined;
      return status;
    });
    await pending;
  }
  return Response.json(cached ?? {live:null}, {headers:{"Cache-Control":"no-store"}});
}
