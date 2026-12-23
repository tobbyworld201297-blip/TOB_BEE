import { env } from "../../../db/sqlite";
import { user, isOwner, config, sameOrigin } from "../../twitch-auth";
import { initial } from "../../data";
import type { Hub } from "../../data";
import { z } from "zod";
import {seal,reveal} from "./vault";
const normalize=(v:string)=>v.normalize("NFKC").trim().toLowerCase().replace(/\s+/g," ");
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
const suggestion=z.object({
 year:z.string().max(24).default(""),genre:z.string().max(120).default(""),
 cover:link.default(""),description:str.default(""),shots:z.array(str.url().startsWith("https://")).max(6).default([])
});
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
async function handle(req: Request) {
  const viewer = await user(req);
  const uid = viewer ? "twitch:" + viewer.user_id : null;
  const admin = isOwner(viewer);
  const db = env.DB!;
  const read = () =>
    db
      .prepare("SELECT * FROM hub WHERE id=1")
      .first<{ owner: string; rev: number; data: string }>();
  let row = await read();
  // Ownership is configured independently of the first visitor.
  if (!row && uid) {
    await db
      .prepare("INSERT OR IGNORE INTO hub VALUES(1,?,?,0)")
      .bind("twitch:" + config().owner, JSON.stringify(initial))
      .run();
    row = await read();
  }
  let data: Hub = row ? JSON.parse(row.data) : initial;
  if (row)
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
      !sameOrigin(req)
    )
      return fail("Нет доступа", 403);
    let raw: unknown;
    try { raw = await req.json(); } catch { return fail("Неверный формат запроса"); }
    // Reject malformed action payloads before binding SQLite parameters.
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail("Неверный формат запроса");
    const body=raw as Record<string,unknown>;
    if (typeof body.action !== "string") return fail("Неизвестное действие");
    if (!["developer","reveal","dismiss","unlike","suggest", "like", "moderate", "vote", "save"].includes(body.action)) return fail("Неизвестное действие");
    if (["like","unlike","reveal","dismiss","moderate"].includes(body.action) && (typeof body.id !== "string" || body.id.length > 120)) return fail("Неверная карточка");
    const id=typeof body.id === "string" ? body.id : "";
    if (body.action === "moderate" && body.approve !== undefined && typeof body.approve !== "boolean") return fail("Неверное действие");

    if(body.action==="reveal"||body.action==="dismiss"){
      if(!admin)return fail("Нет доступа",403)
      if(body.action==="reveal"){
        const row=db.prepare("SELECT sealed FROM developer_games WHERE id=?").bind(id).first<{sealed:string}>()
        if(!row)return fail("Заявка не найдена",404)
        try{return Response.json({secret:reveal(id,row.sealed)},{headers:{"Cache-Control":"private, no-store"}})}
        catch{return fail("Не удалось открыть ключ. Проверьте файл хранилища.",500)}
      }
      db.prepare("DELETE FROM developer_games WHERE id=?").bind(id).run()
    }else if (body.action === "suggest"||body.action==="developer") {
      const name = title.safeParse(body.name);
      if (!name.success) return fail("Введите название игры");
      const key=normalize(name.data),id=crypto.randomUUID();
      const parsed=suggestion.safeParse(body.details||{})
      if(!parsed.success)return fail("Проверьте описание и ссылки HTTPS. Можно прикрепить до 6 скриншотов.")
      const details=JSON.stringify(parsed.data)
      if(body.action==="developer"){
        const checked=z.object({secret:z.string().trim().min(4).max(256),platform:z.string().trim().min(1).max(60)}).safeParse(body)
        if(!checked.success)return fail("Укажите платформу и ключ активации.")
        let sealed:string
        try{sealed=seal(id,checked.data.secret)}catch{return fail("Не удалось сохранить ключ. Сообщите владельцу сайта.",503)}
        const result=db.prepare("INSERT OR IGNORE INTO developer_games SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM developer_games WHERE author=?)<5")
          .bind(id,uid,viewer!.login,name.data,details,checked.data.platform,sealed,Date.now(),uid).run()
        if(!result.meta.changes)return fail("Вы уже отправили эту игру или достигли лимита в 5 заявок.")
      }else{
        if(data.games.some(g=>normalize(g.name)===key))return fail("Эта игра уже в коллекции.")
        const added=db.prepare("INSERT OR IGNORE INTO ideas(id,title,key,author,visible,details) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM ideas WHERE author=? AND visible=0)<5")
          .bind(id,name.data,key,uid,admin?1:0,details,uid).run()
        if(!added.meta.changes)return fail("Игра уже предложена или у вас 5 заявок на проверке.")
      }
    } else if(body.action==="unlike"){
      db.prepare("DELETE FROM likes WHERE idea=? AND uid=?").bind(id,uid).run()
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
        typeof body.choice !== "number" || !Number.isInteger(body.choice) ||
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
      if (typeof body.rev !== "number" || !Number.isSafeInteger(body.rev)) return fail("Неверная версия");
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
        .bind(JSON.stringify(next), body.rev)
        .run();
      if (!result.meta.changes)
        return fail("Данные изменились в другой вкладке. Обновите страницу.");
      if(typeof body.source==="string"&&body.source)db.prepare("DELETE FROM ideas WHERE id=?").bind(body.source).run()
      const newTitles=next.games.filter(g=>!data.games.some(old=>old.id===g.id&&old.name===g.name))
      for(const g of newTitles)db.prepare("DELETE FROM ideas WHERE key=?").bind(normalize(g.name)).run()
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
      "SELECT i.id,i.title,i.details,i.visible,count(l.uid) AS likes,coalesce(max(l.uid=?),0) AS liked FROM ideas i LEFT JOIN likes l ON i.id=l.idea WHERE i.visible=1 OR i.author=? OR ?=1 GROUP BY i.id ORDER BY i.visible,likes DESC,i.rowid DESC",
    )
    .bind(uid || "", uid || "", admin ? 1 : 0)
    .all<{details:string}>();
  const developers=uid?db.prepare("SELECT id,title,details,login,platform,created FROM developer_games WHERE author=? OR ?=1 ORDER BY created DESC").bind(uid,admin?1:0).all<{details:string}>().results:[]
  return Response.json(
    {
      ideas:ideas.map(i=>({...i,details:JSON.parse(i.details)})),
      developers:developers.map(i=>({...i,details:JSON.parse(i.details)})),
      admin,
      signed: !!uid,
      viewer: viewer ? { login: viewer.login, display: viewer.display, avatar: viewer.avatar } : null,
      authReady: config().ready,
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
