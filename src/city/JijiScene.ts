import {
  CircleGeometry, Color, Fog, Group, LinearMipmapLinearFilter, Mesh, MeshLambertMaterial, Quaternion, SRGBColorSpace, Texture, Vector3,
  type BufferGeometry, type ShaderMaterial,
} from "three";
import gsap from "gsap";
import { PHASES } from "../lib/time";
import { CityBase, clamp, lerp, smooth, T, type CityOptions } from "./base";
import { loadDar, type DarData } from "./dar";
import { crows, dhow, ferry, hookGeometry, letterMaterial, plateBack, plateMaterial, stemGeometry } from "./parts";
import { mixTheme, THEMES } from "./themes";

/** One full orbit around the word is one day in Dar. Measured in viewport heights of scroll. */
export const STORY = { hold: 0.2, travel: 0.9, rest: 0.6, chapters: 4 };
const SEG = STORY.travel + STORY.rest;
export const STORY_END = STORY.hold + SEG * STORY.chapters;
export const chapterRest = (i: number) => STORY.hold + SEG * i + STORY.travel + 0.12;

/** The word stands in the Indian Ocean, off Ocean Road, facing the open sea. */
const O = new Vector3(24.5, 0, -7.6);
const KINDS = ["j", "i", "j", "i"] as const;
const PHASE_HEX = ["#FFC233", "#F58220", "#D8412F", "#5FA8D3"];
const ORBIT = [196, 322, 374, 412].map((d) => (d * Math.PI) / 180);

interface Pose { at: Vector3; th: number; d: number; h: number; k: number; px: number; py: number }
interface Letter {
  parts: { stem: Mesh; hook: Mesh | null; plate: Group; face: Mesh<BufferGeometry, ShaderMaterial> }[];
  x: number;
  h: number;
  sink: number;
  spin: number;
  tilt: { x: number; y: number };
}
export interface Dot { x: number; y: number; r: number }

export class JijiScene extends CityBase {
  private word = new Group();
  private letters: Letter[] = [];
  private r = 1.4;
  private gap = 0.34;
  /** Stroke width of the letters, relative to the modelled width */
  private slim = 1;
  private portrait = false;
  private target = 0;
  private s = 0;
  private boats: { o: Group; from: Vector3; to: Vector3; speed: number; t: number }[] = [];
  private birds = crows(7);
  private fly = [0, 0, 0, 0].map(() => ({ t: 1, x: 0, y: 0, r: 0 }));
  private lastTheme = "";
  private chapter: number | null = -1;
  private hoverIndex = -1;
  private pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  onDots: ((dots: Dot[]) => void) | null = null;
  onChapter: ((i: number | null) => void) | null = null;

  static async create(canvas: HTMLCanvasElement, opts: CityOptions, plates: string[], step: () => void) {
    const scene = new JijiScene(canvas, await loadDar(), opts);
    step();
    await scene.loadPlates(plates);
    step();
    return scene;
  }

  private constructor(canvas: HTMLCanvasElement, data: DarData, opts: CityOptions) {
    super(canvas, data, opts, {
      bounds: { x: -26, z: -22, w: 62, d: 62 },
      roads: [0.2, 0.17, 0.14, 0.09, 0.055],
      heightScale: 1,
      trees: opts.small ? 1300 : 3200,
      palms: opts.small ? 70 : 170,
      water: 320,
      shore: { size: 1024, reach: 3.4 },
      shadow: { span: 46, at: [12, -5] },
      buildings: opts.small ? 6500 : 12000,
      wave: 1,
      traffic: 1.1,
    });
    const w = 1.2, depth = 1.05;
    const stem = stemGeometry(w, depth), hook = hookGeometry(w, depth), mat = letterMaterial(this.u);
    const face = new CircleGeometry(1, 96), back = plateBack(1), clay = new MeshLambertMaterial({ color: "#D9D3C4" });
    const mirror = new Group();
    mirror.scale.y = -1;
    this.word.add(mirror);
    this.letters = KINDS.map((k, i) => {
      const uniforms = plateMaterial(new Color(PHASE_HEX[i]));
      const parts = [this.word, mirror].map((parent) => {
        const s = new Mesh(stem, mat), h = k === "j" ? new Mesh(hook, mat) : null;
        const plate = new Group(), f = new Mesh<BufferGeometry, ShaderMaterial>(face, uniforms), b = new Mesh(back, clay);
        f.renderOrder = parent === mirror ? 0 : 5;
        plate.add(f, b);
        parent.add(s, plate);
        if (h) parent.add(h);
        if (parent !== mirror) [s, h, b].forEach((o) => o && (o.castShadow = o.receiveShadow = true));
        return { stem: s, hook: h, plate, face: f };
      });
      return { parts, x: 0, h: 3, sink: 0, spin: [-0.3, 0.1, 0.24, 0][i], tilt: { x: 0, y: 0 } };
    });
    this.word.position.copy(O);
    this.word.rotation.y = Math.PI / 2;
    this.scene.add(this.word);

    this.birds.mesh.position.copy(O);
    this.birds.mesh.visible = !opts.reduced;
    this.scene.add(this.birds.mesh);
    const boat = (o: Group, s: number, from: [number, number], to: [number, number], speed: number, t: number) => {
      o.scale.setScalar(s);
      this.scene.add(o);
      this.boats.push({ o, from: new Vector3(from[0], 0.02, from[1]), to: new Vector3(to[0], 0.02, to[1]), speed, t });
    };
    boat(dhow(), 0.95, [31, 15], [35, -22], 0.012, 0.22);
    boat(dhow(), 0.6, [21, 10], [20.5, -22], 0.01, 0.62);
    boat(dhow(), 0.75, [44, -30], [38, 26], 0.011, 0.35);
    // MV Magogoni's crossing, from the Kivukoni landing to Kigamboni
    boat(ferry(), 0.9, [16.6, 5.4], [18.8, 8.2], 0.05, 0.4);
  }

