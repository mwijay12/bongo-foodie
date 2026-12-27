import { PHASES, type PhaseId } from "../lib/time";
import samaki from "../assets/plates/samaki.webp";
import nyama from "../assets/plates/nyama.webp";
import pilau from "../assets/plates/pilau.webp";
import mishkaki from "../assets/plates/mishkaki.webp";
import chipsi from "../assets/plates/chipsi-mayai.webp";
import wali from "../assets/plates/wali-nazi.webp";
import kuku from "../assets/plates/kuku-chapati.webp";
import burger from "../assets/plates/burger.webp";
import pizza from "../assets/plates/pizza.webp";
import juisi from "../assets/plates/juisi.webp";
import stoney from "../assets/plates/stoney.webp";

export type Lang = "sw" | "en";
export type Bi<T = string> = Record<Lang, T>;

/** Prices, minutes, nutrition, add-ons and allergens follow the BongoFoodie repo (showcase_seed_data.dart). */
export const PLATE: Record<string, string> = {
  samaki, nyama, pilau, mishkaki, "chipsi-mayai": chipsi, "wali-nazi": wali, "kuku-chapati": kuku, burger, pizza, juisi, stoney,
};

/** The build inlines images as data URLs. Blob URLs keep the DOM light and let the browser cache the decode. */
export async function preparePlates() {
  await Promise.all(
    Object.entries(PLATE).map(async ([id, src]) => {
      if (!src.startsWith("data:")) return;
      try {
        PLATE[id] = URL.createObjectURL(await (await fetch(src)).blob());
      } catch {
        /* the data URL still works */
      }
    }),
  );
}

export type Category = "vitafunwa" | "choma" | "wali" | "mchuzi" | "maalum" | "vinywaji";

const CATEGORY_PLATE: Record<Category, string> = {
  vitafunwa: "chipsi-mayai",
  choma: "mishkaki",
  wali: "pilau",
  mchuzi: "samaki",
  maalum: "burger",
  vinywaji: "juisi",
};
export const CATEGORIES: { id: Category; name: Bi }[] = [
  { id: "choma", name: { sw: "Choma", en: "Grill" } },
  { id: "wali", name: { sw: "Wali na pilau", en: "Rice & pilau" } },
  { id: "mchuzi", name: { sw: "Mchuzi wa nazi", en: "Coconut stews" } },
  { id: "vitafunwa", name: { sw: "Vya mtaani", en: "Street food" } },
  { id: "maalum", name: { sw: "Baga na piza", en: "Burger & pizza" } },
  { id: "vinywaji", name: { sw: "Vinywaji", en: "Drinks" } },
];

export type Allergen = "nazi" | "samaki" | "mayai" | "ngano" | "maziwa";
export const ALLERGENS: { id: Allergen; name: Bi }[] = [
  { id: "nazi", name: { sw: "nazi", en: "coconut" } },
  { id: "samaki", name: { sw: "samaki", en: "fish" } },
  { id: "mayai", name: { sw: "mayai", en: "egg" } },
  { id: "ngano", name: { sw: "ngano", en: "gluten" } },
  { id: "maziwa", name: { sw: "maziwa", en: "milk" } },
];

export interface Addon {
  id: string;
  name: Bi;
  price: number;
}
export const ADDONS: Record<string, Addon> = {
  kachumbari: { id: "kachumbari", name: { sw: "Kachumbari ya ziada", en: "Extra kachumbari" }, price: 1000 },
  pilipili: { id: "pilipili", name: { sw: "Pilipili kali", en: "Hot chilli" }, price: 500 },
  ndimu: { id: "ndimu", name: { sw: "Ndimu", en: "Fresh lime" }, price: 300 },
  ugali: { id: "ugali", name: { sw: "Kipande cha ugali", en: "Slice of ugali" }, price: 1500 },
  chapati: { id: "chapati", name: { sw: "Chapati moja", en: "One chapati" }, price: 1000 },
  parachichi: { id: "parachichi", name: { sw: "Parachichi", en: "Avocado" }, price: 1000 },
  stoney: { id: "stoney", name: { sw: "Stoney Tangawizi", en: "Stoney ginger soda" }, price: 1500 },
};
const FISH = ["ndimu", "ugali", "chapati", "stoney"];
const GRILL = ["kachumbari", "pilipili", "ndimu", "ugali", "stoney"];
const RICE = ["kachumbari", "pilipili", "parachichi", "stoney"];

