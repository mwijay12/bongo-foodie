import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Fog, Group, Mesh, MeshLambertMaterial, ShaderMaterial, SphereGeometry, BoxGeometry, Vector3,
} from "three";
import gsap from "gsap";
import { KITCHEN } from "../data/areas";
import { CityBase, clamp, lerp, T, type CityOptions } from "./base";
import { loadDar, U, type DarData } from "./dar";
import { bajaji } from "./parts";

export interface Pad { left: number; right: number; top: number; bottom: number }
export interface Spot { x: number; y: number }
export interface Labels { kitchen: Spot; home: Spot | null; ride: Spot | null }

const TILT = (50 * Math.PI) / 180;

/** Dar from above: the real coastline and roads, and the road between the kitchen and one address. */
export class RamaniScene extends CityBase {
  private pts: Float32Array | null = null;
  private len: number[] = [];
  private line: Mesh<BufferGeometry, ShaderMaterial>;
  private halo: Mesh<BufferGeometry, ShaderMaterial>;
  private kitchen: Group;
  private home: Group;
  private bike = new Group();
  private at = new Vector3(-20, 0, -10);
  private d = 230;
  private goal = { at: new Vector3(-20, 0, -10), d: 190 };
  private pad: Pad = { left: 0, right: 0, top: 0, bottom: 0 };
  /** null loops the ride as a preview */
  private ride: number | null = null;
  private showRide = true;
  private loop = 0;
  private first = true;
  onLabels: ((l: Labels) => void) | null = null;

  static async create(canvas: HTMLCanvasElement, opts: CityOptions) {
    return new RamaniScene(canvas, await loadDar(), opts);
  }

