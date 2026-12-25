"use client";
import { useEffect, useRef } from "react";
import "./sky.css";

export function Sky({ motion }: { motion: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const layers = Array.from(root.current!.children) as HTMLDivElement[];
    if (!motion) {
      layers.forEach((el) => { el.style.transform = ""; });
      return;
    }
    let raf = 0;
    let pageOffset = window.scrollY;
    let shelfOffset = document.querySelector<HTMLElement>(".libraryScroll")?.scrollTop ?? 0;
    let sizes = layers.map((el) => el.offsetHeight / 2);
    function draw() {
      raf = 0;
      const offset = pageOffset + shelfOffset;
      for (let i = 0; i < layers.length; i++) {
        const shift = sizes[i] ? (offset * [.13, .35, .66][i]) % sizes[i] : 0;
        layers[i].style.transform = "translate3d(0," + (-shift) + "px,0)";
      }
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(draw);
    }
    function scroll(e: Event) {
      const target = e.target;
      if (target === document || target === window) pageOffset = window.scrollY;
      else if (target instanceof HTMLElement && target.classList.contains("libraryScroll")) {
        shelfOffset = target.scrollTop;
      } else return;
      schedule();
    }
    function resize() {
      // Read dimensions only when layout changes, never during pointer movement.
      sizes = layers.map((el) => el.offsetHeight / 2);
      schedule();
    }
    draw();
    window.addEventListener("scroll", scroll, { passive: true, capture: true });
    window.addEventListener("resize", resize, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", resize);
    };
  }, [motion]);

  return (
    <div className="constellation skyOptimized" aria-hidden="true" ref={root}>
      {[0, 1, 2].map((i) => (
        <div key={i}>
          {[0, 1].map((n) => (
            <div key={n}>
              {Array.from({ length: [116, 51, 23][i] }, (_, j) => {
                const seed = (j + 1) * (i + 49);
                return <i key={j} style={{
                  left: ((Math.sin(seed * 73.31) + 1) * 733 % 100) + "%",
                  top: ((Math.cos(seed * 4.15) + 1) * 863 % 100) + "%",
                  color: ["#feaf46", "#ffd582", "#e9acff", "#ffd7a3"][j % 4],
                }}/>;
              })}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
