"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  ReactNode,
  CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  SquarePen,
  Star,
  Play,
} from "lucide-react";
import { Game, states } from "./data";
import "./cartridge.css";

// Extruded polygon in a 100 × 60 × 12 object space. Its rim follows each
// segment of the notched outline; the seam runs around the whole body.
const points:number[][]=[[2,0],[98,0],[100,2],[100,53],[94,53],[94,59],[93,60],[7,60],[6,59],[6,53],[0,53],[0,2]]
const outline =
  "polygon(" +
  points.map(([x, y]) => x + "% " + (y / 60) * 100 + "%").join(",") +
  ")";
const rim = points.map(([x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length],
    dx = nx - x,
    dy = ny - y;
  const a = Math.atan2(dy, dx);
  const wallLight = Math.round(67 + 13 * Math.cos(a) - 10 * Math.sin(a));
  return (
    <i
      className={"edge edge" + i + (y===60&&ny===60?" contacts":"")}
      key={i}
      style={{
        width: Math.hypot(dx, dy) + 0.12 + "%",
        left: x + "%",
        top: (y / 60) * 100 + "%",
        transform: "translateZ(calc(0px - var(--cart-half-depth))) rotateZ(" + a + "rad) rotateX(90deg)",
        "--wall-light": wallLight + "%",
      } as CSSProperties}
    />
  );
});
export function duration(g: Game) {
  const min =
    Math.round(Number(g.hours || 0) * 60) +
    (g.sessions || []).reduce((a, s) => a + s.minutes, 0);
  return min
    ? [
        Math.floor(min / 60) ? Math.floor(min / 60) + " ч" : "",
        min % 60 ? (min % 60) + " мин" : "",
      ]
        .filter(Boolean)
        .join(" ")
    : "—";
}
export function last(g: Game) {
  return (
    (g.sessions || [])
      .map((s) => s.date)
      .sort()
      .pop()
      ?.split("-")
      .reverse()
      .join(".") || "—"
  );
}
const finishes = [
  "#2fb7b1",
  "#ffb715",
  "#9566db",
  "#ec5344",
  "#5596e5",
  "#80bf57",
  "#ed729d",
  "#f78335",
];
function shellStyle(g: Game) {
  const builtIn = /^\/g([0-5])\.webp$/.exec(g.cover);
  const seed = Array.from(g.id).reduce(
    (n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0,
    0,
  );
  return {
    "--resin": Number(g.score)===10?"#ffbf2e": finishes[builtIn ? Number(builtIn[1]) : seed % finishes.length],
  } as CSSProperties;
}
function CartridgeFront({ g, badge, preview = false }: { g: Game; badge?: string; preview?: boolean }) {
  const cover = g.cover.match(/^\/g([0-5])\.webp$/);
  return (
      <div className={"face front"+(Number(g.score)===10?" gold":"")+(g.chat?" holo":"")} style={{ clipPath: outline }}>
        {(g.chat||Number(g.score)===10)&&<span className="seal">{Number(g.score)===10?"★ 10":""}{g.chat?" ЧАТ":""}</span>}
        
        
        <div className="mouldGrooves" aria-hidden="true"/><div className="mouldStamp" aria-hidden="true">BEE</div><div className="inset">
          <img
            src={
              cover ? "/art/" + cover[1] + "-0.jpg" : g.cover || "/logo.webp"
            }
            alt=""
            draggable={false}
            loading={preview ? "lazy" : undefined}
            decoding="async"
            onError={(e) => (e.currentTarget.src = "/logo.webp")}
          />
        </div>
        <div className="cartLabel">
          <strong
            style={{
              fontSize:
                g.name.length > 42
                  ? "3.05cqw"
                  : g.name.length > 24
                    ? "3.45cqw"
                    : g.name.length > 17
                      ? "3.55cqw"
                      : "4.1cqw",
            }}
          >
            {g.name}
          </strong>
          {!badge&&<span className={"state s" + g.status}>{states[g.status]}</span>}
        </div>
        
      </div>
  );
}

export function Shell({ g, children, badge }: {badge?:string; g: Game; children?: ReactNode }) {
  return (
    <>
      {rim}
      <CartridgeFront g={g} badge={badge} />
      <div className="face back" style={{ clipPath: outline }}>
        {children}
      </div>
    </>
  );
}

// One observer for all collection cards. Promote only visible previews before
// the pointer reaches them, rather than building 3D layers on every hover.
let previewObserver: IntersectionObserver | undefined;
function observePreview(node: HTMLElement) {
  if (typeof IntersectionObserver === "undefined") return () => {};
  previewObserver ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target as HTMLElement;
      if (entry.isIntersecting) el.dataset.warm = "true";
      else delete el.dataset.warm;
    }
  }, { rootMargin: "100px" });
  previewObserver.observe(node);
  return () => previewObserver?.unobserve(node);
}
export function Slot({
  g,
  onPick,
  moving, badge,
}: {
  badge?:string;
  g: Game;
  onPick: () => void;
  moving: boolean;
}) {
  const model = useRef<HTMLDivElement>(null);
  const foil = useRef<HTMLDivElement>(null);
  const input = useRef({ frame: 0, rect: null as DOMRect | null, x: 0, y: 0, lastX: NaN, lastY: NaN });

  useEffect(() => {
    const node = model.current;
    const state = input.current;
    if (!node) return;
    const unobserve = observePreview(node);
    return () => {
      unobserve();
      cancelAnimationFrame(state.frame);
      state.frame = 0;
    };
  }, []);
  useEffect(() => {
    if (moving) return;
    const state = input.current;
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    state.rect = null;
    state.lastX = state.lastY = NaN;
    model.current?.style.removeProperty("transform");
    foil.current?.style.removeProperty("transform");
    foil.current?.style.removeProperty("--foil-shift");
  }, [moving]);

  function point(e: ReactPointerEvent<HTMLButtonElement>, entering = false) {
    if (!moving || e.pointerType === "touch" || e.currentTarget.dataset.flying) return;
    const state = input.current;
    if (entering || !state.rect) {
      state.rect = e.currentTarget.getBoundingClientRect();
      state.lastX = state.lastY = NaN;
    }
    state.x = e.clientX;
    state.y = e.clientY;
    if (state.frame) return;
    state.frame = requestAnimationFrame(() => {
      state.frame = 0;
      const b = state.rect;
      const object = model.current;
      if (!object || !b || !b.width || !b.height) return;
      const x = Math.max(-1, Math.min(1, (state.x - b.left) / b.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (state.y - b.top) / b.height * 2 - 1));
      // Composite the already-painted solid shell, once per display frame.
      const rx = Math.round((20 - y * 8) * 10) / 10;
      const ry = Math.round((x * 15 - 5) * 10) / 10;
      if (rx === state.lastX && ry === state.lastY) return;
      state.lastX = rx;
      state.lastY = ry;
      const pose = "perspective(310cqw) translate3d(0,-1.6cqw,0) rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
      object.style.transform = pose;
      if (foil.current) {
        const shift = Math.round((x * 19 - y * 10) * 2) / 2;
        foil.current.style.transform = pose;
        foil.current.style.setProperty("--foil-shift", shift + "%");
      }
    });
  }
  function release() {
    const state = input.current;
    cancelAnimationFrame(state.frame);
    state.frame = 0;
    state.rect = null;
    state.lastX = state.lastY = NaN;
    model.current?.style.removeProperty("transform");
    foil.current?.style.removeProperty("transform");
    foil.current?.style.removeProperty("--foil-shift");
  }

  return (
    <button
      className="slot"
      aria-label={g.name}
      title={g.name + " · " + (badge||states[g.status])}
      onClick={() => {
        cancelAnimationFrame(input.current.frame);
        input.current.frame = 0;
        onPick();
      }}
      onPointerEnter={(e) => point(e, true)}
      onPointerMove={(e) => point(e)}
      onPointerLeave={release}
      onPointerCancel={release}
    >
      <div className="bay" data-bay={g.id}>
        <div ref={model} className="model cartPreview" style={shellStyle(g)}>
          {rim}
          <CartridgeFront g={g} badge={badge} preview />
          <div className="face back previewBack" style={{ clipPath: outline }} aria-hidden="true"/>
        </div>
        <div className="foilLayer" aria-hidden="true">
          <div ref={foil} className="foilPose">
            <div className="foilPlane foilRear"><span /></div>
            <div className="foilPlane foilMiddle"><span /></div>
            <div className="foilPlane foilFront"><span /></div>
          </div>
        </div>
      </div>
    </button>
  );
}
export function Viewer({
  g,
  admin,
  motion,
  done,
  modify,
  play,feature,pitch,
}: {
  g: Game;
  admin: boolean;
  motion: boolean;
  done: () => void;
  modify: () => void;
  pitch?:string;play?:()=>void;feature?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    mesh = useRef<HTMLDivElement>(null);
  const [expand, read] = useState(false),
    [shot, see] = useState(-1),
    [ready, settle] = useState(false);
  const [closing, land] = useState(false);
  const after = useRef<null | (() => void)>(null);
  const returnFlight = useRef<() => void>(() => {});
  function close(cb?: () => void) {
    if (shot >= 0) {
      see(-1);
      return;
    }
    if (closing) return;
    after.current = cb || null;
    read(false);
    settle(false);
    land(true);
  }
  useLayoutEffect(() => {
    const dlg = dialog.current!,
      el = mesh.current!,
      stage = el.parentElement!;
    const bay = Array.from(
      document.querySelectorAll<HTMLElement>("[data-bay]"),
    ).find((b) => b.dataset.bay === g.id);
    if (!bay) {
      done();
      return;
    }
    const old = bay.firstElementChild as HTMLElement;
    const slot = bay.closest("button")!;
    const pose = new DOMMatrix(getComputedStyle(old).transform);
    const pitch =
      (Math.asin(Math.max(-1, Math.min(1, pose.m23))) * 180) / Math.PI;
    const angle = (Math.atan2(-pose.m13, pose.m11) * 180) / Math.PI;
    old.style.visibility = "hidden";
    slot.dataset.flying = "true";
    old.style.removeProperty("transform");
    const halo = bay.querySelector<HTMLElement>(".foilPose");
    halo?.style.removeProperty("transform");
    halo?.style.removeProperty("--foil-shift");
    slot.removeAttribute("data-pointing");
    dlg.showModal();
    let animation: Animation | undefined,
      disposed = false,
      returning = false;
    const rest = "perspective(310cqw) rotateY(180deg)";
    el.style.transform = rest;
    function finish() {
      if (disposed) return;
      old.style.visibility = "";
      delete slot.dataset.flying;
      dlg.close();
      (after.current || done)();
    }
    function run(back: boolean) {
      const progress = animation?.effect?.getComputedTiming().progress ?? 1;
      const start = back ? Math.max(0, Math.min(1, progress)) : 0;
      const from = bay!.getBoundingClientRect(),
        to = stage.getBoundingClientRect();
      if (back && (!motion || !from.width || start < 0.015)) {
        finish();
        return;
      }
      const dx = from.x + from.width / 2 - to.x - to.width / 2,
        dy = from.y + from.height / 2 - to.y - to.height / 2;
      const ease = (v: number) => v * v * (3 - 2 * v);
      const frames = Array.from({ length: 61 }, (_, i) => {
        const t = i / 60,
          u = back ? start * (1 - t) : t;
        const fly = ease(Math.min(1, u * 1.25)),
          spin = ease(Math.max(0, (u - 0.16) / 0.84));
        const arc = Math.sin(Math.PI * u),
          s = (from.width / to.width) * (1 - fly) + fly,
          k = s * (1 + 0.09 * arc);
        const hover = back
          ? (1 - ease(t)) * (1 - ease(Math.min(1, start * 1.25)))
          : 1 - fly;
        const x = dx * (1 - fly),
          y =
            dy * (1 - fly) +
            pose.m42 * hover -
            arc * Math.min(75, innerHeight * 0.085);
        const rx = 22 * (1 - fly) + 12 * arc + (pitch - 22) * hover,
          ry = 180 * spin - 10 * (1-fly) + (angle+10) * hover;
        return {
          transform:
            "translate3d(" +
            x +
            "px," +
            y +
            "px,0) perspective(" +
            to.width * 3.1 * s +
            "px) scale3d(" +
            k +
            "," +
            k +
            "," +
            k +
            ") rotateZ(" +
            -6 * arc +
            "deg) rotateX(" +
            rx +
            "deg) rotateY(" +
            ry +
            "deg)",
        };
      });
      animation?.cancel();
      animation = el.animate(frames, {
        duration: motion ? (back ? Math.max(90, 320 * start) : 390) : 1,
        fill: "both",
      });
      animation.onfinish = () => {
        if (disposed || back !== returning) return;
        if (back) finish();
        else settle(true);
      };
    }
    run(false);
    const raf = requestAnimationFrame(() => {
      if (!returning) dlg.style.setProperty("--fade", "1");
    });
    returnFlight.current = () => {
      if (returning) return;
      returning = true;
      dlg.style.setProperty("--fade", "0");
      run(true);
    };
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      animation?.cancel();
      old.style.visibility = "";
      delete slot.dataset.flying;
      dlg.close();
    };
  }, []);
  // The expanded mobile label must collapse before measuring the landing point.
  useLayoutEffect(() => {
    if (closing) returnFlight.current();
  }, [closing]);
  const pics = g.shots || [];
  const slide = (n: number) => see((shot + n + pics.length) % pics.length);
  return (
    <dialog
      className={"theater" + (expand ? " reading" : "")}
      aria-label={g.name}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      onKeyDown={(e) => {
        if (shot >= 0) {
          if (e.key === "ArrowRight") slide(1);
          if (e.key === "ArrowLeft") slide(-1);
        }
      }}
    >
      <div className="stage">
        <div ref={mesh} className="model flying" style={shellStyle(g)}>
          <Shell g={g} badge={pitch}>
            <div className="paper" inert={!ready || shot >= 0}>
              <div className="paperTop">
                <h2>{g.name}</h2>
                <b>
                  {pitch||<><Star fill="currentColor" />{g.score ? g.score + " / 10" : "—"}</>}
                </b>
              </div>
              <div className="metrics">
                {(pitch?[["Релиз",g.year],["Жанр",g.genre]]:[
                  ["Релиз", g.year],
                  ["Время стримов", duration(g)],
                  ["Последний стрим", last(g)],
                  ["Статус", states[g.status]],
                ]).map(([label, v]) => (
                  <div key={label}>
                    {label}
                    <strong>{v || "—"}</strong>
                  </div>
                ))}
              </div>
              <div className="paperCopy"><p>{g.description || "Описание пока не добавлено."}</p>
              {!pitch&&<div className="note">
                <img src="/avatar.webp" alt="" />
                <div>
                  <b>TOB_BEE</b>
                  <p>{g.note || "Комментария пока нет."}</p>
                </div>
              </div>}
              </div>{!!pics.length && (
                <div className="gallery">
                  {pics.map((url, i) => (
                    <button
                      key={i}
                      onClick={() => see(i)}
                      aria-label={"Скриншот " + (i + 1)}
                    >
                      <img alt="" src={url} />
                    </button>
                  ))}
                </div>
              )}
              <div className="viewerButtons" hidden={!ready || shot >= 0}>
                {play&&<button className="btn yellow" onClick={()=>close(play)}><Play/>Смотреть на BEE TV</button>}
                {admin && (
                  <button className="btn" onClick={() => close(modify)}>
                    <SquarePen />
                    Изменить
                  </button>
                )}
                {admin && feature && (
                  <button className="btn" onClick={() => close(feature)}>
                    Играю сейчас
                  </button>
                )}
              </div>
              {(g.mode || g.genre) && (
                <div className="tagline">
                  {[g.genre, g.mode].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
          </Shell>
        </div>
      </div>
      <button
        className="btn expand"
        hidden={!ready || shot >= 0}
        onClick={() => read(!expand)}
      >
        {expand ? "К картриджу" : "Развернуть этикетку"}
      </button>
      {shot >= 0 && (
        <div className="lightbox" onClick={() => see(-1)}>
          <button
            aria-label="Предыдущий"
            onClick={(e) => {
              e.stopPropagation();
              slide(-1);
            }}
          >
            <ChevronLeft />
          </button>
          <img src={pics[shot]} alt={"Скриншот " + (shot + 1)} />
          <button
            aria-label="Следующий"
            onClick={(e) => {
              e.stopPropagation();
              slide(1);
            }}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <button className="exit" aria-label="Закрыть" onClick={() => close()}>
        <X />
      </button>
    </dialog>
  );
}
