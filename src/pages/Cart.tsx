import { useState } from "react";
import { A, addonNames, Btn, BtnLink, Dots, Stepper, Title, Tower } from "../components/ui";
import { dish, MENU, plateOf, suits, tsh } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { PROMO, promoState, totals, unitPrice } from "../lib/shop";
import { darTime, phaseOf } from "../lib/time";
import { useAdmin, useCart, useToast } from "../store";
import { usePage } from "./page";

export function Sums({ lines, promo }: { lines: ReturnType<typeof useCart.getState>["lines"]; promo: string }) {
  const { t } = useCopy();
  const s = totals(lines, promo);
  return (
    <dl className="sums">
      <div><dt>{t.cart.food}</dt><dd>{tsh(s.subtotal)}</dd></div>
      <div><dt>{t.cart.delivery}</dt><dd>{tsh(s.delivery)}</dd></div>
      {s.discount > 0 && <div className="less"><dt>{t.cart.off}</dt><dd>-{tsh(s.discount)}</dd></div>}
      <div className="all"><dt>{t.cart.total}</dt><dd className="dsp">{tsh(s.total)}</dd></div>
    </dl>
  );
}

function Promo() {
  const { t } = useCopy();
  const { lines, promo, setPromo } = useCart();
  const [text, setText] = useState(promo), [tried, setTried] = useState(false);
  const state = promoState(promo || (tried ? text : ""), lines);
  return (
    <form className="promo" onSubmit={(e) => { e.preventDefault(); setTried(true); setPromo(promoState(text, lines) === "unknown" ? "" : text); }}>
      <label htmlFor="promo">{t.cart.promo}</label>
      <div>
        <input id="promo" value={text} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => { setText(e.target.value); setTried(false); if (promo) setPromo(""); }} aria-describedby="promo-say" />
        <Btn type="submit" tone="line" disabled={!text.trim() || (state === "ok" && !!promo)}>{t.cart.apply}</Btn>
      </div>
      <p id="promo-say" role="status" data-state={state}>
        {state === "ok" && promo ? t.cart.promoOk(tsh(PROMO.off)) : state === "unknown" && tried ? t.cart.promoBad : state === "needsMain" ? t.cart.promoMain : ""}
      </p>
    </form>
  );
}

export default function CartPage() {
  const { t, lang } = useCopy();
  usePage(`${t.cart.title} | BongoFoodie`, true);
  useAdmin((s) => s.menuRev);
  useAdmin((s) => s.settings);
  const { lines, promo, setQty, remove, restore } = useCart(), show = useToast((s) => s.show);
  const phase = phaseOf(darTime());

  if (!lines.length) {
    const now = MENU.filter((d) => !d.drink).sort((a, b) => suits(b, phase) - suits(a, phase)).slice(0, 3);
    return (
      <section className="empty">
        <div className="empty-plate" aria-hidden="true" />
        <Title as="h1" text={t.cart.empty} instant />
        <p>{t.cart.emptyBody}</p>
        <ul className="skyline skyline-short">{now.map((d) => <li key={d.id}><Tower d={d} short /></li>)}</ul>
        <BtnLink to="/menyu">{t.names.all}</BtnLink>
      </section>
    );
  }
  const dry = !lines.some((l) => dish(l.id)?.drink || l.addons.includes("stoney"));
  return (
    <section className="cart">
      <Title as="h1" text={t.cart.title} instant />
      <div className="cart-grid">
        <div>
          <ul className="lines">
            {lines.map((l) => {
              const d = dish(l.id);
              if (!d) return null;
              const name = d.name[lang];
              return (
                <li key={l.key}>
                  <A to={`/menyu/${d.id}`} className="lines-img" tabIndex={-1} aria-hidden="true"><img src={plateOf(d)} alt="" /></A>
                  <div className="lines-text">
                    <h2 className="dsp"><Dots text={name} /></h2>
                    {l.addons.length > 0 && <p>+ {addonNames(l.addons, lang)}</p>}
                    {l.note && <p>“{l.note}”</p>}
                    <p className="lines-do">
                      <A to={`/menyu/${d.id}?badilisha=${encodeURIComponent(l.key)}`} className="link">{t.cart.edit}</A>
                      <button type="button" className="link" onClick={() => { const gone = remove(l.key); if (gone) show({ text: t.cart.removed(name), dishId: d.id, action: { label: t.cart.undo, run: () => restore(gone) } }); }}>{t.cart.remove}</button>
                    </p>
                  </div>
                  <Stepper value={l.qty} onChange={(n) => setQty(l.key, n)} label={`${t.dish.qty}: ${name}`} />
                  <strong className="lines-sum">{tsh(unitPrice(l) * l.qty)}</strong>
                </li>
              );
            })}
          </ul>
          <A to="/menyu" className="link">{t.cart.more}</A>
          {dry && (
            <div className="dry">
              <h2 className="dsp"><Dots text={t.cart.drink} /></h2>
              <ul className="skyline skyline-short">{MENU.filter((d) => d.drink).map((d) => <li key={d.id}><Tower d={d} short /></li>)}</ul>
            </div>
          )}
        </div>
        <aside className="bill">
          <Promo />
          <Sums lines={lines} promo={promo} />
          <BtnLink to="/malipo" tone="sun">{t.cart.go}</BtnLink>
        </aside>
      </div>
    </section>
  );
}
