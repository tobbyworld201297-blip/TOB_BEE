"use client";

import {Sky} from "./sky"
import {Ideas,Developers,Pitch,blank,type Submission,type Idea} from "./community"
import {TV,Tune} from "./tv"
import {channel,stations,ownChannel,type Broadcast} from "./recordings"
import {ArrowUp, Tv, Play} from "lucide-react"
import { GameLookup } from "./game-lookup";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Dices,
  MessagesSquare,

  ChartNoAxesColumn,
  Search,
  X,
  Plus,
  Check,
  Settings2,
  Radio,
  ChevronDown,

  SquarePen,
} from "lucide-react";
import { Viewer, Slot, duration } from "./cartridge";
import { SlidersHorizontal, History } from "lucide-react";
import { initial, states, Hub } from "./data";
import "./pixel.css";
const glyphs = {
  catalog:"M2 1h8v1h1v7h-1v2H2V9H1V2h1zm1 2v4h6V3zm1 5v2h4V8z",
  archive:"M1 1h10v8H7l-2 2H3V9H1zm1 1v6h8V2zm3 1h1v1h2v2H6v1H5z",
  ideas:"M1 1h10v8H6v1H5v1H3V9H1zm1 1v6h8V2zm1 2h1v2H3zm2 0h2v2H5zm3 0h1v2H8z",
  vote:"M1 6h2v4H1zm4-5h2v9H5zm4 3h2v6H9zM0 11h12v1H0z",
  developers:"M4 1h4v2h3v7H1V3h3zm1 1v1h2V2zM2 5v1h3v1h2V6h3V5z",
  social:"M4 1h4v1h1v3H8v1H4V5H3V2h1zM3 7h6v1h2v3H1V8h2z",
  fx:"M4 1h1v2h1v1h2v1H6v1H5v2H4V6H3V5H1V4h2V3h1zm5 5h1v2h2v1h-2v2H9V9H7V8h2z",
  menu:"M1 1h10v2H1zm0 4h10v2H1zm0 4h10v2H1z",
  close:"M1 1h2v2h2v2h2V3h2V1h2v2H9v2H7v2h2v2h2v2H9V9H7V7H5v2H3v2H1V9h2V7h2V5H3V3H1z",
  twitch:"M1 0h11v8h-2v2H7v1H6v1H4v-2H1zm2 1v7h2v2l2-2h2V7h2V1zm2 2h1v3H5zm3 0h1v3H8z"
};
function Glyph({name}:{name:keyof typeof glyphs}){
  return <svg viewBox="0 0 12 12" aria-hidden="true" fill="currentColor" stroke="none" shapeRendering="crispEdges">
    <path d={glyphs[name]} fillRule="evenodd"/>
  </svg>;
}
type Game = Hub["games"][number];
const wide = () => window.innerWidth < 610 ? 1 : window.innerWidth < 920 ? 2 : 3;
function viewport(change:()=>void) {
  window.addEventListener("resize",change);
  return ()=>window.removeEventListener("resize",change);
}
const defaultSize=()=>3;
const start = {
  ideas: [] as Idea[],developers:[] as Submission[],
  admin: false,
  signed: false,
  viewer: null as null | {login:string,display:string,avatar:string},
  authReady: false,
  data: initial,
  counts: [0, 0, 0],
  mine: -1,
  rev: 0,
};
export default function Home() {
  const fromIdea=useRef("")
  const [tv,watch]=useState<Tune|null>(null),[shelf,setShelf]=useState(0);
  const [view, setView] = useState<Game | null>(null),
    [extra, advanced] = useState(false);
  const [sessions, log] = useState<NonNullable<Game["sessions"]>>([]);
  const [state, set] = useState(start),
    [modal, show] = useState(""),
    [err, error] = useState(""),
    [authNotice, setAuthNotice] = useState(""),
    [busy, wait] = useState(false),
    [filter, select] = useState(-1),
    [q, search] = useState(""),
    [game, edit] = useState(blank),
    [menu, toggle] = useState(false);
  const { admin, signed, viewer, authReady, data: d, counts, mine, rev } = state,
    { poll: p } = d,
    total = counts.reduce((a, b) => a + b, 0);
  const dialog = useRef<HTMLDialogElement>(null),
    seq = useRef(0);
  function open(m = "") {
    error("");
    show(m);
    toggle(false);
  }
  async function request(body?: Record<string,unknown>) {
    const n = ++seq.current;
    if (body) wait(true);
    try {
      const r = await fetch(
        "/api/hub",
        body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : { cache: "no-store" },
      );
      const result = (await r.json()) as typeof start & { error: string };
      if (n !== seq.current) return;
      if (!r.ok) {
        error(result.error);
        return;
      }
      set(result);
      error("");
      if (body?.action === "suggest") {
        open();
        location.hash = "ideas";
      }
      if(body?.action==="developer"){open();window.scrollTo(0,0);setAuthNotice("Игра отправлена TOB_BEE. Заявка доступна в разделе для разработчиков.")}
      if (body?.action === "save") {
        open("admin");
        reset();
      }
    } catch {
      error("Не удалось связаться с сервером. Обновите страницу.");
    } finally {
      if (body) wait(false);
    }
  }
  useEffect(() => {
    // Synchronize external browser/network state after the DOM has mounted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    request();
  }, []);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
    if (!modal && !busy && !view) {
      const t = setInterval(() => {
        if (!document.hidden) request();
      }, 20000);
      return () => clearInterval(t);
    }
  }, [modal, busy, view]);
  const save = (data: Hub) => request({ action: "save", rev, data,source:modal==="edit"?fromIdea.current:"" });
  const list = d.games.filter(
    (g) =>
      (filter === -1 || filter === g.status) &&
      g.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const socials = (
    <div className="row">
      {[
        [d.channel, "Канал"],
        [d.telegram, "Telegram"],
        [d.youtube||channel, "YouTube"],
      ].map(
        ([url, label]) =>
          url && (
            <a
              key={label}
              className="btn"
              href={url}
              target="_blank"
              rel="noreferrer"
            >
              {label}
            </a>
          ),
      )}
    </div>
  );
  function field(
    label: string,
    name: string,
    value = "",
    required = false,
    type = "text",
  ) {
    return (
      <label>
        {label}
        <input
          name={name}
          defaultValue={value}
          required={required}
          type={type}
          min={type === "number" ? 0 : undefined}
          max={name === "score" ? 10 : undefined}
          step={type === "number" ? "any" : undefined}
          maxLength={type === "url" ? 2000 : 120}
          placeholder={type === "url" ? "https://" : ""}
        />
      </label>
    );
  }
  function startEdit(g: Game,source="") {
    fromIdea.current=source;
    log(g.sessions || []);
    edit(g);
    open("edit");
  }
  const [genre, setGenre] = useState(""),
    [year, setYear] = useState(""),
    [page, go] = useState("catalog"),
    [offset, more] = useState(0),
    [motion, animate] = useState(true),
    [randomId, pick] = useState("");
  useEffect(() => {
    function route() {
      setAuthNotice("");open();setView(null);
      watch(null);go(location.hash.slice(1) || "catalog");
      toggle(false);
      window.scrollTo(0, 0);
    }
    route();
    const url=new URL(location.href);
    const authError=url.searchParams.get("auth_error");
    // Synchronize external browser/network state after the DOM has mounted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if(authError){setAuthNotice(authError);url.searchParams.delete("auth_error");history.replaceState(null,"",url.pathname+url.search+url.hash);}
    animate(
      (()=>{try{if(localStorage.motion)return localStorage.motion==="on"}catch{}return !matchMedia("(prefers-reduced-motion: reduce)").matches})(),
    );
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const ideas = state.ideas || [];
  const current = d.games.find((g) => g.status === 0);
  const [feed,setFeed]=useState<{items:Broadcast[],updated:number,status:string}>({items:[],updated:0,status:"loading"})
  useEffect(()=>{
    if(!ownChannel(d.youtube))return
    const ac=new AbortController()
    async function sync(){
      if(document.hidden)return
      try{
        const res=await fetch("/api/recordings",{signal:ac.signal})
        if(!res.ok)throw Error()
        const next=await res.json() as typeof feed
        if(Array.isArray(next.items))setFeed(next)
      }catch{if(!ac.signal.aborted)setFeed(old=>({...old,status:"offline"}))}
    }
    sync()
    const timer=setInterval(sync,1800000)
    return ()=>{ac.abort();clearInterval(timer)}
  },[d.youtube])
  const broadcasts=stations(d.games,d.youtube,feed.items)
  const recorded=broadcasts.filter(x=>x.tapes.length)
  const tapeTotal=recorded.reduce((n,r)=>n+r.tapes.length,0)
  
  function getYears(g: Game) {
    return [
      g.streamYear,
      ...(g.sessions || []).map((s) => s.date.slice(0, 4)),
    ].filter(Boolean) as string[];
  }
  const games = list.filter(
    (g) =>
      (!shelf||(shelf===1?g.status===0:shelf===2?Number(g.score)===10:shelf===3?g.chat:recorded.some(r=>r.game?.id===g.id)))&&(!genre || g.genre === genre) && (!year || getYears(g).includes(year)),
  );
  const count=useSyncExternalStore(viewport,wide,defaultSize);
  const pages=Math.ceil(games.length/count);
  const currentPage=Math.max(0,Math.min(pages-1,Math.floor(offset/count)));
  const first=currentPage*count;
  const touch=useRef<number|null>(null);
  function turn(step:number) {
    if(pages>1) more(((currentPage+step+pages)%pages)*count);
  }
  useEffect(()=>{
    if(!menu) return;
    function dismiss(e:Event) {
      if(e.target instanceof Element && !e.target.closest(".pxHeader")) toggle(false);
    }
    function key(e:KeyboardEvent){if(e.key==="Escape") toggle(false);}
    document.addEventListener("pointerdown",dismiss);
    document.addEventListener("keydown",key);
    return ()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",key);};
  },[menu]);
  const years = Array.from(new Set(d.games.flatMap(getYears)))
    .sort()
    .reverse();
  useEffect(() => {
    if (!randomId) return;
    const slot = Array.from(
      document.querySelectorAll<HTMLElement>("[data-bay]"),
    ).find((el) => el.dataset.bay === randomId);
    const g = games.find((g) => g.id === randomId);
    if (slot && g) {
      slot.scrollIntoView({ block: "center", behavior: "instant" });
    // Synchronize external browser/network state after the DOM has mounted.
    // eslint-disable-next-line react-hooks/set-state-in-effect
      setView(g);
    }
    pick("");
  }, [randomId]);
  function surprise() {
    const index = Math.floor(Math.random() * games.length);
    more(index);
    pick(games[index].id);
  }
  function reset() {setShelf(0);
    select(-1);
    search("");
    setGenre("");
    setYear("");
    more(0);
  }
  const brand = (
    <a href="#catalog" className="pxBrand" aria-label="TOB_BEE — коллекция" onClick={()=>toggle(false)}>
      <svg viewBox="0 0 20 16" aria-hidden="true" shapeRendering="crispEdges">
        <path fill="#fff1cd" d="M0 5h4v1h2v4H2V9H0zm20 0h-4v1h-2v4h4V9h2z"/>
        <path fill="#bb94ca" d="M1 10h5v2H2v-1H1zm18 0h-5v2h4v-1h1z"/>
        <path fill="#ffb715" d="M5 0h2v2H5zm2 2h1v2H7zm6-2h2v2h-2zm-1 2h1v2h-1zM6 4h8v1h1v5H5V5h1zm0 7h8v2H6zm2 3h4v1h-1v1H9v-1H8z"/>
        <path fill="#fff0a5" d="M6 5h8v1H6z"/>
        <path fill="#2a172e" d="M7 7h2v2H7zm4 0h2v2h-2z"/>
        <path fill="#e29656" d="M4 6h1v4H4zm11 0h1v4h-1z"/>
      </svg>
      <span>TOB<span>_BEE</span></span>
    </a>
  );
  const propose = (
    <button className="btn yellow" onClick={() => open("suggest")}>
      <Plus />
      Предложить игру
    </button>
  );
  const login = (
    <a
      className="btn twitchLogin"
      target="_top"
      href={"/api/auth/twitch?return_to=/%23" + encodeURIComponent(page)}
    >
      Войти через Twitch
    </a>
  );
 const ballot=(            <article>
              <div>
                <span className="eyebrow">
                  {p.open ? "Идёт голосование" : "Завершено"}
                </span>
                <h3>{p.question}</h3>
                <small>
                  Всего голосов — {total}
                  {mine >= 0 ? " · Ваш голос учтён" : ""}
                </small>
              </div>
              <div>
                {p.options.map((o, i) => {
                  const pct = total ? Math.round(((counts[i]||0) / total) * 100) : 0;
                  return (
                    <button
                      key={i}
                      className={"option " + (mine === i ? "picked" : "")}
                      disabled={busy || !p.open || mine >= 0 || !signed}
                      onClick={() =>
                        request({ action: "vote", id: p.id, choice: i })
                      }
                    >
                      <span style={{ width: pct + "%" }} />
                      {mine === i && <Check size={18} />} {o}
                      <b>{pct}%</b>
                    </button>
                  );
                })}
                {!signed && p.open && (
                  <a
                    className="btn twitchLogin"
                    target="_top"
                    href="/api/auth/twitch?return_to=/%23vote"
                  >
                    Войти через Twitch
                  </a>
                )}
              </div>
            </article>);
  const community={admin,signed,busy,request,edit:startEdit,login,motion};
  const catalog = !["developers","ideas", "vote", "social", "archive"].includes(page);
  const room = useRef<HTMLCanvasElement>(null);
  const live = Boolean(d.live && d.channel);
  useEffect(()=>{
    const canvas=room.current;
    if(!canvas||!catalog)return;
    let cancelled=false, dispose:(()=>void)|undefined;
    import("./home-scene").then(({mountRoom})=>{
      if(!cancelled)dispose=mountRoom(canvas,motion,live);
    }).catch(()=>{ /* Keep the illustrated fallback and working archive link. */ });
    return ()=>{cancelled=true;dispose?.()};
  },[catalog,motion,live]);
  const links = [
    ["catalog", "Коллекция"],

    ["archive", "Эфиры"],
    ["ideas","Предложения"],
    ["vote","Опрос"],
    ["developers","Разработчикам"],
    ["social", "Обо мне"],
  ] as const;
  const archive = d.games
    .flatMap((g) => (g.sessions || []).map((s) => ({ ...s, g })))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className={motion ? "pixel moving" : "pixel quiet"}>
      {!catalog&&<Sky motion={motion}/>}
      <header className="pxHeader">
        <div className="wrap bar">
          {brand}
          <nav aria-label="Разделы" id="pxNav" className={menu ? "visible" : ""}>
            {links.map(([id, name]) => (
              <a
                key={id}
                aria-current={page===id?"page":undefined}
                href={"#" + id}
                className={
                  page === id ? "on" : ""
                }
                onClick={() => {
                  toggle(false);
                  if (id === page)
                    window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <Glyph name={id}/>
                {name}
              </a>
            ))}
          </nav>
          <div className="row">
            <button
              title={motion ? "Отключить эффекты" : "Включить эффекты"}
              aria-label="Анимация"
              aria-pressed={motion}
              className="fx"
              onClick={() => {
                try { localStorage.motion = motion ? "off" : "on"; } catch {}
                animate(!motion);
              }}
            >
              <Glyph name="fx"/>
            </button>
            {admin ? (
              <button className="btn cabinet" onClick={() => open("admin")}>
                <Glyph name="social"/>
                Кабинет
              </button>
            ) : signed ? (
              <button className="btn cabinet" onClick={() => open("user")}>
                {viewer?.avatar?<img className="twitchAvatar" src={viewer.avatar} alt=""/>:<Glyph name="social"/>}
                <span>{viewer?.display||"Профиль"}</span>
              </button>
            ) : (
              <a
                className="btn cabinet twitchLogin"
                title={authReady?"Войти через Twitch":"Вход через Twitch настраивается"}
                target="_top"
                href={"/api/auth/twitch?return_to=/%23"+encodeURIComponent(page)}
              >
                <Glyph name="twitch"/>
                Twitch
              </a>
            )}
            <button
              aria-label="Меню" aria-expanded={menu} aria-controls="pxNav"
              className="mobile"
              onClick={() => toggle(!menu)}
            >
              <Glyph name={menu?"close":"menu"}/>
            </button>
          </div>
        </div>
      </header>
      <main className={"wrap"+(catalog?" homeScreen":"")} key={page}>
        {page==="archive" && d.announcement && (
          <aside>
            <Radio />
            {d.announcement}
          </aside>
        )}
        {authNotice && <aside role="alert">{authNotice}<button className="btn" onClick={()=>setAuthNotice("")}>Закрыть</button></aside>}
        {err && !modal && <p role="alert">{err}</p>}
        {catalog && (
          <>
            <section className="panorama">
              <canvas ref={room} aria-hidden="true"/>
              <h1>Игровая<br/>летопись</h1>
              <a className="pixelTV" href={d.live&&d.channel?d.channel:"#archive"} aria-label={d.live&&d.channel?"Смотреть прямой эфир":"Открыть записи эфиров"}>
                <span className={d.live&&d.channel?"online":""}>{live?"В эфире":"Офлайн"}</span>
              </a>

            </section>
            <section className="arcade" aria-label="Коллекция игр">
              <h2><span>Моя коллекция</span></h2>
              <div className="deckTools">
                <div className="statusKeys" role="group" aria-label="Статус игры">
                  {["Все игры",...states.slice(0,3)].map((name,i)=>
                    <button key={name} aria-pressed={filter===i-1} onClick={()=>{select(i-1);more(0)}}>{name}</button>)}
                </div>
                <select aria-label="Жанр" value={genre} onChange={e=>{setGenre(e.target.value);more(0)}}>
                  <option value="">Все жанры</option>
                  {Array.from(new Set(d.games.map(g=>g.genre).filter(Boolean))).sort().map(v=><option key={v}>{v}</option>)}
                </select>
                <label className="pxFind"><Search/><input type="search" aria-label="Найти игру" placeholder="Найти игру" value={q} onChange={e=>{search(e.target.value);more(0)}}/></label>
                <button aria-expanded={extra} aria-label="Дополнительные фильтры" title="Фильтры" onClick={()=>advanced(!extra)}><SlidersHorizontal/></button>
                <button aria-label="Случайная игра" title="Случайная игра" disabled={!games.length} onClick={surprise}><Dices/></button>
              </div>
              {extra&&<div className="deckTools secondary">
                <select value={filter} aria-label="Все статусы" onChange={e=>{select(+e.target.value);more(0)}}>
                  <option value="-1">Все статусы</option>
                  {states.map((name,i)=><option value={i} key={name}>{name}</option>)}
                </select>
                <select value={shelf} aria-label="Полка" onChange={e=>{setShelf(+e.target.value);more(0)}}>
                  {["Все полки","Сейчас играю","Золотая полка","Выбор чата","С записями"].map((name,i)=><option key={name} value={i}>{name}</option>)}
                </select>
                <select value={year} aria-label="Год стрима" onChange={e=>{setYear(e.target.value);more(0)}}>
                  <option value="">Год стрима</option>
                  {years.map(v=><option key={v}>{v}</option>)}
                </select>
                <button onClick={reset}>Сбросить</button>
              </div>}
              {!extra && (year||shelf>0||filter>2) && <button className="pxReset" onClick={reset}>Сбросить фильтры ×</button>}
              {games.length ? <div className="archiveRack" role="group" aria-label="Игры на полке"
                onKeyDown={e=>{if(e.key==="ArrowLeft")turn(-1);if(e.key==="ArrowRight")turn(1)}}
                onTouchStart={e=>{touch.current=e.touches[0].clientX}}
                onTouchEnd={e=>{const delta=(touch.current??e.changedTouches[0].clientX)-e.changedTouches[0].clientX;touch.current=null;if(Math.abs(delta)>58)turn(delta<0?1:-1)}}>
                <button className="rackArrow" disabled={pages<2} onClick={()=>turn(-1)} aria-label="Предыдущая полка">‹</button>
                <div className="gameRow">
                  {games.slice(first,first+count).map(g=><Slot key={g.id} g={g} moving={motion} onPick={()=>setView(g)}/>)}
                </div>
                <button className="rackArrow" disabled={pages<2} onClick={()=>turn(1)} aria-label="Следующая полка">›</button>
              </div> : <div className="pxEmpty">Игр не найдено <button className="btn yellow" onClick={reset}>Сбросить фильтры</button></div>}
              <div className="rackBase"><output aria-live="polite">{pages ? currentPage+1 : 0} / {pages}</output></div>
            </section>
          </>
        )}
        {page === "archive" && (
          <section className="airArchive">
            <h2>Записи эфиров</h2>
            <TV stations={broadcasts} current={current?.name} archive blocked={!!tv}/>
            {admin&&<details className="journalToggle"><summary>Журнал эфиров</summary><div className="panel journal">
            <h3><History/> Журнал эфиров</h3>
             {archive.map(({ g, date, minutes,video }, i) => (
              <div className="item" key={i}>
                <strong>{g.name}</strong>
 {video&&<button className="btn" onClick={()=>watch({name:g.name,id:g.id,index:Math.max(0,broadcasts.find(r=>r.game?.id===g.id)!.tapes.findIndex(t=>t.url===video))})}><Play/>Смотреть</button>}
                <span>
                  {date.split("-").reverse().join(".")} ·{" "}
                  {duration({ ...g, hours: "", sessions: [{ date, minutes }] })}
                </span>
              </div>
            ))}
            {!archive.length && <p>Пока нет записей в журнале эфиров.</p>}
            {admin && (
              <button className="btn yellow" onClick={() => open("admin")}>
                Управление играми
              </button>
            )}
            </div></details>}
          </section>
        )}
        {page==="ideas"&&<Ideas {...community} items={ideas} propose={propose}/>}
        {page==="developers"&&<Developers {...community} items={state.developers}/>}
        {page === "social" && (
          <section className="panel">
            <h2>
              <MessagesSquare />
              Обо мне
            </h2>
            <img className="profile" src="/avatar.webp" alt="Аватар TOB_BEE" />
            <h3>TOB_BEE · {d.live ? "В эфире" : "Офлайн"}</h3>
            <p>{d.bio}</p>
            {socials}
            {!d.channel && !d.telegram && !(d.youtube||channel) && (
              <p>Ссылки на каналы появятся здесь.</p>
            )}
            {admin && (
              <button className="btn lavender" onClick={() => open("profile")}>
                Настроить ссылки
              </button>
            )}
            <a className="item" href="#archive">
              История эфиров <Radio />
            </a>
          </section>
        )}
        {page === "vote" && (
          <section className="panel">
            <h2>
              <ChartNoAxesColumn />
              Голосования
            </h2>
{ballot}
          </section>
        )}
{!catalog&&page!=="archive"&&<footer className="beeFooter">
 <button className="btn" onClick={()=>window.scrollTo({top:0,behavior:motion?'smooth':'instant'})}>Наверх <ArrowUp/></button>
 </footer>}
 </main>
 {tv&&<TV stations={broadcasts} start={tv} current={current?.name} close={()=>watch(null)}/>}
       {view && (
        <Viewer
          g={view}
          play={recorded.some(r=>r.game?.id===view.id)?()=>{setView(null);watch({name:view.name,id:view.id,index:0})}:undefined}
          motion={motion}
          admin={admin}
          done={() => setView(null)}
          modify={() => {
            setView(null);
            startEdit(view);
          }}
          feature={
            current?.id !== view.id
              ? () => {
                  setView(null);
                  save({
                    ...d,
                    games: [
                      { ...view, status: 0 },
                      ...d.games.filter((g) => g.id !== view.id),
                    ],
                  });
                }
              : undefined
          }
        />
      )}
      <dialog
        ref={dialog}
        onCancel={() => open()}
        onClick={(e) => {
          if (e.target === dialog.current) open();
        }}
      >
        <div className="inside" data-section={modal} key={modal}>
          <button className="close" aria-label="Закрыть" onClick={() => open()}>
            <X />
          </button>
          {modal === "suggest" && (
            <>
              <h2>Предложить игру</h2>
              {signed?<Pitch busy={busy} request={request} dev={false}/>:login}
            </>
          )}
          {modal === "about" && (
            <>
              <h2>Обо мне</h2>
              <h3>TOB_BEE</h3>
              <p>{d.bio}</p>
              {socials}
            </>
          )}
          {modal === "user" && (
            <>
              <h2>Профиль</h2>{viewer&&<div className="twitchIdentity">{viewer.avatar&&<img className="twitchAvatar" src={viewer.avatar} alt=""/>}<strong>{viewer.display}</strong><small>@{viewer.login}</small></div>}
              <p>
                {mine >= 0
                  ? "Ваш выбор — " + p.options[mine]
                  : "Вы ещё не голосовали в текущем опросе."}
              </p>
              <form method="post" action="/api/auth/twitch/logout" target="_top"><button className="btn" type="submit">Выйти</button></form>
            </>
          )}
          {admin && modal === "admin" && (
            <>
              <h2>Кабинет</h2>{viewer&&<div className="twitchIdentity">{viewer.avatar&&<img className="twitchAvatar" src={viewer.avatar} alt=""/>}<strong>{viewer.display}</strong><small>Владелец</small></div>}<form method="post" action="/api/auth/twitch/logout" target="_top"><button className="btn" type="submit">Выйти из Twitch</button></form>
              <button className="btn full" onClick={() => open("profile")}>
                <Settings2 />
                Профиль и эфир
              </button>
              <a href="#developers" className="btn full" onClick={()=>open()}>Заявки разработчиков · {state.developers.length}</a>
              <a href="#ideas" className="btn full" onClick={() => open()}>
                Предложения · На проверке{" "}
                {ideas.filter((i) => !i.visible).length}
              </a>
              <h3>BEE TV</h3>
              <p>{!ownChannel(d.youtube)?"Подключён другой канал. Доступны записи из карточек.":feed.status==="ok"?"YouTube · Последняя проверка "+new Date(feed.updated).toLocaleString("ru-RU"):feed.status==="manual"?"Для автообновления добавь YOUTUBE_API_KEY в .env на сервере.":feed.status==="loading"?"Проверяем канал…":"YouTube временно недоступен. Сохранённая подборка доступна."}</p>
              <a className="btn full" href="#archive" onClick={()=>open()}><Tv/>Видеотека · {tapeTotal}</a>
              <h3>Голосование</h3>
              <p>
                {p.question} · Голосов — {total}
              </p>
              <div className="row">
                <button
                  disabled={busy}
                  className="btn"
                  onClick={() => save({ ...d, poll: { ...p, open: !p.open } })}
                >
                  {p.open ? "Завершить" : "Возобновить"}
                </button>
                <button className="btn" onClick={() => open("poll")}>
                  Новый опрос
                </button>
              </div>
              <h3>Игры</h3>
              <button
                className="btn yellow full"
                onClick={() => startEdit(blank)}
              >
                <Plus />
                Добавить игру
              </button>
              {d.games.map((g) => (
                <button
                  key={g.id}
                  className="item"
                  onClick={() => startEdit(g)}
                >
                  {g.name}
                  <SquarePen size={17} />
                </button>
              ))}
            </>
          )}
          {admin && ["edit", "poll", "profile"].includes(modal) && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = Object.fromEntries(
                  new FormData(e.currentTarget),
                ) as Record<string, string>;
                if (modal === "profile") save({ ...d, ...f, live: !!f.live });
                if (modal === "poll") {
                  const options = f.options
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean);
                  if (
                    options.length < 2 ||
                    options.length > 8 ||
                    new Set(options).size !== options.length
                  )
                    return error("Введите от 2 до 8 разных вариантов");
                  save({
                    ...d,
                    poll: {
                      id: "new",
                      question: f.question,
                      options,
                      open: true,
                    },
                  });
                }
                if (modal === "edit") {
                  const shots = f.pictures
                    .split(/\r?\n/)
                    .map((x) => x.trim())
                    .filter(Boolean);
                  if (
                    shots.length > 6 ||
                    shots.some(
                      (x) =>
                        !/^https:\/\//.test(x) &&
                        !/^\/art\/[0-5]-[1-3]\.jpg$/.test(x),
                    )
                  )
                    return error(
                      "До шести ссылок HTTPS, каждая с новой строки.",
                    );
                  if (sessions.some((s) => !s.date || s.minutes < 1))
                    return error("Заполните дату и длительность эфира.");
                  if (Number(f.hours) < 0 || !Number.isFinite(Number(f.hours)))
                    return error("Проверьте время.");
                  delete f.pictures;

                  const g = {
                    ...game,
                    sessions,
                    shots,
                    ...f,chat:f.chat==="on",hideChannel:f.hideChannel==="on",
                    cover:
                      f.cover || (game.cover.startsWith("/") ? game.cover : ""),
                    status: Number(f.status),
                    id: game.id || crypto.randomUUID(),
                  };
                  save({
                    ...d,
                    games: game.id
                      ? d.games.map((a) => (a.id === g.id ? g : a))
                      : [g, ...d.games],
                  });
                }
              }}
            >
              {modal === "profile" ? (
                <>
                  <h2>Профиль и эфир</h2>
                  <label>
                    О себе
                    <textarea
                      name="bio"
                      required
                      maxLength={500}
                      defaultValue={d.bio}
                    />
                  </label>
                  {field(
                    "Объявление на главной",
                    "announcement",
                    d.announcement,
                  )}
                  {field("Ссылка на стрим", "channel", d.channel, false, "url")}
                  {field("Telegram", "telegram", d.telegram, false, "url")}
                  {field("YouTube", "youtube", d.youtube||channel, false, "url")}
                  <label>
                    <input
                      type="checkbox"
                      name="live"
                      defaultChecked={d.live}
                    />{" "}
                    В эфире
                  </label>
                </>
              ) : modal === "poll" ? (
                <>
                  <h2>Новый опрос</h2>
                  <p>
                    Этот опрос заменит текущий. Голоса начнут считаться заново.
                  </p>
                  {field("Вопрос", "question", "", true)}
                  <label>
                    Варианты ответа, по одному в строке
                    <textarea
                      required
                      name="options"
                      placeholder={"Первая игра\nВторая игра"}
                    />
                  </label>
                </>
              ) : (
                <>
                  <h2>{game.id ? "Изменить игру" : "Добавить игру"}</h2>
                  <GameLookup game={game} />
                  <label>
                    Статус
                    <div className="select">
                      <select name="status" defaultValue={game.status}>
                        {states.map((s, i) => (
                          <option value={i} key={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <ChevronDown />
                    </div>
                  </label>
                  {field("Жанр", "genre", game.genre)}
                  <div className="pairs">
                    {field("Год выпуска", "year", game.year, false, "number")}
                    {field(
                      "Год стрима",
                      "streamYear",
                      game.streamYear,
                      false,
                      "number",
                    )}
                    {field("Формат", "mode", game.mode)}
                    {field(
                      "Оценка из 10",
                      "score",
                      game.score,
                      false,
                      "number",
                    )}
                  </div>
                  <label>
                    Описание игры
                    <textarea
                      name="description"
                      maxLength={2000}
                      defaultValue={game.description}
                    />
                  </label>
                  <label className="flag"><input type="checkbox" name="chat" defaultChecked={game.chat}/>Игру выбрал чат</label>
 <label className="flag"><input type="checkbox" name="hideChannel" defaultChecked={game.hideChannel}/>Показывать только указанные вручную записи</label>
 <h3>Журнал эфиров</h3>
                  {field(
                    "Часы до начала журнала",
                    "hours",
                    game.hours,
                    false,
                    "number",
                  )}
                  <small>
                    Это время прибавляется один раз. Не дублируй его в журнале.
                  </small>
                  {sessions.map((s, i) => (
                    <div className="logEntry" key={i}><div className="session">
                      <label>
                        Дата
                        <input
                          type="date"
                          required
                          value={s.date}
                          onChange={(e) =>
                            log(
                              sessions.map((v, n) =>
                                n === i ? { ...v, date: e.target.value } : v,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Минуты
                        <input
                          type="number"
                          min={1}
                          max={1440}
                          required
                          value={s.minutes || ""}
                          onChange={(e) =>
                            log(
                              sessions.map((v, n) =>
                                n === i
                                  ? { ...v, minutes: +e.target.value }
                                  : v,
                              ),
                            )
                          }
                        />
                      </label>
                      <button
                        aria-label="Удалить эфир"
                        type="button"
                        onClick={() => log(sessions.filter((_, n) => n !== i))}
                      >
                        <X />
                      </button>
                    </div><label>Запись этого эфира<input type="url" placeholder="https://youtu.be/…" value={s.video||""} onChange={e=>log(sessions.map((v,n)=>n===i?{...v,video:e.target.value}:v))}/></label></div>
                  ))}
                  <button
                    className="btn full"
                    type="button"
                    onClick={() => log([...sessions, { date: "", minutes: 0 }])}
                  >
                    <Plus />
                    Добавить эфир
                  </button>
                  <label>
                    Скриншоты · до 6 ссылок, по одной в строке
                    <textarea
                      name="pictures"
                      placeholder="https://…"
                      defaultValue={game.shots?.join("\n")}
                    />
                  </label>
                  {field(
                    "Обложка — ссылка на изображение",
                    "cover",
                    game.cover.startsWith("/") ? "" : game.cover,
                    false,
                    "url",
                  )}
                  {game.cover.startsWith("/") && (
                    <small>
                      Оставьте поле пустым, чтобы сохранить обложку.
                    </small>
                  )}
                  {field("Запись или плейлист YouTube", "video", game.video, false, "url")}
                  <label>
                    Мой комментарий
                    <textarea
                      name="note"
                      maxLength={2000}
                      defaultValue={game.note}
                    />
                  </label>
                </>
              )}
              <div className="row">
                <button className="btn yellow" disabled={busy}>
                  {modal === "poll" ? "Запустить" : "Сохранить"}
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => open("admin")}
                >
                  Назад
                </button>
                {modal === "edit" && game.id && (
                  <button
                    className="danger"
                    type="button"
                    onClick={() => {
                      if (confirm("Удалить " + game.name + "?"))
                        save({
                          ...d,
                          games: d.games.filter((g) => g.id !== game.id),
                        });
                    }}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </form>
          )}
          {err && <p role="alert">{err}</p>}
        </div>
      </dialog>
    </div>
  );
}
