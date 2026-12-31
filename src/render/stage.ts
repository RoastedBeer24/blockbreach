// 장면: 맵, 사람, 떨어진 총, 날아가는 섬광탄, 손전등. 세계의 일을 받아 그림과 이펙트로 옮긴다.
import * as THREE from "three";
import { JOINTS } from "../art/model/people";
import { DRINKS } from "../art/model/drinks";
import { POINTS } from "../art/model/points";
import { hidden } from "../sim/parts";
import { seatOf } from "./fit";
import { GUNS, THROWS } from "../sim/arms";
import { clamp, damp, fwd, lerp, v3, wrap, type V3 } from "../sim/math";
import { stat, type Actor, type Ev, type World } from "../sim/world";
import { CASING, FxLayer } from "./fx";
import { Canteen } from "./canteen";
import { GasLayer } from "./gas";
import { Level, nearFirst } from "./level";
import { ambient, FLASHES, modelMaterial, shared, SPOTS } from "./material";
import { Bottle } from "./bottle";
import { Wet } from "./wet";
import { Night } from "./night";
import { dress, goggle } from "./wear";
import { discard, geometry, loadModel, textureOf } from "./models";
import { Rig } from "./pose";
import { type Act, ViewModel } from "./view";

const HEAD = JOINTS.findIndex((j) => j.name === "head");
interface Man { rig: Rig; /** 주무기 (탄창 주머니가 따라간다) */ main: string; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; gun: string; gmesh: THREE.Mesh | null; gmat: THREE.ShaderMaterial | null; glow: THREE.Sprite; shade: THREE.Mesh }
export class Stage {
  canteen: Canteen | null = null; /** 자판기 앞으로 다가간 정도 */ private zoom = 0; near = false; /** 3인칭 (본부에서만) */ third = false; /** 내가 든 마실 것 */ holding: { item: string; sip: boolean; open: boolean; left: number; slosh: [number, number]; gulp: number } | null = null; private back3 = 0;
  readonly gl: THREE.WebGLRenderer; readonly cam = new THREE.PerspectiveCamera(74, 1.6, 0.04, 140); private scene = new THREE.Scene(); level!: Level; readonly fx = new FxLayer(); readonly view: ViewModel;
  private men = new Map<number, Man>(); private gunGeo = new Map<string, { g: THREE.BufferGeometry; t: THREE.Texture; n: number; names: string[] }>(); private loose: { bang: number; m: THREE.Object3D }[] = []; private bangs: THREE.Mesh[] = []; private targets: { m: THREE.Group }[] = [];
  private shake = 0; private dip = 0; private lean3 = 0; blood = true; private pools = new Map<number, { t: number; i: number; seed: number }>(); private wounds = new Map<number, { n: number; to: number[] }>(); private heat = 0; private smokeT = 0; private eject: { t: number; gun: string }[] = []; private mags: { m: THREE.Mesh; mat: THREE.ShaderMaterial; p: THREE.Vector3; v: number; vx: number; vz: number; yaw: number; tilt: number; t: number }[] = []; private eyeY = 0; private eyeSet = false; private power = 1; fov = 74; scope = -1; flashK = 0; glowTex: THREE.Texture; private scale = 1; private camRoll = 0; private step = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); this.gl.setOpaqueSort(nearFirst); this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; THREE.ColorManagement.enabled = false; this.gl.autoClear = false; this.gl.setClearColor(0x05070c);
    const px = new Uint8Array(32 * 32 * 4); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5) / 15.5, k = Math.max(0, 1 - d), v = Math.floor((k * k * 0.75 + (d < 0.16 ? 0.6 : 0)) * 8) / 8; px.set([235 * v, 242 * v, 255 * v, 255], (y * 32 + x) * 4); } const t = new THREE.DataTexture(px.map((v) => Math.min(255, v)), 32, 32, THREE.RGBAFormat); t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.glowTex = t;
    this.view = new ViewModel(this.fx.viewRoot); this.scene.add(this.fx.root, this.wet.root, this.smoke.mesh);
  }
  async load(w: World, step: (k: number) => void): Promise<void> {
    for (const m of this.men.values()) { discard(m.mesh, m.glow); this.scene.remove(m.shade); if (m.gmesh) { this.scene.remove(m.gmesh); m.gmat?.dispose(); } } this.men.clear(); for (const q of this.goggles.values()) this.scene.remove(q.m); this.goggles.clear(); for (const q of this.masks.values()) this.scene.remove(q.m); this.masks.clear(); for (const q of this.bangs) this.scene.remove(q); this.bangs.length = 0; for (const q of this.slung.values()) this.scene.remove(q.m); this.slung.clear(); this.dim = 0; this.around.x = this.around.y = 0; for (const l of this.loose) this.scene.remove(l.m); this.loose = []; for (const b of this.bangs) this.scene.remove(b); this.bangs = []; discard(...this.targets.map((q) => q.m)); this.targets = [];
    if (this.level) { this.scene.remove(this.level.root); this.level.dispose(); }
    this.level = await Level.load(w.map, w.sp, (k) => step(k * 0.6)); this.scene.add(this.level.root); this.power = w.power ? 1 : 0; this.eyeSet = false; this.fx.reset(); this.floor = (p) => w.sp.ground(p.x, p.y + 0.1, p.z, 0.03); this.pools.clear(); this.wounds.clear(); this.heat = 0; this.eject = []; for (const q of this.mags) this.scene.remove(q.m); this.mags = []; this.view.onMag = (g) => this.dropMag(w, g);
    this.wet.clear(); await this.makeLids(w); this.canteen?.dispose(); this.zoom = 0; this.near = false; this.canteen = await Canteen.make(w.map.def.props); if (this.canteen) { this.scene.add(this.canteen.root); this.canteen.onSteam = (p) => this.fx.spawn("wisp1", p, 0.12, { lit: true, mul: 0.35 }); for (const d of ["cup", ...DRINKS.map((q) => `drink_${q.id}`)]) await this.gun(d); }
    for (const g of ["m4a1", "mp5a5", "r870", "glock17", "wasr10", "m500", "m10", "knife", "strongarm", "flashbang", "chaser", "canister", "stinger", "c50", "ram", "cuffs", "cat", "pvs31"]) await this.gun(g); step(0.8);
    this.third = false; this.back3 = 0; this.holding = null; for (const a of w.actors) if (a !== w.me || !w.mission) await this.man(a);
    for (const q of w.targets) { const m = await loadModel("target"), g = new THREE.Group(), mesh = new THREE.Mesh(geometry(m), modelMaterial(textureOf(m), 0)); g.position.set(q.x, 0, q.z); g.add(mesh); this.scene.add(g); this.targets.push({ m: g }); }
    step(1); this.resize();
  }
  private async gun(id: string) { let q = this.gunGeo.get(id); if (!q) { const m = await loadModel(id); this.gunGeo.set(id, (q = { g: geometry(m), t: textureOf(m), n: m.bones.length, names: m.bones.map((b) => b.name) })); } return q; }
  private gunMesh(id: string): { m: THREE.Mesh; mat: THREE.ShaderMaterial } { const q = this.gunGeo.get(id)!, mat = modelMaterial(q.t, q.n, { shine: true, rim: 0.15 }), m = new THREE.Mesh(q.g, mat); m.frustumCulled = false; return { m, mat }; }
  private async man(a: Actor): Promise<void> {
    const m = await loadModel(a.model), mat = modelMaterial(textureOf(m), m.bones.length, { rim: a.side === "cop" ? 0.28 : 0.4, shine: true, blood: true }), mesh = new THREE.Mesh(geometry(m), mat); mesh.frustumCulled = false; this.scene.add(mesh);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.setScalar(0.3); glow.visible = false; this.scene.add(glow); const shade = new THREE.Mesh(this.shadeGeo, this.shadeMat); shade.renderOrder = 2; this.scene.add(shade); this.men.set(a.id, { main: "mp5a5", shade, rig: new Rig(), mesh, mat, gun: "", gmesh: null, gmat: null, glow });
  }
  /** 발밑의 그림자. 가운데가 짙고 가장자리로 갈수록 옅다. */
  private shadeGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); private shadeMat = (() => { const n = 24, px = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - 11.5, y - 11.5) / 11.5, k = Math.max(0, 1 - d); px[(y * n + x) * 4 + 3] = Math.floor(Math.min(1, k * 1.5) * 9) / 9 * 165; } const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); })();
  resize(): void { const w = innerWidth, h = innerHeight; this.gl.setPixelRatio(Math.min(devicePixelRatio, 2) * this.scale); this.gl.setSize(w, h, false); this.cam.aspect = this.view.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.view.cam.updateProjectionMatrix(); }
  setScale(k: number): void { if (k !== this.scale) { this.scale = k; this.resize(); } }
  /** 세계에서 벌어진 일. */
  event(w: World, e: Ev): void {
    const me = w.me;
    if (e.t === "shot") {
      const a = w.actors[e.id], held = w.gunOf(a), G = held?.id === e.gun ? stat(held) : GUNS[e.gun], mine = a === me && !this.third, hush = e.quiet ? 0.3 : 1, M = new THREE.Vector3(), lit = w.sp.clear(v3(this.cam.position.x, this.cam.position.y, this.cam.position.z), e.from), quiet = e.gun === "taser7" || e.gun === "knife", big = !!G.spread, name = big ? `shot${Math.floor(Math.random() * 2)}` : `${G.pistol || e.gun === "mp5a5" ? "pistol" : "rifle"}${Math.floor(Math.random() * 3)}`;
      if (mine) {
        M.copy(this.port(this.view.muzzle)); if (e.gun === "taser7") this.fx.spawn("zap", this.view.muzzle, 0.25, { view: true }); else if (!quiet) { this.fx.spawn(name, this.view.muzzle.clone().addScaledVector(this.view.muzzleDir, 0.03), (me.ads > 0.6 ? 0.2 : 0.3) * (big ? 1.5 : 1) * (0.85 + Math.random() * 0.3) * (e.quiet ? 0.42 : 1), { view: true, roll: (Math.random() - 0.5) * 0.7 }); this.shake = Math.min(1, this.shake + G.kick * 9); this.heat = Math.min(9, this.heat + (big ? 5 : G.pistol ? 1 : 1.3)); this.smokeT = 0.05; }
        this.view.fired(w.t, e.gun, me.ads, G.kick / GUNS[e.gun].kick); if (CASING[e.gun]) this.eject.push({ t: G.pump ? 0.2 : 0.02, gun: e.gun });
      } else {
        const m = this.men.get(a.id), p = seatOf(e.gun, w.gunOf(a)?.parts); if (m && p) M.set(p.muzzle[0] * 0.01, p.muzzle[1] * 0.01, p.muzzle[2] * 0.01).applyMatrix4(m.rig.gun); else M.set(e.from.x, e.from.y, e.from.z);
        if (lit && !quiet) { this.fx.spawn(name, M, (big ? 1 : 0.62) * (e.quiet ? 0.45 : 1), { roll: Math.random() * 6 }); this.fx.spawn(`wisp${Math.floor(Math.random() * 3)}`, M, big ? 0.9 : 0.45, { lit: true, mul: 0.5 }); if (CASING[e.gun] && m) { const q = p.eject, E = new THREE.Vector3(q[0] * 0.01, q[1] * 0.01, q[2] * 0.01).applyMatrix4(m.rig.gun), r = new THREE.Vector3(1, 0, 0).transformDirection(m.rig.gun); this.fx.shell(CASING[e.gun]!, E, r.multiplyScalar(1.4 + Math.random()).add(new THREE.Vector3(0, 1 + Math.random() * 0.6, 0)), a.yaw); } }
      }
      if (!quiet) { if (lit) this.fx.flash(v3(M.x, M.y, M.z), 0xffb060, (big ? 8 : mine ? 6.5 : 5.5) * hush, (mine ? 1.7 : 2.2) * (big ? 1.4 : 1) * (e.quiet ? 0.6 : 1), 0.06); this.fx.tracer(v3(M.x, M.y, M.z), e.to); }
      let n = 0; for (const q of e.ends) { if (n++ > 11) break; const k = q.stuff === "brick" || q.stuff === "ceramic" ? "stone" : q.stuff; const F = v3(q.p.x + q.n.x * 0.05, q.p.y + q.n.y * 0.05, q.p.z + q.n.z * 0.05), S = k in { plaster: 1, wood: 1, metal: 1, stone: 1, soil: 1, cloth: 1 } ? k : "plaster"; if (q.stuff !== "glass") { this.fx.spawn(S, F, G.spread ? 0.55 : 1.05, { mul: 0.8, lit: S !== "metal" }); this.fx.debris(q.p, q.n, q.stuff, G.spread ? 0.35 : 1); if (S === "metal") this.fx.flash(F, 0xffc070, 1.2, 0.8, 0.05); } if (q.stuff !== "glass" && q.stuff !== "soil" && Math.abs(q.n.x) + Math.abs(q.n.y) + Math.abs(q.n.z) < 1.01 && (Math.abs(q.n.x) > 0.99 || Math.abs(q.n.y) > 0.99 || Math.abs(q.n.z) > 0.99)) this.fx.hole(q.p, q.n); }
    } else if (e.t === "body") { if (e.armor) this.fx.spawn("cloth", v3(e.p.x - e.d.x * 0.12, e.p.y, e.p.z - e.d.z * 0.12), 0.6, { mul: 0.8, lit: true }); else if (this.blood && e.dmg > 0) { this.fx.spray(v3(e.p.x - e.d.x * 0.1, e.p.y, e.p.z - e.d.z * 0.1), v3(-e.d.x * 0.5, 0.2, -e.d.z * 0.5), 5); this.fx.spray(v3(e.p.x + e.d.x * 0.3, e.p.y, e.p.z + e.d.z * 0.3), e.d, 6 + Math.min(12, e.dmg / 5)); } if (!e.armor && e.dmg > 4 && this.blood) this.bleed(w, w.actors[e.id], e); }
    else if (e.t === "drip") { if (this.blood) { const g = w.sp.ground(e.p.x, e.p.y - 0.2, e.p.z, 0.02); this.fx.stain(w.sp, v3(e.p.x, g, e.p.z), v3(0, 1, 0), 0, 0.02 + Math.random() * 0.035); } }
    else if (e.t === "hole") { this.level.hurtDoor(e.door, e.u, e.v, e.r, e.gone); if (e.gone.length) { const d = w.sp.doors[e.door]; if (e.gone.length > 2) this.fx.spawn("splinter", v3(d.def.x, d.def.y + e.v, d.def.z), 0.7 + e.gone.length * 0.05, { mul: 0.9, lit: true }); for (let k = 0; k < Math.min(9, 1 + e.gone.length); k++) this.fx.debris(v3(d.def.x + (Math.random() - 0.5) * 0.3, d.def.y + e.v + (Math.random() - 0.5) * 0.3, d.def.z + (Math.random() - 0.5) * 0.3), v3((Math.random() - 0.5) * 1.6, 0.3, (Math.random() - 0.5) * 1.6), d.def.model === "door_steel" ? "metal" : "wood", 1.6); } }
    else if (e.t === "split") { this.fx.spawn("wood", v3(e.p.x, e.p.y + 0.15, e.p.z), 0.8, { lit: true }); }
    else if (e.t === "sting") { this.fx.spawn("sting", v3(e.p.x, e.p.y + 0.3, e.p.z), 1.9); this.fx.flash(v3(e.p.x, e.p.y + 0.4, e.p.z), 0xffd9a0, 6, 3, 0.16); const d = Math.hypot(e.p.x - me.x, e.p.z - me.z); this.shake = Math.min(1.2, this.shake + clamp(1.6 / (d + 1))); this.fx.burst(e.p); }
    else if (e.t === "bang") { this.fx.spawn("bang", v3(e.p.x, e.p.y + 0.25, e.p.z), 2.2); const d = Math.hypot(e.p.x - me.x, e.p.z - me.z), see = w.sp.clear(v3(this.cam.position.x, this.cam.position.y, this.cam.position.z), v3(e.p.x, e.p.y + 0.15, e.p.z)); if (see || d < 4) this.fx.flash(v3(e.p.x, e.p.y + 0.5, e.p.z), 0xffffff, 11, 6, 0.32); this.shake = Math.min(1.5, this.shake + clamp(2.4 / (d + 1))); }
    else if (e.t === "door" && (e.how === "burst" || e.how === "ram" || e.how === "kick")) { if (e.how === "burst") { this.fx.spawn("splinter", e.p, 1.5, { mul: 0.9, lit: true }); for (let i = 0; i < 5; i++) this.fx.debris(v3(e.p.x + (Math.random() - 0.5) * 0.5, e.p.y + (Math.random() - 0.5) * 1.2, e.p.z + (Math.random() - 0.5) * 0.5), v3(Math.random() - 0.5, 0.4, Math.random() - 0.5), "wood"); } const d = Math.hypot(e.p.x - me.x, e.p.z - me.z); this.shake = Math.min(1, this.shake + clamp(1 / (d + 1)) * 0.7); }
    else if (e.t === "glass") {
      const b = w.sp.glass[e.i].b; if (e.whole) { this.fx.shatter(() => new THREE.Vector3(lerp(b.x0, b.x1, Math.random()), lerp(b.y0, b.y1, Math.random()), lerp(b.z0, b.z1, Math.random())), e.d, 110, 0.075); this.fx.spawn("glass", e.p, 1.1, { mul: 0.7, lit: true }); }
      else { this.fx.shatter(() => new THREE.Vector3(e.p.x, e.p.y, e.p.z), e.d, 7, 0.022); this.fx.spawn("glass", e.p, 0.4, { mul: 0.7, lit: true }); }
    }
    else if (e.t === "climb" && e.id === me.id) this.shake = Math.min(1, this.shake + 0.12);
    else if (e.t === "land" && e.id === me.id) { this.dip = Math.min(0.16, 0.035 + e.v * 0.09); }
    else if (e.t === "drop") { if (this.gunGeo.has(e.gun)) { const { m, mat } = this.gunMesh(e.gun), y = w.sp.ground(e.p.x, e.p.y + 0.3, e.p.z, 0.05), M = new THREE.Matrix4().compose(new THREE.Vector3(e.p.x, y + 0.03, e.p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.yaw, Math.PI / 2, "YXZ")), new THREE.Vector3(1, 1, 1)); void M; m.userData.all = true; m.userData.off = hidden(e.gun, e.parts); m.userData.names = this.gunGeo.get(e.gun)!.names; const h = Math.min(1.25, 1.05 + Math.random() * 0.1); this.scene.add(m); this.mags.push({ m, mat, p: new THREE.Vector3(e.p.x, y + h, e.p.z), v: 0.1, vx: (Math.random() - 0.5) * 1.2, vz: (Math.random() - 0.5) * 1.2, yaw: e.yaw, tilt: 0.25, t: 0 }); } }
    else if (e.t === "blow") { if (e.hit !== "none" && e.id === me.id) this.shake = Math.min(1, this.shake + 0.3); if (e.hit === "wall") this.fx.spawn("plaster", e.p, 0.35, { mul: 0.6, lit: true }); }
    else if (e.t === "hurt") this.shake = Math.min(1.2, this.shake + 0.5);
    else if (e.t === "target") this.fx.spawn("wood", e.p, 0.5);
  }
  frame(w: World, k: number, dt: number, look: { x: number; y: number }, act: Act, t: number): void {
    this.floor = (p) => w.sp.ground(p.x, p.y + 0.1, p.z, 0.03); this.solid = (p, d, l) => w.sp.ray(v3(p.x, p.y + 0.02, p.z), d, l)?.n ?? null; const a = w.me, x = lerp(a.px, a.x, k), z = lerp(a.pz, a.z, k), y0 = lerp(a.py, a.y, k); if (!this.eyeSet || Math.abs(y0 - this.eyeY) > 1) { this.eyeY = y0; this.eyeSet = true; } this.eyeY = damp(this.eyeY, y0, 16, dt);
    // ---- 카메라
    const c = this.cam, s = a.lean * 0.36, dead = a.hp <= 0, sp = Math.hypot(a.vx, a.vz), bob = Math.sin(a.dist * (a.run ? 7 : 8.8)) * 0.012 * clamp(sp / 2.5) * (1 - a.ads * 0.7), h = dead ? Math.max(0.3, 1.5 - (w.t - a.deadT) * 2.4) : w.eyeH(a); this.shake = damp(this.shake, 0, 7, dt); this.dip = damp(this.dip, 0, 8, dt); const cl = a.climb ? Math.sin(clamp(a.climb.t) * Math.PI) : 0; this.lean3 = damp(this.lean3, cl, 12, dt); const j = () => (Math.random() - 0.5) * this.shake * 0.02;
    c.position.set(x + Math.cos(a.yaw) * s, this.eyeY + h + bob - this.dip - Math.abs(a.lean) * 0.05, z - Math.sin(a.yaw) * s); this.camRoll = damp(this.camRoll, -a.lean * 0.16 + (dead ? 0.9 : 0) - this.lean3 * 0.1, 10, dt);
    c.rotation.set(a.pitch + a.kickP + j() - this.dip * 0.5 - this.lean3 * 0.2, a.yaw + a.kickY + j(), this.camRoll + j() * 0.6, "YXZ"); const g = w.gunOf(a), zoom = g ? lerp(1, GUNS[g.id].zoom, a.ads) : 1; let f = (2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) / zoom) * 180) / Math.PI;
    if (a.gas > 0.2 && !dead) { const q = Math.min(1, a.gas), T = w.t; c.rotation.z += Math.sin(T * 1.7) * 0.03 * q; c.rotation.x += Math.sin(T * 2.3 + 1) * 0.014 * q; } // 눈물이 나서 어질어질하다
    if (this.scope >= 0) { // 문 밑으로 넣은 카메라
      const d = w.sp.doors[this.scope], sd = w.sp.side(d, a.x, a.z), ax = d.def.axis === "x"; c.position.set(d.def.x - (ax ? 0 : -sd * 0.24), d.def.y + 0.13, d.def.z - (ax ? sd * 0.24 : 0)); c.rotation.set(clamp(a.pitch + 0.12, -0.2, 0.7), a.yaw, 0, "YXZ"); f = 96;
    }
    // 앉고 일어설 때 윗몸이 앞으로 숙는다
    if (a.seat) { const q = Math.sin(clamp(a.seat.k) * Math.PI); c.rotation.x -= q * 0.14; c.position.y -= q * 0.05; }
    this.back3 = damp(this.back3, this.third && !this.near ? 1 : 0, 10, dt); if (this.back3 > 0.01) { // 어깨 뒤로 물러난 시점. 벽에 막히면 당겨 온다
      if (!this.looking) { this.around.x = damp(this.around.x, 0, 9, dt); this.around.y = damp(this.around.y, 0, 9, dt); } c.rotation.y += this.around.x; c.rotation.x = clamp(c.rotation.x + this.around.y, -1.3, 1.2); const o = v3(c.position.x, c.position.y + 0.1, c.position.z), y = c.rotation.y, px = c.rotation.x, d = v3(Math.sin(y) * Math.cos(px) * 1.9 + Math.cos(y) * 0.42, -Math.sin(px) * 1.9 + 0.12, Math.cos(y) * Math.cos(px) * 1.9 - Math.sin(y) * 0.42), L = Math.hypot(d.x, d.y, d.z), h = w.sp.ray(o, v3(d.x / L, d.y / L, d.z / L), L + 0.2), k = (Math.min(L, h ? Math.max(0.15, h.t - 0.2) : L) / L) * this.back3; c.position.set(o.x + d.x * k, o.y + d.y * k, o.z + d.z * k); }
    this.zoom = damp(this.zoom, this.near ? 1 : 0, 7, dt); if (this.canteen) { this.canteen.root.visible = this.level.seen.has(w.sp.room(5, 0, 9)); this.canteen.update(dt, this.near); if (this.zoom > 0.002) { const e = this.canteen.eye(), k = this.zoom; this.look3.position.lerp(e.p, this.eyed ? 1 - Math.exp(-6 * dt) : 1); this.look3.yaw = e.yaw; this.look3.pitch = this.eyed ? damp(this.look3.pitch, e.pitch, 6, dt) : e.pitch; this.eyed = true; c.position.lerp(this.look3.position, k); c.rotation.set(lerp(c.rotation.x, this.look3.pitch, k), c.rotation.y + wrap(this.look3.yaw - c.rotation.y) * k, 0, "YXZ"); f = lerp(f, 58, k); } else this.eyed = false; }
    if (Math.abs(c.fov - f) > 0.01) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld(true);
    this.power = damp(this.power, w.power ? 1 : 0, 9, dt); this.level.update(c, this.power); this.flashK = Math.max(0, a.blind);
    this.night(w, dt); this.actors(w, k, dt, t);
    // ---- 날아가는 섬광탄
    w.bangs.forEach((b, i) => { const n = b.kind === "can" ? "canister" : THROWS[b.kind].model, o = this.bangs[i]; if (o?.userData.n === n) return; if (o) this.scene.remove(o); const { m, mat } = this.gunMesh(n); m.userData.mat = mat; m.userData.n = n; this.scene.add(m); this.bangs[i] = m; });
    this.bangs.forEach((m, i) => { const b = w.bangs[i]; m.visible = !!b; if (b) { const M = new THREE.Matrix4().compose(new THREE.Vector3(b.x, b.y, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(b.spin, b.spin * 0.6, 0)), new THREE.Vector3(1, 1, 1)); for (const q of (m.userData.mat as THREE.ShaderMaterial).uniforms.uB.value as THREE.Matrix4[]) q.copy(M); } });
    this.targets.forEach((q, i) => { q.m.rotation.x = -(1 - w.targets[i].up) * 1.45; });
    if (dead || this.scope >= 0 || this.back3 > 0.3) this.view.hide(); else this.view.update(w, a, dt, look, act, w.safe, c); this.lights(w, dt); this.lasers(w);
    this.vapour(dt, a); this.drop(dt); this.wet.update(dt, this.floor); for (const l of this.lids) { l.m.visible = this.level.seen.has(w.sp.room(l.x, l.y - 0.3, l.z)); l.m.matrix.copy(this.lidMatrix(l)); l.m.matrixWorldNeedsUpdate = true; } this.soak(w, dt); this.smoke.update(w, c, w.t, (x, y, z) => { const r = w.sp.room(x, y, z); return r < 0 || this.level.seen.has(r); }, dt); this.fx.update(dt, c, w.sp);
    const first = this.scope < 0 && this.back3 <= 0.3; if (this.nv > 0.5) { // 투시경: 장면과 손을 따로 받아 증폭한다
      const n = (this.tubes ??= new Night()), z = this.gl.getDrawingBufferSize(new THREE.Vector2()); n.size(z.x, z.y); this.gl.setClearColor(0x000000, 1); this.gl.setRenderTarget(n.world); this.gl.clear(); this.gl.render(this.scene, c); this.gl.setRenderTarget(n.near); this.gl.setClearColor(0x000000, 0); this.gl.clear(); if (first) this.gl.render(this.view.scene, this.view.cam); n.finish(this.gl, c, this.gain, this.warm, this.glare, t); this.gl.setRenderTarget(null); this.gl.setClearColor(0x05070c, 1);
    } else { this.gl.clear(); this.gl.render(this.scene, c); this.gl.clearDepth(); if (first) this.gl.render(this.view.scene, this.view.cam); }
  }
  /** 피: 몸에 배고, 뒤의 벽과 바닥에 튄다. */
  private bleed(w: World, b: Actor, e: Extract<Ev, { t: "body" }>): void {
    const m = this.men.get(b.id), R = (k: number) => (Math.random() - 0.5) * k; if (m) { let q = this.wounds.get(b.id); if (!q) this.wounds.set(b.id, (q = { n: 0, to: [0, 0, 0, 0, 0, 0] })); const s = Math.random() < 0.5 ? 1 : -1, z = e.front ? -2.1 : 2.2, [x, y] = { head: [R(2), 27.6 + R(1.4)], chest: [R(4), 21 + R(2)], belly: [R(4), 17.4 + R(1.6)], arm: [4 * s, 20 + R(3)], leg: [1.8 * s, 10 + R(5)] }[e.zone], i = q.n++ % 6; (m.mat.uniforms.uW.value as THREE.Vector4[])[i].set(x / 16, y / 16, z / 16, 0.012); q.to[i] = 0.05 + Math.min(0.08, e.dmg / 900); }
    // 몸을 지나 뒤로 튄다
    const n = e.dmg > 30 ? 2 : 1; for (let i = 0; i < n; i++) { const d = v3(e.d.x + R(0.35), e.d.y + R(0.3) - 0.08, e.d.z + R(0.35)), l = Math.hypot(d.x, d.y, d.z), h = w.sp.ray(v3(e.p.x + e.d.x * 0.3, e.p.y, e.p.z + e.d.z * 0.3), v3(d.x / l, d.y / l, d.z / l), 3.2); if (h && !h.door) this.fx.stain(w.sp, v3(h.x, h.y, h.z), h.n, 1, Math.min(1.15, (0.6 + e.dmg / 170) * (0.7 + Math.random() * 0.5) * (1.15 - h.t * 0.18))); }
    for (let i = 0; i < 3; i++) { const x = b.x + e.d.x * 0.4 + R(0.8), z = b.z + e.d.z * 0.4 + R(0.8), g = w.sp.ground(x, b.y - 0.2, z, 0.02); if (g > -5) this.fx.stain(w.sp, v3(x, g, z), v3(0, 1, 0), 0, 0.025 + Math.random() * 0.05); }
  }
  private soak(w: World, dt: number): void {
    for (const [id, q] of this.wounds) { const m = this.men.get(id); if (m) (m.mat.uniforms.uW.value as THREE.Vector4[]).forEach((v, i) => { if (v.w > 0) v.w = Math.min(q.to[i], v.w + dt * (0.016 + (q.to[i] - v.w) * 0.4)); }); }
    if (this.blood) for (const a of w.actors) { if (a.hp > 0 || a.leak < 0.05 || w.t - a.deadT < 1) continue; let q = this.pools.get(a.id); if (!q) this.pools.set(a.id, (q = { t: 0, i: -1, seed: Math.random() * 90 })); if (q.t > 16) continue; const was = Math.floor(q.t * 24); q.t += dt; if (Math.floor(q.t * 24) === was) continue; const s = (0.55 + a.leak * 1.25) * (1 - Math.exp(-q.t / 6)), x = a.rag ? (a.rag.p[0] + a.rag.p[3] + a.rag.p[6]) / 3 : a.x, z = a.rag ? (a.rag.p[2] + a.rag.p[5] + a.rag.p[8]) / 3 : a.z, g = w.sp.ground(x, a.y - 0.2, z, 0.05); if (g > -5 && s > 0.06) q.i = this.fx.stain(w.sp, v3(x, g, z), v3(0, 1, 0), 2, s, q.i, q.seed); }
  }
  /** 눈앞의 총은 시야각이 달라, 화면에서 같은 자리에 오도록 옮겨 세계의 좌표를 얻는다. */
  private port(v: THREE.Vector3): THREE.Vector3 { const k = Math.tan((this.cam.fov * Math.PI) / 360) / Math.tan((this.view.cam.fov * Math.PI) / 360); return new THREE.Vector3(v.x * k, v.y * k, v.z).applyMatrix4(this.cam.matrixWorld); }
  /** 배출되는 탄피, 달아오른 총구의 연기, 떨어지는 탄창. */
  private vapour(dt: number, a: Actor): void {
    for (const q of this.eject) if ((q.t -= dt) <= 0) { const p = this.port(this.view.eject), r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion), b = new THREE.Vector3(0, 0, 1).applyQuaternion(this.cam.quaternion), pump = q.gun === "r870", k = Math.tan((this.cam.fov * Math.PI) / 360) / Math.tan((this.view.cam.fov * Math.PI) / 360); this.fx.shell(CASING[q.gun]!, p, r.multiplyScalar((pump ? 1 : 1.7) + Math.random() * 0.8).addScaledVector(b, 0.2 + Math.random() * 0.5).add(new THREE.Vector3(a.vx, (pump ? 0.9 : 1.2) + Math.random() * 0.6, a.vz)), a.yaw, k); if (pump) this.fx.spawn("wisp1", p, 0.2, { lit: true, mul: 0.4 }); } this.eject = this.eject.filter((q) => q.t > 0);
    this.heat = Math.max(0, this.heat - dt * 2.6); this.smokeT -= dt; if (this.heat > 0.8 && this.smokeT <= 0 && this.scope < 0 && a.hp > 0) { this.smokeT = 0.1 + Math.random() * 0.06; this.fx.spawn(`wisp${Math.floor(Math.random() * 3)}`, this.port(this.view.muzzle), 0.1 + this.heat * 0.028, { lit: true, mul: 0.22 + Math.min(0.3, this.heat * 0.05) }); }
    for (const q of this.mags) { if (q.t < 0) { q.t += dt; q.m.visible = q.t >= 0; continue; } if (q.v === 0) continue; if (q.vx || q.vz) { const l = Math.hypot(q.vx, q.vz), h = this.solid(q.p, { x: q.vx / l, y: 0, z: q.vz / l }, l * dt + (q.m.userData.all ? 0.2 : 0.05)); if (h) { const s = q.vx * h.x + q.vz * h.z; if (s < 0) { q.vx = (q.vx - h.x * s * 1.3) * 0.6; q.vz = (q.vz - h.z * s * 1.3) * 0.6; } } else { q.p.x += q.vx * dt; q.p.z += q.vz * dt; } } q.v -= 9.8 * dt; q.p.y += q.v * dt; q.tilt = Math.min(Math.PI / 2, q.tilt + dt * 6); const g = this.floor(q.p); if (q.p.y < g + 0.014) { q.p.y = g + 0.014; q.tilt = Math.PI / 2; q.v = q.v < -1.6 ? -q.v * 0.18 : 0; q.vx *= 0.35; q.vz *= 0.35; q.yaw += q.v * 0.25; } const M = new THREE.Matrix4().compose(q.p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, q.yaw, q.tilt, "YXZ")), new THREE.Vector3(1, 1, 1)); if (q.m.userData.all) (q.mat.uniforms.uB.value as THREE.Matrix4[]).forEach((b, i) => (q.m.userData.off?.has(q.m.userData.names[i]) ? b.makeScale(0, 0, 0) : b.copy(M))); else (q.m.userData.mag as number[]).forEach((i) => (q.mat.uniforms.uB.value as THREE.Matrix4[])[i].copy(M)); }
  }
  private slung = new Map<number, { id: string; m: THREE.Mesh; mat: THREE.ShaderMaterial }>();
  /** 권총이나 다른 것을 들면 긴 총은 멜빵에 걸려 가슴 앞에 늘어진다. */
  private sling(a: Actor, m: Man): void {
    const g = a.side === "cop" && a.slot !== 0 && a.hp > 0 && a.swap < 0.3 ? a.guns[0] : null, id = g && !POINTS[g.id].pistol && this.gunGeo.has(g.id) ? g.id : ""; let q = this.slung.get(a.id); if (q && q.id !== id) { this.scene.remove(q.m); this.slung.delete(a.id); q = undefined; } if (!id) return; if (!q) { const { m: s, mat } = this.gunMesh(id); this.scene.add(s); this.slung.set(a.id, (q = { id, m: s, mat })); }
    q.m.visible = m.mesh.visible && !(a === this.mine && this.back3 <= 0.3); const off = hidden(id, g!.parts), nm = this.gunGeo.get(id)!.names, M = m.rig.hang(); (q.mat.uniforms.uB.value as THREE.Matrix4[]).forEach((b, i) => (off.has(nm[i]) || nm[i] === "shell" ? b.makeScale(0, 0, 0) : b.copy(M)));
  }
  private mine: Actor | null = null;
  /** 내 손이 뻗는 곳 (3인칭에서 보인다) */ reaching: { L: THREE.Vector3 | null; R: THREE.Vector3 | null; l: number; r: number } | null = null;
  private pet: Bottle | null = null;
  readonly smoke = new GasLayer(); private masks = new Map<number, { m: THREE.Mesh; mat: THREE.ShaderMaterial }>();
  /** 얼굴에 쓴 방독면. */
  private masked(a: Actor, m: Man): void { let q = this.masks.get(a.id); if (!a.masked) { if (q) q.m.visible = false; return; } if (!q) { const { m: g, mat } = this.gunMesh("c50"); this.scene.add(g); this.masks.set(a.id, (q = { m: g, mat })); } q.m.visible = m.mesh.visible && !(a === this.mine && this.back3 <= 0.3); for (const b of q.mat.uniforms.uB.value as THREE.Matrix4[]) b.copy(m.rig.mats[HEAD]); }
  /** 헬멧에 단 야간투시경. */
  private wear(w: World, a: Actor, m: Man, dt: number): void {
    const on = a.side === "cop" && a.helm && w.hasNvg && this.gunGeo.has("pvs31"); let q = this.goggles.get(a.id); if (!on) { if (q) q.m.visible = false; return; } if (!q) { const { m: g, mat } = this.gunMesh("pvs31"); this.scene.add(g); this.goggles.set(a.id, (q = { m: g, mat, k: a.nv ? 1 : 0 })); }
    q.k = damp(q.k, a.nv ? 1 : 0, 12, dt); q.m.visible = m.mesh.visible && !(a === w.me && this.back3 <= 0.3); goggle(q.mat.uniforms.uB.value as THREE.Matrix4[], m.rig.mats[HEAD], q.k);
  }
  private bins: { m: THREE.Mesh; mat: THREE.ShaderMaterial; names: string[]; pet: Bottle | null; bare: boolean; left: number; p: THREE.Vector3; q: THREE.Quaternion; v: number; floor: number; spin: THREE.Vector3; done: () => void; hit: boolean; t: number }[] = [];
  /** 빈 컵이나 캔을 쓰레기통에 던져 넣는다. */
  bin(item: string, from: THREE.Matrix4, to: V3, left: number, bare: boolean, done: () => void): void { if (!this.gunGeo.has(item)) return done(); const { m, mat } = this.gunMesh(item), p = new THREE.Vector3(), q = new THREE.Quaternion(), pet = item === "drink_gatorace" ? new Bottle(DRINKS.find((d) => d.id === "gatorace")!.liquid) : null; from.decompose(p, q, new THREE.Vector3()); this.scene.add(m); if (pet) this.scene.add(pet.root); this.bins.push({ m, mat, names: this.gunGeo.get(item)!.names, pet, bare, left, p, q, v: 0, floor: to.y, spin: new THREE.Vector3(2 + Math.random() * 3, Math.random(), Math.random() - 0.5), done, hit: false, t: 0 }); }
  private drop(dt: number): void { for (const q of this.bins) { q.t += dt; if (!q.hit) { q.v -= 9.8 * dt; q.p.y += q.v * dt; q.q.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(q.spin.x * dt, q.spin.y * dt, q.spin.z * dt))); if (q.p.y < q.floor) { q.p.y = q.floor; q.hit = true; q.done(); } } const M = new THREE.Matrix4().compose(q.p, q.q, new THREE.Vector3(1, 1, 1)); (q.mat.uniforms.uB.value as THREE.Matrix4[]).forEach((b, i) => (q.pet && (q.names[i] === "open" || (q.bare && q.names[i] === "cap")) ? b.makeScale(0, 0, 0) : b.copy(M))); q.pet?.set(M, new THREE.Vector3(0, 1, 0), q.left, dt); if (q.t >= 2.5) { this.scene.remove(q.m); if (q.pet) this.scene.remove(q.pet.root); } } this.bins = this.bins.filter((q) => q.t < 2.5); }
  // ---- 쓰레기통의 뚜껑
  readonly lids: { x: number; y: number; z: number; yaw: number; open: number; m: THREE.Mesh }[] = [];
  private async makeLids(w: World): Promise<void> { discard(...this.lids.map((l) => l.m)); this.lids.length = 0; const m = await loadModel("trash_lid"), mat = modelMaterial(textureOf(m), 0, { shine: true }), g = geometry(m); for (const p of w.map.def.props) if (p.m === "trash_can") { const mesh = new THREE.Mesh(g, mat); mesh.matrixAutoUpdate = false; this.scene.add(mesh); this.lids.push({ x: p.x, y: (p.y ?? 0) + 0.6875, z: p.z, yaw: ((p.turn ?? 0) * Math.PI) / 2, open: 0, m: mesh }); } }
  /** 뚜껑의 행렬. yaw는 여는 사람이 바라보는 쪽이고, 경첩은 그 건너편이다. */
  lidMatrix(l: { x: number; y: number; z: number; yaw: number; open: number }): THREE.Matrix4 { const f = fwd(l.yaw); return new THREE.Matrix4().makeTranslation(l.x + f.x * 0.2062, l.y, l.z + f.z * 0.2062).multiply(new THREE.Matrix4().makeRotationY(l.yaw + Math.PI)).multiply(new THREE.Matrix4().makeRotationX(l.open * 1.32)); }
  readonly wet = new Wet();
  // ---- 야간투시경과 레이저
  /** 3인칭에서 둘러보는 각 */ readonly around = { x: 0, y: 0 }; looking = false; /** 투시경이 내려온 정도 */ nv = 0; /** 밝은 빛에 눈이 부신 정도 */ glare = 0; private gain = 8; private tubes: Night | null = null; /** 켜진 뒤의 시간 (초) */ private warm = 0; private dim = 0; private goggles = new Map<number, { m: THREE.Mesh; mat: THREE.ShaderMaterial; k: number }>(); private dots: { s: THREE.Sprite; l: THREE.Line }[] = [];
  private night(w: World, dt: number): void {
    const a = w.me, c = this.cam.position, R = w.map.def.rooms.find((r) => r.id === "range")?.rects[0]; this.nv = damp(this.nv, a.nv ? 1 : 0, a.nv ? 9 : 14, dt); this.dim = R ? damp(this.dim, w.dark ? 1 : 0, 16, dt) : 0; if (R) shared.uDim.value.set(R[0] - 0.05, R[1] - 0.05, R[2] + 0.05, R[3] + 0.05); shared.uDimK.value = this.dim;
    const f = fwd(this.cam.rotation.y, this.cam.rotation.x), h = w.sp.ray(v3(c.x, c.y, c.z), f, 7), q = (h ? h.t : 7) * 0.7, L = Math.max(ambient(c.x, c.y, c.z) * 0.7, ambient(c.x + f.x * q, c.y + f.y * q, c.z + f.z * q)); let fl = 0; for (let i = 0; i < FLASHES; i++) { const p = shared.uFlashP.value[i], k = shared.uFlashC.value[i].r; if (k > 0.05) fl += k * clamp(1 - Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) / (p.w * 1.6)); }
    // 밝아지면 잠깐 하얗게 뒤덮였다가 줄어들고, 어두워지면 천천히 되살아난다
    const want = clamp(0.42 / (L + fl * 0.05 + 0.012), 1.6, 32), on = this.nv > 0.5; this.gain = damp(this.gain, want, want < this.gain ? 2.6 : 1.1, dt); this.glare = damp(this.glare, clamp((L - 0.12) / 0.5) * 0.4 + clamp(this.gain / want - 1.6, 0, 6) * 0.09 + w.me.blind * 0.8, 9, dt); this.warm = on ? Math.min(1, this.warm + dt / 0.9) : 0; if (!on) this.gain = 14; shared.uNv.value.set(on ? 1 : 0, 1, 0);
  }
  private lasers(w: World): void {
    let n = 0; const seen = w.me.nv, c = this.cam.position; for (const a of w.actors) {
      const g = w.gunOf(a), m = this.men.get(a.id), me = a === w.me, first = me && this.back3 <= 0.3; if (!a.laser || (a.laser === "ir" && !seen) || !g || a.hp <= 0 || a.seat || (first ? this.scope >= 0 || !this.view.armed : !m?.rig.gunOn || m.gun !== g.id)) continue;
      const P = seatOf(g.id, g.parts); if (!P.laser) continue; let from: THREE.Vector3, o: THREE.Vector3, d: THREE.Vector3; if (first) { from = this.port(this.view.beamAt); o = c.clone(); d = this.view.beamDir.clone().applyQuaternion(this.cam.quaternion); } else { from = o = new THREE.Vector3(...P.laser).multiplyScalar(0.01).applyMatrix4(m!.rig.gun); d = new THREE.Vector3(0, 0, -1).transformDirection(m!.rig.gun); }
      const h = w.beam(a, v3(o.x, o.y, o.z), v3(d.x, d.y, d.z)); let q = this.dots[n]; if (!q) { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; this.dots.push((q = { s: new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })), l })); this.scene.add(q.s, l); } n++;
      const col = a.laser === "ir" ? 0xffffff : g.id === "taser7" ? 0x30ff50 : 0xff2418, D = Math.hypot(h.p.x - c.x, h.p.y - c.y, h.p.z - c.z), P0 = q.l.geometry.getAttribute("position") as THREE.BufferAttribute; q.s.visible = h.t < 39.5; q.s.material.color.setHex(col); q.s.position.set(h.p.x - d.x * 0.06, h.p.y - d.y * 0.06, h.p.z - d.z * 0.06); q.s.scale.setScalar(0.03 + D * 0.011); q.l.visible = true; const lm = q.l.material as THREE.LineBasicMaterial; lm.color.setHex(col); lm.opacity = seen ? 0.4 : 0.07; P0.setXYZ(0, from.x, from.y, from.z); P0.setXYZ(1, h.p.x, h.p.y, h.p.z); P0.needsUpdate = true;
    }
    for (; n < this.dots.length; n++) this.dots[n].s.visible = this.dots[n].l.visible = false;
  }
  private look3 = { position: new THREE.Vector3(), yaw: 0, pitch: 0 }; private eyed = false;
  private solid: (p: THREE.Vector3, d: V3, l: number) => V3 | null = () => null;
  private floor: (p: THREE.Vector3) => number = () => 0;
  /** 떨군 빈 탄창은 발치에 남는다. */
  private dropMag(w: World, gun: string): void {
    if (!this.gunGeo.has(gun)) return; const a = w.me, { m, mat } = this.gunMesh(gun), names = this.gunGeo.get(gun)!.names, f = fwd(a.yaw); for (const q of mat.uniforms.uB.value as THREE.Matrix4[]) q.makeScale(0, 0, 0);
    m.userData.mag = [names.indexOf("mag")]; m.visible = false; this.scene.add(m); this.mags.push({ m, mat, p: new THREE.Vector3(a.x + f.x * 0.3 - Math.cos(a.yaw) * 0.08, a.y + 0.85, a.z + f.z * 0.3 + Math.sin(a.yaw) * 0.08), v: -2.6, vx: a.vx * 0.6, vz: a.vz * 0.6, yaw: a.yaw + Math.random() * 2, tilt: 0.2, t: -0.24 }); const old = this.mags.filter((q) => !q.m.userData.all); if (old.length > 10) { this.scene.remove(old[0].m); this.mags.splice(this.mags.indexOf(old[0]), 1); }
  }
  private lights(w: World, _dt: number): void {
    const P = shared.uSpotP.value, D = shared.uSpotD.value, C = shared.uSpotC.value; let i = 0; const c = this.cam, a = w.me;
    const put = (p: THREE.Vector3 | V3, d: V3, k: number, far: number, cone: number) => { if (i >= SPOTS || !this.level.shines(p, d, far, cone)) return; P[i].set(p.x, p.y, p.z, far); D[i].set(d.x, d.y, d.z, cone); C[i].setRGB(k, k * 0.98, k * 0.9); i++; };
    if (w.lit(a) && a.hp > 0) { const p = new THREE.Vector3(0.1, -0.12, -0.05).applyMatrix4(c.matrixWorld), q = fwd(a.yaw + a.kickY, a.pitch + a.kickP); if (this.scope < 0) put(p, q, 1.15, 26, 0.9); else put(c.position, fwd(c.rotation.y, c.rotation.x), 0.8, 9, 0.5); }
    for (const b of w.actors) { const m = this.men.get(b.id); if (!m) continue; const on = b !== a && w.lit(b) && b.hp > 0 && m.rig.gunOn && b.side === "cop"; m.glow.visible = false; if (!on) continue; const l = seatOf(m.gun, w.gunOf(b)?.parts).light; if (!l) continue; const p = new THREE.Vector3(l[0], l[1], l[2]).multiplyScalar(0.01).applyMatrix4(m.rig.gun), d = new THREE.Vector3(0, 0, -1).transformDirection(m.rig.gun), hit = w.sp.ray(v3(p.x, p.y, p.z), v3(d.x, d.y, d.z), 14); put(p, d, 0.85, (hit ? hit.t : 14) + 0.5, 0.91);
      const v = c.position.clone().sub(p).normalize(), q = v.dot(d); if (q > 0.3 && m.mesh.visible) { m.glow.visible = true; m.glow.position.copy(p); m.glow.scale.setScalar(0.12 + 0.55 * Math.pow((q - 0.3) / 0.7, 3)); } }
    if (a.nv) for (const b of w.actors) { if (b.laser !== "ir" || b.hp <= 0) continue; const m = this.men.get(b.id); if (b === a) put(c.position, fwd(a.yaw + a.kickY, a.pitch + a.kickP), 0.16, 30, 0.95); else if (m?.rig.gunOn) put(new THREE.Vector3().setFromMatrixPosition(m.rig.gun), new THREE.Vector3(0, 0, -1).transformDirection(m.rig.gun), 0.1, 20, 0.95); }
    shared.uSpotN.value = i; for (; i < SPOTS; i++) P[i].set(0, -99, 0, 0);
  }
  private actors(w: World, k: number, dt: number, t: number): void {
    this.mine = w.me; for (const a of w.actors) {
      const m = this.men.get(a.id); if (!m) continue; const mine = a === w.me, g = w.gunOf(a), id = mine && this.holding ? this.holding.item : mine && (a.seat || this.near) ? "" : a.tool && a.hp > 0 ? a.tool : a.pose === "cuffed" || a.rag?.tied ? "cuffs" : a.order?.k === "mend" && a.hp > 0 ? "cat" : g && a.pose === "stand" ? g.id : "", x = lerp(a.px, a.x, k), y = lerp(a.py, a.y, k), z = lerp(a.pz, a.z, k);
      const r = this.level.seen, rm = w.roomOf(a), body = mine && !this.third && !!a.seat && a.seat.k > 0.6, vis = (rm >= 0 ? r.has(rm) : true) && (!mine || this.back3 > 0.3); m.mesh.visible = vis || body; m.mesh.userData.near = Math.hypot(x - this.cam.position.x, y + 1 - this.cam.position.y, z - this.cam.position.z) - 1; m.rig.sipping = mine && !!this.holding?.sip; { const lie = a.pose === "dead" || a.pose === "down", g = w.sp.ground(x, y - 0.2, z, 0.12); m.shade.visible = vis && g > -5; m.shade.position.set(x, g + 0.014, z); m.shade.rotation.y = a.rag ? Math.atan2(a.rag.p[12] - (a.rag.p[27] + a.rag.p[30]) / 2, a.rag.p[14] - (a.rag.p[29] + a.rag.p[32]) / 2) : a.yaw; m.shade.scale.set(lie ? 1.1 : 0.86, 1, lie ? 2.1 : a.pose === "kneel" || a.pose === "cuffed" || a.pose === "cower" ? 1.15 : 0.8); }
      if (m.gun !== id) { if (m.gmesh) { this.scene.remove(m.gmesh); m.gmesh = null; } m.gun = id; if (id && this.gunGeo.has(id)) { const q = this.gunMesh(id); m.gmesh = q.m; m.gmat = q.mat; this.scene.add(q.m); } }
      m.rig.mend = id === "cat"; m.rig.want = mine ? this.reaching : null; { const c = w.hold.k === "cuff" && w.hold.id === a.id ? w.hold.t / w.hold.need : w.actors.reduce((q, o) => (o.cuffer === a.id && o.hp > 0 ? Math.max(q, o.hands / 2) : q), 0); m.rig.bind = a.side === "sus" && a.pose !== "cuffed" ? (c > 0 ? c : damp(m.rig.bind, 0, 8, dt)) : 0; } m.rig.update(a, x, y, z, t, dt, m.gun === "cuffs" || m.gun === "cat" ? null : m.gun || null); if (w.haul?.id === a.id) { const q = w.me, dx = (q.px - q.x) * (1 - k), dy = (q.py - q.y) * (1 - k), dz = (q.pz - q.z) * (1 - k); for (const o of m.rig.mats) { o.elements[12] += dx; o.elements[13] += dy; o.elements[14] += dz; } } // 멘 몸은 카메라와 함께 흐른다
      dress(m.mat.uniforms.uB.value as THREE.Matrix4[], m.rig.mats, { vest: a.vest, helmet: a.helm, main: (m.main = a.guns[0]?.id ?? m.main), bangs: mine ? w.thrown : a.side === "cop" ? 2 : 0 }, body && !vis ? /spine|head|arm|fore|hand/ : undefined);
      if (m.gmesh && m.gmat) { m.gmesh.visible = vis && (m.rig.gunOn || id === "cuffs" || id === "cat"); if (id === "cuffs") m.rig.wrists(m.rig.gun); else if (id === "cat") m.rig.band(m.rig.gun); const nm = this.gunGeo.get(id)?.names, off = g && id === g.id ? hidden(id, g.parts) : null; (m.gmat.uniforms.uB.value as THREE.Matrix4[]).forEach((q, i) => { q.copy(m.rig.gun); const b = nm?.[i] ?? ""; const inBox = /^(mag|s\d|r\d)$/.test(b); if (inBox && m.rig.out && m.rig.inHand) q.copy(m.rig.box); else if ((m.rig.out && inBox) || b === "shell" || off?.has(b) || (mine && this.holding && ((b === "open" && !this.holding.open) || (b === "cap" && this.holding.open && id === "drink_gatorace")))) q.makeScale(0, 0, 0); }); if (mine) { const H = this.holding, pet = !!H && id === "drink_gatorace"; if (pet && !this.pet) { this.pet = new Bottle(DRINKS.find((d) => d.id === "gatorace")!.liquid); this.scene.add(this.pet.root); } if (this.pet) { this.pet.root.visible = pet && m.gmesh.visible; if (pet) this.pet.set(m.rig.gun, new THREE.Vector3(-H!.slosh[0], 1, -H!.slosh[1]), H!.left, dt, H!.gulp, 0.2); } } } else if (mine && this.pet) this.pet.root.visible = false;
      this.wear(w, a, m, dt); this.masked(a, m); this.sling(a, m);
    }
    this.step++;
  }
  /** 촬영대: 모델 하나를 밝은 바탕에 세워 본다 (시험용). yaw 0은 왼쪽 면. */
  async studio(name: string, yaw: number, pitch: number, zoom = 1, move: Record<string, [number, number, number]> = {}, at: [number, number, number] = [0, 0, 0]): Promise<void> {
    const m = await loadModel(name), mat = modelMaterial(textureOf(m), m.bones.length, { shine: true, rim: 0.2 }), mesh = new THREE.Mesh(geometry(m), mat), sc = new THREE.Scene(), O = new THREE.Vector3(12.5, 1.7, 5.4); mesh.frustumCulled = false; sc.add(mesh);
    const g = mesh.geometry; g.computeBoundingBox(); const c = g.boundingBox!.getCenter(new THREE.Vector3()).add(new THREE.Vector3(...at)), size = g.boundingBox!.getSize(new THREE.Vector3()); m.bones.forEach((b, i) => { const d = move[b.name] ?? [0, 0, 0]; (mat.uniforms.uB.value as THREE.Matrix4[])[i].makeTranslation(O.x - c.x + d[0] * 0.01, O.y - c.y + d[1] * 0.01, O.z - c.z + d[2] * 0.01); });
    const cam = new THREE.PerspectiveCamera(18, innerWidth / innerHeight, 0.02, 20), L = (Math.max(size.z, size.x, size.y * 1.7) / 2 / Math.tan((9 * Math.PI) / 180) / (innerWidth / innerHeight)) * 1.12 / zoom; cam.position.set(O.x - Math.cos(yaw) * Math.cos(pitch) * L, O.y + Math.sin(pitch) * L, O.z - Math.sin(yaw) * Math.cos(pitch) * L); cam.lookAt(O); cam.updateMatrixWorld(true);
    this.gl.setClearColor(0x8c939c); this.gl.clear(); const e = shared.uExpo.value; shared.uExpo.value = 1.7; this.gl.render(sc, cam); shared.uExpo.value = e; this.gl.setClearColor(0x05070c);
  }
  wristsOf(id: number): THREE.Vector3[] | undefined { const r = this.men.get(id)?.rig; return r && [r.hand("R"), r.hand("L")]; }
  /** 멘 사람의 두 무릎과 두 엉덩이. */
  legsOf(id: number): THREE.Vector3[] | undefined { const r = this.men.get(id)?.rig; return r && [r.joint("shinR"), r.joint("shinL"), r.joint("legR"), r.joint("legL")]; }
  headOf(id: number): THREE.Vector3 | null { return this.men.get(id)?.rig.head ?? null; }
  shown(id: number): boolean { return !!this.men.get(id)?.mesh.visible; }
  /** 세계의 자리를 화면의 자리로. 뒤에 있으면 null. */
  project(p: { x: number; y: number; z: number }): { x: number; y: number } | null { const v = new THREE.Vector3(p.x, p.y, p.z).project(this.cam); return v.z > 1 || v.z < -1 ? null : { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
}
