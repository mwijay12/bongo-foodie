/**
 * Packs OpenStreetMap data for Dar es Salaam into src/data/dar.bin and src/data/areas.json.
 * Not part of the site build. Run it only to refresh the map:
 *   node tools/build-dar.mjs <folder with cbd.json, coast.json, roads.json, cbdroads.json, areas.json>
 * Map data © OpenStreetMap contributors, ODbL. Routes: OSRM.
 *
 * Overpass queries, each saved as <name>.json with "out geom tags;" (coast: "out geom;"):
 *   cbd       way["building"](-6.8300,39.2640,-6.7985,39.3020)
 *   coast     way["natural"="coastline"](-7.0,39.05,-6.60,39.45)
 *   roads     way["highway"~"^(motorway|trunk|primary|secondary)$"](-6.98,39.08,-6.62,39.40)
 *   cbdroads  way["highway"~"^(trunk|primary|secondary|tertiary|residential|unclassified)$"](-6.8300,39.2640,-6.7985,39.3020)
 * areas.json: [{ name, district, lat, lon, km, line: [[lon, lat], ...] }], line and km from OSRM, starting at the kitchen.
 */
import fs from "fs";

const DIR = process.argv[2] ?? "./geo";
const read = (f) => JSON.parse(fs.readFileSync(`${DIR}/${f}.json`, "utf8"));
const LAT0 = -6.816, LON0 = 39.285;
const KX = 111.32 * Math.cos((LAT0 * Math.PI) / 180), KZ = 110.574;
/** Kilometres east and south of the city centre. */
const P = (g) => [(g.lon - LON0) * KX, -(g.lat - LAT0) * KZ];

const simplify = (pts, tol) => {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let m = 0, k = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const t = L ? Math.max(0, Math.min(1, ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / L)) : 0;
      const d = Math.hypot(pts[i][0] - ax - t * dx, pts[i][1] - ay - t * dy);
      if (d > m) { m = d; k = i; }
    }
    if (m > tol) { keep[k] = 1; stack.push([a, k], [k, b]); }
  }
  return pts.filter((_, i) => keep[i]);
};

/* Buildings: minimum rotated rectangle and floors */
const hash = (n) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
const hull = (p) => {
  p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const h = (list) => { const r = []; for (const q of list) { while (r.length > 1 && c(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop(); r.push(q); } r.pop(); return r; };
  return [...h(p), ...h(p.reverse())];
};
const X0 = -2.6, Z0 = -2.2, S = 12000;
const boxes = [];
for (const w of read("cbd").elements) {
  const pts = w.geometry.map(P); let area = 0;
  for (let i = 0; i < pts.length - 1; i++) area += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
  area = Math.abs(area / 2) * 1e6; if (area < 45) continue;
  const h = hull(pts); let best = null;
  for (let i = 0; i < h.length; i++) {
    const [a, b] = [h[i], h[(i + 1) % h.length]]; const t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of h) { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0);
    if (!best || A < best.A) best = { A, w: u1 - u0, d: v1 - v0, t, x: ((u0 + u1) / 2) * c - ((v0 + v1) / 2) * s, z: ((u0 + u1) / 2) * s + ((v0 + v1) / 2) * c };
  }
  const fill = Math.sqrt(Math.max(0.62, Math.min(1, area / (best.A * 1e6))));
  const r = hash(w.id % 100003);
  let lev = Math.round(+(w.tags?.["building:levels"] ?? 0)); if (!(lev > 0)) lev = area < 140 ? 1 : area < 420 ? 1 + Math.round(r) : area < 1100 ? 2 + Math.round(r * 2) : 2 + Math.round(r * 3);
  boxes.push({ x: best.x, z: best.z, w: best.w * 1000 * fill, d: best.d * 1000 * fill, t: ((best.t % Math.PI) + Math.PI) % Math.PI, lev: Math.min(40, lev), area });
}
const inBox = boxes.filter((b) => b.x > X0 + 0.05 && b.x < 2.1 && b.z > Z0 + 0.05 && b.z < 1.6).sort((a, b) => b.area * b.lev - a.area * a.lev);

/* Coastline: join the ways, land lies on the left */
const chains = read("coast").elements.map((w) => w.geometry.map((g) => [g.lon, g.lat]));
const key = (p) => p.join(); let merged = true;
while (merged) {
  merged = false;
  for (let i = 0; i < chains.length && !merged; i++) for (let j = 0; j < chains.length; j++) if (i !== j && key(chains[i].at(-1)) === key(chains[j][0])) { chains[i].push(...chains[j].slice(1)); chains.splice(j, 1); merged = true; break; }
}
const XY = (c) => c.map(([lon, lat]) => P({ lon, lat }));
const islands = chains.filter((c) => key(c[0]) === key(c.at(-1))).map(XY);
const open = chains.filter((c) => key(c[0]) !== key(c.at(-1))).map(XY).sort((a, b) => b.length - a.length);
console.log("open chains", open.map((c) => `${c.length}: ${c[0].map((v) => v.toFixed(1))} > ${c.at(-1).map((v) => v.toFixed(1))}`), "islands", islands.length);
const main = open[0];
const W = -31, land = [[...main, [W, main.at(-1)[1]], [W, main[0][1]]], ...islands];
const cl = (v) => Math.max(-32, Math.min(32, v));
const rings = land.map((r) => simplify(r.map(([x, z]) => [cl(x), cl(z)]), 0.009)).filter((r) => r.length > 3);

/* Roads */
const RANK = { motorway: 0, trunk: 0, primary: 1, secondary: 2, tertiary: 3, residential: 4, unclassified: 4 };
const roads = [];
for (const w of read("roads").elements) roads.push({ c: RANK[w.tags.highway], p: simplify(w.geometry.map(P), 0.008) });
for (const w of read("cbdroads").elements) if (RANK[w.tags.highway] > 2) { const p = simplify(w.geometry.map(P), 0.004); let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (len > 0.09) roads.push({ c: RANK[w.tags.highway], p }); }

/* Pack */
const nP = rings.reduce((a, r) => a + r.length, 0), nR = roads.reduce((a, r) => a + r.p.length, 0);
const buf = Buffer.alloc(32 + inBox.length * 8 + rings.length * 2 + nP * 4 + roads.length * 4 + nR * 4); let o = 0;
for (const v of [inBox.length, rings.length, nP, roads.length, nR, 0, 0, 0]) { buf.writeUInt32LE(v, o); o += 4; }
const u8 = (v) => Math.max(1, Math.min(255, Math.round(v)));
for (const b of inBox) { buf.writeUInt16LE(Math.round((b.x - X0) * S), o); buf.writeUInt16LE(Math.round((b.z - Z0) * S), o + 2); buf[o + 4] = u8(b.w / 0.8); buf[o + 5] = u8(b.d / 0.8); buf[o + 6] = Math.min(255, Math.round((b.t / Math.PI) * 255)); buf[o + 7] = b.lev; o += 8; }
for (const r of rings) { buf.writeUInt16LE(r.length, o); o += 2; }
const m = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 1000)));
for (const r of rings) for (const [x, z] of r) { buf.writeInt16LE(m(x), o); buf.writeInt16LE(m(z), o + 2); o += 4; }
for (const r of roads) { buf.writeUInt16LE(r.c, o); buf.writeUInt16LE(r.p.length, o + 2); o += 4; }
for (const r of roads) for (const [x, z] of r.p) { buf.writeInt16LE(m(x), o); buf.writeInt16LE(m(z), o + 2); o += 4; }
fs.mkdirSync("src/data", { recursive: true }); fs.writeFileSync("src/data/dar.bin", buf);

