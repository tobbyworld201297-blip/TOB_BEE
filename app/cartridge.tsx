"use client";
import {
  useLayoutEffect,
  useRef,
  useState,
  ReactNode,
  CSSProperties,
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
import stock from "./api/catalog/stock.json";

// Built-in covers have a local offline copy, plus the original Steam asset ID.
const demoTitles = ["ARC Raiders","Cyberpunk 2077","Elden Ring","Red Dead Redemption 2","Hollow Knight","Stardew Valley"];
function screenshotSource(src:string) {
  const local = /^\/art\/([0-5])-([1-3])\.jpg$/.exec(src);
  const remote = local ? stock.find(item=>item.name===demoTitles[+local[1]])?.shots?.[+local[2]-1] : src;
  if (!remote || !/^https:\/\/([a-z0-9-]+\.)*steamstatic\.com\//i.test(remote)) return src;
  return remote.replace(/(\/ss_[a-f0-9]+)\.600x338(?=\.jpg(?:[?#]|$))/i,"$1.1920x1080");
}

function Screenshot({src,alt}:{src:string;alt:string}) {
  const preferred=screenshotSource(src);
  const [failed,fail]=useState(false);
  return <img src={failed?src:preferred} alt={alt} decoding="async"
    onError={preferred!==src && !failed ? ()=>fail(true) : undefined} />;
}

// Extruded polygon in a 100 × 60 × 14 object space. Its rim follows each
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
function skinFor(g:Game){
  return Number(g.score)===10||g.status===0?"honey":g.status===2?"rose":"iris";
}
function resin(g: Game) {
  return {honey:"#ffbf2e",rose:"#de477f",iris:"#ae5ace"}[skinFor(g)];
}
function shellStyle(g:Game){
  return {"--resin":resin(g)} as CSSProperties;
}
function PixelFace({g,badge,moving=false}:{g:Game;badge?:string;moving?:boolean}) {
  const builtIn=/^\/g([0-5])\.webp$/.exec(g.cover);
  const skin=skinFor(g);
  return (
        <div data-skin={skin} className={"pxShell"+(moving?" tiltable":"")}>
          <div className="pxArt">
            <img src={builtIn?"/art/"+builtIn[1]+"-0.jpg":g.cover||"/logo.webp"} alt="" draggable={false}
              loading="lazy" decoding="async" onError={e=>{if(!e.currentTarget.src.endsWith("/logo.webp"))e.currentTarget.src="/logo.webp"}}/>
          </div>
          <strong>{g.name}</strong>
          <span className="pxStatus">{badge||states[g.status]}</span>
          {(g.chat||Number(g.score)===10)&&<small>{Number(g.score)===10?"★ 10":"ЧАТ"}</small>}
        </div>
  );
}

export function Shell({ g, children, badge }: {badge?:string; g: Game; children?: ReactNode }) {
  return (
    <>
      {rim}
      <div className="face front"><PixelFace g={g} badge={badge}/></div>
      <div className="face back" style={{ clipPath: outline }}>
        {children}
      </div>
    </>
  );
}

// One shared renderer for the flip. The shelf itself needs no GPU canvases.
type Paint = typeof import("./cartridge-body").paintCartridge;
let activePainter: Paint | undefined;
function warmReader() {
  if (!activePainter) import("./cartridge-body").then(m=>{activePainter=m.paintCartridge}).catch(()=>{});
}
export function Slot({g,onPick,moving,badge}:{
  badge?:string;g:Game;onPick:()=>void;moving:boolean;
}) {
  const surface=useRef<HTMLCanvasElement>(null);
  const color=resin(g);
  useLayoutEffect(()=>{
    const target=surface.current!;
    const bay=target.parentElement!;
    let cancelled=false;
    import("./cartridge-body").then(({paintCartridge})=>{
      if(cancelled)return;
      paintCartridge(target,color,12,-5,0,false,true);
      activePainter=paintCartridge;
      bay.dataset.solid="";
    }).catch(()=>{delete bay.dataset.solid});
    return ()=>{cancelled=true;delete bay.dataset.solid};
  },[color]);
  return (
    <button className="slot pixelSlot" aria-label={g.name+" · "+(badge||states[g.status])}
      onFocus={warmReader} onPointerEnter={warmReader} onPointerDown={warmReader} onClick={onPick}>
      <div className="bay" data-bay={g.id} style={{"--poster":"url(/cart-"+skinFor(g)+".webp)"} as CSSProperties}>
        <div className={"model cartPreview"+(moving?" tiltable":"")} style={shellStyle(g)}>
          <div className="face front"><PixelFace g={g} badge={badge}/></div>
        </div>
        <canvas aria-hidden="true" className="cartridgeSurface" width={192} height={154} ref={surface}/>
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
    // Snapshot the displayed pose before resetting the shelf. CSS and
    // WebGL use the same camera, rotation order and screen-space translation.
    const transform = getComputedStyle(old).transform;
    const pose = new DOMMatrix(transform==="none" ? undefined : transform);
    const startX = Math.atan2(pose.m23, pose.m22) * 180 / Math.PI;
    const startY = Math.atan2(pose.m31, pose.m11) * 180 / Math.PI;
    const startLift = -pose.m42 * 100 / Math.max(1, bay.getBoundingClientRect().width);
    const surface = stage.querySelector<HTMLCanvasElement>("canvas")!;
    const color = el.style.getPropertyValue("--resin").trim();
    const paint = activePainter;
    const animate = motion && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let useSolid = !!paint;
    let frame = 0, progress = 0, disposed = false, returning = false;
    old.style.visibility = "hidden";
    slot.dataset.flying = "true";

    dlg.showModal();
    const ease = (v:number) => v*v*(3-2*v);
    function resizeSurface(width:number) {
      if(surface.width===width) return;
      surface.width=width;
      surface.height=Math.round(width*.8);
    }
    function finishFrame() {
      if(!useSolid || !paint || returning || disposed) return;
      const width=Math.min(2160,Math.max(600,Math.ceil(stage.clientWidth*1.2*Math.min(2,window.devicePixelRatio || 1))));
      if(surface.width===width) return;
      resizeSurface(width);
      try { paint(surface,color,0,180,0,false); }
      catch { useSolid=false; delete stage.dataset.solid; }
    }
    const observer=new ResizeObserver(()=>{
      if(progress===1) finishFrame();
    });
    observer.observe(stage);
    function run(back:boolean) {
      resizeSurface(600);
      cancelAnimationFrame(frame);
      const from = bay!.getBoundingClientRect();
      stage.style.transform = "";
      const to = stage.getBoundingClientRect();
      const dx = from.left + from.width/2 - to.left - to.width/2;
      const dy = from.top + from.height/2 - to.top - to.height/2;
      const ratio = from.width / Math.max(1,to.width);
      const start = progress;
      const duration = animate ? (back ? 380*start : 450) : 0;
      const began = performance.now();
      function tick(now:number) {
        if(disposed) return;
        const t = duration ? Math.min(1,Math.max(0,(now-began)/duration)) : 1;
        progress = back ? start*(1-t) : t;
        const fly = ease(progress);
        const turn = ease(Math.max(0,(progress-.09)/.91));
        const hover = (1-fly)*(back ? 1-ease(t) : 1);
        const rx = 22*(1-fly)+(startX-22)*hover;
        const ry = -10*(1-turn)+180*turn+(startY+10)*hover;
        const lift = startLift*hover;
        const scale = ratio+(1-ratio)*fly;
        const stretch = 1 + (from.height/(to.height*ratio)-1)*(1-turn);
        const arc = Math.sin(progress*Math.PI)*Math.min(40,innerHeight*.045);
        stage.style.transform = "translateY(-1.5vh) translate3d("+
          dx*(1-fly)+"px,"+(dy*(1-fly)-arc)+"px,0) scale("+scale+","+(scale*stretch)+")";
        el.style.transform = "perspective(310cqw) translateY("+(-lift)+"cqw) rotateX("+rx+"deg) rotateY("+ry+"deg)";
        if(useSolid && paint){
          try {
            paint(surface,color,rx,ry,lift,false);
            if(!stage.dataset.solid) stage.dataset.solid="true";
          } catch {
            useSolid=false;
            delete stage.dataset.solid;
          }
        }
        if(t<1) frame=requestAnimationFrame(tick);
        else if(back){
          old.style.visibility="";
          delete slot.dataset.flying;
          dlg.close();
          (after.current || done)();
        } else {
          stage.style.transform="";
          finishFrame();
          settle(true);
        }
      }
      tick(began);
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
      observer.disconnect();
      disposed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(frame);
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
      <div className="stage" data-resting={ready || undefined}>
        <canvas className="flightSurface" width={600} height={480} aria-hidden="true" />
        <div ref={mesh} className="model flying" style={shellStyle(g)}>
          <Shell g={g} badge={pitch}>
            <div className="paper" inert={!ready || shot >= 0}>
              <div className="paperTop">
                <div>
                  <h2>{g.name}</h2>
                  <div className="gameEdition">{[g.genre,g.mode].filter(Boolean).join(" · ")}</div>
                </div>
                {pitch ? <b>{pitch}</b> : g.score ? <b><Star fill="currentColor"/>{g.score} / 10</b> : null}
              </div>
              <div className="metrics">
                {[
                  ["Релиз",g.year],
                  ...(!pitch ? [["Статус",states[g.status]],["Время стримов",duration(g)],["Последний стрим",last(g)]] : [])
                ].map(([label,v]) => v && v!=="—" ? (
                  <div key={label}>{label}<strong>{v}</strong></div>
                ) : null)}
              </div>
              {(g.description || (!pitch && g.note)) && <div className="paperCopy">
                {g.description && <p>{g.description}</p>}
                {!pitch && g.note && <div className="note">
                  <img src="/avatar.webp" alt="" />
                  <div><b>TOB_BEE</b><p>{g.note}</p></div>
                </div>}
              </div>}
              {!!pics.length && (
                <div className="gallery">
                  {pics.map((url,i)=>(
                    <button key={url+i} onClick={()=>see(i)} aria-label={"Увеличить скриншот "+(i+1)}>
                      <Screenshot src={url} alt="" />
                    </button>
                  ))}
                </div>
              )}
              <div className="printFooter">
                <span className="printMark">TOB_BEE</span>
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
              </div>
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
          <Screenshot key={pics[shot]} src={pics[shot]} alt={"Скриншот " + (shot + 1)} />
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
