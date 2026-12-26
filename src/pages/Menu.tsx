import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Btn, Title, Tower } from "../components/ui";
import { ALLERGENS, CATEGORIES, MENU, suits, type Allergen, type Category, type Dish } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { useNow } from "../lib/motion";
import { darTime, phaseOf } from "../lib/time";
import { useAdmin } from "../store";
import { usePage } from "./page";

type Sort = "sasa" | "bei" | "haraka";
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f’']/g, "");

/** Filters live in the address, so a filtered menu can be shared and survives going back. */
export default function MenuPage() {
  const { t, lang } = useCopy();
  usePage(`${t.nav.menu} | BongoFoodie`, true);
  const rev = useAdmin((s) => s.menuRev);
  useNow(60_000);
  const [params, setParams] = useSearchParams();
  const cat = params.get("aina") as Category | null, q = params.get("q") ?? "", sort = (params.get("panga") ?? "sasa") as Sort;
  const avoid = (params.get("bila") ?? "").split(",").filter(Boolean);
  const phase = phaseOf(darTime());
  // The box answers every keystroke; the address catches up when the typing pauses
  const [text, setText] = useState(q), late = useRef(0);

  // Quick changes build on each other, not on whatever the address said at the last render
  const live = useRef(params);
  useEffect(() => void (live.current = params), [params]);
  const go = (n: URLSearchParams) => {
    live.current = n;
    setParams(n, { replace: true, preventScrollReset: true });
  };
  const set = (patch: Record<string, string | null>) => {
    const n = new URLSearchParams(live.current);
    for (const k in patch) {
      if (patch[k]) n.set(k, patch[k]!);
      else n.delete(k);
    }
    go(n);
  };
  const type = (v: string) => {
    setText(v);
    window.clearTimeout(late.current);
    late.current = window.setTimeout(() => {
      late.current = 0;
      set({ q: v.trim() });
    }, 260);
  };
  useEffect(() => {
    if (!late.current) setText((now) => (now.trim() === q ? now : q));
  }, [q]);
  useEffect(() => () => window.clearTimeout(late.current), []);
  const flip = (id: string) => set({ bila: (avoid.includes(id) ? avoid.filter((x) => x !== id) : [...avoid, id]).join(",") });

  const list = useMemo(() => {
    const words = plain(text).split(/\s+/).filter(Boolean);
    const about = (d: Dish) => plain([d.name.sw, d.name.en, d.desc.sw, d.desc.en, ...d.ingredients.sw, ...d.ingredients.en].join(" "));
    return MENU.filter((d) => (!cat || d.cat === cat) && words.every((w) => about(d).includes(w)))
      .filter((d) => !d.allergens.some((a) => avoid.includes(a)) && !(avoid.includes("nyama") && d.meat && d.meat !== "fish") && !(avoid.includes("ukali") && d.spice > 1))
      .sort((a, b) => (sort === "bei" ? a.price - b.price : sort === "haraka" ? a.minutes - b.minutes : (a.drink ? 1 : 0) - (b.drink ? 1 : 0) || suits(b, phase) - suits(a, phase)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat, text, sort, params.get("bila"), phase, rev]);

  const drops: { id: string; name: string }[] = [{ id: "nyama", name: t.menu.meat }, { id: "ukali", name: t.menu.kali }, ...ALLERGENS.map((a) => ({ id: a.id as Allergen, name: a.name[lang] }))];
  return (
    <section className="menu">
      <header className="menu-head">
        <Title as="h1" text={t.menu.title} instant />
        <p>{t.menu.sub}</p>
      </header>

      <div className="filters">
        <div className="cats" role="group" aria-label={t.nav.menu}>
          <button type="button" aria-pressed={!cat} onClick={() => set({ aina: null })}>{t.menu.all}</button>
          {CATEGORIES.map((c) => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => set({ aina: cat === c.id ? null : c.id })}>{c.name[lang]}</button>)}
        </div>
        <div className="tools">
          <label className="search"><span className="sr-only">{t.menu.search}</span><input type="search" value={text} placeholder={t.menu.search} onChange={(e) => type(e.target.value)} /></label>
          <label className="sort"><span>{t.menu.sort}</span>
            <select value={sort} onChange={(e) => set({ panga: e.target.value === "sasa" ? null : e.target.value })}>
              {(["sasa", "bei", "haraka"] as Sort[]).map((s) => <option key={s} value={s}>{t.menu.sorts[s]}</option>)}
            </select>
          </label>
          <fieldset className="drops">
            <legend>{t.menu.avoid}</legend>
            {drops.map((d) => <label key={d.id}><input type="checkbox" checked={avoid.includes(d.id)} onChange={() => flip(d.id)} /><span>{d.name}</span></label>)}
          </fieldset>
        </div>
      </div>

      <p className="count" aria-live="polite">{t.menu.count(list.length)}</p>
      {list.length ? (
        <ul className="skyline">{list.map((d) => <li key={d.id}><Tower d={d} as="h2" /></li>)}</ul>
      ) : (
        <div className="nothing">
          <p className="dsp">{t.menu.none}</p>
          <Btn onClick={() => { setText(""); window.clearTimeout(late.current); late.current = 0; go(new URLSearchParams()); }}>{t.menu.reset}</Btn>
        </div>
      )}
    </section>
  );
}
