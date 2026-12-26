/** Everything on the site that depends on the hour uses Dar es Salaam time (UTC+3, no daylight saving). */
export type PhaseId = "asubuhi" | "mchana" | "jioni" | "usiku";
export const PHASES: PhaseId[] = ["asubuhi", "mchana", "jioni", "usiku"];

import { settings } from "./settings";

export let OPEN_HOUR = settings().openHour;
export let CLOSE_HOUR = settings().closeHour;
export function syncTime() {
  OPEN_HOUR = settings().openHour;
  CLOSE_HOUR = settings().closeHour;
}

/** `?saa=19` previews the site at another hour. */
const forced = (() => {
  if (typeof window === "undefined") return null;
  const v = new URLSearchParams(window.location.search).get("saa");
  const n = v === null ? NaN : Number(v);
  return Number.isFinite(n) && n >= 0 && n < 24 ? n : null;
})();

export interface DarTime {
  h: number;
  m: number;
  /** 0 Sunday */
  day: number;
}

export function darTime(at: number | Date = Date.now()): DarTime {
  const t = new Date(+at + 3 * 3600_000);
  const time = { h: t.getUTCHours(), m: t.getUTCMinutes(), day: t.getUTCDay() };
  return forced === null ? time : { ...time, h: Math.floor(forced), m: Math.round((forced % 1) * 60) };
}

export const phaseOf = ({ h }: { h: number }): PhaseId =>
  h >= 5 && h < 11 ? "asubuhi" : h >= 11 && h < 16 ? "mchana" : h >= 16 && h < 19 ? "jioni" : "usiku";

export const isOpen = ({ h }: { h: number }) => h >= OPEN_HOUR && h < CLOSE_HOUR;

const pad = (n: number) => String(n).padStart(2, "0");

/** The Swahili clock starts at dawn: 07:00 is saa 1 asubuhi. */
export function clock({ h, m }: { h: number; m: number }, lang: "sw" | "en") {
  if (lang === "en") return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "am" : "pm"}`;
  const part = h >= 4 && h < 6 ? "alfajiri" : h >= 6 && h < 12 ? "asubuhi" : h >= 12 && h < 16 ? "mchana" : h >= 16 && h < 19 ? "jioni" : "usiku";
  const hour = (h + 6) % 12 || 12;
  return m ? `saa ${hour}:${pad(m)} ${part}` : `saa ${hour} ${part}`;
}

export const clockAt = (at: number, lang: "sw" | "en") => {
  const t = new Date(at + 3 * 3600_000);
  return clock({ h: t.getUTCHours(), m: t.getUTCMinutes() }, lang);
};

export interface Slot {
  /** Epoch milliseconds */
  at: number;
  tomorrow: boolean;
}

/** Half-hour delivery slots inside kitchen hours, for today and tomorrow. */
export function slots(now = Date.now()): Slot[] {
  const local = new Date(now + 3 * 3600_000);
  const dayStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - 3 * 3600_000;
  const out: Slot[] = [];
  for (let d = 0; d < 2; d++)
    for (let h = OPEN_HOUR + 1; h <= CLOSE_HOUR - 0.5; h += 0.5) {
      const at = dayStart + d * 86400_000 + h * 3600_000;
      if (at > now + 60 * 60_000) out.push({ at, tomorrow: d === 1 });
    }
  return out;
}