/* Delivery areas with the real road route from the kitchen, metres, delta encoded */
const areas = read("areas").filter((a) => !["Bunju", "Kibamba"].includes(a.name)).map((a) => {
  const pts = simplify(a.line.map(([lon, lat]) => P({ lon, lat })), 0.02); let px = 0, pz = 0; const d = [];
  for (const [x, z] of pts) { const X = Math.round(x * 100), Z = Math.round(z * 100); d.push(X - px, Z - pz); px = X; pz = Z; }
  const [x, z] = P(a); return { id: a.name.toLowerCase().replace(/[^a-z]+/g, "-"), name: a.name, district: a.district, km: a.km, x: +x.toFixed(3), z: +z.toFixed(3), route: d.join(" ") };
});
fs.writeFileSync("src/data/areas.json", JSON.stringify(areas));
console.log("buildings", inBox.length, "of", boxes.length, "| land pts", nP, "rings", rings.length, "| roads", roads.length, "pts", nR, "| bin", (buf.length / 1024).toFixed(0) + "KB", "| areas", areas.length, (JSON.stringify(areas).length / 1024).toFixed(0) + "KB");
if (process.argv[3]) {
  const path = (r) => "M" + r.map(([x, z]) => `${x.toFixed(3)} ${z.toFixed(3)}`).join("L");
  const cols = ["#0B1B33", "#33475f", "#7b8ca0", "#aab6c2", "#d3dade"];
  const svg = (vb, w, h, d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}"><rect x="-40" y="-40" width="90" height="90" fill="#19A7B0"/>${rings.map((r) => `<path d="${path(r)}Z" fill="#F0E4C8"/>`).join("")}${roads.map((r) => `<path d="${path(r.p)}" fill="none" stroke="${cols[r.c]}" stroke-width="${d ? 0.012 : 0.09}"/>`).join("")}${d ? inBox.map((b) => `<rect x="${-b.w / 2000}" y="${-b.d / 2000}" width="${b.w / 1000}" height="${b.d / 1000}" transform="translate(${b.x} ${b.z}) rotate(${(b.t * 180) / Math.PI})" fill="${b.lev > 12 ? "#0B1B33" : b.lev > 5 ? "#F58220" : "#D8412F"}"/>`).join("") : areas.map((a) => `<circle cx="${a.x}" cy="${a.z}" r=".28" fill="#D8412F"/>`).join("")}</svg>`;
  fs.writeFileSync(process.argv[3] + "/region.svg", svg("-22 -20 40 34", 1000, 850, 0)); fs.writeFileSync(process.argv[3] + "/cbd.svg", svg("-2.6 -2.2 5 4", 1060, 850, 1));
}

