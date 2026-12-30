import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { A, allergyLine, Btn, BtnLink, carryPlate, Dots, Spice, Star, Stepper, Title, Tower, useAdd } from "../components/ui";
import { ADDONS, dish, MENU, PLATE, plateOf, tsh } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { calm, loadGsap } from "../lib/motion";
import { unitPrice } from "../lib/shop";
import { useAdmin, useCart } from "../store";
import Lost from "./Lost";
import { usePage } from "./page";

/** Drag to spin the plate. It keeps a little of your push. */
function SpinPlate({ id, alt }: { id: string; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const el = ref.current!;
    let turn = 0, speed = calm() ? 0 : 2.4, last = 0, held = false, at = 0;
    const angle = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
    };
    const down = (e: PointerEvent) => {
      held = true;
      last = angle(e);
      at = e.timeStamp;
      speed = 0;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      const a = angle(e);
      let d = a - last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      turn += d;
      speed = Math.max(-540, Math.min(540, (d / Math.max(8, e.timeStamp - at)) * 1000));
      last = a;
      at = e.timeStamp;
    };
    const up = () => (held = false);
    const tick = (_: number, ms: number) => {
      const dt = Math.min(0.05, ms / 1000);
      if (!held) {
        turn += speed * dt;
        const rest = calm() ? 0 : 2.4 * Math.sign(speed || 1);
        speed += (rest - speed) * (1 - Math.exp(-dt * 1.4));
      }
      el.style.rotate = `${turn.toFixed(2)}deg`;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    let dead = false;
    let g: Awaited<ReturnType<typeof loadGsap>> | null = null;
    void loadGsap().then((gsap) => {
      if (dead) return;
      g = gsap;
      gsap.ticker.add(tick);
    });
    return () => {
      dead = true;
      g?.ticker.remove(tick);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [id]);
  const d = dish(id); return <img ref={ref} src={d ? plateOf(d) : PLATE.pilau} alt={alt} className="spin" width={820} height={820} draggable={false} data-plate />;
}

function Detail({ id }: { id: string }) {
  const d = dish(id)!;
  const { t, lang } = useCopy();
  usePage(`${d.name[lang]}, ${tsh(d.price)} | BongoFoodie`, true);
  const go = useNavigate(), add = useAdd();
  const [params] = useSearchParams();
  const editing = useCart((s) => s.lines.find((l) => l.key === params.get("badilisha") && l.id === id));
  const replace = useCart((s) => s.replace);
  const [qty, setQty] = useState(editing?.qty ?? 1);
  const [extras, setExtras] = useState<string[]>(editing?.addons ?? []);
  const [note, setNote] = useState(editing?.note ?? "");
  const total = unitPrice({ id, addons: extras }) * qty;
  const next = MENU.length > 1 ? MENU[(MENU.indexOf(d) + 1) % MENU.length] : undefined;
  const pairs = d.pairs.flatMap((p) => { const x = dish(p); return x ? [x] : []; });

  const submit = () => {
    const line = { id, qty, addons: extras, note };
    if (editing) {
      replace(editing.key, line);
      go("/kikapu", { viewTransition: true });
    } else add(d, document.querySelector("[data-plate]"), line);
  };
  return (
    <article className="dish" style={{ "--sky": d.sky } as CSSProperties}>
      <div className="dish-top">
        <div className="dish-plate"><SpinPlate id={id} alt={d.name[lang]} /></div>
        <div className="dish-main">
          <Title as="h1" text={d.name[lang]} instant />
          <Star id={id} />
          <p className="dish-desc">{d.desc[lang]}</p>
          <ul className="facts">
            <li><b className="dsp">{d.minutes}</b><span>{lang === "sw" ? "dakika" : "min"} {t.dish.minutesLong}</span></li>
            <li><b className="dsp">{d.kcal}</b><span>{t.dish.kcal}</span></li>
            <li><b className="dsp">{d.protein}</b><span>{t.dish.protein}</span></li>
            <li><Spice level={d.spice} /><span>{t.dish.spices[d.spice]}</span></li>
          </ul>

          <form className="order-box" onSubmit={(e) => { e.preventDefault(); submit(); }}>
            {d.addons.length > 0 && (
              <fieldset>
                <legend>{t.dish.extras}</legend>
                {d.addons.map((a) => (
                  <label key={a} className="extra">
                    <input type="checkbox" checked={extras.includes(a)} onChange={() => setExtras((x) => (x.includes(a) ? x.filter((y) => y !== a) : [...x, a]))} />
                    <i aria-hidden="true" />
                    <span>{ADDONS[a].name[lang]}</span>
                    <b>{tsh(ADDONS[a].price)}</b>
                  </label>
                ))}
              </fieldset>
            )}
            <label className="note" htmlFor="note">{t.dish.note}
              <input id="note" type="text" maxLength={140} value={note} placeholder={t.dish.noteHint} onChange={(e) => setNote(e.target.value)} />
            </label>
            <div className="buy">
              <Stepper value={qty} onChange={setQty} label={t.dish.qty} />
              <Btn type="submit" className="buy-btn"><span>{editing ? t.dish.save : t.dish.add}</span><b>{tsh(total)}</b></Btn>
              <Star id={id} />
            </div>
          </form>
        </div>
      </div>

      <div className="dish-info">
        <section>
          <h2>{t.dish.inside}</h2>
          <p className="dsp dish-in"><Dots text={d.ingredients[lang].join(", ")} /></p>
          <p className="allergy">{allergyLine(d, lang, t)}</p>
        </section>
        <aside><h2>{t.dish.fact}</h2><p>{d.fact[lang]}</p></aside>
      </div>

      <section className="pairs">
        <Title text={t.dish.pairs} />
        <ul className="skyline skyline-short">{pairs.map((p) => <li key={p.id}><Tower d={p} short /></li>)}</ul>
      </section>

      {next && (
        <A to={`/menyu/${next.id}`} className="next" style={{ "--sky": next.sky } as CSSProperties} onClick={carryPlate}>
          <span>{t.dish.next}</span>
          <strong className="dsp"><Dots text={next.name[lang]} /></strong>
          <img src={plateOf(next)} alt="" loading="lazy" />
        </A>
      )}
    </article>
  );
}

export default function DishPage() {
  const { id = "" } = useParams();
  const { t } = useCopy();
  useAdmin((s) => s.menuRev);
  if (!dish(id)) return <Lost text={t.dish.missing}><BtnLink to="/menyu">{t.names.all}</BtnLink></Lost>;
  return <Detail key={id} id={id} />;
}
