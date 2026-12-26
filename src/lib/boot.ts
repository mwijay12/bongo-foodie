/**
 * Drives the loader that index.html paints before any script arrives.
 * Each of the four o's stands for something that really finished:
 * code running, fonts and plates, the city built, first picture ready.
 */
const el = () => document.getElementById("boot");
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

let step = 0;
let queue: Promise<unknown> = Promise.resolve();

export const booting = () => !!el();

export function bootStep() {
  if (step >= 4) return;
  const n = ++step;
  queue = queue.then(() => {
    el()?.setAttribute("data-step", String(n));
    return wait(calm() ? 0 : 200);
  });
}

export interface Ring { x: number; y: number; r: number }

/** Resolves with where the four rings were, so the scene can pick them up in the same place. */
export async function bootLeave(how: "sky" | "iris"): Promise<Ring[] | null> {
  const box = el();
  if (!box) return null;
  while (step < 4) bootStep();
  await queue;
  await wait(calm() ? 0 : 420);
  const rings = [...box.querySelectorAll(".o .c")].map((c) => {
    const r = c.getBoundingClientRect();
    // getBoundingClientRect ignores the stroke: 35.5 becomes 50 units
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: (r.width / 2) * (50 / 35.5) };
  });
  if (how === "iris") {
    const o = rings[["asubuhi", "mchana", "jioni", "usiku"].indexOf(document.documentElement.dataset.phase ?? "mchana")];
    box.style.setProperty("--x", `${o.x}px`);
    box.style.setProperty("--y", `${o.y}px`);
    box.style.clipPath = `circle(150vmax at ${o.x}px ${o.y}px)`;
    box.getBoundingClientRect();
    box.style.clipPath = "";
  }
  box.classList.add(how);
  setTimeout(() => box.remove(), calm() ? 0 : 800);
  return rings;
}
