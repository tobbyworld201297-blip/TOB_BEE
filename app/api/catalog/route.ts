import { user } from "../../twitch-auth";
import { env } from "../../../db/sqlite";
export const dynamic = "force-dynamic";
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
import {searchGames} from "./search";
import { details } from "./stores";
import backup from "./stock.json";
export async function GET(req: Request) {
  if (!(await user(req))) return json({ error: "Нет доступа" }, 403);
  const params = new URL(req.url).searchParams,
    id = params.get("id"),
    store = params.get("store"),
    q = params.get("q")?.trim();
  if (id && /^\d{1,12}$/.test(id) && (store === "Steam" || store === "GOG")) {
    const key = store + ":" + id;
    const cached = await env
      .DB!.prepare("SELECT data,updated FROM game_catalog WHERE key=?")
      .bind(key)
      .first<{ data: string; updated: number }>();
    if (cached && Date.now() - cached.updated < 86400000)
      return json(JSON.parse(cached.data));
    try {
      const detail = await details(id, store);
      const result = { ...detail, store, id };
      if (detail.description && detail.name)
        await env
          .DB!.prepare(
            "INSERT OR REPLACE INTO game_catalog (key,name,data,updated) VALUES(?,?,?,?)",
          )
          .bind(
            key,
            detail.name.toLowerCase(),
            JSON.stringify(result),
            Date.now(),
          )
          .run();
      return json(result);
    } catch {
      const saved = cached
        ? JSON.parse(cached.data)
        : backup.find((g) => g.id === id && g.store === store);
      return saved
        ? json(saved)
        : json({ error: "Магазин не вернул карточку" }, 502);
    }
  }
  if (!q || q.length < 2 || q.length > 300)
    return json({ error: "Уточните название" }, 400);
  const { results: cached } = await env
    .DB!.prepare(
      "SELECT data FROM game_catalog WHERE instr(name,?)>0 ORDER BY updated DESC LIMIT 10",
    )
    .bind(q.toLowerCase())
    .all<{ data: string }>();
  return json(await searchGames(q,store,cached.map(c=>({...JSON.parse(c.data),saved:true}))));
}
