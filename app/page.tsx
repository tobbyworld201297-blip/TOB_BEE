"use client";
import "./collection-controls.css";
import {Sky} from "./sky"
import {Ideas,Developers,Pitch,blank,type Submission,type Idea} from "./community"
import {TV,Tune} from "./tv"
import {channel,stations,ownChannel,type Broadcast} from "./recordings"
import {ArrowUp, Trophy, Tv, Play} from "lucide-react"
import { GameLookup } from "./game-lookup";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Dices,
  Layers,
  MessagesSquare,

  Sparkles,
  Gamepad2,
  ChartNoAxesColumn,
  UserRound,
  Search,
  X,
  Plus,
  Check,
  Settings2,
  Radio,
  Menu,
  ChevronDown,
  SquarePen,
} from "lucide-react";
import { Viewer, Slot, duration } from "./cartridge";
import { SlidersHorizontal, History } from "lucide-react";
import { initial, states, Hub } from "./data";
type Game = Hub["games"][number];
// The location does not change during this document's lifetime. Keep the
// server snapshot deterministic without scheduling a synchronous effect.
const subscribeLocation = () => () => {};
const localStressPreview = () =>
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
const noStressPreview = () => false;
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
    [limit, more] = useState(12),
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
  const [stressEnabled, setStress] = useState(true);
  const stress = useSyncExternalStore(subscribeLocation, localStressPreview, noStressPreview) && stressEnabled;
  const previewGames = stress && games.length ? Array.from({length:Math.max(0,48-games.length)},(_,i)=>({...games[i%games.length],id:"preview-"+i,name:games[i%games.length].name+" · тест "+(i+1)})) : [];
  const visibleGames = [...games,...previewGames];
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
    more(Math.max(limit, index + 1));
    pick(games[index].id);
  }
  function reset() {setShelf(0);
    select(-1);
    search("");
    setGenre("");
    setYear("");
    more(12);
  }
  function cards(arr: Game[]) {
    return (
      <div
        className={
          arr.length === 4 ||
          arr.length === 7 ||
          arr.length === 8 ||
          arr.length >= 10
            ? "collection dense"
            : "collection"
        }
      >
        {arr.map((g) => (
          <Slot key={g.id} g={g} moving={motion} onPick={() => {if(!g.id.startsWith("preview-"))setView(g)}} />
        ))}
      </div>
    );
  }
  const mark = <span className="mark" aria-hidden="true"><img src="/logo.webp" alt=""/></span>;
  const brand = (
    <a href="#catalog" className="brand" onClick={() => toggle(false)}>
      {mark}
      TOB_BEE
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
  const links = [
    ["catalog", "Коллекция", <Gamepad2 key="catalog" />],

    ["archive", "Эфиры", <Radio key="archive" />],
    ["ideas","Предложения",<MessagesSquare key="ideas"/>],
    ["vote","Опрос",<ChartNoAxesColumn key="vote"/>],
    ["developers","Разработчикам",<Layers key="developers"/>],
    ["social", "Обо мне", <UserRound key="social" />],
  ] as const;
  const navigation = (
          <nav aria-label="Разделы сайта" className={menu ? "visible" : ""}>
            {links.map(([id, name, icon]) => (
              <a
                key={id}
                aria-current={page === id ? "page" : undefined}
                href={"#" + id}
                className={
                  page === id ? "on" : ""
                }
                onClick={() => {
                  toggle(false);
                  if(catalog) document.getElementById("collectionMenu")?.hidePopover();
                  if (id === page)
                    window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                {icon}
                {name}
              </a>
            ))}
          </nav>
  );
  const account = (
    <>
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
              <Sparkles />
            </button>
            {admin ? (
              <button className="btn cabinet" aria-label="Кабинет" onClick={() => open("admin")}>
                <UserRound />
                Кабинет
              </button>
            ) : signed ? (
              <button className="btn cabinet" aria-label="Профиль" onClick={() => open("user")}>
                {viewer?.avatar?<img className="twitchAvatar" src={viewer.avatar} alt=""/>:<UserRound />}
                <span>{viewer?.display||"Профиль"}</span>
              </button>
            ) : (
              <a
                className="btn cabinet twitchLogin" aria-label="Войти через Twitch"
                title={authReady?"Войти через Twitch":"Вход через Twitch настраивается"}
                target="_top"
                href={"/api/auth/twitch?return_to=/%23"+encodeURIComponent(page)}
              >
                <UserRound />
                Twitch
              </a>
            )}
    </>
  );
  const shelves = [
    ["Все игры", Layers], ["Сейчас играю", Gamepad2], ["Золотая полка", Trophy],
    ["Выбор чата", MessagesSquare], ["С записями", Tv],
  ] as const;
  const archive = d.games
    .flatMap((g) => (g.sessions || []).map((s) => ({ ...s, g })))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className={motion ? "moving" : "quiet"}>
      <Sky motion={motion}/>
      {!catalog && <header>
        <div className="wrap bar">
          {brand}
          {navigation}
          <div className="row">
            {account}
            <button
              aria-label="Меню"
              className="mobile"
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>}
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
            <section className="library" aria-labelledby="collectionTitle">
              <div className="collectionTools">
                <div className="collectionTitle">
                  {mark}
                  <h1 id="collectionTitle">Коллекция игр</h1>
                  <span className="gameCount">{d.games.length}</span>
                </div>
                <div className="collectionAccount">
                  {account}
                  <button className="toolKey menuKey" popoverTarget="collectionMenu" aria-label="Меню">
                    <Menu/><span>Меню</span>
                  </button>
                  <div id="collectionMenu" popover="auto">{navigation}</div>
                </div>
                <div className="filters catalogSearch">
                  <label>
                    <Search />
                    <input
                      placeholder="Найти игру..."
                      aria-label="Поиск игр"
                      value={q}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <label>
                    <select
                      aria-label="Статус"
                      value={filter}
                      onChange={(e) => select(+e.target.value)}
                    >
                      <option value="-1">Все статусы</option>
                      {states.map((s, i) => (
                        <option key={i} value={i}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <button className="toolKey filterKey" title="Больше фильтров" aria-label="Больше фильтров"
                    aria-expanded={extra} aria-controls="extraFilters" data-filtered={!!(genre || year)}
                    onClick={() => advanced(!extra)}>
                    <SlidersHorizontal/><span>Фильтры</span>
                  </button>
                </div>
                <div className="shelfKeys" role="group" aria-label="Полки коллекции">
                  {shelves.map(([label,Icon],i)=>(
                    <button className="toolKey" key={label} aria-pressed={i===shelf}
                      onClick={()=>{setShelf(i);more(12)}}>
                      <Icon/>{label}
                    </button>
                  ))}
                </div>
                <div className="quickPlay">
                  {d.live && d.channel && <a className="toolKey liveKey" href={d.channel} target="_blank" rel="noreferrer" aria-label="Смотреть стрим"><Radio/><span>В эфире</span></a>}
                  <button className="toolKey diceKey" title="Случайная игра" aria-label="Случайная игра"
                    disabled={!games.length} onClick={surprise}>
                    <Dices/><span>Случайная игра</span>
                  </button>
                </div>
              {extra && (
                <div id="extraFilters" className="filters moreFilters">
                  <label>
                    <select
                      aria-label="Жанр"
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                    >
                      <option value="">Все жанры</option>
                      {Array.from(new Set(d.games.map((g) => g.genre)))
                        .filter(Boolean)
                        .map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <label>
                    <select
                      disabled={!years.length}
                      title={
                        years.length
                          ? "Год стрима"
                          : "В карточках ещё не указан год стрима"
                      }
                      aria-label="Год стрима"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                    >
                      <option value="">Год стрима</option>
                      {years.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                </div>
              )}
              </div>
              <div className="libraryScroll" role="region" aria-label="Картриджи" tabIndex={0}>
                {stress && <button className="previewToggle" onClick={()=>setStress(false)}>Тест скролла · {visibleGames.length} ×</button>}
                {(q || filter !== -1 || genre || year) && (
                <button className="btn clear" onClick={reset}>
                  Найдено игр — {games.length} · Сбросить <X />
                </button>
              )}
              {cards(stress ? visibleGames : games.slice(0, limit))}
              {!stress && games.length > limit && (
                <button
                  className="btn yellow extra"
                  onClick={() => more(limit + 12)}
                >
                  Показать ещё
                </button>
              )}
              {!games.length && (
                <aside>{shelf===2?"На золотую полку попадают игры с оценкой 10 из 10.":shelf===3?"Здесь будут игры, которые выбрал чат.":"Игр пока нет. Попробуй другие фильтры."}<button className="btn" onClick={reset}>Все игры</button></aside>
              )}
            </div></section>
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
        <div className="inside" key={modal}>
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
