"use client";
import {TV,Tune} from "./tv"
import {channel,stations} from "./recordings"
import {ArrowUp, Trophy, Tv, Play} from "lucide-react"
import { GameLookup } from "./game-lookup";
import { useEffect, useRef, useState } from "react";
import {
  Heart,
  Dices,
  CalendarDays,
  Layers,
  Clock,
  Star,
  MessagesSquare,
  PiggyBank,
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
import { Viewer, Slot, duration, last } from "./cartridge";
import { SlidersHorizontal, History } from "lucide-react";
import { initial, states, Hub } from "./data";
type Game = Hub["games"][number];
type HubAction =
  | { action: "suggest"; name: string }
  | { action: "like"; id: string }
  | { action: "moderate"; id: string; approve?: boolean }
  | { action: "vote"; id: string; choice: number }
  | { action: "save"; rev: number; data: Hub };
const start = {
  ideas: [] as {
    title: string;
    id: string;
    liked: number;
    visible: number;
    likes: number;
  }[],
  admin: false,
  signed: false,
  data: initial,
  counts: [0, 0, 0],
  mine: -1,
  rev: 0,
};
const blank: Game = {
  name: "",
  id: "",
  cover: "",
  genre: "",
  status: 1,
  note: "",
  video: "",
  hours: "",
};
export default function Home() {
  const [tv,watch]=useState<Tune|null>(null),[shelf,setShelf]=useState(0);
  const [view, setView] = useState<Game | null>(null),
    [extra, advanced] = useState(false);
  const [sessions, log] = useState<NonNullable<Game["sessions"]>>([]);
  const [state, set] = useState(start),
    [modal, show] = useState(""),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [filter, select] = useState(-1),
    [q, search] = useState(""),
    [game, edit] = useState(blank),
    [menu, toggle] = useState(false);
  const { admin, signed, data: d, counts, mine, rev } = state,
    { poll: p } = d,
    total = counts.reduce((a, b) => a + b, 0);
  const dialog = useRef<HTMLDialogElement>(null),
    seq = useRef(0);
  function open(m = "") {
    error("");
    show(m);
    toggle(false);
  }
  async function request(body?: HubAction) {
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
    // This effect intentionally hydrates the initial server-backed page state.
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
  const save = (data: Hub) => request({ action: "save", rev, data });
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
  function startEdit(g: Game) {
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
      setView(null);
      watch(null);go(location.hash.slice(1) || "catalog");
      toggle(false);
      window.scrollTo(0, 0);
    }
    // Apply the current URL fragment once on mount; later changes use hashchange.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    route();
    // Defer this state update so the effect can finish subscribing before React renders.
    queueMicrotask(() => {
      animate(
        localStorage.motion
          ? localStorage.motion === "on"
          : !matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
    });
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);
  const ideas = state.ideas || [];
  const current = d.games.find((g) => g.status === 0);
  const broadcasts=stations(d.games,d.youtube)
  const recorded=broadcasts.filter(x=>x.tapes.length)
  const minutesPlayed=d.games.reduce((a,g)=>a+Math.round(Number(g.hours||0)*60)+(g.sessions||[]).reduce((n,r)=>n+r.minutes,0),0)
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
      // Open the selected game after the corresponding card is present in the DOM.\n      // eslint-disable-next-line react-hooks/set-state-in-effect\n      // The matching card is now in the DOM, so open its detail view.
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
          <Slot key={g.id} g={g} moving={motion} onPick={() => setView(g)} />
        ))}
      </div>
    );
  }
  const brand = (
    <a href="#catalog" className="brand" onClick={() => toggle(false)}>
      <span className="mark">
        <img src="/logo.webp" alt="" />
      </span>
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
      className="btn yellow"
      target="_top"
      href={"/signin-with-chatgpt?return_to=/%23" + encodeURIComponent(page)}
    >
      Войти через ChatGPT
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
                    className="btn yellow"
                    target="_top"
                    href="/signin-with-chatgpt?return_to=/%23vote"
                  >
                    Войти для голосования
                  </a>
                )}
              </div>
            </article>);
  const catalog = !["ideas", "vote", "social", "archive"].includes(page);
  const links = [
    ["catalog", "Коллекция", <Gamepad2 key="catalog-icon" />],
    ["vote", "Выбор чата", <MessagesSquare key="vote-icon" />],
    ["archive", "Эфиры", <Radio key="archive-icon" />],
    ["social", "Обо мне", <UserRound key="social-icon" />],
  ] as const;
  const archive = d.games
    .flatMap((g) => (g.sessions || []).map((s) => ({ ...s, g })))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className={motion ? "moving" : "quiet"}>
      <header>
        <div className="wrap bar">
          {brand}
          <nav className={menu ? "visible" : ""}>
            {links.map(([id, name, icon]) => (
              <a
                key={id}
                href={"#" + id}
                className={
                  page === id || (page === "ideas" && id === "vote") ? "on" : ""
                }
                onClick={() => {
                  toggle(false);
                  if (id === page)
                    window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                {icon}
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
                localStorage.motion = motion ? "off" : "on";
                animate(!motion);
              }}
            >
              <Sparkles />
            </button>
            {admin ? (
              <button className="btn cabinet" onClick={() => open("admin")}>
                <UserRound />
                Кабинет
              </button>
            ) : signed ? (
              <button className="btn cabinet" onClick={() => open("user")}>
                <UserRound />
                Профиль
              </button>
            ) : (
              <a
                className="btn cabinet"
                target="_top"
                href="/signin-with-chatgpt?return_to=/"
              >
                <UserRound />
                Войти
              </a>
            )}
            <button
              aria-label="Меню"
              className="mobile"
              onClick={() => toggle(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" key={page}>
        {d.announcement && (
          <aside>
            <Radio />
            {d.announcement}
          </aside>
        )}
        {err && !modal && <p role="alert">{err}</p>}
        {catalog && (
          <>
            <section className="hero">
              <div className="studio" />
              <div className="intro">
                <div className={"air " + (d.live ? "live" : "")}>
                  <i />
                  {d.live ? "В ЭФИРЕ" : "ОФЛАЙН"}
                </div>
                <h1>
                  TOB<span>_</span>BEE
                </h1>
                <p>{d.bio}</p>
                <div className="row">
                  {d.live && d.channel ? (
                    <a
                      className="btn yellow"
                      href={d.channel}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Radio />
                      Смотреть стрим
                    </a>
                  ) : (
                    propose
                  )}
                  <a className="btn" href="#vote">
                    <ChartNoAxesColumn />
                    Голосование
                  </a>
                </div>
              </div>
            </section>
            <section className="lounge">
 <TV stations={broadcasts} current={current?.name} watch={watch}/>
 <div className="ballot"><div className="boxTop"><strong><MessagesSquare/> Выбор чата</strong><a href="#ideas">Предложения ↗</a></div>{ballot}</div>
 </section>
 <section className="library">
              <div className="heading">
                <h2>
                  Коллекция игр <span>{d.games.length}</span>
                </h2>
                <div className="filters">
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
                  <button
                    className="square"
                    title="Больше фильтров"
                    aria-label="Больше фильтров"
                    aria-pressed={extra}
                    onClick={() => advanced(!extra)}
                  >
                    <SlidersHorizontal />
                  </button>
                  <button
                    className="square"
                    title="Случайная игра"
                    aria-label="Случайная игра"
                    disabled={!games.length}
                    onClick={surprise}
                  >
                    <Dices />
                  </button>
                </div>
              </div>
<div className="shelves">{['Все игры','Сейчас играю','Золотая полка','Выбор чата','С записями'].map((label,i)=><button key={i} aria-pressed={i===shelf} onClick={()=>{reset();setShelf(i)}}>{i===2?<Trophy/>:i===4?<Tv/>:null}{label}</button>)}</div>
              {extra && (
                <div className="filters ext">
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
              {(q || filter !== -1 || genre || year) && (
                <button className="btn clear" onClick={reset}>
                  Найдено игр — {games.length} · Сбросить <X />
                </button>
              )}
              {cards(games.slice(0, limit))}
              {games.length > limit && (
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
            </section>
          </>
        )}
        {page === "archive" && (
          <section className="panel">
            <h2>
              <History />
              Эфиры
            </h2>
<h3>Записи по играм</h3>
 {recorded.map(r=><details key={r.game?.id||r.name}><summary>{r.name} · {r.tapes.length}</summary>{r.tapes.map((t,i)=><button className="item episode" key={i} onClick={()=>watch({name:r.name,index:i})}>{t.title}<Play/></button>)}</details>)}
 <h3>Журнал эфиров</h3>
             {archive.map(({ g, date, minutes,video }, i) => (
              <div className="item" key={i}>
                <strong>{g.name}</strong>
 {video&&<button className="btn" onClick={()=>watch({name:g.name,index:Math.max(0,broadcasts.find(r=>r.game?.id===g.id)!.tapes.findIndex(t=>t.url===video))})}><Play/>Смотреть</button>}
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
          </section>
        )}
        {(page === "ideas" || page === "vote") && (
          <div className="tabs">
            <a
              className={"btn " + (page === "vote" ? "yellow" : "")}
              href="#vote"
            >
              Голосование
            </a>
            <a
              className={"btn " + (page === "ideas" ? "yellow" : "")}
              href="#ideas"
            >
              Предложения
            </a>
          </div>
        )}
        {page === "ideas" && (
          <section className="panel">
            <h2>
              <PiggyBank />
              Предложения чата
            </h2>
            <p>
              Предложи игру для стрима или поддержи чужой выбор. После проверки
              автором заявка появится в общем списке.
            </p>
            {propose}
            {!ideas.length && (
              <p>Пока нет предложений. Какую игру запустим первой?</p>
            )}
            {ideas.map((i) => (
              <div className="idea" key={i.id}>
                <strong>{i.title}</strong>
                <div className="row">
                  {i.visible ? (
                    <button
                      className="btn"
                      aria-label={
                        (i.liked ? "Уже поддержано" : "Поддержать игру") +
                        " · " +
                        i.likes
                      }
                      disabled={busy || !!i.liked}
                      onClick={() =>
                        signed
                          ? request({ action: "like", id: i.id })
                          : open("suggest")
                      }
                    >
                      <Heart fill={i.liked ? "pink" : "transparent"} />
                      {i.likes}
                    </button>
                  ) : (
                    <small>На проверке</small>
                  )}
                  {admin && (
                    <>
                      {!i.visible && (
                        <button
                          className="btn"
                          onClick={() =>
                            request({
                              action: "moderate",
                              id: i.id,
                              approve: true,
                            })
                          }
                        >
                          Одобрить
                        </button>
                      )}
                      <button
                        className="btn"
                        onClick={() => startEdit({ ...blank, name: i.title })}
                      >
                        В каталог
                      </button>
                      <button
                        className="danger"
                        onClick={() => {
                          if (confirm("Убрать предложение?"))
                            request({ action: "moderate", id: i.id });
                        }}
                      >
                        Убрать
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </section>
        )}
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
<footer>
 <div className="totals">
 <span><Gamepad2/><b>{d.games.length}</b> в коллекции</span>
 <span><Trophy/><b>{d.games.filter(g=>g.status===2).length}</b> пройдено</span>
 <a href="#archive"><Tv/><b>{recorded.reduce((n,r)=>n+r.tapes.length,0)}</b> записей</a>
 {minutesPlayed>0&&<span><Clock/><b>{Math.floor(minutesPlayed/60)} ч {minutesPlayed%60} мин</b> в эфире</span>}
 </div>
 <button className="btn" onClick={()=>window.scrollTo({top:0,behavior:motion?'smooth':'instant'})}>Наверх <ArrowUp/></button>
 </footer>
 </main>
 {tv&&<TV stations={broadcasts} start={tv} current={current?.name} watch={watch} close={()=>watch(null)}/>}
       {view && (
        <Viewer
          g={view}
          play={recorded.some(r=>r.game?.id===view.id)?()=>{setView(null);watch({name:view.name,index:0})}:undefined}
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
              {signed ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    request({
                      action: "suggest",
                      name: String(new FormData(e.currentTarget).get("name") ?? ""),
                    });
                  }}
                >
                  {field("Название игры", "name", "", true)}
                  <p>
                    {admin
                      ? "Игра сразу появится в списке предложений."
                      : "Заявка будет отправлена на проверку."}
                  </p>
                  <button disabled={busy} className="btn yellow">
                    Отправить
                  </button>
                </form>
              ) : (
                login
              )}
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
              <h2>Профиль</h2>
              <p>
                {mine >= 0
                  ? "Ваш выбор — " + p.options[mine]
                  : "Вы ещё не голосовали в текущем опросе."}
              </p>
              <a href="/signout-with-chatgpt" target="_top">
                Выйти
              </a>
            </>
          )}
          {admin && modal === "admin" && (
            <>
              <h2>Кабинет</h2>
              <button className="btn full" onClick={() => open("profile")}>
                <Settings2 />
                Профиль и эфир
              </button>
              <a href="#ideas" className="btn full" onClick={() => open()}>
                Предложения · На проверке{" "}
                {ideas.filter((i) => !i.visible).length}
              </a>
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
