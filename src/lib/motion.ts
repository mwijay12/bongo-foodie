import { useEffect, useRef, useState } from "react";
import type Lenis from "lenis";

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/*
 * GSAP and Lenis are animation heft the first paint does not need: they load
 * after it (the smooth scroll starts on idle, the city asks for the ticker
 * when its scene is built) and every caller shares the one module.
 */
export type Gsap = (typeof import("gsap"))["default"];
let gsapP: Promise<Gsap> | null = null;
export function loadGsap(): Promise<Gsap> {
  return (gsapP ??= import("gsap").then((m) => m.default));
}

/* One clock: GSAP's ticker moves Lenis and the 3D scenes. */
let lenis: Lenis | null = null;
export function startSmoothScroll() {
  if (calm()) return () => {};
  let dead = false;
  let stop = () => {};
  void (async () => {
    const [{ default: LenisCtor }, gsap] = await Promise.all([import("lenis"), loadGsap()]);
    if (dead) return;
    const l = (lenis = new LenisCtor({ lerp: 0.1, smoothWheel: true }));
    const tick = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    stop = () => {
      gsap.ticker.remove(tick);
      l.destroy();
      if (lenis === l) lenis = null;
    };
  })();
  return () => {
    dead = true;
    stop();
  };
}
export function scrollToY(y: number, duration = 1.7) {
  if (lenis) lenis.scrollTo(y, { duration, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  else window.scrollTo(0, y);
}
/** After a page change the browser owns the position; drop any glide that was still running. */
export function settleScroll() {
  lenis?.stop();
  lenis?.start();
  lenis?.resize();
}
export const holdScroll = (on: boolean) => (on ? lenis?.stop() : lenis?.start());

/** Buttons fill from where the pointer enters; page changes open from where it pressed. */
export function trackPointer() {
  const root = document.documentElement;
  const over = (e: PointerEvent) => {
    const b = (e.target as Element).closest?.<HTMLElement>(".btn");
    if (!b || b.contains(e.relatedTarget as Node)) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--bx", `${e.clientX - r.left}px`);
    b.style.setProperty("--by", `${e.clientY - r.top}px`);
  };
  const down = (e: PointerEvent) => {
    root.style.setProperty("--vx", `${e.clientX}px`);
    root.style.setProperty("--vy", `${e.clientY}px`);
  };
  document.addEventListener("pointerover", over);
  document.addEventListener("pointerdown", down);
  return () => {
    document.removeEventListener("pointerover", over);
    document.removeEventListener("pointerdown", down);
  };
}

/** Fires once when the element scrolls into view. */
export function useSeen<T extends Element>(margin = "0px 0px -12% 0px") {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [seen, margin]);
  return [ref, seen] as const;
}

/** The current time, refreshed often enough for clocks and trackers. */
export function useNow(every = 20_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), every);
    const back = () => document.visibilityState === "visible" && setNow(Date.now());
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", back);
    };
  }, [every]);
  return now;
}

/** The plate leaves the page and lands in the basket. */
export function flyToCart(from: Element | null | undefined) {
  const img = from as HTMLImageElement | null;
  const goal = [...document.querySelectorAll<HTMLElement>("[data-cart]")].find((e) => e.offsetParent !== null || e.getClientRects().length);
  if (!img || !goal || calm()) return;
  const a = img.getBoundingClientRect(), b = goal.getBoundingClientRect();
  if (!a.width) return;
  void loadGsap().then((gsap) => {
    const size = Math.min(a.width, 220), c = new Image();
    c.src = img.currentSrc || img.src;
    c.alt = "";
    c.className = "flying";
    Object.assign(c.style, { width: `${size}px`, height: `${size}px`, left: `${a.left + a.width / 2 - size / 2}px`, top: `${a.top + a.height / 2 - size / 2}px` });
    document.body.append(c);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    gsap.timeline({ onComplete: () => c.remove() })
      .to(c, { x: dx, duration: 0.8, ease: "power2.in" }, 0)
      .to(c, { y: dy, duration: 0.8, ease: dy < 0 ? "back.in(1.4)" : "power2.in" }, 0)
      .to(c, { scale: 0.12, rotate: 260, duration: 0.8, ease: "power2.in" }, 0)
      .fromTo(goal, { scale: 1.22 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)", clearProps: "transform" }, 0.78);
  });
}
