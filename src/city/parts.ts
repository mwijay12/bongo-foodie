import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, ClampToEdgeWrapping, Color, CylinderGeometry,
  DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh,
  LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Path, PlaneGeometry, Quaternion, Shape,
  ShaderMaterial, Vector2, Vector3, type IUniform,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FLOOR, rng, type DarData } from "./dar";

export type Uniforms = Record<string, IUniform>;
const UP = new Vector3(0, 1, 0);
const HASH = /* glsl */ `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;

/* ---------- land, and how far every bit of sea is from it ---------- */

export interface Bounds { x: number; z: number; w: number; d: number }

export function landMesh(data: DarData, u: Uniforms) {
  const shapes = data.rings.map((r) => {
    const pts: Vector2[] = [];
    for (let i = 0; i < r.length; i += 2) pts.push(new Vector2(r[i], -r[i + 1]));
    return new Shape(pts);
  });
  const g = new ExtrudeGeometry(shapes, { depth: 0.06, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    s.uniforms.uLand = u.uLand;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uLand;")
      .replace("#include <color_fragment>", "diffuseColor.rgb = uLand;");
  };
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

/** Red: closeness to the shore in steps. Also returns the land mask, used to plant trees. */
export function shoreMap(data: DarData, b: Bounds, size: number, reach: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  const trace = () => {
    c.beginPath();
    for (const r of data.rings) {
      for (let i = 0; i < r.length; i += 2) {
        const x = ((r[i] - b.x) / b.w) * size, y = ((r[i + 1] - b.z) / b.d) * size;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.closePath();
    }
  };
  c.fillStyle = "#000";
  c.fillRect(0, 0, size, size);
  c.lineJoin = "round";
  trace();
  const steps = 4;
  for (let i = steps; i > 0; i--) {
    const v = Math.round(255 * (1 - i / (steps + 1)));
    c.strokeStyle = `rgb(${v},${v},${v})`;
    c.lineWidth = ((reach * Math.pow(i / steps, 1.35) * 2) / b.w) * size;
    c.stroke();
  }
  c.fillStyle = "#fff";
  c.fill();
  const t = new CanvasTexture(canvas);
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.minFilter = LinearFilter;
  t.flipY = false;
  return { texture: t, canvas, ctx: c };
}

export function waterMesh(size: number, u: Uniforms) {
  const g = new PlaneGeometry(size, size);
  g.rotateX(-Math.PI / 2);
  const m = new MeshLambertMaterial({ transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vW; uniform sampler2D uShore; uniform vec4 uBox; uniform vec3 uDeep, uShallow, uGlint; uniform float uTime, uWave, uAlpha;
${HASH}`)
      .replace("#include <color_fragment>", `
float near = texture2D(uShore, (vW.xz - uBox.xy) / uBox.zw).r;
vec3 sea = mix(uDeep, uShallow, near);
vec2 q = vW.xz * uWave;
float n = vnoise(q.yx * vec2(1.5, 7.5) + vec2(uTime * 0.15, uTime * 0.4)) * 0.55 + vnoise(q.yx * vec2(3.4, 15.0) - vec2(uTime * 0.25, uTime * 0.5)) * 0.45;
float fade = 1.0 - smoothstep(0.3, 1.2, max(fwidth(q.x * 15.0), fwidth(q.y * 3.4)));
sea = mix(sea, uGlint, smoothstep(0.74, 0.79, n) * 0.3 * fade);
sea *= 1.0 - smoothstep(0.32, 0.26, n) * 0.09 * fade;
diffuseColor = vec4(sea, uAlpha);`);
  };
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}

/* ---------- roads ---------- */