export interface Dish {
  id: string;
  /** Replaced photo, uploaded by the admin. Falls back to the built-in plate. */
  image?: string;
  name: Bi;
  desc: Bi;
  fact: Bi;
  price: number;
  minutes: number;
  kcal: number;
  protein: number;
  /** 0 to 3 */
  spice: number;
  cat: Category;
  drink?: boolean;
  meat: "beef" | "chicken" | "fish" | null;
  addons: string[];
  ingredients: Bi<string[]>;
  allergens: Allergen[];
  /** Page colour. Ink text passes 4.5:1 on all of them. */
  sky: string;
  /** Times of day it suits, best first */
  when: PhaseId[];
  pairs: string[];
}

const BASE_MENU: Dish[] = [
  {
    id: "samaki",
    name: { sw: "Samaki wa kupaka", en: "Fish in coconut sauce" },
    desc: {
      sw: "Samaki aliyechomwa na kupakwa mchuzi wa tui la nazi wenye manjano, kitunguu saumu na ukwaju.",
      en: "Grilled fish coated in coconut cream sauce with turmeric, garlic and tamarind.",
    },
    fact: { sw: "Samaki wa kupaka hupikwa kwa tui la nazi au maziwa ya nazi.", en: "Samaki wa kupaka is fish simmered in coconut cream or coconut milk." },
    price: 15000, minutes: 25, kcal: 690, protein: 40, spice: 2, cat: "mchuzi", meat: "fish", addons: FISH,
    ingredients: { sw: ["samaki", "tui la nazi", "manjano", "kitunguu saumu", "embe", "ukwaju"], en: ["snapper", "coconut cream", "turmeric", "garlic", "mango", "tamarind"] },
    allergens: ["samaki", "nazi"], sky: "#4CC4C8", when: ["jioni", "mchana"], pairs: ["juisi", "wali-nazi", "stoney"],
  },
  {
    id: "nyama",
    name: { sw: "Nyama choma na ugali", en: "Grilled beef & ugali" },
    desc: {
      sw: "Nyama ya ng’ombe iliyochomwa kwa mkaa, ikitolewa na ugali, mchicha wa nazi na kachumbari.",
      en: "Charcoal-grilled beef served with ugali, coconut spinach and kachumbari.",
    },
    fact: { sw: "Ugali ni uji mzito wa unga wa mahindi unaotolewa mara nyingi na nyama ya kuchoma.", en: "Ugali is a firm maize-meal porridge often served with grilled meat." },
    price: 13500, minutes: 25, kcal: 780, protein: 46, spice: 2, cat: "choma", meat: "beef", addons: GRILL,
    ingredients: { sw: ["nyama ya ng’ombe", "unga wa mahindi", "mchicha", "tui la nazi", "nyanya", "vitunguu", "tangawizi", "ndimu"], en: ["beef", "maize flour", "spinach", "coconut milk", "tomatoes", "onions", "ginger", "lime"] },
    allergens: ["nazi"], sky: "#F58220", when: ["usiku", "jioni"], pairs: ["stoney", "mishkaki", "juisi"],
  },
  {
    id: "pilau",
    name: { sw: "Pilau ya Zanzibar", en: "Zanzibar beef pilau" },
    desc: {
      sw: "Wali wa basmati uliopikwa na nyama ya ng’ombe, vitunguu, iliki na karafuu, ukitolewa na kachumbari.",
      en: "Spiced basmati rice cooked with beef, onions, cardamom and cloves, served with kachumbari.",
    },
    fact: { sw: "Pilau ni wali unaopikwa na viungo vizima kama iliki na karafuu.", en: "Pilau is rice cooked with whole spices such as cardamom and cloves." },
    price: 10000, minutes: 20, kcal: 640, protein: 32, spice: 3, cat: "wali", meat: "beef", addons: RICE,
    ingredients: { sw: ["mchele wa basmati", "nyama ya ng’ombe", "vitunguu", "iliki", "karafuu", "nyanya"], en: ["basmati rice", "beef", "onions", "cardamom", "cloves", "tomatoes"] },
    allergens: [], sky: "#FFC233", when: ["mchana", "jioni"], pairs: ["juisi", "mishkaki", "stoney"],
  },
  {
    id: "mishkaki",
    name: { sw: "Mishkaki ya ng’ombe", en: "Beef mishkaki skewers" },
    desc: {
      sw: "Mishkaki iliyolowekwa kwenye papai, tangawizi, kitunguu saumu na pilipili manga, kisha kuchomwa kwa mkaa.",
      en: "Beef skewers marinated with papaya, ginger, garlic and black pepper, then charcoal-grilled.",
    },
    fact: { sw: "Mishkaki ni vipande vidogo vya nyama vinavyochomwa kwenye vijiti.", en: "Mishkaki are small pieces of meat grilled on skewers." },
    price: 7500, minutes: 15, kcal: 460, protein: 35, spice: 3, cat: "choma", meat: "beef", addons: GRILL,
    ingredients: { sw: ["nyama ya ng’ombe", "papai", "tangawizi", "kitunguu saumu", "pilipili manga"], en: ["beef", "papaya", "ginger", "garlic", "black pepper"] },
    allergens: [], sky: "#F27A5A", when: ["jioni", "usiku"], pairs: ["chipsi-mayai", "stoney", "juisi"],
  },
  {
    id: "chipsi-mayai",
    name: { sw: "Chipsi mayai", en: "Chipsi mayai" },
    desc: {
      sw: "Omeleti ya chipsi na mayai, ikitolewa na kachumbari ya nyanya na vitunguu pamoja na pilipili ya ukwaju.",
      en: "A potato-chip omelette served with tomato-onion kachumbari and tamarind chilli sauce.",
    },
    fact: { sw: "Chipsi mayai huchanganya viazi vya kukaanga na mayai katika omeleti moja.", en: "Chipsi mayai combines fried potatoes with eggs in one omelette." },
    price: 5500, minutes: 12, kcal: 580, protein: 18, spice: 2, cat: "vitafunwa", meat: null, addons: ["kachumbari", "pilipili", "ndimu", "stoney"],
    ingredients: { sw: ["viazi", "mayai", "nyanya", "vitunguu", "ukwaju", "pilipili"], en: ["potatoes", "eggs", "tomatoes", "onions", "tamarind", "chilli"] },
    allergens: ["mayai"], sky: "#7CC0E3", when: ["usiku", "asubuhi"], pairs: ["mishkaki", "stoney", "juisi"],
  },
  {
    id: "wali-nazi",
    name: { sw: "Wali wa nazi na maharage", en: "Coconut rice & beans" },
    desc: { sw: "Wali uliopikwa kwa tui la nazi, ukitolewa na maharage mekundu ya nazi.", en: "Coconut-steamed rice served with red kidney beans cooked in coconut milk." },
    fact: { sw: "Wali wa nazi hupikwa kwa tui la nazi.", en: "Wali wa nazi is rice cooked with coconut milk." },
    price: 6000, minutes: 15, kcal: 540, protein: 16, spice: 1, cat: "wali", meat: null, addons: RICE,
    ingredients: { sw: ["mchele", "tui la nazi", "maharage mekundu", "iliki"], en: ["rice", "coconut milk", "red kidney beans", "cardamom"] },
    allergens: ["nazi"], sky: "#6CC59A", when: ["mchana", "usiku"], pairs: ["samaki", "juisi", "stoney"],
  },
  {
    id: "kuku-chapati",
    name: { sw: "Kuku wa nazi na chapati", en: "Coconut chicken & chapati" },
    desc: { sw: "Mchuzi wa kuku wa nazi, ukitolewa na chapati mbili za tabaka zilizopakwa samli.", en: "Chicken coconut curry served with two layered chapatis brushed with ghee." },
    fact: { sw: "Chapati ni mkate bapa wenye tabaka unaopikwa kwenye sufuria moto.", en: "Chapati is a layered flatbread cooked on a hot pan." },
    price: 9500, minutes: 18, kcal: 660, protein: 30, spice: 2, cat: "mchuzi", meat: "chicken", addons: FISH,
    ingredients: { sw: ["kuku", "tui la nazi", "unga wa ngano", "samli", "viungo"], en: ["chicken", "coconut milk", "wheat flour", "ghee", "spices"] },
    allergens: ["ngano", "maziwa", "nazi"], sky: "#FFB59A", when: ["asubuhi", "mchana"], pairs: ["juisi", "stoney", "wali-nazi"],
  },
  {
    id: "burger",
    name: { sw: "Baga ya nyama na pilipili", en: "Bongo chilli beef burger" },
    desc: {
      sw: "Baga ya nyama ya ng’ombe yenye cheddar, aioli ya pilipili, parachichi na vitunguu vya kukaanga kwenye mkate wa brioche.",
      en: "A beef burger with cheddar, chilli aioli, avocado and crispy onions in a toasted brioche bun.",
    },
    fact: { sw: "Smash burger hutengenezwa kwa kubana nyama iliyo bapa kwenye uso moto.", en: "A smash burger is made by pressing beef flat on a hot surface." },
    price: 11000, minutes: 15, kcal: 740, protein: 38, spice: 3, cat: "maalum", meat: "beef", addons: ["parachichi", "pilipili", "stoney"],
    ingredients: { sw: ["nyama ya ng’ombe", "cheddar", "aioli", "parachichi", "vitunguu", "mkate wa brioche"], en: ["beef", "cheddar", "aioli", "avocado", "onions", "brioche bun"] },
    allergens: ["ngano", "mayai", "maziwa"], sky: "#FFC233", when: ["usiku", "mchana"], pairs: ["stoney", "juisi", "chipsi-mayai"],
  },
  {
    id: "pizza",
    name: { sw: "Piza ya nyama na viungo", en: "Spiced beef pizza" },
    desc: {
      sw: "Piza ya tanuruni yenye mkate wa sourdough, nyama yenye viungo, mozzarella, pilipili hoho na vitunguu vyekundu.",
      en: "A wood-fired sourdough pizza with spiced beef, mozzarella, sweet peppers and red onions.",
    },
    fact: { sw: "Ukoko wa sourdough hutengenezwa kwa chachu ya unga na maji iliyochachuka.", en: "Sourdough crust is raised with a fermented starter of flour and water." },
    price: 16000, minutes: 22, kcal: 860, protein: 36, spice: 2, cat: "maalum", meat: "beef", addons: ["parachichi", "pilipili", "stoney"],
    ingredients: { sw: ["unga wa sourdough", "nyama ya ng’ombe", "mozzarella", "pilipili hoho", "vitunguu vyekundu", "giligilani"], en: ["sourdough crust", "beef", "mozzarella", "sweet peppers", "red onions", "coriander"] },
    allergens: ["ngano", "maziwa"], sky: "#4CC4C8", when: ["usiku", "jioni"], pairs: ["stoney", "juisi", "mishkaki"],
  },
  {
    id: "juisi",
    name: { sw: "Juisi ya pasheni na embe", en: "Passion fruit & mango juice" },
    desc: { sw: "Juisi baridi ya pasheni na embe yenye mnanaa.", en: "Chilled passion fruit and mango juice with fresh mint." },
    fact: { sw: "Matunda ya pasheni na embe hukua katika maeneo ya kitropiki.", en: "Passion fruit and mangoes grow in the tropics." },
    price: 3500, minutes: 5, kcal: 160, protein: 2, spice: 0, cat: "vinywaji", drink: true, meat: null, addons: [],
    ingredients: { sw: ["pasheni", "embe", "mnanaa"], en: ["passion fruit", "mango", "mint"] },
    allergens: [], sky: "#FF9F6E", when: ["mchana", "asubuhi"], pairs: ["pilau", "samaki", "kuku-chapati"],
  },
  {
    id: "stoney",
    name: { sw: "Stoney ya tangawizi", en: "Stoney ginger soda" },
    desc: { sw: "Soda baridi ya tangawizi ya kunywa pamoja na chakula.", en: "Chilled ginger soda to drink with your meal." },
    fact: { sw: "Soda ya tangawizi hupata ladha yake kali kutoka kwa tangawizi.", en: "Ginger soda gets its sharp taste from ginger." },
    price: 2000, minutes: 2, kcal: 140, protein: 0, spice: 1, cat: "vinywaji", drink: true, meat: null, addons: [],
    ingredients: { sw: ["soda ya tangawizi"], en: ["ginger soda"] },
    allergens: [], sky: "#8FD3B6", when: ["usiku", "jioni"], pairs: ["nyama", "mishkaki", "chipsi-mayai"],
  },
];

