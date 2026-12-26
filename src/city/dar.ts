import binUrl from "../data/dar.bin?url";
import labelsUrl from "../data/labels.json?url";

/** World units per kilometre. North is -z, east is +x, the city centre is the origin. */
export const U = 10;
/** One storey, exaggerated so the skyline reads from the sea. */
export const FLOOR = 0.068;

export interface Label { name: string; x: number; z: number; angle: number; kind: string; size: number }

export interface DarData {
  count: number;
  /** x, z, width, depth, angle, floors */
  boxes: Float32Array;
  rings: Float32Array[];
  roads: { rank: number; pts: Float32Array }[];
  labels: Label[];
}

let cache: Promise<DarData> | null = null;
let labelsCache: Promise<Label[]> | null = null;

export const loadLabels = () => (labelsCache ??= fetch(labelsUrl).then((r) => r.json()));

/** Real footprints, coastline and roads, packed by tools/build-dar.mjs. */
export const loadDar = () =>
  (cache ??= Promise.all([fetch(binUrl).then((r) => r.arrayBuffer()), loadLabels()]).then(([buf, labels]) => ({ ...decode(buf), labels })));

function decode(buf: ArrayBuffer): Omit<DarData, "labels"> {
  const v = new DataView(buf);
  let o = 0;
  const head = Array.from({ length: 8 }, () => (o += 4, v.getUint32(o - 4, true)));
  const [count, nRings, , nRoads] = head;
  const boxes = new Float32Array(count * 6);
  for (let i = 0; i < count; i++, o += 8) {
    boxes[i * 6] = (v.getUint16(o, true) / 12000 - 2.6) * U;
    boxes[i * 6 + 1] = (v.getUint16(o + 2, true) / 12000 - 2.2) * U;
    boxes[i * 6 + 2] = (v.getUint8(o + 4) * 0.8 * U) / 1000;
    boxes[i * 6 + 3] = (v.getUint8(o + 5) * 0.8 * U) / 1000;
    boxes[i * 6 + 4] = (v.getUint8(o + 6) / 255) * Math.PI;
    boxes[i * 6 + 5] = v.getUint8(o + 7);
  }
  const points = (n: number) => {
    const p = new Float32Array(n * 2);
    for (let i = 0; i < n * 2; i++, o += 2) p[i] = (v.getInt16(o, true) / 1000) * U;
    return p;
  };
  const ringLen = Array.from({ length: nRings }, () => (o += 2, v.getUint16(o - 2, true)));
  const rings = ringLen.map(points);
  const roadHead = Array.from({ length: nRoads }, () => (o += 4, [v.getUint16(o - 4, true), v.getUint16(o - 2, true)]));
  const roads = roadHead.map(([rank, n]) => ({ rank, pts: points(n) }));
  return { count, boxes, rings, roads };
}

/** Same numbers every visit. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