export function roadMesh(data: DarData, widths: number[], u: Uniforms, y = 0.075) {
  const pos: number[] = [], off: number[] = [], along: number[] = [], idx: number[] = [];
  let base = 0;
  data.roads.forEach(({ rank, pts }, id) => {
    const w = widths[rank];
    if (!w) return;
    const n = pts.length / 2;
    let d = id * 3.7;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let tx = pts[b * 2] - pts[a * 2], tz = pts[b * 2 + 1] - pts[a * 2 + 1];
      const L = Math.hypot(tx, tz) || 1;
      tx /= L; tz /= L;
      if (i) d += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
      for (const s of [-1, 1]) {
        pos.push(pts[i * 2], y + (4 - rank) * 0.004, pts[i * 2 + 1]);
        off.push(-tz * s * w * 0.5, tx * s * w * 0.5);
        along.push(d, s, rank);
      }
      if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2, base + i * 2 - 1, base + i * 2 + 1);
    }
    base += n * 2;
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute("aRoad", new BufferAttribute(new Float32Array(along), 3));
  g.setAttribute("aOff", new BufferAttribute(new Float32Array(off), 2));
  g.setIndex(idx);
  const m = new MeshLambertMaterial({ side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aRoad; attribute vec2 aOff; uniform float uRoadW; varying vec3 vRoad;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoad = aRoad; transformed.xz += aOff * uRoadW;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vRoad; uniform vec3 uRoad; uniform float uTime, uNight, uTraffic;\n${HASH}`)
      .replace("#include <color_fragment>", "diffuseColor.rgb = uRoad;")
      .replace("#include <emissivemap_fragment>", `
float big = 1.0 - smoothstep(2.4, 2.6, vRoad.z);
float dir = sign(vRoad.y);
float cell = vRoad.x * uTraffic - dir * uTime * (0.5 + 0.25 * big);
float car = step(0.62, h21(vec2(floor(cell), dir + vRoad.z))) * smoothstep(0.42, 0.5, fract(cell)) * smoothstep(0.75, 0.6, fract(cell));
float lane = smoothstep(0.15, 0.3, abs(vRoad.y)) * smoothstep(0.85, 0.7, abs(vRoad.y));
vec3 lamp = dir > 0.0 ? vec3(1.0, 0.86, 0.55) : vec3(1.0, 0.28, 0.12);
totalEmissiveRadiance += uNight * (vec3(1.0, 0.56, 0.2) * (0.16 + 0.16 * big) + car * lane * lamp * 1.6);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96), car * lane * big * (1.0 - uNight) * 0.9);`);
  };
  const mesh = new Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

/* ---------- buildings ---------- */

const pal = (...hex: string[]) => hex.map((h) => new Color(h));
const ROOFS = pal("#C8472C", "#DE6A38", "#B5442F", "#EDE6D6", "#4FA9A6", "#C9C2B0", "#E9D9B6", "#D25433");
const WALLS = pal("#F5EAD3", "#EBDDC0", "#F0D2B4", "#FBF7EE", "#E9E2D2");
const TOWERS = pal("#F9F6EE", "#8CCACB", "#EFE3CB", "#9BB9CB", "#FFFFFF", "#6FB3B8", "#F3D9B4");

export function buildings(data: DarData, count: number, u: Uniforms, heightScale = 1) {
  const n = Math.min(count, data.count);
  const g = new BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  const wall = new Uint8Array(n * 3), roof = new Uint8Array(n * 3), dim = new Float32Array(n * 4);
  const r = rng(7);
  const mesh = new InstancedMesh(g, facadeMaterial(u), n);
  const mat = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3();
  const put = (arr: Uint8Array, i: number, c: Color, k: number) => {
    const h = c.clone().convertLinearToSRGB();
    arr[i * 3] = Math.min(255, h.r * 255 * k);
    arr[i * 3 + 1] = Math.min(255, h.g * 255 * k);
    arr[i * 3 + 2] = Math.min(255, h.b * 255 * k);
  };
  for (let i = 0; i < n; i++) {
    const [x, z, w, d, a, lev] = data.boxes.subarray(i * 6, i * 6 + 6);
    const h = (lev < 3 ? lev * 1.15 : lev) * FLOOR * heightScale + 0.02;
    const seed = r();
    p.set(x, 0.05, z);
    q.setFromAxisAngle(UP, -a);
    s.set(w * 0.94, h, d * 0.94);
    mesh.setMatrixAt(i, mat.compose(p, q, s));
    dim.set([w, h, d, seed], i * 4);
    const tall = lev >= 7;
    const k = 0.9 + r() * 0.12;
    const wallC = tall ? TOWERS[Math.floor(r() * TOWERS.length)] : WALLS[Math.floor(r() * WALLS.length)];
    put(wall, i, wallC, k);
    put(roof, i, tall ? WALLS[Math.floor(r() * WALLS.length)] : lev > 3 && r() < 0.6 ? WALLS[4] : ROOFS[Math.floor(r() * ROOFS.length)], k);
  }
  g.setAttribute("aWall", new InstancedBufferAttribute(wall, 3, true));
  g.setAttribute("aRoof", new InstancedBufferAttribute(roof, 3, true));
  g.setAttribute("aDim", new InstancedBufferAttribute(dim, 4));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

const FACADE_V = `#include <common>
varying vec3 vP; varying vec3 vN0; varying vec3 vWall; varying vec3 vRoof; varying float vSeed;`;
const FACADE_F = (cw: string, fh: string) => /* glsl */ `
float top = step(0.5, abs(vN0.y));
float along = abs(vN0.x) > 0.5 ? vP.z : vP.x;
vec2 g2 = vec2(along / ${cw} + 0.5, vP.y / ${fh});
vec2 cell = floor(g2), f = fract(g2);
float win = smoothstep(0.16, 0.22, f.x) * smoothstep(0.84, 0.78, f.x) * smoothstep(0.24, 0.32, f.y) * smoothstep(0.86, 0.78, f.y);
float blur = smoothstep(0.35, 0.95, max(fwidth(g2.x), fwidth(g2.y)));
win = mix(win, 0.36, blur) * (1.0 - top);
float lamp = h21(cell + floor(vSeed * 97.0) + vec2(abs(vN0.x) * 31.0, vN0.z * 17.0));`;

function facadeMaterial(u: Uniforms) {
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `${FACADE_V}\nattribute vec3 aWall; attribute vec3 aRoof; attribute vec4 aDim; uniform float uGrow;`)
      .replace("#include <begin_vertex>", `
float grow = smoothstep(aDim.w * 0.6, aDim.w * 0.6 + 0.4, uGrow);
vec3 transformed = vec3(position.x, position.y * grow, position.z);
vWall = pow(aWall, vec3(2.2)); vRoof = pow(aRoof, vec3(2.2)); vN0 = normal; vSeed = aDim.w;
vP = vec3(position.x * aDim.x, position.y * aDim.y * grow, position.z * aDim.z);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `${FACADE_V}\nuniform float uNight;\n${HASH}`)
      .replace("#include <color_fragment>", `${FACADE_F("0.075", FLOOR.toFixed(3))}
vec3 base = mix(vWall, vRoof, top);
base *= 1.0 - win * 0.34 * (1.0 - uNight * 0.6);
base *= mix(0.66 + 0.34 * smoothstep(0.0, 0.3, vP.y), 1.0, top);
diffuseColor.rgb = base;`)
      .replace("#include <emissivemap_fragment>", `
float lit = mix(step(0.52, lamp), 0.46, blur);
vec3 warm = mix(vec3(1.0, 0.62, 0.22), vec3(0.72, 0.9, 1.0), step(0.86, fract(lamp * 7.3)));
totalEmissiveRadiance += uNight * win * lit * warm * 1.25;`);
  };
  return m;
}