  private async loadPlates(urls: string[]) {
    await Promise.all(urls.map(async (src, i) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const t = new Texture(img);
      t.colorSpace = SRGBColorSpace;
      t.minFilter = LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      this.renderer.initTexture(t);
      this.letters[i].parts.forEach((p) => (p.face.material.uniforms.uMap.value = t));
    }));
  }

  protected layout() {
    this.portrait = this.aspect < 0.95;
    const p = this.portrait;
    const heights = p ? [3.4, 5.7, 3.1, 5.25] : [3.0, 3.75, 2.7, 3.4];
    const pitch = p ? 2.25 : 3.75;
    this.slim = p ? 0.8 : 1;
    this.r = p ? 1.5 : 1.5;
    this.gap = p ? 0.3 : 0.34;
    this.letters.forEach((l, i) => {
      // The first j reaches further left than its plate, so centre on the ink
      l.x = (i - 1.5) * pitch + (p ? 0.02 : 0.08);
      l.h = heights[i];
    });
  }

  /* ---------- outside world ---------- */

  setProgress(s: number, now = false) {
    this.target = s;
    if (now) this.s = s;
  }
  hover(i: number) {
    this.hoverIndex = i;
  }
  point(nx: number, ny: number) {
    this.pointer.x = nx;
    this.pointer.y = ny;
  }

  /** Dots leave the logo and become plates while the towers rise out of the sea. Positions are canvas pixels. */
  intro(from: Dot[] | null) {
    if (this.opts.reduced || this.s > 0.3) return;
    this.renderer.shadowMap.needsUpdate = true;
    gsap.fromTo(this.u.uGrow, { value: 0 }, { value: 1, duration: 2.2, ease: "power3.out", onUpdate: () => void (this.renderer.shadowMap.needsUpdate = true) });
    this.letters.forEach((l, i) => {
      l.sink = 1;
      gsap.to(l, { sink: 0, duration: 1.5, delay: 0.35 + i * 0.1, ease: "back.out(1.25)" });
      if (!from) return;
      const f = this.fly[i];
      Object.assign(f, { t: 0, ...from[i] });
      const u = l.parts[0].face.material.uniforms;
      u.uMix.value = 0;
      gsap.to(f, { t: 1, duration: 1.35, delay: i * 0.08, ease: "power3.inOut" });
      gsap.to(u.uMix, { value: 1, duration: 0.7, delay: 0.55 + i * 0.08, ease: "power2.inOut" });
      gsap.from(l, { spin: l.spin - 3.4, duration: 1.9, delay: i * 0.08, ease: "power3.out" });
    });
  }

  /* ---------- camera ---------- */

  private plateY(l: Letter) {
    return l.h + this.gap + this.r;
  }
  private world(x: number, y: number) {
    return this.word.localToWorld(new Vector3(x, y, 0));
  }

  private hero(): Pose {
    const p = this.portrait;
    const wide = (this.letters[3].x - this.letters[0].x + this.r * 2 + 0.3) / (2 * T * this.aspect * (p ? 0.96 : 0.86));
    const top = Math.max(...this.letters.map((l) => l.h)) + this.gap + this.r * 2;
    const tall = top / (2 * T * (p ? 0.56 : 0.69));
    const d = Math.max(wide, tall);
    const base = p ? -0.1 : -0.44;
    return { at: O.clone(), th: 0, d, h: p ? 2.6 : 2.1, k: 0, px: 0, py: base };
  }

  private chapterPose(i: number): Pose {
    const l = this.letters[i], p = this.portrait, y = this.plateY(l);
    const radius = p ? Math.min(0.8 * this.aspect, 0.4) : Math.min(0.58, 0.4 * this.aspect);
    const side = [1, -1, 1, -1][i];
    return {
      at: this.world(l.x, y), th: ORBIT[i], d: this.r / (T * radius), h: y - (p ? 1.5 : 1.35), k: p ? 0.5 : 0.42,
      px: p ? 0 : side * Math.min(0.42, 0.78 - radius / this.aspect), py: p ? 0.35 : 0.13,
    };
  }

  private pose(s: number): { pose: Pose; from: number; to: number; t: number } {
    const q = s - STORY.hold;
    const seg = clamp(Math.floor(q / SEG), 0, 3);
    const t = q <= 0 ? 0 : smooth(0, STORY.travel, q - seg * SEG);
    const a = seg === 0 ? this.hero() : this.chapterPose(seg - 1), b = this.chapterPose(seg);
    const arc = Math.sin(t * Math.PI);
    return {
      from: seg - 1, to: seg, t,
      pose: {
        at: a.at.clone().lerp(b.at, t), th: lerp(a.th, b.th, t), d: lerp(a.d, b.d, t) + arc * 4.5, h: lerp(a.h, b.h, t) + arc * 1.2,
        k: lerp(a.k, b.k, t), px: lerp(a.px, b.px, t), py: lerp(a.py, b.py, t),
      },
    };
  }

  protected frame(dt: number) {
    const damp = 1 - Math.exp(-dt * (this.opts.reduced ? 60 : 7.5));
    this.s += (this.target - this.s) * damp;
    if (Math.abs(this.target - this.s) < 0.0004) this.s = this.target;
    const { pose, from, to, t } = this.pose(this.s);

    // Light follows the camera round the day
    const now = PHASES.indexOf(this.opts.phase);
    const key = `${from}|${t.toFixed(3)}`;
    if (key !== this.lastTheme) {
      this.lastTheme = key;
      mixTheme(this.theme, THEMES[PHASES[from < 0 ? now : from]], THEMES[PHASES[to]], t);
      this.applyTheme();
    }

    // Camera
    const wobble = this.opts.reduced ? 0 : 1 - smooth(0.05, 0.5, this.s);
    this.pointer.sx += (this.pointer.x - this.pointer.sx) * (1 - Math.exp(-dt * 3));
    this.pointer.sy += (this.pointer.y - this.pointer.sy) * (1 - Math.exp(-dt * 3));
    const th = pose.th + this.pointer.sx * 0.05 * wobble;
    const h = pose.h - this.pointer.sy * 0.25 * wobble;
    const off = new Vector3(Math.sin(th) * pose.d, 0, Math.cos(th) * pose.d).applyAxisAngle(UP, Math.PI / 2);
    this.camera.position.set(pose.at.x + off.x, h, pose.at.z + off.z);
    this.camera.lookAt(pose.at.x, lerp(h, pose.at.y, pose.k), pose.at.z);
    this.aim(pose.at, pose.px, pose.py);
    const fog = this.scene.fog as Fog;
    fog.near = pose.d + 6;
    fog.far = pose.d + 62;

    // Letters
    const heroGone = this.s < STORY.hold ? 0 : smooth(0.02, 0.5, t);
    const inv = this.word.quaternion.clone().invert();
    this.letters.forEach((l, i) => {
      const away = from < 0 ? (i === to ? 0 : heroGone) : i === to ? 1 - smooth(0.35, 0.92, t) : i === from ? smooth(0.05, 0.6, t) : 1;
      const sink = Math.max(away, l.sink);
      const drop = -sink * (l.h + this.r * 2 + 1.2);
      const bob = this.opts.reduced ? 0 : Math.sin(this.time * 0.8 + i * 1.4) * 0.05;
      const hot = this.hoverIndex === i;
      l.tilt.x += ((hot ? -0.32 : 0) - l.tilt.x) * (1 - Math.exp(-dt * 8));
      l.tilt.y += ((hot ? 0.3 : 0) - l.tilt.y) * (1 - Math.exp(-dt * 8));
      if (!this.opts.reduced) l.spin += dt * (hot ? 0.9 : 0.035);
      l.parts.forEach((p, m) => {
        p.stem.visible = p.plate.visible = sink < 0.999;
        const foot = KINDS[i] === "j" ? 1.45 * 1.2 * this.slim : 0;
        p.stem.position.set(l.x, drop + foot, 0);
        p.stem.scale.set(this.slim, l.h - foot, this.slim);
        if (p.hook) {
          p.hook.visible = p.stem.visible;
          p.hook.position.set(l.x, drop, 0);
          p.hook.scale.setScalar(this.slim);
        }
        p.plate.position.set(l.x, this.plateY(l) + drop + bob, 0);
        p.plate.scale.setScalar(this.r * (hot ? 1.03 : 1));
        q1.copy(this.camera.quaternion).multiply(q2.setFromAxisAngle(X, l.tilt.x)).multiply(q2.setFromAxisAngle(UP, l.tilt.y)).multiply(q2.setFromAxisAngle(Z, l.spin));
        p.plate.quaternion.copy(inv).multiply(q1);
        if (m === 0 && this.fly[i].t < 1) {
          const f = this.fly[i], at = this.word.localToWorld(p.plate.position.clone()), e = f.t;
          const depth = this.toScreen(at).depth;
          const ray = v1.set((f.x / this.width) * 2 - 1, 1 - (f.y / this.height) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
          const fwd = this.camera.getWorldDirection(v2);
          const start = ray.multiplyScalar(depth / ray.dot(fwd)).add(this.camera.position);
          const r0 = (f.r * 2 * T * depth) / this.height;
          p.plate.position.copy(this.word.worldToLocal(start.lerp(at, e)));
          p.plate.position.y += Math.sin(e * Math.PI) * 0.7;
          p.plate.scale.setScalar(lerp(r0, this.r, e));
        }
        if (m === 0) p.face.material.uniforms.uDim.value = 1 - this.theme.night * 0.1;
      });
    });

    // Halo sits on whichever plate is the sun right now
    const sunOf = (i: number) => {
      const p = this.letters[i], v = v1.copy(p.parts[0].plate.position);
      this.word.localToWorld(v).project(this.camera);
      return [v.x, v.y];
    };
    const a = sunOf(from < 0 ? now : from), b = sunOf(to);
    const su = this.sky.material.uniforms;
    su.uSun.value.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t));
    const big = (this.r / (T * pose.d)) * 1.0;
    su.uStep.value = big * 1.12;
    su.uPulse.value = this.opts.reduced ? 0 : Math.sin(this.time * 0.6) * 0.012;

    // The crows leave when there is something to read
    this.birds.mesh.visible = !this.opts.reduced && this.s < 0.75;
    if (this.birds.mesh.visible) this.birds.update(this.time);
    this.boats.forEach((o) => {
      if (!this.opts.reduced) o.t += dt * o.speed;
      const k = 0.5 - 0.5 * Math.cos((o.t % 2) * Math.PI), back = o.t % 2 > 1;
      o.o.position.lerpVectors(o.from, o.to, k);
      o.o.position.y = 0.02 + Math.sin(this.time * 1.1 + o.t * 9) * 0.02;
      const dx = (o.to.x - o.from.x) * (back ? -1 : 1), dz = (o.to.z - o.from.z) * (back ? -1 : 1);
      o.o.rotation.set(0, Math.atan2(-dz, dx), Math.sin(this.time * 0.9 + o.t * 5) * 0.03);
    });

    this.onDots?.(this.letters.map((l) => {
      const p = this.toScreen(this.word.localToWorld(v1.copy(l.parts[0].plate.position)));
      return { x: p.x, y: p.y, r: p.unit * this.r };
    }));
    const q = this.s - STORY.hold;
    const inside = q <= 0.12 ? -1 : t > 0.8 ? to : t < 0.14 ? from : null;
    if (inside !== this.chapter) {
      this.chapter = inside;
      this.onChapter?.(inside);
    }
  }

  /** Read by the visual tests. */
  get state() {
    return { s: this.s, target: this.target, chapter: this.chapter };
  }
}

const UP = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
const v1 = new Vector3(), v2 = new Vector3();
const q1 = new Quaternion(), q2 = new Quaternion();
