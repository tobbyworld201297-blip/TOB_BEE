"use client";
import { useEffect, useRef, useState } from "react";
import {archiveMatches,combine,localMatches,appID} from "./search-games"
import { Game } from "./data";
import { Search } from "lucide-react";
type Item = {
  saved?: boolean;
  id: string;
  store: string;
  name: string;
  cover: string;
  genre?: string;
  year?: string;
  description?: string;
  shots?: string[];
};
export function GameLookup({ game,onLoading }: { game: Game,onLoading?:(v:boolean)=>void }) {
  const [name, rename] = useState(game.name),
    [auto, enable] = useState(!game.id),
    [items, list] = useState<Item[]>([]),
    [hint, say] = useState(""),
    [loading, wait] = useState(false),
    [preview, display] = useState(""),
    [retry, refresh] = useState(0);
  useEffect(()=>onLoading?.(loading),[loading,onLoading]);
  const input = useRef<HTMLInputElement>(null),
    pending = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!auto || name.trim().length < 2) return;
    const stop = new AbortController();
    const term=name.trim()
    const local=localMatches(term)
    // Show immediate local-search results while remote lookups are pending.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    list(local);say("Ищу в магазинах…")
    const timer=setTimeout(()=>{
      const providers=appID(term)&&term.includes("/")?["Steam","index"]:["Steam","GOG","index"]
      const hits:Record<string,Item[]>={}
      const unavailable=new Set<string>()
      let finished=0
      for(const store of providers)void (async()=>{
        try{
          if(store==="index"){hits.index=await archiveMatches(term)}else{
          const r=await fetch("/api/catalog?store="+store+"&q="+encodeURIComponent(term),{signal:stop.signal,cache:"no-store"})
          if(!r.ok)throw Error()
          const result=await r.json() as {items:Item[],failed:string[]}
          hits[store]=result.items.filter(i=>i.store===store)
          if(result.failed.includes(store))unavailable.add(store)}
        }catch{if(store!=="index")unavailable.add(store)}
        if(stop.signal.aborted)return
        const saved=hits.index||[]
        const all=combine(term,[...(hits.Steam||[]).map(i=>{
          const record=saved.find(r=>r.id===i.id)
          return record&&!i.saved?{...record,...i,cover:i.cover.includes("/header.jpg")?record.cover:i.cover}:i
        }),...(hits.GOG||[]),...saved,...local])
        list(all)
        const waiting=++finished<providers.length
        const problem=unavailable.size?(unavailable.has("Steam")&&all.length?"Показаны совпадения из резервного каталога. ":"Нет ответа от "+[...unavailable].join(" и ")+". "):""
        say(waiting?"Ищу в магазинах…":problem+(all.length?"Выбери игру для заполнения полей.":unavailable.size?"Попробуй снова или заполни карточку вручную.":"Совпадений нет. Вставь ссылку Steam или заполни карточку вручную."))
      })()
    },300);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [auto, name, retry]);
  useEffect(() => () => pending.current?.abort(), []);
  function clear() {
    pending.current?.abort();
    wait(false);
    say("");
    list([]);
    display("");
  }
  async function choose(item: Item) {
    const form = input.current?.form;
    if (!form) return;
    const get = (k: string) =>
      form.elements.namedItem(k) as HTMLInputElement | HTMLTextAreaElement;
    const keys = ["year", "genre", "cover", "description", "pictures"];
    const before = keys.map((k) => get(k).value);
    if (
      before.some(Boolean) &&
      !confirm(
        "Заменить совпадающие поля данными из " +
          item.store +
          "? Оценка, комментарий и журнал сохранятся.",
      )
    )
      return;
    enable(false);
    const ctrl = new AbortController();
    pending.current = ctrl;
    wait(true);
    say("Загружаю карточку…");
    let data: Partial<Item> = {};
    try {
      if (item.saved) data = item;
      else {
        const r = await fetch(
          "/api/catalog?store=" + item.store + "&id=" + item.id,
          { signal: ctrl.signal },
        );
        if (r.ok) data = (await r.json()) as Item;
      }
    } catch {}
    if (ctrl.signal.aborted || !form.isConnected) return;
    if(item.store==="Steam"&&(!data.year||!data.genre)){
      const cached=await archiveMatches(item.id).catch(()=>[])
      const match=cached.find(g=>g.id===item.id)
      if(match)data={...data,year:data.year||match.year,genre:data.genre||match.genre,cover:data.cover||match.cover}
    }
    if(ctrl.signal.aborted||!form.isConnected)return
    const cover = (item.store === "GOG" && item.cover) || data.cover || item.cover;
    const values = [
      data.year || item.year,
      data.genre || item.genre,
      cover,
      data.description,
      data.shots?.join("\n"),
    ];
    keys.forEach((k, i) => {
      if (get(k).value === before[i]) get(k).value = values[i] || "";
    });
    enable(false);
    rename((data.name || item.name).slice(0, 120));
    list([]);
    wait(false);
    display(get("cover").value);
    const panel=form.querySelector("details");if(panel)panel.open=true;
    say(
      item.store +
        " · " +
        (data.description && cover
          ? "Поля заполнены. Проверь их перед сохранением."
          : "Доступна только часть данных. Остальное можно добавить вручную."),
    );
  }
  return (
    <>
      <label>
        Название
        <input
          name="name"
          ref={input}
          value={name}
          onChange={(e) => {
            clear();
            if(preview)enable(true);
            rename(e.target.value);
          }}
          autoComplete="off"
          maxLength={300}
          required
          placeholder="Название, ссылка Steam или AppID"
        />
      </label>
      <div className="lookup">
        <label>
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => {
              clear();
              enable(e.target.checked);
            }}
          />{" "}
          Поиск в Steam и GOG
        </label>
        <button
          type="button"
          className="btn"
          disabled={name.trim().length < 2 || loading}
          onClick={() => {
            clear();
            enable(true);
            refresh((r) => r + 1);
          }}
        >
          <Search />
          Найти
        </button>
      </div>
      {hint && (
        <p role="status" className="lookupHint">
          {hint}
        </p>
      )}
      {preview && (
        <img
          className="imported"
          src={preview}
          alt="Загруженная обложка"
          onError={() => display("")}
        />
      )}
      {!!items.length && (
        <div className="matches">
          {items.map((item) => (
            <button
              type="button"
              key={item.store + item.id}
              disabled={loading}
              onClick={() => choose(item)}
            >
              <img
                src={item.cover || "/logo.webp"}
                alt=""
                onError={(e) => (e.currentTarget.src = "/logo.webp")}
              />
              <span>
                {item.name}
                <small>
                  {item.store}
                  {""}
                  {item.year ? " · " + item.year : ""}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
