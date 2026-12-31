// 장면: 맵, 사람, 떨어진 총, 날아가는 섬광탄, 손전등. 세계의 일을 받아 그림과 이펙트로 옮긴다.
import * as THREE from "three";
import { JOINTS } from "../art/model/people";
import { POINTS } from "../art/model/guns";
import { GUNS } from "../sim/arms";
import { clamp, damp, fwd, lerp, v3, type V3 } from "../sim/math";
import type { Actor, Ev, World } from "../sim/world";
import { CASING, FxLayer } from "./fx";
import { Level } from "./level";
import { modelMaterial, shared, SPOTS } from "./material";
import { geometry, loadModel, textureOf } from "./models";
import { Rig } from "./pose";
import { type Act, ViewModel } from "./view";

interface Man { rig: Rig; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; gun: string; gmesh: THREE.Mesh | null; gmat: THREE.ShaderMaterial | null; glow: THREE.Sprite; shade: THREE.Mesh }
export class Stage {
  readonly gl: THREE.WebGLRenderer; readonly cam = new THREE.PerspectiveCamera(74, 1.6, 0.04, 140); private scene = new THREE.Scene(); level!: Level; readonly fx = new FxLayer(); readonly view: ViewModel;
  private men = new Map<number, Man>(); private gunGeo = new Map<string, { g: THREE.BufferGeometry; t: THREE.Texture; n: number; names: string[] }>(); private loose: { bang: number; m: THREE.Object3D }[] = []; private bangs: THREE.Mesh[] = []; private targets: { m: THREE.Group }[] = [];
  private shake = 0; private dip = 0; private lean3 = 0; private heat = 0; private smokeT = 0; private eject: { t: number; gun: string }[] = []; private mags: { m: THREE.Mesh; mat: THREE.ShaderMaterial; p: THREE.Vector3; v: number; yaw: number; tilt: number; t: number }[] = []; private eyeY = 0; private eyeSet = false; private power = 1; fov = 74; scope = -1; flashK = 0; glowTex: THREE.Texture; private scale = 1; private camRoll = 0; private step = 0;
  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; THREE.ColorManagement.enabled = false; this.gl.autoClear = false; this.gl.setClearColor(0x05070c);
    const px = new Uint8Array(32 * 32 * 4); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5) / 15.5, k = Math.max(0, 1 - d), v = Math.floor((k * k * 0.75 + (d < 0.16 ? 0.6 : 0)) * 8) / 8; px.set([235 * v, 242 * v, 255 * v, 255], (y * 32 + x) * 4); } const t = new THREE.DataTexture(px.map((v) => Math.min(255, v)), 32, 32, THREE.RGBAFormat); t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.glowTex = t;
    this.view = new ViewModel(this.fx.viewRoot); this.scene.add(this.fx.root);
  }
  async load(w: World, step: (k: number) => void): Promise<void> {
    for (const m of this.men.values()) { this.scene.remove(m.mesh, m.glow, m.shade); if (m.gmesh) this.scene.remove(m.gmesh); } this.men.clear(); for (const l of this.loose) this.scene.remove(l.m); this.loose = []; for (const b of this.bangs) this.scene.remove(b); this.bangs = []; for (const q of this.targets) this.scene.remove(q.m); this.targets = [];
    if (this.level) { this.scene.remove(this.level.root); this.level.dispose(); }
    this.level = await Level.load(w.map, w.sp, (k) => step(k * 0.6)); this.scene.add(this.level.root); this.power = w.power ? 1 : 0; this.eyeSet = false; this.fx.reset(); this.heat = 0; this.eject = []; for (const q of this.mags) this.scene.remove(q.m); this.mags = []; this.view.onMag = (g) => this.dropMag(w, g);
    for (const g of ["m4a1", "mp5a5", "r870", "glock17", "wasr10", "m500", "m10", "knife", "flashbang", "ram", "cuffs"]) await this.gun(g); step(0.8);
    for (const a of w.actors) if (a !== w.me) await this.man(a);
    for (const q of w.targets) { const m = await loadModel("target"), g = new THREE.Group(), mesh = new THREE.Mesh(geometry(m), modelMaterial(textureOf(m), 0)); g.position.set(q.x, 0, q.z); g.add(mesh); this.scene.add(g); this.targets.push({ m: g }); }
    step(1); this.resize();
  }
  private async gun(id: string) { let q = this.gunGeo.get(id); if (!q) { const m = await loadModel(id); this.gunGeo.set(id, (q = { g: geometry(m), t: textureOf(m), n: m.bones.length, names: m.bones.map((b) => b.name) })); } return q; }
  private gunMesh(id: string): { m: THREE.Mesh; mat: THREE.ShaderMaterial } { const q = this.gunGeo.get(id)!, mat = modelMaterial(q.t, q.n, { shine: true, rim: 0.15 }), m = new THREE.Mesh(q.g, mat); m.frustumCulled = false; return { m, mat }; }
  private async man(a: Actor): Promise<void> {
    const m = await loadModel(a.model), mat = modelMaterial(textureOf(m), JOINTS.length, { rim: a.side === "cop" ? 0.28 : 0.4 }), mesh = new THREE.Mesh(geometry(m), mat); mesh.frustumCulled = false; this.scene.add(mesh);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.setScalar(0.3); glow.visible = false; this.scene.add(glow); const shade = new THREE.Mesh(this.shadeGeo, this.shadeMat); shade.renderOrder = 2; this.scene.add(shade); this.men.set(a.id, { shade, rig: new Rig(), mesh, mat, gun: "", gmesh: null, gmat: null, glow });
  }
  /** 발밑의 그림자. 가운데가 짙고 가장자리로 갈수록 옅다. */
  private shadeGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); private shadeMat = (() => { const n = 24, px = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - 11.5, y - 11.5) / 11.5, k = Math.max(0, 1 - d); px[(y * n + x) * 4 + 3] = Math.floor(Math.min(1, k * 1.5) * 9) / 9 * 165; } const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); })();
  resize(): void { const w = innerWidth, h = innerHeight; this.gl.setPixelRatio(Math.min(devicePixelRatio, 2) * this.scale); this.gl.setSize(w, h, false); this.cam.aspect = this.view.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.view.cam.updateProjectionMatrix(); }
  setScale(k: number): void { if (k !== this.scale) { this.scale = k; this.resize(); } }
  /** 세계에서 벌어진 일. */
  event(w: World, e: Ev): void {
    const me = w.me;
    if (e.t === "shot") {
      const a = w.actors[e.id], G = GUNS[e.gun], mine = a === me, M = new THREE.Vector3(), lit = w.sp.clear(v3(this.cam.position.x, this.cam.position.y, this.cam.position.z), e.from), quiet = e.gun === "taser7" || e.gun === "knife", big = !!G.spread, name = big ? `shot${Math.floor(Math.random() * 2)}` : `${G.pistol || e.gun === "mp5a5" ? "pistol" : "rifle"}${Math.floor(Math.random() * 3)}`;
      if (mine) {
        M.copy(this.port(this.view.muzzle)); if (e.gun === "taser7") this.fx.spawn("zap", this.view.muzzle, 0.25, { view: true }); else if (!quiet) { this.fx.spawn(name, this.view.muzzle.clone().addScaledVector(this.view.muzzleDir, 0.03), (me.ads > 0.6 ? 0.2 : 0.3) * (big ? 1.5 : 1) * (0.85 + Math.random() * 0.3), { view: true, roll: (Math.random() - 0.5) * 0.7 }); this.shake = Math.min(1, this.shake + G.kick * 9); this.heat = Math.min(9, this.heat + (big ? 5 : G.pistol ? 1 : 1.3)); this.smokeT = 0.05; }
        this.view.fired(w.t, e.gun, me.ads); if (CASING[e.gun]) this.eject.push({ t: G.pump ? 0.2 : 0.02, gun: e.gun });
      } else {
        const m = this.men.get(a.id), p = POINTS[e.gun]; if (m && p) M.set(p.muzzle[0] * 0.01, p.muzzle[1] * 0.01, p.muzzle[2] * 0.01).applyMatrix4(m.rig.gun); else M.set(e.from.x, e.from.y, e.from.z);
        if (lit && !quiet) { this.fx.spawn(name, M, big ? 1 : 0.62, { roll: Math.random() * 6 }); this.fx.spawn(`wisp${Math.floor(Math.random() * 3)}`, M, big ? 0.9 : 0.45, { lit: true, mul: 0.5 }); if (CASING[e.gun] && m) { const q = p.eject, E = new THREE.Vector3(q[0] * 0.01, q[1] * 0.01, q[2] * 0.01).applyMatrix4(m.rig.gun), r = new THREE.Vector3(1, 0, 0).transformDirection(m.rig.gun); this.fx.shell(CASING[e.gun]!, E, r.multiplyScalar(1.4 + Math.random()).add(new THREE.Vector3(0, 1 + Math.random() * 0.6, 0)), a.yaw); } }
      }
      if (!quiet) { if (lit) this.fx.flash(v3(M.x, M.y, M.z), 0xffb060, big ? 8 : mine ? 6.5 : 5.5, (mine ? 1.7 : 2.2) * (big ? 1.4 : 1), 0.06); this.fx.tracer(v3(M.x, M.y, M.z), e.to); }
      let n = 0; for (const q of e.ends) { if (n++ > 11) break; const k = q.stuff === "brick" || q.stuff === "ceramic" ? "stone" : q.stuff; const F = v3(q.p.x + q.n.x * 0.05, q.p.y + q.n.y * 0.05, q.p.z + q.n.z * 0.05), S = k in { plaster: 1, wood: 1, metal: 1, stone: 1, soil: 1, cloth: 1 } ? k : "plaster"; if (q.stuff !== "glass") { this.fx.spawn(S, F, G.spread ? 0.55 : 1.05, { mul: 0.8, lit: S !== "metal" }); this.fx.debris(q.p, q.n, q.stuff, G.spread ? 0.35 : 1); if (S === "metal") this.fx.flash(F, 0xffc070, 1.2, 0.8, 0.05); } if (q.stuff !== "glass" && q.stuff !== "soil" && Math.abs(q.n.x) + Math.abs(q.n.y) + Math.abs(q.n.z) < 1.01 && (Math.abs(q.n.x) > 0.99 || Math.abs(q.n.y) > 0.99 || Math.abs(q.n.z) > 0.99)) this.fx.hole(q.p, q.n); }
    } else if (e.t === "body") this.fx.spawn(e.armor ? "cloth" : "hurt", v3(e.p.x - e.d.x * 0.12, e.p.y, e.p.z - e.d.z * 0.12), 0.6, { mul: 0.8 });
    else if (e.t === "bang") { this.fx.spawn("bang", v3(e.p.x, e.p.y + 0.25, e.p.z), 2.2); const d = Math.hypot(e.p.x - me.x, e.p.z - me.z), see = w.sp.clear(v3(this.cam.position.x, this.cam.position.y, this.cam.position.z), v3(e.p.x, e.p.y + 0.15, e.p.z)); if (see || d < 4) this.fx.flash(v3(e.p.x, e.p.y + 0.5, e.p.z), 0xffffff, 11, 6, 0.32); this.shake = Math.min(1.5, this.shake + clamp(2.4 / (d + 1))); }
    else if (e.t === "door" && (e.how === "burst" || e.how === "ram" || e.how === "kick")) { if (e.how === "burst") { this.fx.spawn("splinter", e.p, 1.5, { mul: 0.9, lit: true }); for (let i = 0; i < 5; i++) this.fx.debris(v3(e.p.x + (Math.random() - 0.5) * 0.5, e.p.y + (Math.random() - 0.5) * 1.2, e.p.z + (Math.random() - 0.5) * 0.5), v3(Math.random() - 0.5, 0.4, Math.random() - 0.5), "wood"); } const d = Math.hypot(e.p.x - me.x, e.p.z - me.z); this.shake = Math.min(1, this.shake + clamp(1 / (d + 1)) * 0.7); }
    else if (e.t === "glass") {
      const b = w.sp.glass[e.i].b; if (e.whole) { this.fx.shatter(() => new THREE.Vector3(lerp(b.x0, b.x1, Math.random()), lerp(b.y0, b.y1, Math.random()), lerp(b.z0, b.z1, Math.random())), e.d, 110, 0.075); this.fx.spawn("glass", e.p, 1.1, { mul: 0.7, lit: true }); }
      else { this.fx.shatter(() => new THREE.Vector3(e.p.x, e.p.y, e.p.z), e.d, 7, 0.022); this.fx.spawn("glass", e.p, 0.4, { mul: 0.7, lit: true }); }
    }
    else if (e.t === "climb" && e.id === me.id) this.shake = Math.min(1, this.shake + 0.12);
    else if (e.t === "land" && e.id === me.id) { this.dip = Math.min(0.16, 0.035 + e.v * 0.09); }
    else if (e.t === "drop") { if (this.gunGeo.has(e.gun)) { const { m, mat } = this.gunMesh(e.gun), y = w.sp.ground(e.p.x, e.p.y + 0.3, e.p.z, 0.05), M = new THREE.Matrix4().compose(new THREE.Vector3(e.p.x, y + 0.03, e.p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e.yaw, Math.PI / 2, "YXZ")), new THREE.Vector3(1, 1, 1)); for (const b of mat.uniforms.uB.value as THREE.Matrix4[]) b.copy(M); this.scene.add(m); this.loose.push({ bang: -1, m }); } }
    else if (e.t === "hurt") this.shake = Math.min(1.2, this.shake + 0.5);
    else if (e.t === "target") this.fx.spawn("wood", e.p, 0.5);
  }
  frame(w: World, k: number, dt: number, look: { x: number; y: number }, act: Act, t: number): void {
    const a = w.me, x = lerp(a.px, a.x, k), z = lerp(a.pz, a.z, k), y0 = lerp(a.py, a.y, k); if (!this.eyeSet || Math.abs(y0 - this.eyeY) > 1) { this.eyeY = y0; this.eyeSet = true; } this.eyeY = damp(this.eyeY, y0, 16, dt);
    // ---- 카메라
    const c = this.cam, s = a.lean * 0.36, dead = a.hp <= 0, sp = Math.hypot(a.vx, a.vz), bob = Math.sin(a.dist * (a.run ? 7 : 8.8)) * 0.012 * clamp(sp / 2.5) * (1 - a.ads * 0.7), h = dead ? Math.max(0.3, 1.5 - (w.t - a.deadT) * 2.4) : w.eyeH(a); this.shake = damp(this.shake, 0, 7, dt); this.dip = damp(this.dip, 0, 8, dt); const cl = a.climb ? Math.sin(clamp(a.climb.t) * Math.PI) : 0; this.lean3 = damp(this.lean3, cl, 12, dt); const j = () => (Math.random() - 0.5) * this.shake * 0.02;
    c.position.set(x + Math.cos(a.yaw) * s, this.eyeY + h + bob - this.dip - Math.abs(a.lean) * 0.05, z - Math.sin(a.yaw) * s); this.camRoll = damp(this.camRoll, -a.lean * 0.16 + (dead ? 0.9 : 0) - this.lean3 * 0.1, 10, dt);
    c.rotation.set(a.pitch + a.kickP + j() - this.dip * 0.5 - this.lean3 * 0.2, a.yaw + a.kickY + j(), this.camRoll + j() * 0.6, "YXZ"); const g = w.gunOf(a), zoom = g ? lerp(1, GUNS[g.id].zoom, a.ads) : 1; let f = (2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) / zoom) * 180) / Math.PI;
    if (this.scope >= 0) { // 문 밑으로 넣은 카메라
      const d = w.sp.doors[this.scope], sd = w.sp.side(d, a.x, a.z), ax = d.def.axis === "x"; c.position.set(d.def.x - (ax ? 0 : -sd * 0.24), d.def.y + 0.13, d.def.z - (ax ? sd * 0.24 : 0)); c.rotation.set(clamp(a.pitch + 0.12, -0.2, 0.7), a.yaw, 0, "YXZ"); f = 96;
    }
    if (Math.abs(c.fov - f) > 0.01) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld(true);
    this.power = damp(this.power, w.power ? 1 : 0, 9, dt); this.level.update(c, this.power); this.flashK = Math.max(0, a.blind);
    this.lights(w, dt); this.actors(w, k, dt, t);
    // ---- 날아가는 섬광탄
    while (this.bangs.length < w.bangs.length) { const { m, mat } = this.gunMesh("flashbang"); m.userData.mat = mat; this.scene.add(m); this.bangs.push(m); }
    this.bangs.forEach((m, i) => { const b = w.bangs[i]; m.visible = !!b; if (b) { const M = new THREE.Matrix4().compose(new THREE.Vector3(b.x, b.y, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(b.spin, b.spin * 0.6, 0)), new THREE.Vector3(1, 1, 1)); for (const q of (m.userData.mat as THREE.ShaderMaterial).uniforms.uB.value as THREE.Matrix4[]) q.copy(M); } });
    this.targets.forEach((q, i) => { q.m.rotation.x = -(1 - w.targets[i].up) * 1.45; });
    if (dead || this.scope >= 0) this.view.hide(); else this.view.update(w, a, dt, look, act, w.safe, c);
    this.vapour(dt, a); this.fx.update(dt, c, w.sp);
    this.gl.clear(); this.gl.render(this.scene, c); this.gl.clearDepth(); if (this.scope < 0) this.gl.render(this.view.scene, this.view.cam);
  }
  /** 눈앞의 총은 시야각이 달라, 화면에서 같은 자리에 오도록 옮겨 세계의 좌표를 얻는다. */
  private port(v: THREE.Vector3): THREE.Vector3 { const k = Math.tan((this.cam.fov * Math.PI) / 360) / Math.tan((this.view.cam.fov * Math.PI) / 360); return new THREE.Vector3(v.x * k, v.y * k, v.z).applyMatrix4(this.cam.matrixWorld); }
  /** 배출되는 탄피, 달아오른 총구의 연기, 떨어지는 탄창. */
  private vapour(dt: number, a: Actor): void {
    for (const q of this.eject) if ((q.t -= dt) <= 0) { const p = this.port(this.view.eject), r = new THREE.Vector3(1, 0, 0).applyQuaternion(this.cam.quaternion), b = new THREE.Vector3(0, 0, 1).applyQuaternion(this.cam.quaternion), pump = q.gun === "r870", k = Math.tan((this.cam.fov * Math.PI) / 360) / Math.tan((this.view.cam.fov * Math.PI) / 360); this.fx.shell(CASING[q.gun]!, p, r.multiplyScalar((pump ? 1 : 1.7) + Math.random() * 0.8).addScaledVector(b, 0.2 + Math.random() * 0.5).add(new THREE.Vector3(a.vx, (pump ? 0.9 : 1.2) + Math.random() * 0.6, a.vz)), a.yaw, k); if (pump) this.fx.spawn("wisp1", p, 0.2, { lit: true, mul: 0.4 }); } this.eject = this.eject.filter((q) => q.t > 0);
    this.heat = Math.max(0, this.heat - dt * 2.6); this.smokeT -= dt; if (this.heat > 0.8 && this.smokeT <= 0 && this.scope < 0 && a.hp > 0) { this.smokeT = 0.1 + Math.random() * 0.06; this.fx.spawn(`wisp${Math.floor(Math.random() * 3)}`, this.port(this.view.muzzle), 0.1 + this.heat * 0.028, { lit: true, mul: 0.22 + Math.min(0.3, this.heat * 0.05) }); }
    for (const q of this.mags) { if (q.t < 0) { q.t += dt; q.m.visible = q.t >= 0; continue; } if (q.v === 0) continue; q.v -= 9.8 * dt; q.p.y += q.v * dt; q.tilt = Math.min(Math.PI / 2, q.tilt + dt * 6); const g = this.level ? this.floor(q.p) : 0; if (q.p.y < g + 0.014) { q.p.y = g + 0.014; q.tilt = Math.PI / 2; q.v = q.v < -1.6 ? -q.v * 0.18 : 0; } const M = new THREE.Matrix4().compose(q.p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, q.yaw, q.tilt, "YXZ")), new THREE.Vector3(1, 1, 1)); (q.m.userData.mag as number[]).forEach((i) => (q.mat.uniforms.uB.value as THREE.Matrix4[])[i].copy(M)); }
  }
  private floor: (p: THREE.Vector3) => number = () => 0;
  /** 떨군 빈 탄창은 발치에 남는다. */
  private dropMag(w: World, gun: string): void {
    if (!this.gunGeo.has(gun)) return; const a = w.me, { m, mat } = this.gunMesh(gun), names = this.gunGeo.get(gun)!.names, f = fwd(a.yaw); this.floor = (p) => w.sp.ground(p.x, p.y + 0.1, p.z, 0.03); for (const q of mat.uniforms.uB.value as THREE.Matrix4[]) q.makeScale(0, 0, 0);
    m.userData.mag = [names.indexOf("mag")]; m.visible = false; this.scene.add(m); this.mags.push({ m, mat, p: new THREE.Vector3(a.x + f.x * 0.3 - Math.cos(a.yaw) * 0.08, a.y + 0.85, a.z + f.z * 0.3 + Math.sin(a.yaw) * 0.08), v: -2.6, yaw: a.yaw + Math.random() * 2, tilt: 0.2, t: -0.24 }); if (this.mags.length > 10) this.scene.remove(this.mags.shift()!.m);
  }
  private lights(w: World, _dt: number): void {
    const P = shared.uSpotP.value, D = shared.uSpotD.value, C = shared.uSpotC.value; let i = 0; const c = this.cam, a = w.me;
    const put = (p: THREE.Vector3 | V3, d: V3, k: number, far: number, cone: number) => { if (i >= SPOTS) return; P[i].set(p.x, p.y, p.z, far); D[i].set(d.x, d.y, d.z, cone); C[i].setRGB(k, k * 0.98, k * 0.9); i++; };
    if (a.torch && a.hp > 0) { const p = new THREE.Vector3(0.1, -0.12, -0.05).applyMatrix4(c.matrixWorld), q = fwd(a.yaw + a.kickY, a.pitch + a.kickP); if (this.scope < 0) put(p, q, 1.15, 26, 0.9); else put(c.position, fwd(c.rotation.y, c.rotation.x), 0.8, 9, 0.5); }
    for (const b of w.actors) { const m = this.men.get(b.id); if (!m) continue; const on = b.torch && b.hp > 0 && m.rig.gunOn && b.side === "cop" && !!POINTS[m.gun]?.light; m.glow.visible = false; if (!on) continue; const l = POINTS[m.gun].light!, p = new THREE.Vector3(l[0], l[1], l[2]).multiplyScalar(0.01).applyMatrix4(m.rig.gun), d = new THREE.Vector3(0, 0, -1).transformDirection(m.rig.gun), hit = w.sp.ray(v3(p.x, p.y, p.z), v3(d.x, d.y, d.z), 14); put(p, d, 0.85, (hit ? hit.t : 14) + 0.5, 0.91);
      const v = c.position.clone().sub(p).normalize(), q = v.dot(d); if (q > 0.3 && m.mesh.visible) { m.glow.visible = true; m.glow.position.copy(p); m.glow.scale.setScalar(0.12 + 0.55 * Math.pow((q - 0.3) / 0.7, 3)); } }
    for (; i < SPOTS; i++) P[i].set(0, -99, 0, 0);
  }
  private actors(w: World, k: number, dt: number, t: number): void {
    for (const a of w.actors) {
      const m = this.men.get(a.id); if (!m) continue; const g = w.gunOf(a), id = a.tool && a.hp > 0 ? a.tool : a.pose === "cuffed" ? "cuffs" : g && a.pose === "stand" ? g.id : "", x = lerp(a.px, a.x, k), y = lerp(a.py, a.y, k), z = lerp(a.pz, a.z, k);
      const r = this.level.seen, rm = w.roomOf(a), vis = rm >= 0 ? r.has(rm) : true; m.mesh.visible = vis; { const lie = a.pose === "dead" || a.pose === "down", g = w.sp.ground(x, y - 0.2, z, 0.12); m.shade.visible = vis && g > -5; m.shade.position.set(x, g + 0.014, z); m.shade.rotation.y = a.yaw; m.shade.scale.set(lie ? 1.1 : 0.86, 1, lie ? 2.1 : a.pose === "kneel" || a.pose === "cuffed" || a.pose === "cower" ? 1.15 : 0.8); }
      if (m.gun !== id) { if (m.gmesh) { this.scene.remove(m.gmesh); m.gmesh = null; } m.gun = id; if (id && this.gunGeo.has(id)) { const q = this.gunMesh(id); m.gmesh = q.m; m.gmat = q.mat; this.scene.add(q.m); } }
      m.rig.update(a, x, y, z, t, dt, m.gun === "cuffs" ? null : m.gun || null); (m.mat.uniforms.uB.value as THREE.Matrix4[]).forEach((q, i) => q.copy(m.rig.mats[i]));
      if (m.gmesh && m.gmat) { m.gmesh.visible = vis && (m.rig.gunOn || id === "cuffs"); if (id === "cuffs") m.rig.wrists(m.rig.gun); for (const q of m.gmat.uniforms.uB.value as THREE.Matrix4[]) q.copy(m.rig.gun); }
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
  headOf(id: number): THREE.Vector3 | null { return this.men.get(id)?.rig.head ?? null; }
  shown(id: number): boolean { return !!this.men.get(id)?.mesh.visible; }
  /** 세계의 자리를 화면의 자리로. 뒤에 있으면 null. */
  project(p: { x: number; y: number; z: number }): { x: number; y: number } | null { const v = new THREE.Vector3(p.x, p.y, p.z).project(this.cam); return v.z > 1 || v.z < -1 ? null : { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; }
}