const BASE_BY_ID = new Map(BASE_MENU.map((d) => [d.id, d]));
const CAT_IDS = new Set<string>(CATEGORIES.map((c) => c.id));
const ALLERGEN_IDS = new Set<string>(ALLERGENS.map((a) => a.id));
const ADDON_IDS = new Set<string>(Object.keys(ADDONS));
const DISH_ID = /^[A-Za-z0-9_-]{1,60}$/;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const txt = (v: unknown, fb: string, max = 600) => (typeof v === "string" ? v.slice(0, max) : fb);
const num = (v: unknown, fb: number) => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const texts = (v: unknown, max = 40) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : []);
const bi = (v: unknown, fb: Bi, max = 600): Bi => {
  const o = isObj(v) ? v : {};
  return { sw: txt(o.sw, fb.sw, max), en: txt(o.en, fb.en, max) };
};
const biList = (v: unknown, fb: Bi<string[]>): Bi<string[]> => {
  if (!isObj(v)) return { sw: [...fb.sw], en: [...fb.en] };
  return { sw: texts(v.sw), en: texts(v.en) };
};

/** Keeps only well-formed dish fields. With a built-in dish as base, bad fields fall back to it. */
export function sanitizeDish(raw: unknown, base?: Dish): Dish | null {
  const r = isObj(raw) ? raw : {};
  const id = base ? base.id : txt(r.id, "", 60).trim();
  if (!DISH_ID.test(id)) return null;
  const name = bi(r.name, base?.name ?? { sw: "", en: "" }, 80);
  if (!base && (!name.sw.trim() || !name.en.trim())) return null;
  const desc = bi(r.desc, base?.desc ?? { sw: "", en: "" });
  const fact = bi(r.fact, base?.fact ?? { sw: "", en: "" });
  const price = Math.max(0, Math.round(num(r.price, base?.price ?? 0)));
  const minutes = Math.max(1, Math.round(num(r.minutes, base?.minutes ?? 15)));
  const kcal = Math.max(0, Math.round(num(r.kcal, base?.kcal ?? 0)));
  const protein = Math.max(0, Math.round(num(r.protein, base?.protein ?? 0)));
  const spice = Math.max(0, Math.min(3, Math.round(num(r.spice, base?.spice ?? 1))));
  const cat = typeof r.cat === "string" && CAT_IDS.has(r.cat) ? (r.cat as Category) : base?.cat ?? "choma";
  const meat = r.meat === "beef" || r.meat === "chicken" || r.meat === "fish" ? r.meat : base?.meat ?? null;
  const addons = texts(r.addons, 20).filter((a) => ADDON_IDS.has(a));
  const ingredients = biList(r.ingredients, base?.ingredients ?? { sw: [], en: [] });
  const allergens = texts(r.allergens, ALLERGENS.length).filter((a): a is Allergen => ALLERGEN_IDS.has(a));
  const sky = typeof r.sky === "string" && /^#[0-9a-fA-F]{3,8}$/.test(r.sky) ? r.sky : base?.sky ?? "#F58220";
  const whenRaw = Array.isArray(r.when) ? r.when.filter((p): p is PhaseId => PHASES.includes(p as PhaseId)) : [];
  const when: PhaseId[] = whenRaw.length ? whenRaw : base?.when ?? ["mchana", "jioni"];
  const pairs = texts(r.pairs, 8).filter((p) => p !== id);
  const drink = r.drink === true;
  return {
    id, name, desc, fact, price, minutes, kcal, protein, spice, cat,
    ...(drink ? { drink: true as const } : {}),
    meat, addons, ingredients, allergens, sky, when, pairs,
  };
}

