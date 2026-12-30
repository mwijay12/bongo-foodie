import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import type { JijiScene } from "../city/JijiScene";
import { chapterRest, STORY_END } from "../city/story";
import CityMap, { cityOptions, useCity } from "../components/City";
import { PHASE_COLOR } from "../components/Logo";
import { A, BtnLink, Btn, carryPlate, Dots, Rings, Title, useAdd } from "../components/ui";
import { AREAS, area, DISTRICTS, rideMinutes } from "../data/areas";
import { AFRICAN, anyDish, plateOf, sunDishes, tsh } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { booting, bootLeave, bootStep, type Ring } from "../lib/boot";
import { scrollToY, useNow } from "../lib/motion";
import { clock, CLOSE_HOUR, darTime, isOpen, OPEN_HOUR, PHASES } from "../lib/time";
import { useAdmin, useMe } from "../store";
import { usePage } from "./page";

function Story() {
  const { t, lang } = useCopy();
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), hits = useRef<(HTMLAnchorElement | null)[]>([]);
  const [chapter, setChapter] = useState<number | null>(-1);
  const [ready, setReady] = useState(!booting());
  const rev = useAdmin((s) => s.menuRev);
  const SUN = useMemo(() => sunDishes(), [rev]);
  const add = useAdd();
  useNow(30_000);
  const { host, scene, failed } = useCity<JijiScene>(async (c) =>
    (await import("../city/JijiScene")).JijiScene.create(c, cityOptions(), SUN.map((d) => plateOf(d)), bootStep),
  );

  // The loader hands its four rings to the scene, where they become plates.
  // The reveal no longer waits for the 3D city: fonts gate it (capped), and
  // the city joins the dance whenever its chunk lands, over a page already alive.
  const leftRef = useRef(false);
  const ringsRef = useRef<Ring[] | null>(null);
  const sceneRef = useRef<JijiScene | null>(null);
  const leave = useCallback(async (how: "sky" | "iris") => {
    if (leftRef.current) return;
    leftRef.current = true;
    const rings = await bootLeave(how);
    ringsRef.current = rings;
    setReady(true);
    const s = sceneRef.current;
    if (s) {
      const box = host.current?.getBoundingClientRect();
      s.intro(rings && box ? rings.map((o) => ({ x: o.x - box.left, y: o.y - box.top, r: o.r })) : null);
    }
  }, [host]);

  useEffect(() => {
    let dead = false;
    (async () => {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
      if (dead) return;
      bootStep();
      void leave("iris");
    })();
    return () => { dead = true; };
  }, [leave]);

  useEffect(() => {
    if (failed) void leave("iris");
  }, [failed, leave]);

  useEffect(() => {
    if (!scene) return;
    sceneRef.current = scene;
    if (!leftRef.current) {
      void leave("sky");
      return;
    }
    const rings = ringsRef.current;
    const box = host.current?.getBoundingClientRect();
    scene.intro(rings && box ? rings.map((o) => ({ x: o.x - box.left, y: o.y - box.top, r: o.r })) : null);
  }, [scene, leave, host]);

  useEffect(() => {
    if (!scene) return;
    const box = stage.current!;
    const read = (now: boolean) => {
      const s = Math.max(0, (box.offsetTop + 0) / box.offsetHeight);
      box.style.setProperty("--gone", String(Math.min(1, Math.max(0, (s - 0.04) / 0.26))));
      scene.setProgress(Math.min(STORY_END, s), now);
    };
    const onScroll = () => read(false);
    read(true);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    scene.onChapter = setChapter;
    scene.onDots = (dots) =>
      dots.forEach((d, i) => {
        const a = hits.current[i];
        if (!a) return;
        a.style.width = a.style.height = `${(d.r * 2).toFixed(1)}px`;
        a.style.transform = `translate(${(d.x - d.r).toFixed(1)}px, ${(d.y - d.r).toFixed(1)}px)`;
      });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [scene]);

  const goTo = (i: number) => {
    const box = stage.current!, top = root.current!.getBoundingClientRect().top + window.scrollY;
    const nav = parseFloat(getComputedStyle(box).top) || 0;
    scrollToY(top - nav + chapterRest(i) * box.offsetHeight, 2);
  };
  const now = darTime(), open = isOpen(now);

  return (
    <section ref={root} className={failed ? "story story-flat" : "story"} style={{ "--len": STORY_END + 1 } as CSSProperties}>
      <div
        ref={stage}
        className="stage"
        data-hero={chapter === -1}
        data-ready={ready}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || !scene) return;
          const r = e.currentTarget.getBoundingClientRect();
          scene.point(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
        }}
      >
        <div ref={host} className="sky-host">{failed && <FlatJiji />}</div>
        {!failed && SUN.map((d, i) => (
          <A
            key={d.id}
            ref={(el) => void (hits.current[i] = el)}
            to={`/menyu/${d.id}`}
            className="hit"
            aria-label={`${d.name[lang]}, ${tsh(d.price)}`}
            tabIndex={chapter === -1 ? 0 : -1}
            onPointerEnter={() => scene?.hover(i)}
            onPointerLeave={() => scene?.hover(-1)}
            onFocus={() => scene?.hover(i)}
            onBlur={() => scene?.hover(-1)}
          >
            <span><b>{d.name[lang]}</b>{tsh(d.price)}</span>
          </A>
        ))}

        <div className="hero" inert={chapter !== -1}>
          <h1 className="dsp">
            <span className="sr-only">{t.hero.word}</span>
            <span aria-hidden="true"><Dots text={t.hero.rest} plates={["mishkaki", "chipsi-mayai"]} /></span>
          </h1>
          <div className="sign">
            <p>{t.hero.lead}</p>
            <div className="row">
              <BtnLink to="/menyu" tone="sun">{t.hero.cta}</BtnLink>
              {!failed && <button type="button" className="link" onClick={() => goTo(0)}>{t.hero.day}</button>}
            </div>
            <p className="sign-now" data-open={open}>{open ? t.hero.open(clock(now, lang), clock({ h: CLOSE_HOUR, m: 0 }, lang)) : t.hero.shut(clock(now, lang), clock({ h: OPEN_HOUR, m: 0 }, lang))}</p>
          </div>
        </div>

        {SUN.map((d, i) => (
          <article key={d.id} className="chapter" data-on={failed || chapter === i} data-side={i % 2 ? "right" : "left"} data-phase={PHASES[i]} inert={!failed && chapter !== i}>
            {failed && <img src={plateOf(d)} alt="" />}
            <div>
              <div className="chapter-top">
                <p className="chapter-when">{t.phases[PHASES[i]]}</p>
                <strong className="dsp price">{tsh(d.price)}</strong>
              </div>
              <h2 className="dsp"><Dots text={d.name[lang]} /></h2>
              <p className="chapter-line">{t.day[PHASES[i]]}</p>
              <div className="row">
                <Btn tone="ink" onClick={() => add(d)}>{t.dish.add}</Btn>
                <A to={`/menyu/${d.id}`} className="link">{t.dish.see}</A>
              </div>
            </div>
          </article>
        ))}

        {!failed && (
          <div className="dial" data-on={chapter !== -1}>
            <Rings names={PHASES.map((p) => t.phases[p])} active={chapter ?? -1} onPick={goTo} label={t.hero.dial} colors={PHASES.map((p) => PHASE_COLOR[p])} />
          </div>
        )}
      </div>
    </section>
  );
}

