import { env } from "cloudflare:workers";
export const dynamic = "force-dynamic";
const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
import { steam, gog, details } from "./stores";
import backup from "./stock.json";
export async function GET(req: Request) {
  const uid = req.headers.get("oai-authenticated-user-id");
  if (
    !uid ||
    !(await env
      .DB!.prepare("SELECT id FROM hub WHERE id=1 AND owner=?")
      .bind(uid)
      .first())
  )
    return json({ error: "Нет доступа" }, 403);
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
  if (!q || q.length < 2 || q.length > 120)
    return json({ error: "Уточните название" }, 400);
  const results = await Promise.allSettled([steam(q), gog(q)]);
  const failed = results.flatMap((r, i) =>
    r.status === "rejected" ? [i ? "GOG" : "Steam"] : [],
  );
  const items = results.flatMap((r) =>
    r.status === "fulfilled" ? r.value : [],
  );
  const { results: cached } = await env
    .DB!.prepare(
      "SELECT data FROM game_catalog WHERE instr(name,?)>0 ORDER BY updated DESC LIMIT 10",
    )
    .bind(q.toLowerCase())
    .all<{ data: string }>();
  for (const entry of [...cached.map((r) => JSON.parse(r.data)), ...backup]) {
    if (
      entry.name.toLowerCase().includes(q.toLowerCase()) &&
      !items.some((i) => i.store === entry.store && i.id === entry.id)
    )
      items.push({ ...entry, saved: true });
  }
  items.sort(
    (a, b) =>
      Number(b.name.toLowerCase() === q.toLowerCase()) -
      Number(a.name.toLowerCase() === q.toLowerCase()),
  );
  return json({ items: items.slice(0, 14), failed });
}