/* Labels: road names, landmarks and districts, for the map sprites */
const labels = [];
const seenName = new Set();
const roadLabel = (w) => {
  const name = (w.tags?.name || "").trim();
  if (!name || seenName.has(name)) return;
  const pts = simplify(w.geometry.map(P), 0.01);
  if (pts.length < 2) return;
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  if (len < 0.5) return;
  // midpoint by length
  let half = len / 2, i = 1;
  while (i < pts.length - 1 && Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) < half) { half -= Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); i++; }
  const [x, z] = pts[i], [px, pz] = pts[i - 1];
  const angle = Math.atan2(z - pz, x - px);
  if (x < -26 || x > 30 || z < -24 || z > 30) return;
  seenName.add(name);
  labels.push({ name, x: +x.toFixed(3), z: +z.toFixed(3), angle: +angle.toFixed(3), kind: "road", size: RANK[w.tags.highway] <= 1 ? 2 : 1 });
};
for (const w of read("roads").elements) roadLabel(w);
for (const w of read("cbdroads").elements) roadLabel(w);

const KEEP = [
  [/ferry/i, "ferry"], [/market|genge/i, "market"], [/bus stand|bus terminal/i, "bus"], [/station/i, "station"],
  [/museum/i, "museum"], [/bridge/i, "bridge"], [/beach/i, "beach"], [/hospital/i, "hospital"],
  [/airport/i, "airport"], [/library/i, "library"],
];
const CURATED = [
  ["Kivukoni", "ferry"], ["Kigamboni Ferry", "ferry"], ["Bongoyo Island Ferry", "ferry"],
  ["Kariakoo", "market"], ["Tandale Market", "market"], ["Kisiwani Market Place", "market"], ["Genge la Vyakula", "market"],
  ["Dar es Salaam", "station"], ["Makumbusho Museum", "museum"], ["National Museum of Tanzania", "museum"],
  ["Mnazi Mmoja Hospital", "hospital"], ["National Central Library", "library"], ["Mwenge", "bus"],
  ["Posta Bus Stand", "bus"], ["kariakoo bus stand", "bus"], ["Kigamboni Bus Stand", "bus"], ["UDA Bus Terminal", "bus"],
  ["Nyerere Bridge", "bridge"], ["Tanzanite Bridge", "bridge"], ["Mwalimu Nyerere Bridge", "bridge"],
];
const places = read("places").elements;
const placePos = (e) => {
  if (e.center) return [e.center.lon, e.center.lat];
  if (e.geometry?.length) { const g = e.geometry; return [g.reduce((a, p) => a + p.lon, 0) / g.length, g.reduce((a, p) => a + p.lat, 0) / g.length]; }
  return null;
};
const placed = new Set();
const addLabel = (name, x, z, kind, size = 1) => {
  if (x < -26 || x > 30 || z < -24 || z > 30) return;
  if (labels.some((l) => Math.hypot(l.x - x, l.z - z) < 0.3)) return;
  placed.add(name);
  labels.push({ name, x: +x.toFixed(3), z: +z.toFixed(3), angle: 0, kind, size });
};
for (const [want, kind] of CURATED) {
  const e = places.find((x) => (x.tags?.name || "").toLowerCase() === want.toLowerCase());
  const pos = e && placePos(e);
  if (pos) { const [x, z] = P({ lon: pos[0], lat: pos[1] }); addLabel(want, x, z, kind); }
}
for (const e of places) {
  const t = e.tags || {}, name = (t.name || "").trim();
  if (!name || name.length < 4 || name.length > 34 || placed.has(name)) continue;
  const kind = KEEP.find(([re]) => re.test(t.tourism || t.amenity || t.natural || t.building || t.railway || ""));
  if (!kind) continue;
  const pos = placePos(e); if (!pos) continue;
  const [x, z] = P({ lon: pos[0], lat: pos[1] });
  addLabel(name, x, z, kind[1]);
}
for (const e of read("wards").elements) {
  if (e.tags.admin_level !== "5") continue;
  const [x, z] = P(e.center);
  labels.push({ name: e.tags.name.replace(" Municipal", "").replace(" MC", ""), x: +x.toFixed(3), z: +z.toFixed(3), angle: 0, kind: "district", size: 3 });
}
fs.writeFileSync("src/data/labels.json", JSON.stringify(labels));
console.log("labels", labels.length, JSON.stringify(labels).length, "bytes");