/** The word without WebGL: the same four towers and four plates, drawn once. */
export function FlatJiji() {
  const SUN = sunDishes();
  return (
    <svg className="flat" viewBox="60 0 1290 800" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      {SUN.map((d, i) => {
        const x = 280 + i * 310, base = 800, top = base - [330, 440, 290, 400][i], r = 132;
        return (
          <g key={d.id}>
            <image href={plateOf(d)} x={x - r} y={top - 34 - r * 2} width={r * 2} height={r * 2} />
            <path d={i % 2 ? `M${x - 60} ${top}H${x + 60}V${base}H${x - 60}Z` : `M${x - 60} ${top}H${x + 60}V${base - 174}A174 174 0 0 1 ${x - 114} ${base}H${x - 164}V${base - 120}H${x - 114}A54 54 0 0 0 ${x - 60} ${base - 174}Z`} />
          </g>
        );
      })}
    </svg>
  );
}

function Names() {
  const { t, lang } = useCopy();
  const rev = useAdmin((s) => s.menuRev);
  const list = useMemo(() => AFRICAN.flatMap((id) => { const d = anyDish(id); return d ? [d] : []; }), [rev]);
  return (
    <section className="names">
      <div className="names-head">
        <Title text={t.names.title} />
        <p>{t.names.body}</p>
      </div>
      <ul>
        {list.map((d) => (
          <li key={d.id}>
            <A to={`/menyu/${d.id}`} onClick={carryPlate} style={{ "--sky": d.sky } as CSSProperties}>
              <span className="dsp"><Dots text={d.name[lang]} plates={[d.id]} /></span>
              <span className="names-price">{tsh(d.price)}</span>
            </A>
          </li>
        ))}
      </ul>
      <BtnLink to="/menyu">{t.names.all}</BtnLink>
    </section>
  );
}

