/**
 * Food knowledge for the chef, from TheMealDB (public-apis) with a local copy
 * so the chef still answers when the network is down.
 * Source: https://www.themealdb.com/api.php - Kenyan area, fetched 2026-12.
 */
import type { Lang } from "../data/menu";

export interface Fact {
  name: string;
  area: string;
  category: string;
  ingredients: string[];
  how: string;
  thumb?: string;
  source: "local" | "live";
}

const LOCAL: Fact[] = [
  {
    name: "Ugali – Kenyan cornmeal", area: "Kenya", category: "Breakfast", source: "local",
    ingredients: ["Water", "White Cornmeal"],
    how: "Bring the water to a boil, then stir the cornmeal in slowly with a whisk. Keep stirring on low heat with a sturdy wooden spoon until the ugali pulls away from the sides of the pot and smells of roasted corn. Turn it out at once and shape it with a wet spoon.",
  },
  {
    name: "Mbuzi Choma (Roasted Goat)", area: "Kenya", category: "Goat", source: "local",
    ingredients: ["Goat Meat", "Corn Flour", "Tomatoes", "Salt", "Onion", "Green Chilli", "Coriander Leaves"],
    how: "Roast the meat over medium heat for about 50 minutes, salting as you turn it. Serve with ugali made from corn flour, and a tomato, onion and chilli salad with coriander.",
  },
  {
    name: "Sukuma Wiki", area: "Kenya", category: "Vegetarian", source: "local",
    ingredients: ["Oil", "Red Onions", "Kale", "Salt", "Double Cream"],
    how: "Soften the onions in oil, add the shredded kale, cover and cook for five minutes, then finish with salt and cream. It is the green that carries ugali and choma across East Africa.",
  },
  {
    name: "Home-made Mandazi", area: "Kenya", category: "Breakfast", source: "local",
    ingredients: ["Self-raising Flour", "Sugar", "Eggs", "Milk"],
    how: "Mix self-raising flour with sugar, eggs and milk, knead, cut into triangles and fry until golden. Coconut milk works in place of milk, and desiccated coconut can go in too.",
  },
  {
    name: "Kenyan Beef Curry", area: "Kenya", category: "Beef", source: "local",
    ingredients: ["Water", "Sirloin Steak tips", "Garlic Clove", "Ground Ginger", "Oil", "Red Onions", "Tomato", "Paprika", "Black Pepper", "Curry Powder", "Tomato Puree", "Salt", "Chilli", "Cilantro"],
    how: "Simmer the beef with garlic and ginger for twenty minutes, then build the sauce with onion, tomato, paprika, curry powder and chilli. Serve with rice or chapati.",
  },
];

const API = "https://www.themealdb.com/api/json/v1/1";
const cache = new Map<string, Fact[]>();
let areas: string[] | null = null;

async function get(path: string): Promise<unknown> {
  const r = await fetch(`${API}/${path}`, { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error(path);
  return r.json();
}

const toFact = (m: Record<string, string>, source: "live"): Fact => {
  const ingredients: string[] = [];
  for (let i = 1; i <= 20; i++) if (m[`strIngredient${i}`]) ingredients.push(m[`strIngredient${i}`]);
  return {
    name: m.strMeal, area: m.strArea ?? "", category: m.strCategory ?? "", ingredients,
    how: (m.strInstructions ?? "").replace(/\r\n/g, " ").replace(/\s+/g, " ").slice(0, 520),
    thumb: m.strMealThumb, source,
  };
};

/** Kenyan and East African dishes, live from TheMealDB when the network allows. */
export async function eastAfrican(): Promise<Fact[]> {
  if (cache.has("ea")) return cache.get("ea")!;
  try {
    const j = (await get("filter.php?a=Kenyan")) as { meals?: { idMeal: string }[] };
    const ids = (j.meals ?? []).map((m) => m.idMeal);
    const facts = await Promise.all(
      ids.map(async (id) => {
        const d = (await get(`lookup.php?i=${id}`)) as { meals?: Record<string, string>[] };
        return d.meals?.[0] ? toFact(d.meals[0], "live") : null;
      }),
    );
    const live = facts.filter((f): f is Fact => !!f);
    const out = live.length ? live : LOCAL;
    cache.set("ea", out);
    return out;
  } catch {
    cache.set("ea", LOCAL);
    return LOCAL;
  }
}

/** Search the whole database by dish or ingredient name. */
export async function searchFood(q: string): Promise<Fact[]> {
  const key = `s:${q.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key)!;
  try {
    const j = (await get(`search.php?s=${encodeURIComponent(q)}`)) as { meals?: Record<string, string>[] };
    const out = (j.meals ?? []).slice(0, 4).map((m) => toFact(m, "live"));
    cache.set(key, out);
    return out;
  } catch {
    return [];
  }
}

/** What areas of food the database knows about, for the chef's introductions. */
export async function foodAreas(): Promise<string[]> {
  if (areas) return areas;
  try {
    const j = (await get("list.php?a=list")) as { meals?: { strArea: string }[] };
    areas = (j.meals ?? []).map((m) => m.strArea);
  } catch {
    areas = ["Kenyan", "Nigerian", "Ethiopian", "Moroccan", "Egyptian"];
  }
  return areas;
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'");

/** Local knowledge that matches a question, in the reader's language. */
export function localKnowledge(q: string): Fact[] {
  const n = norm(q);
  const hits = LOCAL.filter((f) => {
    const name = norm(f.name);
    return name.split(/[^a-z]+/).some((w) => w.length > 3 && n.includes(w)) || f.ingredients.some((i) => n.includes(norm(i)));
  });
  if (hits.length) return hits;
  if (/ugali/.test(n)) return [LOCAL[0]];
  if (/sukuma|mchicha|kale|mboga/.test(n)) return [LOCAL[2]];
  if (/mandazi|vitumbua|andazi/.test(n)) return [LOCAL[3]];
  if (/mbuzi|mbuzi choma|goat/.test(n)) return [LOCAL[1]];
  if (/curry|mchuzi/.test(n)) return [LOCAL[4]];
  return [];
}

export const factLine = (f: Fact, lang: Lang) =>
  lang === "sw"
    ? `${f.name} (${f.area}): ${f.ingredients.slice(0, 6).join(", ")}. ${f.how}`
    : `${f.name} (${f.area}): ${f.ingredients.slice(0, 6).join(", ")}. ${f.how}`;
