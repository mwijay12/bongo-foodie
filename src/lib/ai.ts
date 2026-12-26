import { AREAS, rideMinutes } from "../data/areas";
import { ADDONS, ALLERGENS, MENU, dish, type Lang } from "../data/menu";
import { useAdmin } from "../store";
import { settings } from "./settings";

export interface ChefHistoryTurn {
  q: string;
  text: string;
}

export interface AiReply {
  text: string;
  dishes: string[];
  source: "inception" | "agnes";
}

const AI_TIMEOUT_MS = 24_000;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** A compact snapshot of the same public shop data the pages show. No personal details are sent. */
export function buildChefContext(lang: Lang) {
  const off = useAdmin.getState().disabledAreas;
  const s = settings();
  const allergens = new Map(ALLERGENS.map((a) => [a.id, a.name[lang]]));
  return {
    dishes: MENU.map((d) => ({
      id: d.id,
      name: d.name[lang],
      desc: d.desc[lang],
      fact: d.fact[lang],
      price: d.price,
      minutes: d.minutes,
      kcal: d.kcal,
      protein: d.protein,
      spice: d.spice,
      cat: d.cat,
      drink: !!d.drink,
      meat: d.meat,
      addons: d.addons,
      allergens: d.allergens.map((a) => allergens.get(a) ?? a),
      when: d.when,
    })),
    addons: Object.values(ADDONS).map((a) => ({ id: a.id, name: a.name[lang], price: a.price })),
    areas: AREAS.filter((a) => !off.includes(a.id)).map((a) => ({
      id: a.id,
      name: a.name,
      district: a.district,
      km: a.km,
      ride: rideMinutes(a.km),
    })),
    shop: {
      deliveryFee: s.deliveryFee,
      promoCode: s.promoCode,
      promoOff: s.promoOff,
      openHour: s.openHour,
      closeHour: s.closeHour,
      phone: s.phone,
      phoneLabel: s.phoneLabel,
      whatsapp: s.whatsapp,
      email: s.email,
      kitchen: s.kitchen,
    },
  };
}

export async function askChefAi(question: string, lang: Lang, history: ChefHistoryTurn[] = []): Promise<AiReply> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        q: question,
        lang,
        history: history.slice(-4).map((h) => ({ q: h.q.slice(0, 300), text: h.text.slice(0, 900) })),
        context: buildChefContext(lang),
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`chef ${res.status}`);
    const data: unknown = await res.json();
    if (!isObj(data) || data.ok !== true) throw new Error("chef unavailable");
    const text = typeof data.text === "string" ? data.text.trim().slice(0, 1800) : "";
    if (!text) throw new Error("chef empty reply");
    const dishes: string[] = [];
    for (const raw of Array.isArray(data.dishes) ? data.dishes : []) {
      if (typeof raw !== "string" || dishes.includes(raw) || !dish(raw)) continue;
      dishes.push(raw);
      if (dishes.length === 3) break;
    }
    return { text, dishes, source: data.source === "agnes" ? "agnes" : "inception" };
  } finally {
    clearTimeout(timer);
  }
}
