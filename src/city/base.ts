import {
  Color, DirectionalLight, Fog, HemisphereLight, Matrix4, Mesh, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, type InstancedMesh, type Object3D,
} from "three";
import type { PhaseId } from "../lib/time";
import type { DarData } from "./dar";
import { buildings, districtLabels, landMesh, palms, placeLabels, roadLabels, roadMesh, shoreMap, trees, waterMesh, type Bounds, type Uniforms } from "./parts";
import { cloneTheme, THEMES, type Theme } from "./themes";

export interface CityOptions {
  small: boolean;
  reduced: boolean;
  phase: PhaseId;
}

export interface CityConfig {
  bounds: Bounds;
  roads: number[];
  heightScale: number;
  trees: number;
  palms: number;
  water: number;
  shore: { size: number; reach: number };
  shadow: { span: number; at: [number, number] };
  buildings: number;
  /** Ripple density on the water */
  wave: number;
  traffic: number;
}

export const FOV = 30;
export const T = Math.tan((FOV * Math.PI) / 360);
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const SKY = /* glsl */ `
uniform vec3 uZenith, uHorizon, uHalo; uniform vec2 uSun; uniform float uAspect, uLine, uStep, uPulse; varying vec2 vP;
void main(){
  float y = clamp((vP.y - uLine) / (1.2 - uLine), 0.0, 1.0);
  vec3 c = mix(uHorizon, uZenith, pow(y, 0.62));
  float d = length((vP - uSun) * vec2(uAspect, 1.0)) - uPulse;
  float aa = fwidth(d) * 1.5;
  float a = 0.0;
  for (int i = 1; i < 5; i++) { float r = uStep * float(i) * (0.8 + 0.2 * float(i)); a += (0.26 - 0.045 * float(i)) * (1.0 - smoothstep(r - aa, r, d)); }
  c = mix(c, uHalo, a * smoothstep(-0.02, 0.16, vP.y - uLine + 0.02));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;

/** The real city, its light and its sky. Both scenes stand on this. */
export abstract class CityBase {
  protected renderer: WebGLRenderer;
  protected scene = new Scene();
  protected camera = new PerspectiveCamera(FOV, 1, 0.8, 700);
  protected sun = new DirectionalLight();
  protected hemi = new HemisphereLight();
  protected theme: Theme;
  protected sky: Mesh<PlaneGeometry, ShaderMaterial>;
  protected town: InstancedMesh;
  protected u: Uniforms;
  protected aspect = 1;
  protected time = 0;
  protected width = 1;
  protected height = 1;
  protected disposed = false;
  running = true;
  private ratio: number;
  private frames = 0;
  private shadowTick = 0;
  private shadowLate = 0;
  private spent = 0;

  constructor(canvas: HTMLCanvasElement, protected data: DarData, protected opts: CityOptions, protected cfg: CityConfig) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.ratio = Math.min(window.devicePixelRatio || 1, opts.small ? 1.6 : 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.theme = cloneTheme(THEMES[opts.phase]);

    const { bounds: b } = cfg;
    const shore = shoreMap(data, b, cfg.shore.size, cfg.shore.reach);
    this.u = {
      uTime: { value: 0 }, uNight: { value: 0 }, uGlow: { value: 0 }, uGrow: { value: 1 }, uTraffic: { value: cfg.traffic }, uRoadW: { value: 1 },
      uLand: { value: this.theme.land }, uRoad: { value: this.theme.road }, uLetter: { value: this.theme.letter },
      uDeep: { value: this.theme.deep }, uShallow: { value: this.theme.shallow }, uGlint: { value: new Color("#fff") },
      uShore: { value: shore.texture }, uBox: { value: new Vector4(b.x, b.z, b.w, b.d) }, uWave: { value: cfg.wave }, uAlpha: { value: 0.88 },
    };

    this.sky = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        depthWrite: false,
        uniforms: {
          uZenith: { value: this.theme.zenith }, uHorizon: { value: this.theme.horizon }, uHalo: { value: this.theme.halo },
          uSun: { value: new Vector2(0, 0.4) }, uAspect: { value: 1 }, uLine: { value: 0 }, uStep: { value: 0.34 }, uPulse: { value: 0 },
        },
        vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }",
        fragmentShader: SKY,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;

    this.town = buildings(data, cfg.buildings, this.u, cfg.heightScale);
    this.scene.add(this.sky, landMesh(data, this.u), waterMesh(cfg.water, this.u), roadMesh(data, cfg.roads, this.u), this.town);
    if (data.labels) this.scene.add(roadLabels(data.labels), placeLabels(data.labels), districtLabels(data.labels));
    if (cfg.trees) this.scene.add(trees(data, shore.ctx, b, cfg.trees));
    if (cfg.palms) this.scene.add(palms(data, b, cfg.palms));

    const s = this.sun.shadow;
    s.mapSize.set(opts.small ? 1024 : 2048, opts.small ? 1024 : 2048);
    s.camera.left = s.camera.bottom = -cfg.shadow.span / 2;
    s.camera.right = s.camera.top = cfg.shadow.span / 2;
    s.camera.near = 1;
    s.camera.far = 160;
    s.bias = -0.0006;
    s.normalBias = 0.03;
    this.sun.castShadow = true;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scene.fog = new Fog("#fff", 20, 90);
    this.applyTheme();
  }

  protected applyTheme() {
    const t = this.theme;
    this.sun.color.copy(t.sun);
    this.sun.intensity = t.sunPower;
    this.sun.target.position.set(this.cfg.shadow.at[0], 0, this.cfg.shadow.at[1]);
    this.sun.position.copy(t.dir).multiplyScalar(80).add(this.sun.target.position);
    this.hemi.color.copy(t.hemiSky);
    this.hemi.groundColor.copy(t.hemiGround);
    this.hemi.intensity = t.hemiPower;
    (this.scene.fog as Fog).color.copy(t.horizon);
    this.u.uNight.value = t.night;
    this.u.uGlow.value = t.glow;
    (this.u.uGlint.value as Color).copy(t.horizon).lerp(t.shallow, 0.25);
    // Phones redraw shadows on every fourth step of a moving sun, then once more when it rests
    if (!this.opts.small || this.shadowTick++ % 4 === 0) this.renderer.shadowMap.needsUpdate = true;
    else {
      window.clearTimeout(this.shadowLate);
      this.shadowLate = window.setTimeout(() => (this.renderer.shadowMap.needsUpdate = true), 140);
    }
  }

  resize(w: number, h: number) {
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = this.aspect;
    this.sky.material.uniforms.uAspect.value = this.aspect;
    this.layout();
  }
  protected abstract layout(): void;
  protected abstract frame(dt: number): void;

  /** Aim at a point, then slide the picture so the point lands on (px, py) in screen space. Verticals stay vertical. */
  protected aim(at: Vector3, px: number, py: number) {
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const p = tmp.copy(at).project(this.camera);
    const sx = px - p.x, sy = py - p.y;
    this.camera.projectionMatrix.elements[8] = -sx;
    this.camera.projectionMatrix.elements[9] = -sy;
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    const pitch = Math.asin(clamp(this.camera.getWorldDirection(tmp).y, -0.999, 0.999));
    this.sky.material.uniforms.uLine.value = -Math.tan(pitch) / T + sy;
  }

  /** World point to canvas pixels, with the pixel size of one world unit there. */
  protected toScreen(p: Vector3) {
    const depth = tmp.copy(p).applyMatrix4(view.copy(this.camera.matrixWorldInverse)).z * -1;
    tmp.copy(p).project(this.camera);
    return { x: (tmp.x * 0.5 + 0.5) * this.width, y: (0.5 - tmp.y * 0.5) * this.height, unit: this.height / (2 * T * depth), depth };
  }

  update(dt: number) {
    if (!this.running || this.disposed || this.width < 2) return;
    this.adapt(dt);
    dt = Math.min(dt, 0.05);
    this.time += this.opts.reduced ? 0 : dt;
    this.u.uTime.value = this.time;
    this.frame(dt);
    this.renderer.render(this.scene, this.camera);
  }

  /** Trades resolution for smoothness on slower phones, one step at a time. */
  private adapt(dt: number) {
    this.frames += 1;
    this.spent += Math.min(dt, 0.25);
    if (this.frames < 50) return;
    const average = this.spent / this.frames;
    this.frames = this.spent = 0;
    if (average < 1 / 38 || this.ratio <= 0.75) return;
    this.ratio = Math.max(0.75, this.ratio * 0.8);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
  }

  dispose() {
    this.disposed = true;
    window.clearTimeout(this.shadowLate);
    this.scene.traverse((o: Object3D) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      mats.forEach((x) => {
        const map = (x as ShaderMaterial).uniforms?.uMap?.value;
        map?.dispose?.();
        x.dispose();
      });
    });
    this.u.uShore.value.dispose();
    this.sun.shadow.map?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

const tmp = new Vector3();
const view = new Matrix4();