export function AreaSelect({ id, value, onChange, bad }: { id: string; value: string; onChange: (id: string) => void; bad?: boolean }) {
  const { t } = useCopy();
  const off = useAdmin((s) => s.disabledAreas);
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={bad || undefined} aria-describedby={bad ? `${id}-err` : undefined}>
      <option value="">{t.map.choose}</option>
      {DISTRICTS.map((d) => (
        <optgroup key={d} label={d}>
          {AREAS.filter((a) => a.district === d && !off.includes(a.id)).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

function Where() {
  const { t } = useCopy();
  const saved = useMe((s) => s.areaId), patch = useMe((s) => s.patch);
  const fee = useAdmin((s) => s.settings.deliveryFee);
  // Until someone picks, the map shows a trip into town
  const a = area(saved), shown = saved || "posta";
  const [wide, setWide] = useState(() => window.innerWidth >= 900);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 900px)"), on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return (
    <section className="where">
      <CityMap areaId={shown} pad={wide ? { left: 0.4, right: 0.04, top: 0.06, bottom: 0.06 } : { bottom: 0.04, top: 0.1 }} />
      <div className="where-panel">
        <Title text={t.map.title} />
        <p>{t.map.body}</p>
        <label htmlFor="mtaa-home">{t.map.pick}</label>
        <AreaSelect id="mtaa-home" value={saved} onChange={(id) => patch({ areaId: id })} />
        <div className="where-out" aria-live="polite">
          {a && (
            <>
              <p className="dsp">{t.map.km(a.km)}</p>
              <p>{t.map.ride(rideMinutes(a.km))}. {t.map.fee(tsh(fee))}.</p>
              <BtnLink to="/menyu" tone="sun">{t.map.order(a.name)}</BtnLink>
            </>
          )}
        </div>
        <p className="fine">{t.map.note}</p>
      </div>
    </section>
  );
}

export default function Home() {
  const { t } = useCopy();
  const go = useNavigate();
  usePage(t.title);
  return (
    <>
      <Story />
      <Names />
      <Where />
      <section className="steps">
        <Title text={t.steps.title} />
        <ol>
          {t.steps.list.map(([h, p], i) => (
            <li key={h} style={{ "--i": i } as CSSProperties}>
              <b className="dsp" aria-hidden="true">{i + 1}</b>
              <h3 className="dsp"><Dots text={h} /></h3>
              <p>{p}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="bongo">
        <img src="https://images.pexels.com/photos/15434535/pexels-photo-15434535.jpeg?auto=compress&cs=tinysrgb&w=1800" alt={t.bongo.alt} loading="lazy" width={1800} height={1350} />
        <div className="bongo-card">
          <Title text={t.bongo.title} />
          <p>{t.bongo.body}</p>
          <A to="/dar" className="link">{t.bongo.link}</A>
        </div>
        <small>{t.bongo.credit}</small>
      </section>
      <section className="ask">
        <Title text={t.ask.title} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
            go(q ? `/mpishi?q=${encodeURIComponent(q)}` : "/mpishi", { viewTransition: true });
          }}
        >
          <label htmlFor="ask-q">{t.ask.body}</label>
          <div className="ask-row">
            <input id="ask-q" name="q" type="text" placeholder={t.ask.hint} autoComplete="off" maxLength={160} />
            <Btn type="submit">{t.ask.send}</Btn>
          </div>
        </form>
      </section>
    </>
  );
}