/* ---------- the word: j i j i ---------- */

export function letterMaterial(u: Uniforms) {
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vP; varying vec3 vN0;\nattribute float aStem;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vN0 = normal;
vec4 wp = modelMatrix * vec4(position, 1.0);
vP = vec3(position.x, wp.y - modelMatrix[3].y * (1.0 - aStem), position.z);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vP; varying vec3 vN0; uniform vec3 uLetter; uniform float uNight, uGlow;\nconst float vSeed = 0.37;\n${HASH}`)
      .replace("#include <color_fragment>", `${FACADE_F("0.2", "0.26")}
diffuseColor.rgb = uLetter * (1.0 - win * 0.2 * (1.0 - uNight));`)
      .replace("#include <emissivemap_fragment>", `
totalEmissiveRadiance += uLetter * uGlow + uNight * win * step(0.45, lamp) * vec3(1.0, 0.72, 0.34) * 0.75;`);
  };
  return m;
}

/** Tower of width 1, from y 0 to 1. Scaled to height. */
export function stemGeometry(w: number, depth: number) {
  const g = new BoxGeometry(w, 1, depth);
  g.translate(0, 0.5, 0);
  g.setAttribute("aStem", new BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
  return g;
}

/** The foot of the j: a quarter turn to the reader's left. Its top meets the stem at y = 1.45w. */
export function hookGeometry(w: number, depth: number) {
  const ri = 0.45 * w, ro = 1.45 * w, cx = -w / 2 - ri;
  const s = new Shape();
  s.moveTo(w / 2, ro);
  s.absarc(cx, ro, ro, 0, -Math.PI / 2, true);
  s.lineTo(cx - 0.42 * w, 0);
  s.lineTo(cx - 0.42 * w, w);
  s.lineTo(cx, w);
  s.absarc(cx, ro, ri, -Math.PI / 2, 0, false);
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -depth / 2);
  g.setAttribute("aStem", new BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
  return g;
}

/* ---------- plates ---------- */

export function plateMaterial(color: Color) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uMap: { value: null }, uFlat: { value: color }, uMix: { value: 1 }, uDim: { value: 1 }, uAlpha: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
uniform sampler2D uMap; uniform vec3 uFlat; uniform float uMix, uDim, uAlpha; varying vec2 vUv;
void main(){
  float r = length(vUv * 2.0 - 1.0), aa = fwidth(r) * 1.2;
  float disc = 1.0 - smoothstep(0.985 - aa, 0.985, r);
  float ring = disc * smoothstep(0.42 * (1.0 - uMix) - aa, 0.42 * (1.0 - uMix), r);
  vec3 photo = texture2D(uMap, vUv).rgb * uDim;
  gl_FragColor = vec4(mix(uFlat, photo, uMix), ring * uAlpha);
  #include <colorspace_fragment>
}`,
  });
}

