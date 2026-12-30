import { useEffect, useMemo, useRef, useState } from "react";
import type { CityBase, CityOptions } from "../city/base";
import { loadDar, U } from "../city/dar";
import type { Pad, RamaniScene } from "../city/RamaniScene";
import { area, KITCHEN, routeOf } from "../data/areas";
import { useCopy } from "../i18n/copy";
import { calm, loadGsap } from "../lib/motion";
import { darTime, phaseOf, type PhaseId } from "../lib/time";

export function hasWebGL() {
  if (new URLSearchParams(window.location.search).has("nowebgl")) return false;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

export const cityOptions = (phase: PhaseId = phaseOf(darTime())): CityOptions => ({
  small: window.innerWidth < 900 || window.matchMedia("(pointer: coarse)").matches,
  reduced: calm(),
  phase,
});

/** Runs a 3D scene inside an element: builds it, sizes it, pauses it offscreen, clears it away. */
export function useCity<S extends CityBase>(create: (canvas: HTMLCanvasElement) => Promise<S>, lazy = false) {
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<S | null>(null);
  const [failed, setFailed] = useState(() => !hasWebGL());
  const make = useRef(create);

  useEffect(() => {
    const el = host.current;
    if (failed || !el) return;
    let dead = false, live: S | null = null, stop = () => {};
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    el.prepend(canvas);

    const start = async () => {
      try {
        const s = await make.current(canvas);
        if (dead) return s.dispose();
        live = s;
        const size = () => s.resize(el.clientWidth, el.clientHeight);
        size();
        let timer = 0;
        const ro = new ResizeObserver(() => {
          window.clearTimeout(timer);
          timer = window.setTimeout(size, 90);
        });
        ro.observe(el);
        const io = new IntersectionObserver(([e]) => (s.running = e.isIntersecting));
        io.observe(el);
        const gsap = await loadGsap();
        if (dead) return s.dispose();
        let last = gsap.ticker.time;
        const tick = (t: number) => {
          s.update(t - last);
          last = t;
        };
        gsap.ticker.add(tick);
        stop = () => {
          gsap.ticker.remove(tick);
          ro.disconnect();
          io.disconnect();
          window.clearTimeout(timer);
        };
        setScene(s);
      } catch (error) {
        console.error("The 3D city could not start; showing the flat one.", error);
        if (!dead) setFailed(true);
      }
    };

    let wake: IntersectionObserver | null = null;
    let idleId = 0;
    let idleOn = true;
    if (lazy) {
      wake = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        wake?.disconnect();
        start();
      }, { rootMargin: "300px" });
      wake.observe(el);
    } else if (typeof window.requestIdleCallback === "function") {
      // The city is decoration over a page that must paint first: build it
      // when the main thread breathes, at the latest a couple of seconds in.
      idleId = window.requestIdleCallback(() => { if (!dead) start(); }, { timeout: 2000 });
    } else {
      idleOn = false;
      idleId = window.setTimeout(() => { if (!dead) start(); }, 300);
    }

    return () => {
      dead = true;
      if (idleOn && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      else window.clearTimeout(idleId);
      wake?.disconnect();
      stop();
      live?.dispose();
      canvas.remove();
      setScene(null);
    };
  }, [failed, lazy]);

  return { host, scene, failed };
}

interface MapProps {
  areaId: string | null | undefined;
  /** Position of the bajaji from 0 to 1. Leave out to loop the trip. */
  ride?: number | null;
  showRide?: boolean;
  pad?: Partial<Pad>;
  className?: string;
}

/** The delivery map. Falls back to a drawn SVG of the same coastline and route. */
export default function CityMap({ areaId, ride = null, showRide = true, pad, className = "" }: MapProps) {
  const { t } = useCopy();
  const { host, scene, failed } = useCity<RamaniScene>(async (c) => (await import("../city/RamaniScene")).RamaniScene.create(c, cityOptions("mchana")), true);
  const kitchen = useRef<HTMLSpanElement>(null), home = useRef<HTMLSpanElement>(null);
  const a = area(areaId);
  const route = useMemo(() => (a ? routeOf(a) : null), [a]);
  const padKey = JSON.stringify(pad ?? {});

  useEffect(() => scene?.setPad(JSON.parse(padKey)), [scene, padKey]);
  useEffect(() => void scene?.setRoute(route), [scene, route]);
  useEffect(() => scene?.setRide(ride, showRide), [scene, ride, showRide]);
  useEffect(() => {
    if (!scene) return;
    scene.onLabels = (l) => {
      const put = (el: HTMLElement | null, p: { x: number; y: number } | null) => {
        if (!el) return;
        el.style.opacity = p ? "1" : "0";
        if (!p) return;
        // Names stay inside the map even when their pin is near the edge
        const half = (el.firstElementChild as HTMLElement).offsetWidth / 2 + 8, w = el.parentElement!.clientWidth;
        el.style.transform = `translate(${Math.max(half, Math.min(w - half, p.x)).toFixed(1)}px, ${Math.max(40, p.y).toFixed(1)}px)`;
      };
      put(kitchen.current, l.kitchen);
      put(home.current, l.home);
    };
  }, [scene]);

  return (
    <div className={`map ${className}`} ref={host} role="img" aria-label={a ? `${t.map.alt}: ${a.name}, ${t.map.km(a.km)}` : t.map.alt}>
      {failed ? <FlatMap route={route} /> : (
        <>
          <span ref={kitchen} className="map-tag" data-ready={!!scene}><b>{t.map.kitchen}</b></span>
          <span ref={home} className="map-tag map-tag-home" data-ready={!!scene}><b>{a?.name}</b></span>
        </>
      )}
      <small className="map-credit">{t.map.credit}</small>
    </div>
  );
}

function FlatMap({ route }: { route: Float32Array | null }) {
  const [coast, setCoast] = useState("");
  useEffect(() => {
    loadDar().then((d) => setCoast(d.rings.map((r) => "M" + Array.from({ length: r.length / 2 }, (_, i) => `${(r[i * 2] / U).toFixed(2)} ${(r[i * 2 + 1] / U).toFixed(2)}`).join("L") + "Z").join("")));
  }, []);
  const pts = route ? Array.from({ length: route.length / 2 }, (_, i) => [route[i * 2], route[i * 2 + 1]] as const) : [];
  const xs = [KITCHEN.x, ...pts.map((p) => p[0])], zs = [KITCHEN.z, ...pts.map((p) => p[1])];
  const x0 = Math.min(...xs), z0 = Math.min(...zs), span = Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0, 9);
  const s = span * 0.012;
  return (
    <svg viewBox={`${x0 - span * 0.25} ${z0 - span * 0.25} ${span * 1.5} ${span * 1.5}`} preserveAspectRatio="xMidYMid slice" className="flat-map" aria-hidden="true">
      <path d={coast} />
      {pts.length > 1 && <polyline points={pts.map((p) => p.join(",")).join(" ")} strokeWidth={s * 1.6} />}
      <circle cx={KITCHEN.x} cy={KITCHEN.z} r={s * 2.4} />
      {pts.length > 1 && <circle className="to" cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={s * 2.4} />}
    </svg>
  );
}
