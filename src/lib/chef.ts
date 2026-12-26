import { AREAS, rideMinutes } from "../data/areas";
import { ALLERGENS, MENU, suits, tsh, type Allergen, type Dish, type Lang } from "../data/menu";
import { askChefAi, type ChefHistoryTurn } from "./ai";
import { eastAfrican, factLine, localKnowledge, searchFood } from "./knowledge";
import { clock, CLOSE_HOUR, isOpen, OPEN_HOUR, phaseOf, type DarTime } from "./time";
import { DELIVERY_FEE, PROMO } from "./shop";

/** A small, honest cook: it reads the question for clues and answers from the menu, nothing else. */
export interface Answer {
  text: string;
  dishes: string[];
  via?: "ai" | "local";
  source?: "inception" | "agnes";
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
const has = (q: string, ...words: string[]) => words.some((w) => new RegExp(`(^|[^a-z])(${w})(?=$|[^a-z])`).test(q));

const NUM: Record<string, number> = {
  moja: 1, mbili: 2, tatu: 3, nne: 4, tano: 5, sita: 6, saba: 7, nane: 8, tisa: 9, kumi: 10, "kumi na mbili": 12, "kumi na tano": 15, ishirini: 20, "ishirini na tano": 25, thelathini: 30, hamsini: 50,
};
function budgetOf(q: string) {
  const word = Object.keys(NUM).sort((a, b) => b.length - a.length).find((w) => q.includes(`elfu ${w}`));
  if (word) return NUM[word] * 1000;
  const elfu = q.match(/elfu (\d+)/);
  if (elfu) return +elfu[1] * 1000;
  const k = q.match(/(\d+(?:\.\d+)?) ?k\b/);
  if (k) return +k[1] * 1000;
  const n = [...q.matchAll(/\d[\d,. ]*\d|\d/g)].map((m) => +m[0].replace(/[^\d]/g, "")).filter((v) => v >= 1000);
  return n.length ? Math.max(...n) : null;
}
function peopleOf(q: string) {
  if (has(q, "wawili", "for two", "two people", "couple")) return 2;
  if (has(q, "watatu", "for three", "three people")) return 3;
  if (has(q, "wanne", "for four", "four people", "familia", "family")) return 4;
  const m = q.match(/(?:watu|people|for) (\d)\b|\b(\d) (?:people|watu)/);
  return m ? Math.min(4, Math.max(1, +(m[1] ?? m[2]))) : 1;
}

/** Everything said after a refusal, up to the next clause: "sitaki nazi wala samaki, nataka kuku" gives "nazi wala samaki". */
const REFUSAL = /(?:^|[^a-z'])(?:sili|sitaki|sipendi|situmii|bila|sina|no|not|without|dont|don't|do not|avoid|allergic to|allergy to|mzio wa) (?:eat |want |like |kula )?([^.,;!?]*?)(?=$|[.,;!?]| lakini| ila | but | nataka| naomba| nina | something| i want| i have)/g;
const AVOID: [Allergen, string][] = [["nazi", "nazi|coconut"], ["samaki", "samaki|fish"], ["mayai", "mayai|yai|eggs?"], ["ngano", "ngano|gluten|chapati|wheat"], ["maziwa", "maziwa|milk|cheese|jibini|dairy"]];
const WANT: [RegExp, (d: Dish) => boolean][] = [
  [/\b(samaki|fish)\b/, (d) => d.meat === "fish"],
  [/\b(kuku|chicken)\b/, (d) => d.meat === "chicken"],
  [/\b(nyama|beef|meat|ng'ombe)\b/, (d) => d.meat === "beef"],
  [/\b(nazi|coconut|tui)\b/, (d) => d.allergens.includes("nazi")],
  [/\b(mkaa|choma|grill(ed)?|charcoal|moshi|smoky)\b/, (d) => d.cat === "choma"],
  [/\b(wali|pilau|rice)\b/, (d) => d.cat === "wali"],
  [/\b(chipsi|chips|fries|viazi)\b/, (d) => d.id === "chipsi-mayai"],
  [/\b(mayai|yai|eggs?)\b/, (d) => d.allergens.includes("mayai") && !d.meat],
  [/\b(ugali)\b/, (d) => d.id === "nyama"],
  [/\b(chapati)\b/, (d) => d.id === "kuku-chapati"],
  [/\b(baga|burger)\b/, (d) => d.id === "burger"],
  [/\b(piza|pizza)\b/, (d) => d.id === "pizza"],
  [/\b(maharage|beans)\b/, (d) => d.id === "wali-nazi"],
  [/\b(juisi|juice|kinywaji|vinywaji|drinks?|soda|kiu|thirsty|baridi|stoney)\b/, (d) => !!d.drink],
];

const list = (names: string[], lang: Lang) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${lang === "sw" ? "na" : "and"} ${names.at(-1)}`);

export async function askLocalChef(question: string, lang: Lang, now: DarTime): Promise<Answer> {
  const q = norm(question), sw = lang === "sw", phase = phaseOf(now);
  const n = (d: Dish) => d.name[lang];

  // Food knowledge: what a dish is, how it is made, what is in it
  const asks = /(nini|ni nini|what is|how (do|to) (make|cook|prepare)|jinsi ya kupika|mapishi|recipe|ingredients|viungo|tueleze|tell me about|kuandaa)/.test(q);
  const known = localKnowledge(q);
  if (asks && known.length) {
    const f = known[0];
    // Closest menu dish by shared ingredients, only when it is a real match
    let mine: Dish | undefined, best = 0;
    for (const d of MENU) {
      const hit = f.ingredients.filter((i) => d.ingredients.en.some((x) => norm(x) === norm(i)) || d.ingredients.sw.some((x) => norm(x) === norm(i))).length;
      if (hit > best) { best = hit; mine = d; }
    }
    if (best < 2) mine = undefined;
    return {
      text: sw
        ? `${factLine(f, lang)}${mine ? ` Kwenye menyu yetu, ${mine.name.sw} inafanana na hii.` : ""}`
        : `${factLine(f, lang)}${mine ? ` On our menu, ${mine.name.en} is the closest thing.` : ""}`,
      dishes: mine ? [mine.id] : [],
    };
  }
  if (asks && !known.length) {
    const word = q.replace(/^(nini|what is|how to make|jinsi ya kupika|mapishi|recipe|tueleze|tell me about)\s+/, "").trim();
    if (word.length > 3) {
      const live = await searchFood(word.split(" ").slice(0, 2).join(" "));
      if (live.length) return { text: factLine(live[0], lang), dishes: [] };
    }
  }
  if (has(q, "kenya", "africa", "afrika", "east africa")) {
    const ea = await eastAfrican();
    return {
      text: sw
        ? `Kutoka Afrika Mashariki, TheMealDB inajua hizi: ${ea.map((f) => f.name).join(", ")}. Ugali ndio mkate wa jiji, sukuma wiki ni mboga yake, na mbuzi choma ni nyama ya mkaa.`
        : `From East Africa, TheMealDB knows these: ${ea.map((f) => f.name).join(", ")}. Ugali is the region's staple, sukuma wiki its green, and mbuzi choma its charcoal meat.`,
      dishes: ["nyama", "wali-nazi"],
    };
  }

  // Practical questions first
  const place = AREAS.find((a) => new RegExp(`\\b${norm(a.name).replace(/[^a-z ]/g, ".")}\\b`).test(q));
  if (place) {
    const min = rideMinutes(place.km);
    return {
      text: sw
        ? `${place.name} ni km ${place.km} kwa barabara kutoka jikoni. Usafiri huchukua kama dakika ${min}, ukiongeza muda wa kupika. Nauli ni ${tsh(DELIVERY_FEE)}. Hizi zinafaa kwa sasa:`
        : `${place.name} is ${place.km} km by road from the kitchen. The ride takes about ${min} minutes, plus cooking time. Delivery is ${tsh(DELIVERY_FEE)}. These suit this hour:`,
      dishes: pick(MENU.filter((d) => !d.drink), phase, 2),
    };
  }
  if (has(q, "saa ngapi", "mnafunga", "mnafungua", "wazi", "open", "close", "closing", "hours")) {
    const open = isOpen(now), a = clock({ h: OPEN_HOUR, m: 0 }, lang), z = clock({ h: CLOSE_HOUR, m: 0 }, lang);
    return { text: sw ? `Jiko linafunguliwa ${a} na kufungwa ${z}, kila siku. Sasa hivi ${open ? "liko wazi" : "limefungwa, lakini unaweza kuweka oda ya baadaye"}.` : `The kitchen is open from ${a} to ${z} every day. Right now it is ${open ? "open" : "closed, but you can order for later"}.`, dishes: [] };
  }
  if (has(q, "punguzo", "promo", "discount", "ofa", "msimbo", "code")) return { text: sw ? `Tumia msimbo ${PROMO.code} kwenye kikapu. Unapunguza ${tsh(PROMO.off)} ukiwa na angalau sahani moja ya chakula.` : `Use the code ${PROMO.code} in your basket. It takes ${tsh(PROMO.off)} off when you have at least one dish.`, dishes: [] };
  if (/lipa|malipo|m-?pesa|\bpay(ment|ing)?\b/.test(q)) return { text: sw ? "Unaweza kulipa taslimu chakula kikifika, au kwa Lipa Namba. Ukichagua Lipa Namba, tuma ujumbe kwenye oda yako ili jiko likutumie namba ya kulipia." : "Pay cash when the food arrives, or by Lipa Namba. If you choose Lipa Namba, message the kitchen from your order and they will send you the payment number.", dishes: [] };

  // What to leave out
  const refused = [...q.matchAll(REFUSAL)].map((m) => m[1]).join(" "), asked = q.replace(REFUSAL, " ");
  const avoid = AVOID.filter(([, w]) => new RegExp(`\\b(?:${w})\\b`).test(refused)).map(([a]) => a);
  const noMeat = /\b(nyama|meat|beef)\b/.test(refused) || has(q, "vegetarian", "veggie", "mboga");
  const mild = /\b(pilipili|kali|ukali|chilli|spicy|heat)\b/.test(refused) || has(q, "si kali", "sio kali", "isiyo kali", "kisicho kali", "mild", "watoto", "mtoto", "kids");
  const spicy = !mild && has(asked, "kali", "kikali", "mkali", "makali", "vikali", "pilipili", "spicy", "hot");
  const quick = has(q, "haraka", "upesi", "njaa sana", "njaa", "quick", "fast", "hurry", "hungry", "sasa hivi");
  const budget = budgetOf(q), people = peopleOf(q);
  const positive = WANT.filter(([re]) => re.test(asked)).map(([, f]) => f);
  const drinksOnly = positive.length === 1 && positive[0] === WANT.at(-1)![1];

  if (!budget && !avoid.length && !noMeat && !mild && !spicy && !quick && !positive.length && people === 1) {
    if (has(q, "asante", "thanks", "thank you", "shukrani")) return { text: sw ? "Karibu sana. Jiji likiwa na njaa, unajua pa kunipata." : "You are welcome. When the city gets hungry, you know where I am.", dishes: [] };
    const ids = pick(MENU.filter((d) => !d.drink), phase, 3);
    const time = clock(now, lang);
    const hello = has(q, "habari", "mambo", "hujambo", "salama", "vipi", "shikamoo", "hi", "hello", "hey");
    const start = hello ? (sw ? "Salama! " : "Hello! ") : has(q, "nini", "what", "pendekeza", "recommend", "suggest") || !q ? "" : sw ? "Sijakuelewa vizuri, lakini naweza kukuchagulia. " : "I did not quite catch that, but I can still choose for you. ";
    return { text: sw ? `${start}Sasa ni ${time}. Kwa muda huu ningekula hizi. Niambie pia bajeti yako, au kitu usichokula.` : `${start}It is ${time} in Dar. At this hour I would eat these. Tell me your budget too, or anything you do not eat.`, dishes: ids };
  }

  let pool = MENU.filter((d) => (drinksOnly ? d.drink : !d.drink) && !d.allergens.some((a) => avoid.includes(a)) && !(noMeat && (d.meat === "beef" || d.meat === "chicken")) && !(mild && d.spice > 1 && !d.drink));
  let missed = false;
  if (positive.length && !drinksOnly) {
    const hit = pool.filter((d) => positive.some((f) => f(d)));
    if (hit.length) pool = hit;
    else missed = true;
  }
  const said: string[] = [];
  if (noMeat) said.push(sw ? "bila nyama" : "no meat");
  if (avoid.length) said.push((sw ? "bila " : "no ") + list(avoid.map((a) => ALLERGENS.find((x) => x.id === a)!.name[lang]), lang));
  if (mild) said.push(sw ? "isiyo kali" : "mild");
  const because = said.length ? `${said.join(", ")}: ` : "";
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  // A table for several people, inside one budget
  if (people > 1 && pool.length) {
    const limit = budget ?? Infinity;
    let best: Dish[] | null = null, score = -1;
    const walk = (from: number, chosen: Dish[], sum: number) => {
      if (sum > limit) return;
      if (chosen.length === people) {
        const s = new Set(chosen).size * 9 + chosen.reduce((a, d) => a + suits(d, phase) * 2, 0) + (budget ? (sum / limit) * 5 : 0);
        if (s > score) { score = s; best = chosen; }
        return;
      }
      for (let i = from; i < pool.length; i++) walk(i, [...chosen, pool[i]], sum + pool[i].price);
    };
    walk(0, [], 0);
    if (!best) return { text: sw ? `${tsh(budget!)} haitoshi sahani ${people}. Sahani ya bei ndogo inaanzia ${tsh(Math.min(...pool.map((d) => d.price)))}.` : `${tsh(budget!)} will not cover ${people} dishes. They start at ${tsh(Math.min(...pool.map((d) => d.price)))}.`, dishes: cheapest(pool, 2) };
    const chosen = best as Dish[], sum = chosen.reduce((a, d) => a + d.price, 0);
    return { text: cap(sw ? `${because}kwa watu ${people} ningeweka ${list(chosen.map(n), lang)}. Jumla ${tsh(sum)} kabla ya nauli${budget ? `, inabaki ${tsh(budget - sum)}` : ""}.` : `${because}for ${people} I would lay out ${list(chosen.map(n), lang)}. That is ${tsh(sum)} before delivery${budget ? `, with ${tsh(budget - sum)} left` : ""}.`), dishes: [...new Set(chosen.map((d) => d.id))] };
  }

  if (budget) {
    const fit = pool.filter((d) => d.price <= budget);
    if (!fit.length) {
      const c = cheapest(pool.length ? pool : MENU.filter((d) => !d.drink), 1);
      const d = MENU.find((x) => x.id === c[0])!;
      return { text: sw ? `Kwa ${tsh(budget)} sina sahani inayofaa. Iliyo karibu ni ${n(d)}, ${tsh(d.price)}.` : `I have nothing that fits ${tsh(budget)}. The closest is ${n(d)} at ${tsh(d.price)}.`, dishes: c };
    }
    const top = [...fit].sort((a, b) => (quick ? a.minutes - b.minutes : b.price + suits(b, phase) * 1500 - a.price - suits(a, phase) * 1500)).slice(0, 2);
    const left = budget - top[0].price;
    const extra = left >= DELIVERY_FEE ? (sw ? ` Inabaki ${tsh(left)}, nauli ya ${tsh(DELIVERY_FEE)} inatosha.` : ` That leaves ${tsh(left)}, enough for the ${tsh(DELIVERY_FEE)} delivery.`) : sw ? ` Kumbuka nauli ya ${tsh(DELIVERY_FEE)} ni ya ziada.` : ` Remember the ${tsh(DELIVERY_FEE)} delivery is on top.`;
    return { text: cap(sw ? `${because}kwa ${tsh(budget)} chukua ${n(top[0])}, ${tsh(top[0].price)}.${extra}` : `${because}for ${tsh(budget)}, take ${n(top[0])} at ${tsh(top[0].price)}.${extra}`), dishes: top.map((d) => d.id) };
  }

  if (!pool.length) return { text: sw ? "Kwa masharti hayo sina sahani kwenye menyu ya sasa. Ondoa sharti moja tujaribu tena." : "Nothing on the menu meets all of that. Drop one condition and we will try again.", dishes: [] };
  if (quick) {
    const f = [...pool].sort((a, b) => a.minutes - b.minutes).slice(0, 2);
    return { text: cap(sw ? `${because}ya haraka zaidi ni ${n(f[0])}, dakika ${f[0].minutes} jikoni.` : `${because}the quickest is ${n(f[0])}, ${f[0].minutes} minutes in the kitchen.`), dishes: f.map((d) => d.id) };
  }
  if (spicy) pool = [...pool].sort((a, b) => b.spice - a.spice || suits(b, phase) - suits(a, phase));
  // Someone who skips meat may still eat fish, so it is offered last
  else pool = [...pool].sort((a, b) => (noMeat ? Number(a.meat === "fish") - Number(b.meat === "fish") : 0) || suits(b, phase) - suits(a, phase));
  const top = pool.slice(0, drinksOnly ? 2 : 3);
  const why = spicy ? (sw ? "ikiwa unataka ukali, anza na" : "if you want heat, start with") : sw ? "ningeanza na" : "I would start with";
  const sorry = missed ? (sw ? "Hiyo kwa masharti hayo sina kwenye menyu. " : "I have nothing like that within those limits. ") : "";
  return { text: sorry + cap(`${because}${why} ${n(top[0])}. ${top[0].desc[lang]}`), dishes: top.map((d) => d.id) };
}

const cheapest = (pool: Dish[], k: number) => [...pool].sort((a, b) => a.price - b.price).slice(0, k).map((d) => d.id);
const pick = (pool: Dish[], phase: ReturnType<typeof phaseOf>, k: number) => [...pool].sort((a, b) => suits(b, phase) - suits(a, phase)).slice(0, k).map((d) => d.id);

/** The live AI chef first; if the network or both providers are unavailable, the local cook answers instead. */
export async function askChef(question: string, lang: Lang, now: DarTime, history: ChefHistoryTurn[] = []): Promise<Answer> {
  const local = askLocalChef(question, lang, now);
  void local.catch(() => {});
  let source: "inception" | "agnes" = "inception";
  try {
    const ai = await askChefAi(question, lang, history);
    source = ai.source;
    if (ai.text) return { text: ai.text, dishes: ai.dishes, via: "ai", source };
  } catch (e) {
    console.warn("chef ai fallback", e instanceof Error ? e.message : "unavailable");
  }
  const answer = await local;
  return { ...answer, via: "local" };
}
