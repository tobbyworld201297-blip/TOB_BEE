import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { env } from "../db/sqlite";

export const SESSION = "__Host-tobbee_session";
export const CHALLENGE = "__Host-tobbee_oauth";
export const SESSION_AGE = 86400;
export const CHALLENGE_AGE = 600;
const DEFAULT_REDIRECT = "https://tobbee.ru/api/auth/twitch/callback";

export function config() {
  const { TWITCH_CLIENT_ID: id, TWITCH_CLIENT_SECRET: secret, TWITCH_OWNER_ID: owner } = env;
  const redirect = env.TWITCH_REDIRECT_URI || DEFAULT_REDIRECT;
  let validRedirect = false;
  try {
    const u = new URL(redirect);
    validRedirect = u.protocol === "https:" && !u.username && !u.password && !u.search && !u.hash && u.pathname === "/api/auth/twitch/callback" && (process.env.NODE_ENV !== "production" || redirect === DEFAULT_REDIRECT);
  } catch {}
  return { id, secret, owner, redirect, ready: Boolean(id && secret && owner && /^\d+$/.test(owner) && validRedirect) };
}

export function cookie(req: Request, key: string) {
  return (req.headers.get("cookie") || "").split(";").map(c => c.trim()).find(c => c.startsWith(key + "="))?.slice(key.length + 1) || "";
}
export function setCookie(key: string, value: string, age: number) {
  return `${key}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
}
export function randomToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, "0")).join("");
}
export async function hash(token: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))), x=>x.toString(16).padStart(2,"0")).join("");
}
export function validToken(token: string) { return /^[0-9a-f]{64}$/.test(token); }
export function safeReturn(raw: string | null) {
  return raw && /^\/(?:#(?:catalog|vote|ideas|developers|archive|social))?$/.test(raw) ? raw : "/";
}
export function redirect(location: string, cookies: string[] = []) {
  const h = new Headers({ Location: location, "Cache-Control":"no-store", "Referrer-Policy":"no-referrer" });
  for (const c of cookies) h.append("Set-Cookie", c);
  return new Response(null,{status:303,headers:h});
}
export function errorRedirect(message: string) {
  return redirect("/?auth_error="+encodeURIComponent(message), [setCookie(CHALLENGE,"",0)]);
}
export type TwitchUser = {user_id:string,login:string,display:string,avatar:string};
// Keep only the minimal provider credential required to detect revoked sessions.
const CHECK_INTERVAL = 55 * 60 * 1000;
const key = () => Buffer.from(hkdfSync("sha256", config().secret!, "TOB_BEE", "twitch session token v1", 32));
export function sealProviderToken(token: string, sessionHash: string, id: string) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key(), iv);
  cipher.setAAD(Buffer.from(sessionHash + ":" + id));
  return Buffer.concat([iv, cipher.update(token, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("base64");
}
function openProviderToken(sealed: string, sessionHash: string, id: string) {
  const data = Buffer.from(sealed, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0,12));
  cipher.setAAD(Buffer.from(sessionHash + ":" + id));
  cipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([cipher.update(data.subarray(12,-16)), cipher.final()]).toString("utf8");
}
export async function validateProviderToken(token: string) {
  const response = await fetch("https://id.twitch.tv/oauth2/validate", {
    headers: { Authorization: "OAuth " + token }, signal: AbortSignal.timeout(10000), redirect: "error"
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Twitch validation unavailable");
  const result = await response.json() as {client_id?:string;user_id?:string;expires_in?:number};
  if (result.client_id !== config().id || typeof result.user_id !== "string" ||
      !/^\d+$/.test(result.user_id) || typeof result.expires_in !== "number" ||
      !Number.isSafeInteger(result.expires_in) || result.expires_in <= 0) return null;
  return { id: result.user_id, seconds: result.expires_in };
}
type StoredSession = TwitchUser & {token_hash:string;provider_token:string;validated:number;expires:number};
async function verifySession(row: StoredSession): Promise<boolean> {
  const db = env.DB, now = Date.now();
  const remove = () => db.prepare("DELETE FROM twitch_sessions WHERE token_hash=?").bind(row.token_hash).run();
  if (!row.provider_token || row.expires <= now) { remove(); return false; }
  if (now - row.validated < CHECK_INTERVAL) return true;
  let provider: string;
  try { provider = openProviderToken(row.provider_token, row.token_hash, row.user_id); }
  catch { remove(); return false; }
  try {
    const valid = await validateProviderToken(provider);
    if (!valid || valid.id !== row.user_id) { remove(); return false; }
    return db.prepare("UPDATE twitch_sessions SET validated=?,expires=min(expires,?) WHERE token_hash=? AND expires>?")
      .bind(now,now+valid.seconds*1000,row.token_hash,now).run().meta.changes === 1;
  } catch { return false; } // Temporary provider outage: fail closed, retry next request.
}
export async function sweepSessions() {
  if (!config().ready) return;
  const db = env.DB;
  db.prepare("DELETE FROM twitch_sessions WHERE expires<=?").bind(Date.now()).run();
  db.prepare("DELETE FROM twitch_challenges WHERE expires<=?").bind(Date.now()).run();
  const {results} = db.prepare("SELECT * FROM twitch_sessions WHERE validated<=?").bind(Date.now()-CHECK_INTERVAL).all<StoredSession>();
  for (const row of results) await verifySession(row);
}

// Preview access is opt-in, development-only, and restricted to the SSH tunnel origin.
// Never enable on a public listener; the preview database must be separate.
function previewOwner(req: Request): TwitchUser | null {
  if (process.env.NODE_ENV !== "development" || process.env.TOBBEE_PREVIEW_OWNER !== "1" ||
      !process.env.TOBBEE_DB_PATH?.endsWith("/tobbee-dev/dev.sqlite")) return null;
  if (req.headers.get("host") !== "localhost:3001" || req.headers.has("x-forwarded-host") ||
      req.headers.has("x-forwarded-for") || req.headers.has("forwarded")) return null;
  return {user_id:"preview-owner",login:"preview",display:"TOB_BEE · DEV",avatar:""};
}

export async function user(req: Request): Promise<TwitchUser | null> {
  const preview = previewOwner(req);
  if (preview) return preview;
  const token = cookie(req, SESSION);
  if (!validToken(token) || !config().ready) return null;
  const row = env.DB.prepare("SELECT * FROM twitch_sessions WHERE token_hash=? AND expires>?")
    .bind(await hash(token), Date.now()).first<StoredSession>();
  if (!row || !(await verifySession(row))) return null;
  return {user_id:row.user_id,login:row.login,display:row.display,avatar:row.avatar};
}
export function isOwner(user: TwitchUser | null) {
  return !!user && ((process.env.NODE_ENV === "development" && process.env.TOBBEE_PREVIEW_OWNER === "1" && user.user_id === "preview-owner") || (!!config().owner && user.user_id === config().owner));
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (previewOwner(req)) return origin === "http://localhost:3001";
  try { return origin === new URL(config().redirect).origin; } catch { return false; }
}