export function plateBack(radius: number) {
  const g = new CylinderGeometry(radius * 0.97, radius * 0.72, radius * 0.1, 64);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -radius * 0.055);
  return g;
}

/* ---------- green Dar ---------- */

export function trees(data: DarData, mask: CanvasRenderingContext2D, b: Bounds, max: number) {
  const cell = 0.3, nx = Math.floor(b.w / cell), nz = Math.floor(b.d / cell);
  const busy = new Uint8Array(nx * nz);
  const mark = (x: number, z: number, r: number) => {
    for (let i = Math.floor((x - r - b.x) / cell); i <= (x + r - b.x) / cell; i++)
      for (let j = Math.floor((z - r - b.z) / cell); j <= (z + r - b.z) / cell; j++)
        if (i >= 0 && j >= 0 && i < nx && j < nz) busy[j * nx + i] = 1;
  };
  for (let i = 0; i < data.count; i++) mark(data.boxes[i * 6], data.boxes[i * 6 + 1], Math.max(data.boxes[i * 6 + 2], data.boxes[i * 6 + 3]) * 0.42);
  for (const { pts } of data.roads)
    for (let i = 2; i < pts.length; i += 2) {
      const L = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]), n = Math.min(400, Math.ceil(L / cell));
      for (let k = 0; k <= n; k++) mark(pts[i - 2] + ((pts[i] - pts[i - 2]) * k) / n, pts[i - 1] + ((pts[i + 1] - pts[i - 1]) * k) / n, 0.06);
    }
  const size = mask.canvas.width, px = mask.getImageData(0, 0, size, size).data;
  const r = rng(21), spots: [number, number, number][] = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      if (busy[j * nx + i] || r() > 0.55) continue;
      const x = b.x + (i + r()) * cell, z = b.z + (j + r()) * cell;
      const k = (Math.floor(((z - b.z) / b.d) * size) * size + Math.floor(((x - b.x) / b.w) * size)) * 4;
      if (px[k] > 250) spots.push([x, z, 0.09 + r() * 0.12]);
    }
  while (spots.length > max) spots.splice(Math.floor(r() * spots.length), 1);
  const g = new IcosahedronGeometry(1, 0);
  g.scale(1, 0.82, 1);
  g.translate(0, 0.72, 0);
  const mesh = new InstancedMesh(g, new MeshLambertMaterial({ flatShading: true }), spots.length);
  const m = new Matrix4(), q = new Quaternion(), greens = pal("#3E8C4A", "#2F7440", "#5BA24E", "#79B04F", "#2B6B4A");
  spots.forEach(([x, z, s], i) => {
    mesh.setMatrixAt(i, m.compose(new Vector3(x, 0.05, z), q.setFromAxisAngle(UP, r() * 6), new Vector3(s, s * (0.9 + r() * 0.5), s)));
    mesh.setColorAt(i, greens[Math.floor(r() * greens.length)]);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Coconut palms along the real waterfront. */
export function palms(data: DarData, b: Bounds, max: number) {
  const leaf = new BufferGeometry();
  const v: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = 0.09;
    const tip = [c * 0.62, 1.32, s * 0.62], mid = [c * 0.34, 1.66, s * 0.34];
    v.push(0, 1.55, 0, mid[0] - s * w, mid[1], mid[2] + c * w, mid[0] + s * w, mid[1], mid[2] - c * w);
    v.push(mid[0] - s * w, mid[1], mid[2] + c * w, tip[0], tip[1], tip[2], mid[0] + s * w, mid[1], mid[2] - c * w);
  }
  leaf.setAttribute("position", new BufferAttribute(new Float32Array(v), 3));
  leaf.computeVertexNormals();
  const trunk = new CylinderGeometry(0.03, 0.05, 1.56, 5).toNonIndexed();
  trunk.translate(0, 0.78, 0);
  trunk.deleteAttribute("uv");
  const paint = (g: BufferGeometry, hex: string) => {
    const c = new Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute("color", new BufferAttribute(a, 3));
    return g;
  };
  const g = mergeGeometries([paint(leaf, "#3F8F45"), paint(trunk, "#8A6B4A")]);
  const r = rng(5), spots: [number, number][] = [];
  const ring = data.rings[0];
  for (let i = 2; i < ring.length; i += 2) {
    const x0 = ring[i - 2], z0 = ring[i - 1], dx = ring[i] - x0, dz = ring[i + 1] - z0, L = Math.hypot(dx, dz);
    for (let d = r() * 0.5; d < L; d += 0.32 + r() * 0.5) {
      // Land lies to the left of the coastline
      const x = x0 + (dx * d) / L + (dz / L) * (0.12 + r() * 0.22), z = z0 + (dz * d) / L - (dx / L) * (0.12 + r() * 0.22);
      if (x > b.x && x < b.x + b.w && z > b.z && z < b.z + b.d) spots.push([x, z]);
    }
  }
  while (spots.length > max) spots.splice(Math.floor(r() * spots.length), 1);
  const mesh = new InstancedMesh(g, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, flatShading: true }), spots.length);
  const m = new Matrix4(), q = new Quaternion(), e = new Quaternion(), axis = new Vector3(1, 0, 0);
  spots.forEach(([x, z], i) => {
    const s = 0.2 + r() * 0.12;
    q.setFromAxisAngle(UP, r() * 6.3).multiply(e.setFromAxisAngle(axis, (r() - 0.5) * 0.3));
    mesh.setMatrixAt(i, m.compose(new Vector3(x, 0.05, z), q, new Vector3(s, s, s)));
  });
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/* ---------- things that move ---------- */

