import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import chef from "../assets/chef.webp";
import { A, Btn, carryPlate, Title, useAdd } from "../components/ui";
import { dish, plateOf, tsh } from "../data/menu";
import { useCopy } from "../i18n/copy";
import { askChef } from "../lib/chef";
import { calm } from "../lib/motion";
import { darTime } from "../lib/time";
import { usePage } from "./page";

interface Turn { q: string; text: string; dishes: string[]; via?: "ai" | "local" }
const KEY = "bongofoodie-chef";
const load = (): Turn[] => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x?.text === "string" && Array.isArray(x.dishes)) : [];
  } catch {
    return [];
  }
};

export default function ChefPage() {
  const { t, lang } = useCopy();
  usePage(`${t.chef.title} | BongoFoodie`, true);
  const [turns, setTurns] = useState<Turn[]>(load), [text, setText] = useState(""), [thinking, setThinking] = useState("");
  const [params, setParams] = useSearchParams(), end = useRef<HTMLDivElement>(null), asked = useRef(false), add = useAdd();
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const ask = (raw: string) => {
    const q = raw.trim().slice(0, 160);
    if (!q || thinking) return;
    const history = turns.slice(-4).map(({ q: hq, text: hText }) => ({ q: hq, text: hText }));
    setText("");
    setThinking(q);
    // A beat to read the question back before the answer lands
    window.setTimeout(() => {
      askChef(q, lang, darTime(), history)
        .then((a) => {
          if (!alive.current) return;
          setTurns((x) => [...x, { q, ...a }].slice(-30));
        })
        .catch(() => {
          if (!alive.current) return;
          setTurns((x) => [...x, { q, text: t.chef.fail, dishes: [], via: "local" as const }].slice(-30));
        })
        .finally(() => {
          if (alive.current) setThinking("");
        });
    }, calm() ? 0 : 480);
  };

  useEffect(() => {
    const q = params.get("q");
    if (!q || asked.current) return;
    asked.current = true;
    setParams({}, { replace: true });
    ask(q);
  });
  useEffect(() => {
    sessionStorage.setItem(KEY, JSON.stringify(turns));
    const box = end.current?.parentElement;
    if (box && (turns.length || thinking)) box.scrollTo({ top: box.scrollHeight, behavior: calm() ? "auto" : "smooth" });
  }, [turns, thinking]);

  return (
    <section className="chef">
      <div className="chef-side">
        <Title as="h1" text={t.chef.title} instant />
        <img src={chef} alt={t.chef.alt} width={395} height={1000} />
      </div>
      <div className="chat">
        <div className="chat-log" role="log" aria-live="polite" tabIndex={0} aria-label={t.chef.title} data-lenis-prevent>
          <div className="say"><p>{t.chef.hello}</p></div>
          {turns.map((x, i) => (
            <div key={i} className="turn">
              <p className="mine"><span className="sr-only">{t.chef.you}: </span>{x.q}</p>
              <div className="say">
                {x.via === "ai" && <span className="chef-via" title={t.chef.aiNote}><span aria-hidden="true">{t.chef.ai}</span><span className="sr-only">{t.chef.aiNote}</span></span>}
                <p>{x.text}</p>
                {x.dishes.length > 0 && (
                  <ul>
                    {x.dishes.map((id) => dish(id)).filter((d) => !!d).map((d) => (
                      <li key={d.id}>
                        <A to={`/menyu/${d.id}`} onClick={carryPlate}><img src={plateOf(d)} alt="" /><span><b>{d.name[lang]}</b>{tsh(d.price)}, {t.dish.minutes(d.minutes).toLowerCase()}</span></A>
                        <button type="button" className="plus" aria-label={t.dish.quick(d.name[lang])} onClick={(e) => add(d, e.currentTarget.parentElement?.querySelector("img"))}><i /><i /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
          {thinking && <div className="turn"><p className="mine">{thinking}</p><div className="say thinking" aria-hidden="true"><i /><i /><i /><i /></div></div>}
          <div ref={end} />
        </div>
        <div className="tries">{t.chef.tries.map((q) => <button key={q} type="button" onClick={() => ask(q)}>{q}</button>)}</div>
        <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
          <label className="sr-only" htmlFor="swali">{t.chef.input}</label>
          <input id="swali" value={text} placeholder={t.chef.input} autoComplete="off" maxLength={160} onChange={(e) => setText(e.target.value)} />
          <Btn type="submit" disabled={!text.trim() || !!thinking}>{t.chef.send}</Btn>
        </form>
        <p className="fine">{t.chef.note} {turns.length > 0 && <button type="button" className="link" onClick={() => setTurns([])}>{t.chef.clear}</button>}</p>
      </div>
    </section>
  );
}