/** Turns the cloud menu document into safe built-in overrides and safe new dishes. Photos live elsewhere. */
export function cleanMenu(rawOverrides: unknown, rawCustom: unknown): { overrides: Record<string, Partial<Dish>>; custom: Dish[] } {
  const overrides: Record<string, Partial<Dish>> = {};
  const patches = isObj(rawOverrides) ? rawOverrides : {};
  for (const [id, patch] of Object.entries(patches)) {
    const base = BASE_BY_ID.get(id);
    if (!base || !isObj(patch)) continue;
    if (patch.id !== undefined && patch.id !== id) continue;
    const clean = sanitizeDish({ ...base, ...patch }, base);
    if (clean) overrides[id] = clean;
  }
  const custom: Dish[] = [];
  const seen = new Set(BASE_BY_ID.keys());
  if (Array.isArray(rawCustom)) {
    for (const item of rawCustom.slice(0, 100)) {
      const d = sanitizeDish(item);
      if (!d || seen.has(d.id)) continue;
      seen.add(d.id);
      custom.push(d);
    }
  }
  return { overrides, custom };
}

/** Every dish: the built-in menu with edits, plus new dishes, hidden ones included. */
export let ALL: Dish[] = BASE_MENU;
let byAllId = new Map(BASE_BY_ID);
/** The menu as it stands now, after the admin's edits, without hidden dishes. */
export let MENU: Dish[] = BASE_MENU;
let byId = new Map(BASE_BY_ID);
/** A dish a customer can order right now. */
export const dish = (id: string) => byId.get(id);
/** Any dish, even one hidden from the menu (for admin screens and fallbacks). */
export const anyDish = (id: string) => byAllId.get(id);
/** Photo for a dish: the admin's replacement if there is one, else the built-in plate, else a category plate. */
export const plateOf = (d: Dish) => d.image ?? PLATE[d.id] ?? PLATE[CATEGORY_PLATE[d.cat]] ?? PLATE.pilau ?? "";

