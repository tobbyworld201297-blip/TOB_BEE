import { env } from "cloudflare:workers";
import { initial, Hub } from "../../data";
import { z } from "zod";
export const dynamic = "force-dynamic";
const str = z.string().max(2000),
  link = z.union([z.literal(""), str.url().startsWith("https://")]);
const title = z.string().trim().min(1).max(120);
const schema = z.object({
  bio: str,
  live: z.boolean(),
  announcement: str,
  channel: link,
  telegram: link,
  youtube: link,
  games: z
    .array(
      z.object({
        id: title,
        name: title,
        status: z.number().int().min(0).max(4),
        year: str.optional(),
        streamYear: str.optional(),
        mode: str.optional(),
        score: str.optional(),
        chat:z.boolean().optional(),hideChannel:z.boolean().optional(), 
        genre: str,
        description: str.optional(),
        shots: z
          .array(
            z.union([
              str.url().startsWith("https://"),
              z.string().regex(/^\/art\/[0-5]-[1-3]\.jpg$/),
            ]),
          )
          .max(6)
          .optional(),
        sessions: z
          .array(
            z.object({
              date: z.string().date(),
              video:link.optional(),
              minutes: z.number().int().positive().max(1440),
            }),
          )
          .max(1000)
          .optional(),
        video: link,
        hours: str,
        note: str,
        cover: z.union([link, z.string().regex(/^\/g[0-5]\.webp$/)]),
      }),
    )
    .max(500),
  poll: z.object({
    question: title,
    id: title,
    options: z.array(title).min(2).max(8),
    open: z.boolean(),
  }),
});
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
async function handle(req: Request) {
  const uid = req.headers.get("oai-authenticated-user-id");
  const db = env.DB!;
  const read = () =>
    db
      .prepare("SELECT * FROM hub WHERE id=1")
      .first<{ owner: string; rev: number; data: string }>();
  let row = await read();
  // Provision on the owner's first visit while hosting is owner-private.
  if (!row && uid) {
    await db
      .prepare("INSERT OR IGNORE INTO hub VALUES(1,?,?,0)")
      .bind(uid, JSON.stringify(initial))
      .run();
    row = await read();
  }
  const admin = !!uid && row?.owner === uid;
  let data: Hub = row ? JSON.parse(row.data) : initial;
  if (row?.rev === 0 && data.games.length === 4) data = initial;
  else
    data.games = data.games.map((g) => {
      const demo = initial.games.find(
        (item) =>
          item.id === g.id && item.name === g.name && item.cover === g.cover,
      );
      return demo ? { ...demo, ...g } : g;
    });
  if (req.method === "POST") {
    if (!uid) return fail("Войдите для участия", 401);
    if (
      req.headers.get("content-type") !== "application/json" ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      return fail("Нет доступа", 403);
    const payload: unknown = await req.json();
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return fail("Некорректный запрос");
    }
    const body = payload as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id : "";
    if (body.action === "suggest") {
      const name = title.safeParse(body.name);
      if (!name.success) return fail("Введите название игры");
      const key = name.data.toLowerCase().replace(/\s+/g, " ");
      if (data.games.some((g) => g.name.toLowerCase() === key))
        return fail("Игра уже есть в каталоге");
      const added = await db
        .prepare(
          "INSERT OR IGNORE INTO ideas SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM ideas WHERE author=? AND visible=0)<5",
        )
        .bind(crypto.randomUUID(), name.data, key, uid, admin ? 1 : 0, uid)
        .run();
      if (!added.meta.changes)
        return fail("Игра уже предложена или у вас 5 заявок на проверке.");
    } else if (body.action === "like") {
      await db
        .prepare(
          "INSERT OR IGNORE INTO likes SELECT id,? FROM ideas WHERE id=? AND visible=1",
        )
        .bind(uid, id)
        .run();
    } else if (body.action === "moderate") {
      if (!admin) return fail("Нет доступа", 403);
      await db
        .prepare(
          body.approve
            ? "UPDATE ideas SET visible=1 WHERE id=?"
            : "DELETE FROM ideas WHERE id=?",
        )
        .bind(id)
        .run();
    } else if (body.action === "vote") {
      const { poll } = data;
      if (
        body.id !== poll.id ||
        !poll.open ||
        typeof body.choice !== "number" ||
        !Number.isInteger(body.choice) ||
        !poll.options[body.choice]
      )
        return fail("Голосование изменилось. Обновите страницу.");
      const result = await db
        .prepare(
          "INSERT OR IGNORE INTO votes SELECT ?,?,? FROM hub WHERE id=1 AND rev=?",
        )
        .bind(poll.id, uid, body.choice, row!.rev)
        .run();
      if (!result.meta.changes)
        return fail("Голос уже принят или опрос обновился. Обновите страницу.");
    } else {
      if (!admin) return fail("Нет доступа", 403);
      const checked = schema.safeParse(body.data);
      if (!checked.success)
        return fail(
          "Проверьте поля и ссылки HTTPS. Лимит названия — 120 символов.",
        );
      const next = checked.data;
      if (next.poll.id !== data.poll.id) next.poll.id = crypto.randomUUID();
      else if (
        next.poll.question !== data.poll.question ||
        JSON.stringify(next.poll.options) !== JSON.stringify(data.poll.options)
      )
        return fail("Создайте новый опрос");
      if (JSON.stringify(next).length > 350000)
        return fail("Сократите объём данных");
      const result = await db
        .prepare("UPDATE hub SET data=?,rev=rev+1 WHERE id=1 AND rev=?")
        .bind(JSON.stringify(next), typeof body.rev === "number" ? body.rev : -1)
        .run();
      if (!result.meta.changes)
        return fail("Данные изменились в другой вкладке. Обновите страницу.");
      row = await read();
      data = JSON.parse(row!.data);
    }
  }
  const { results } = await db
    .prepare(
      "SELECT choice,count(*) AS total,max(uid=?) AS mine FROM votes WHERE poll=? GROUP BY choice",
    )
    .bind(uid || "", data.poll.id)
    .all<{ choice: number; total: number; mine: number }>();
  const { results: ideas } = await db
    .prepare(
      "SELECT i.id,i.title,i.visible,count(l.uid) AS likes,coalesce(max(l.uid=?),0) AS liked FROM ideas i LEFT JOIN likes l ON i.id=l.idea WHERE i.visible=1 OR i.author=? OR ?=1 GROUP BY i.id ORDER BY i.visible,likes DESC,i.rowid DESC",
    )
    .bind(uid || "", uid || "", admin ? 1 : 0)
    .all();
  return Response.json(
    {
      ideas,
      admin,
      signed: !!uid,
      data,
      rev: row?.rev || 0,
      counts: data.poll.options.map(
        (_, i) => results.find((r) => r.choice === i)?.total || 0,
      ),
      mine: results.find((r) => r.mine)?.choice ?? -1,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export { handle as GET, handle as POST };