export function dhow() {
  const g = new Group();
  const hull = new Shape();
  hull.moveTo(-1, 0.34);
  hull.quadraticCurveTo(-0.7, -0.02, -0.1, 0);
  hull.quadraticCurveTo(0.8, 0.02, 1.15, 0.46);
  hull.quadraticCurveTo(0.2, 0.18, -1, 0.34);
  const h = new ExtrudeGeometry(hull, { depth: 0.36, bevelEnabled: false });
  h.translate(0, 0, -0.18);
  const body = new Mesh(h, new MeshLambertMaterial({ color: "#7A4A2C", side: DoubleSide }));
  const sail = new Shape();
  sail.moveTo(-0.62, 0.42);
  sail.quadraticCurveTo(0.3, 0.7, 0.86, 0.5);
  sail.quadraticCurveTo(0.35, 1.5, -0.2, 2.3);
  sail.quadraticCurveTo(-0.5, 1.4, -0.62, 0.42);
  const s = new Mesh(new ExtrudeGeometry(sail, { depth: 0.02, bevelEnabled: false }), new MeshLambertMaterial({ color: "#FFF6E3", side: DoubleSide, emissive: "#FFF6E3", emissiveIntensity: 0.12 }));
  s.rotation.y = 0.12;
  const mast = new Mesh(new BoxGeometry(0.05, 1.7, 0.05), new MeshLambertMaterial({ color: "#5A3A24" }));
  mast.position.set(0.05, 1, 0);
  mast.rotation.z = 0.16;
  g.add(body, s, mast);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

export function ferry() {
  const g = new Group();
  const box = (w: number, h: number, d: number, y: number, c: string, x = 0) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshLambertMaterial({ color: c }));
    m.position.set(x, y, 0);
    m.castShadow = true;
    g.add(m);
  };
  box(1.5, 0.16, 0.5, 0.1, "#1E5F8C");
  box(1.3, 0.05, 0.46, 0.21, "#F7F3E8");
  box(0.42, 0.2, 0.4, 0.34, "#FFFFFF", -0.1);
  box(0.3, 0.05, 0.44, 0.47, "#F58220", -0.1);
  return g;
}

