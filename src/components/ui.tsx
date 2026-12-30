import { useEffect, useRef, type CSSProperties, type ReactNode, type Ref } from "react";
import { Link, type LinkProps } from "react-router";
import { ADDONS, ALLERGENS, anyDish, plateOf, tsh, type Dish } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { calm, flyToCart, loadGsap, useSeen } from "../lib/motion";
import { useCart, useMe, useToast } from "../store";

/** Internal link. The next page opens as a growing dot from the point you pressed. */
export function A(props: LinkProps & { ref?: Ref<HTMLAnchorElement> }) {
  return <Link viewTransition {...props} />;
}

/** Lets one plate travel from this page to the next. */
export const carryPlate = (e: React.MouseEvent) => {
  document.querySelectorAll<HTMLElement>("[data-carried]").forEach((x) => (x.style.viewTransitionName = ""));
  const img = e.currentTarget.querySelector<HTMLElement>("img");
  if (!img) return;
  img.dataset.carried = "";
  img.style.viewTransitionName = "plate";
};

type Tone = "ink" | "sun" | "white" | "line";
export function BtnLink({ tone = "ink", className = "", ...p }: LinkProps & { tone?: Tone }) {
  return <A {...p} className={`btn btn-${tone} ${className}`} />;
}
export function Btn({ tone = "ink", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button type="button" {...p} className={`btn btn-${tone} ${className}`} />;
}
export function BtnOut({ tone = "ink", className = "", ...p }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { tone?: Tone }) {
  return <a target="_blank" rel="noopener noreferrer" {...p} className={`btn btn-${tone} ${className}`} />;
}

/** Every i and j wears a round dot. Given plates, the dots are food. */
export function Dots({ text, plates, className = "" }: { text: string; plates?: string[]; className?: string }) {
  const pics = plates?.flatMap((id) => {
    const d = anyDish(id);
    return d ? [plateOf(d)] : [];
  });
  let n = 0;
  return (
    <span className={`dots ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.split(" ").map((word, w) => (
          <span key={w}>
            {w > 0 && " "}
            <span className="w">
              <span className="wi">
                {[...word].map((ch, i) =>
                  ch === "i" || ch === "j" ? (
                    <span key={i} className={pics?.length ? "d d-plate" : "d"}>
                      {ch}
                      {pics?.length ? <img src={pics[n++ % pics.length]} alt="" /> : null}
                    </span>
                  ) : (
                    ch
                  ),
                )}
              </span>
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}

/** Display heading. Words rise like towers, then the dots drop on. */
export function Title({ as: Tag = "h2", text, plates, className = "", id, instant = false }: {
  as?: "h1" | "h2" | "h3";
  text: string;
  plates?: string[];
  className?: string;
  id?: string;
  /** Play as soon as it mounts, for page headings */
  instant?: boolean;
}) {
  const [ref, seen] = useSeen<HTMLHeadingElement>();
  useEffect(() => {
    if (calm() || !ref.current || !(seen || instant)) return;
    const el = ref.current;
    let dead = false;
    let revert = () => {};
    void loadGsap().then((gsap) => {
      if (dead) return;
      const ctx = gsap.context(() => {
        gsap.fromTo(".wi", { yPercent: 105 }, { yPercent: 0, duration: 0.95, stagger: 0.07, ease: "power4.out", clearProps: "transform" });
        const dots = el.querySelectorAll(".d");
        if (dots.length) gsap.fromTo(dots, { "--s": 0, "--drop": "-0.9em" }, { "--s": 1, "--drop": "0em", duration: 0.75, stagger: 0.06, delay: 0.35, ease: "bounce.out" });
      }, el);
      revert = () => ctx.revert();
    });
    return () => {
      dead = true;
      revert();
    };
  }, [seen, instant, ref, text]);
  return (
    <Tag ref={ref as Ref<HTMLHeadingElement>} id={id} className={`dsp ${className}`} data-wait={!seen && !instant}>
      <Dots text={text} plates={plates} />
    </Tag>
  );
}

export function Spice({ level }: { level: number }) {
  const { t } = useCopy();
  return (
    <span className="spice" role="img" aria-label={`${t.dish.spice}: ${t.dish.spices[level]}`}>
      {[1, 2, 3].map((i) => <i key={i} data-on={i <= level} />)}
    </span>
  );
}

export function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const { t } = useCopy();
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={t.dish.less} disabled={value <= 1} onClick={() => onChange(value - 1)}><i /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={t.dish.more} disabled={value >= 20} onClick={() => onChange(value + 1)}><i /><i /></button>
    </div>
  );
}

export function Star({ id }: { id: string }) {
  const { t } = useCopy();
  const on = useMe((s) => s.favourites.includes(id)), toggle = useMe((s) => s.toggleFavourite);
  return (
    <button type="button" className="star" aria-pressed={on} aria-label={on ? t.dish.unfav : t.dish.fav} onClick={() => toggle(id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.800 14.800 9l6.700.700-5 4.500 1.400 6.600L12 17.400l-5.900 3.400 1.400-6.600-5-4.500L9.200 9Z" /></svg>
    </button>
  );
}

/** Adds to the basket, flies the plate there and says so. */
export function useAdd() {
  const { t, lang } = useCopy();
  const add = useCart((s) => s.add), show = useToast((s) => s.show);
  return (d: Dish, img?: Element | null, extra?: { qty?: number; addons?: string[]; note?: string }) => {
    add({ id: d.id, qty: extra?.qty ?? 1, addons: extra?.addons ?? [], note: extra?.note ?? "" });
    flyToCart(img);
    show({ text: t.dish.added(d.name[lang]), dishId: d.id });
  };
}

/** A dish as the letter i: the plate is the dot, the tower is its price. */
export function Tower({ d, short = false, as: Name = "h3" }: { d: Dish; short?: boolean; as?: "h2" | "h3" }) {
  const { t, lang } = useCopy();
  const add = useAdd(), img = useRef<HTMLImageElement>(null);
  return (
    <article className="twr" style={{ "--rise": (d.price - 2000) / 14000, "--sky": d.sky } as CSSProperties}>
      <A to={`/menyu/${d.id}`} className="twr-link" onClick={carryPlate}>
        <img ref={img} src={plateOf(d)} alt="" width={820} height={820} />
        <div className="twr-body">
          <Name className="dsp"><Dots text={d.name[lang]} /></Name>
          {!short && <p className="twr-desc">{d.desc[lang]}</p>}
          <p className="twr-meta">{t.dish.minutes(d.minutes)} {d.spice > 0 && <Spice level={d.spice} />}</p>
        </div>
      </A>
      <div className="twr-foot">
        <strong>{tsh(d.price)}</strong>
        <button type="button" className="plus" aria-label={t.dish.quick(d.name[lang])} onClick={() => add(d, img.current)}><i /><i /></button>
      </div>
    </article>
  );
}

export const addonNames = (ids: string[], lang: "sw" | "en") => ids.map((a) => ADDONS[a].name[lang]).join(", ");
export function allergyLine(d: Dish, lang: "sw" | "en", t: ReturnType<typeof useCopy>["t"]) {
  const n = d.allergens.map((a) => ALLERGENS.find((x) => x.id === a)!.name[lang]);
  if (!n.length) return t.dish.safe;
  return t.dish.contains(n.length > 1 ? `${n.slice(0, -1).join(", ")} ${lang === "sw" ? "na" : "and"} ${n.at(-1)}` : n[0]);
}

export function Field({ label, error, hint, children, id }: { label: string; error?: string | null; hint?: string; id: string; children: ReactNode }) {
  return (
    <div className="field" data-bad={!!error}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p className="err" id={`${id}-err`}>{error}</p> : hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}

/** The four o's again, this time counting steps or hours. */
export function Rings({ names, active, onPick, label, colors }: { names: string[]; active: number; onPick?: (i: number) => void; label: string; colors: string[] }) {
  return (
    <ol className="rings" aria-label={label}>
      {names.map((n, i) => (
        <li key={n} data-done={i < active} data-on={i === active} style={{ "--c": colors[i] } as CSSProperties}>
          {onPick ? <button type="button" onClick={() => onPick(i)} aria-current={i === active}><i /><span>{n}</span></button> : <div aria-current={i === active ? "step" : undefined}><i /><span>{n}</span></div>}
        </li>
      ))}
    </ol>
  );
}