  private constructor(canvas: HTMLCanvasElement, data: DarData, opts: CityOptions) {
    super(canvas, data, opts, {
      bounds: { x: -270, z: -260, w: 460, d: 460 },
      roads: [1.15, 0.9, 0.62, 0.16, 0],
      heightScale: 1.5,
      trees: 0,
      palms: 0,
      water: 2400,
      shore: { size: 1024, reach: 13 },
      shadow: { span: 60, at: [-2, -2] },
      buildings: opts.small ? 5000 : 11600,
      wave: 0.16,
      traffic: 0.22,
    });
    this.u.uAlpha.value = 1;
    this.scene.children.forEach((o) => o.renderOrder === 1 && (o.position.y = -0.6));
    if (opts.phase === "usiku") {
      // A map has to be read: lift the land out of the dark, keep the sea deep
      this.theme.land.set("#2F4E7E");
      this.theme.road.set("#8EA3C4");
      this.theme.sunPower = 1.9;
      this.theme.hemiPower = 2.3;
      this.applyTheme();
    }
    const ribbon = (color: string, width: number, y: number, order: number) => {
      const m = new Mesh(new BufferGeometry(), new ShaderMaterial({
        side: DoubleSide, depthTest: false, depthWrite: false,
        uniforms: { uColor: { value: new Color(color) }, uWidth: { value: 1 }, uK: { value: width }, uDraw: { value: 0 }, uTime: this.u.uTime, uDone: { value: 0 }, uTotal: { value: 1 } },
        vertexShader: `attribute vec2 aOff; attribute float aAlong; varying float vA; varying float vS; uniform float uWidth, uK;
void main(){ vA = aAlong; vS = sign(aOff.x + aOff.y * 0.001); vec3 p = position; p.xz += aOff * uWidth * uK; p.y = ${y.toFixed(2)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
        fragmentShader: `uniform vec3 uColor; uniform float uDraw, uDone, uTotal, uTime, uWidth, uK; varying float vA;
void main(){ if (vA > uDraw) discard; float along = vA * uTotal / uWidth;
  float dash = uK > 1.2 ? 0.0 : step(0.55, fract(along * 0.42 - uTime * 0.9)) * step(uDone, vA);
  gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.82, 0.36), dash), 1.0);
  #include <colorspace_fragment>
}`,
      }));
      m.frustumCulled = false;
      m.renderOrder = order;
      m.visible = false;
      this.scene.add(m);
      return m;
    };
    this.halo = ribbon("#0B1B33", 1.75, 0.3, 2);
    this.line = ribbon("#F58220", 1, 0.32, 3);

    const pin = (tower: string, dot: string) => {
      const g = new Group();
      const t = new Mesh(new BoxGeometry(0.34, 1, 0.34), new MeshLambertMaterial({ color: tower, emissive: tower, emissiveIntensity: 0.25 }));
      t.position.y = 0.5;
      const s = new Mesh(new SphereGeometry(0.34, 28, 20), new MeshLambertMaterial({ color: dot, emissive: dot, emissiveIntensity: 0.45 }));
      s.position.y = 1.46;
      [t, s].forEach((m) => {
        m.renderOrder = 5;
        m.material.depthTest = true;
        g.add(m);
      });
      this.scene.add(g);
      return g;
    };
    this.kitchen = pin("#0B1B33", "#F58220");
    this.kitchen.position.set(KITCHEN.x * U, 0.1, KITCHEN.z * U);
    this.home = pin("#CC3B2A", "#FFC233");
    this.home.visible = false;
    const body = bajaji();
    body.traverse((o) => (o.renderOrder = 6));
    this.bike.add(body);
    this.bike.visible = false;
    this.scene.add(this.bike);
    this.fit();
  }

  setPad(p: Partial<Pad>) {
    this.pad = { ...this.pad, ...p };
    this.fit();
  }

  /** x, z pairs in kilometres, from the kitchen to the door */
  setRoute(km: Float32Array | null) {
    this.pts = km ? km.map((v) => v * U) : null;
    this.line.visible = this.halo.visible = this.home.visible = !!km;
    if (!this.pts) {
      this.bike.visible = false;
      return this.fit();
    }
    const p = this.pts, n = p.length / 2;
    this.len = [0];
    for (let i = 1; i < n; i++) this.len.push(this.len[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]));
    const total = this.len[n - 1] || 1;
    const pos = new Float32Array(n * 6), off = new Float32Array(n * 4), along = new Float32Array(n * 2), idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const tx = p[b * 2] - p[a * 2], tz = p[b * 2 + 1] - p[a * 2 + 1], L = Math.hypot(tx, tz) || 1;
      for (let s = 0; s < 2; s++) {
        const k = s ? 0.5 : -0.5;
        pos.set([p[i * 2], 0, p[i * 2 + 1]], (i * 2 + s) * 3);
        off.set([(-tz / L) * k, (tx / L) * k], (i * 2 + s) * 2);
        along[i * 2 + s] = this.len[i] / total;
      }
      if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    for (const m of [this.halo, this.line]) {
      m.geometry.dispose();
      const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(pos, 3));
      g.setAttribute("aOff", new BufferAttribute(off, 2));
      g.setAttribute("aAlong", new BufferAttribute(along, 1));
      g.setIndex(idx);
      m.geometry = g;
      m.material.uniforms.uTotal.value = total;
      gsap.killTweensOf(m.material.uniforms.uDraw);
      gsap.fromTo(m.material.uniforms.uDraw, { value: this.opts.reduced ? 1.01 : 0 }, { value: 1.01, duration: this.opts.reduced ? 0 : 1.5, delay: this.first ? 0 : 0.25, ease: "power2.inOut" });
    }
    this.home.position.set(p[n * 2 - 2], 0.1, p[n * 2 - 1]);
    this.loop = 0;
    this.fit();
  }

  setRide(p: number | null, visible = true) {
    this.ride = p;
    this.showRide = visible;
  }

  private fit() {
    const p = this.pts, open = { x: 1 - this.pad.left - this.pad.right, y: 1 - this.pad.top - this.pad.bottom };
    if (!p) {
      this.goal.at.set(-26, 0, -22);
      this.goal.d = Math.max(150, 120 / (2 * T * Math.max(0.3, this.aspect) * open.x));
    } else {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < p.length; i += 2) {
        x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]);
        z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]);
      }
      const w = x1 - x0 + 6, h = (z1 - z0) * Math.sin(TILT) + 8;
      const need = Math.max(w / (2 * T * this.aspect * open.x * 0.8), h / (2 * T * open.y * 0.66));
      this.goal.at.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      this.goal.d = clamp(need, 42, 420);
    }
    if (this.first || this.opts.reduced) {
      this.at.copy(this.goal.at);
      this.d = this.goal.d * (this.opts.reduced ? 1 : 1.18);
      if (p) this.first = false;
    }
  }

  protected layout() {
    this.fit();
  }

  private along(p: number, out: Vector3) {
    const pts = this.pts!, n = this.len.length, want = clamp(p) * this.len[n - 1];
    let i = 1;
    while (i < n - 1 && this.len[i] < want) i++;
    const t = clamp((want - this.len[i - 1]) / (this.len[i] - this.len[i - 1] || 1));
    out.set(lerp(pts[i * 2 - 2], pts[i * 2], t), 0.34, lerp(pts[i * 2 - 1], pts[i * 2 + 1], t));
    return Math.atan2(-(pts[i * 2 + 1] - pts[i * 2 - 1]), pts[i * 2] - pts[i * 2 - 2]);
  }

  protected frame(dt: number) {
    const k = 1 - Math.exp(-dt * (this.opts.reduced ? 60 : 2.6));
    this.at.lerp(this.goal.at, k);
    this.d += (this.goal.d - this.d) * k;
    const turn = this.opts.reduced ? 0 : Math.sin(this.time * 0.12) * 0.09;
    const flat = Math.cos(TILT) * this.d;
    this.camera.position.set(this.at.x + Math.sin(turn) * flat, Math.sin(TILT) * this.d, this.at.z + Math.cos(turn) * flat);
    this.camera.lookAt(this.at);
    // Tight depth range, or the low coast flickers against the sea when zoomed out
    this.camera.near = this.d * 0.25;
    this.camera.far = this.d * 7;
    this.aim(this.at, this.pad.left - this.pad.right, this.pad.bottom - this.pad.top);
    const fog = this.scene.fog as Fog;
    fog.near = this.d * 1.5;
    fog.far = this.d * 3.4;
    this.sky.visible = false;
    this.scene.background = fog.color;

    const w = clamp(this.d / 105, 0.32, 3);
    this.u.uRoadW.value = w;
    this.line.material.uniforms.uWidth.value = this.halo.material.uniforms.uWidth.value = this.d * 0.0125;
    const s = this.d * 0.036;
    this.kitchen.scale.setScalar(s);
    this.home.scale.setScalar(s * clamp((this.line.material.uniforms.uDraw.value - 0.85) * 7));

    let rideSpot: Spot | null = null;
    this.bike.visible = !!this.pts && this.showRide && this.line.material.uniforms.uDraw.value > 0.9;
    if (this.pts && this.bike.visible) {
      if (this.ride === null) this.loop = this.opts.reduced ? 0.5 : (this.loop + dt / 9) % 1.15;
      const p = this.ride ?? Math.min(1, this.loop);
      const yaw = this.along(p, this.bike.position);
      let diff = yaw - this.bike.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.bike.rotation.y += diff * (1 - Math.exp(-dt * 9));
      this.bike.scale.setScalar(this.d * 0.05);
      this.line.material.uniforms.uDone.value = this.ride === null ? 0 : p;
      rideSpot = this.toScreen(v.copy(this.bike.position));
    }
    this.onLabels?.({
      kitchen: this.toScreen(v.copy(this.kitchen.position).setY(s * 1.9)),
      home: this.pts ? this.toScreen(v.copy(this.home.position).setY(s * 1.9)) : null,
      ride: rideSpot,
    });
  }
}
const v = new Vector3();