/** The house crows of Dar. They have noticed the plates. */
export function crows(n: number) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([0, 0, 0.16, 0, 0, -0.18, 0.4, 0, -0.03, 0, 0, 0.16, -0.4, 0, -0.03, 0, 0, -0.18]), 3));
  g.setAttribute("aWing", new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 0]), 1));
  const u: Uniforms = { uTime: { value: 0 } };
  const m = new MeshBasicMaterial({ color: "#0B1B33", side: DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aWing; uniform float uTime;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed.y += aWing * sin(uTime * 9.0 + float(gl_InstanceID) * 1.7) * 0.2;");
  };
  const mesh = new InstancedMesh(g, m, n);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  const r = rng(3);
  const birds = Array.from({ length: n }, () => ({ a: r() * 6.3, rad: 1.6 + r() * 4.2, y: 3 + r() * 3.6, v: 0.16 + r() * 0.16, s: 0.26 + r() * 0.18, w: r() * 6 }));
  const mat = new Matrix4(), q = new Quaternion(), p = new Vector3(), sc = new Vector3();
  return {
    mesh,
    update(t: number) {
      u.uTime.value = t;
      birds.forEach((b, i) => {
        const a = b.a + t * b.v;
        p.set(Math.cos(a) * b.rad * 1.5, b.y + Math.sin(t * 0.7 + b.w) * 0.4, Math.sin(a) * b.rad * 0.7);
        q.setFromAxisAngle(UP, -a);
        mesh.setMatrixAt(i, mat.compose(p, q, sc.setScalar(b.s)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Bajaji, about one unit long, facing +x. */
export function bajaji() {
  const g = new Group();
  const lam = (c: string) => new MeshLambertMaterial({ color: c, side: DoubleSide });
  const side = (pts: [number, number][], depth: number, c: string, holes?: [number, number][]) => {
    const s = new Shape(pts.map(([x, y]) => new Vector2(x, y)));
    if (holes) s.holes.push(new Path(holes.map(([x, y]) => new Vector2(x, y))));
    const e = new ExtrudeGeometry(s, { depth, bevelEnabled: false });
    e.translate(0, 0, -depth / 2);
    const m = new Mesh(e, lam(c));
    m.castShadow = true;
    g.add(m);
    return m;
  };
  side([[-0.5, 0.14], [0.3, 0.14], [0.52, 0.2], [0.5, 0.42], [0.34, 0.46], [0.1, 0.34], [-0.5, 0.38]], 0.44, "#F58220");
  side([[-0.5, 0.36], [-0.46, 0.8], [0.24, 0.8], [0.42, 0.44], [0.36, 0.42], [0.18, 0.72], [-0.38, 0.72], [-0.4, 0.36]], 0.46, "#0B1B33");
  side([[-0.52, 0.8], [0.27, 0.8], [0.2, 0.88], [-0.46, 0.88]], 0.52, "#FFC233");
  for (const [x, z] of [[-0.32, 0.22], [-0.32, -0.22], [0.36, 0]]) {
    const w = new Mesh(new CylinderGeometry(0.13, 0.13, 0.08, 18), lam("#1B1B1F"));
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.13, z);
    w.castShadow = true;
    g.add(w);
  }
  return g;
}

/* ---------- map labels ---------- */

import { CanvasTexture as CT, Sprite, SpriteMaterial, MeshBasicMaterial as MB, PlaneGeometry as PG, SphereGeometry as SG } from "three";
import type { Label } from "./dar";

function labelTexture(text: string, px: number, weight = 700) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = `${weight} ${px}px "Special Gothic", "Helvetica Neue", sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + px * 0.9;
  c.width = Math.min(1024, w);
  c.height = Math.ceil(px * 1.5);
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  g.strokeStyle = "rgba(251,255,254,0.92)";
  g.lineWidth = px * 0.34;
  g.strokeText(text, c.width / 2, c.height / 2 + px * 0.04);
  g.fillStyle = "#0B1B33";
  g.fillText(text, c.width / 2, c.height / 2 + px * 0.04);
  const t = new CT(c);
  t.anisotropy = 4;
  return { t, aspect: c.width / c.height };
}

/** Names lying on the ground, turned to follow the road. */
export function roadLabels(labels: Label[]) {
  const group = new Group();
  for (const l of labels.filter((x) => x.kind === "road")) {
    const { t, aspect } = labelTexture(l.name, l.size > 1 ? 44 : 34);
    const h = l.size > 1 ? 0.85 : 0.55;
    const m = new Mesh(
      new PG(h * aspect, h),
      new MB({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    m.rotation.set(-Math.PI / 2, 0, -l.angle);
    m.position.set(l.x * 10, 0.42, l.z * 10);
    m.renderOrder = 4;
    group.add(m);
  }
  return group;
}

/** Landmarks as little signs that always face you. */
export function placeLabels(labels: Label[]) {
  const group = new Group();
  const dot = new Mesh(new SG(0.14, 12, 8), new MeshBasicMaterial({ color: "#C23524" }));
  for (const l of labels.filter((x) => x.kind !== "road" && x.kind !== "district")) {
    const { t, aspect } = labelTexture(l.name, 40);
    const h = 0.62;
    const s = new Sprite(new SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    s.scale.set(h * aspect, h, 1);
    s.position.set(l.x * 10, 1.35, l.z * 10);
    s.renderOrder = 6;
    const d = dot.clone();
    d.position.set(l.x * 10, 0.5, l.z * 10);
    d.renderOrder = 6;
    group.add(s, d);
  }
  return group;
}

/** District names, large and quiet. */
export function districtLabels(labels: Label[]) {
  const group = new Group();
  for (const l of labels.filter((x) => x.kind === "district")) {
    const { t, aspect } = labelTexture(l.name.toUpperCase(), 54, 400);
    const h = 2.1;
    const m = new Mesh(
      new PG(h * aspect, h),
      new MB({ map: t, transparent: true, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    m.rotation.set(-Math.PI / 2, 0, 0);
    m.position.set(l.x * 10, 0.4, l.z * 10);
    m.renderOrder = 3;
    group.add(m);
  }
  return group;
}