/** Applies the admin's edits: changed details, new dishes, hidden ones and replacement photos. */
export function setMenuData(overrides: Record<string, Partial<Dish>>, custom: Dish[], hidden: string[], images: Record<string, string> = {}) {
  const base = BASE_MENU.map((d) => {
    const merged = overrides[d.id] ? { ...d, ...overrides[d.id] } : d;
    return images[d.id] ? { ...merged, image: images[d.id] } : merged;
  });
  const extra = custom.map((d) => (images[d.id] ? { ...d, image: images[d.id] } : d));
  ALL = [...base, ...extra];
  byAllId = new Map(ALL.map((d) => [d.id, d]));
  MENU = ALL.filter((d) => !hidden.includes(d.id));
  byId = new Map(MENU.map((d) => [d.id, d]));
}

/** The four suns of the home page */
export const SUNS: Record<PhaseId, string> = { asubuhi: "kuku-chapati", mchana: "pilau", jioni: "samaki", usiku: "nyama" };
/** The four dishes the home page tells its day with: the usual one when it is on the menu, else a stand-in. */
export function sunDishes(): Dish[] {
  return PHASES.map((p) => dish(SUNS[p]) ?? MENU.find((d) => !d.drink && d.when.includes(p)) ?? anyDish(SUNS[p])!);
}
/** African dishes first, the way the city eats them */
export const AFRICAN = ["samaki", "pilau", "nyama", "chipsi-mayai", "mishkaki", "wali-nazi", "kuku-chapati"];
export const suits = (d: Dish, phase: PhaseId) => (d.when.includes(phase) ? 2 - d.when.indexOf(phase) : 0);
export const tsh = (n: number) => `TSh ${Math.round(n).toLocaleString("en-US")}`;
