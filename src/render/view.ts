// 눈앞의 손과 총. 카메라의 좌표에서 움직이므로 벽에 파묻히지 않는다.
import * as THREE from "three";
import { POINTS } from "../art/model/guns";
import { GUNS, type GunId } from "../sim/arms";
import { clamp, damp } from "../sim/math";
import type { Actor, World } from "../sim/world";
import { modelMaterial, shared } from "./material";
import { geometry, loadModel, textureOf, type Model } from "./models";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cm = (p: readonly number[]) => V(p[0] * 0.01, p[1] * 0.01, p[2] * 0.01), ease = (k: number) => k * k * (3 - 2 * k), seg = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a)));
interface Part { model: Model; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; mats: THREE.Matrix4[] }
export class ViewModel {
  readonly scene = new THREE.Scene(); readonly cam = new THREE.PerspectiveCamera(52, 1.6, 0.012, 6);
  private guns = new Map<string, Part>(); private hands!: Part; private bang!: Part; private id = ""; private low = 1; private sway = V(); private bob = 0; private ads = 0; private kick = 0; private roll = 0; private run = 0; private shot = -9; private empty = 0; private dot: THREE.Mesh; private rel = 0; private lamp = 0;
  readonly muzzle = V(); readonly eject = V();
  constructor(readonly fx: THREE.Group) {
    this.scene.add(fx);
    const px = new Uint8Array(16 * 16 * 4); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5), o = (y * 16 + x) * 4, a = d < 2 ? 255 : d < 3 ? 190 : Math.max(0, 80 - d * 10); px.set([255, d < 1.6 ? 150 : 40, d < 1.6 ? 120 : 24, a], o); }
    const t = new THREE.DataTexture(px, 16, 16, THREE.RGBAFormat); t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
    this.dot = new THREE.Mesh(new THREE.PlaneGeometry(0.0115, 0.0115), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, blending: THREE.AdditiveBlending })); this.dot.position.set(0, 0, -0.6); this.dot.renderOrder = 20; this.scene.add(this.dot);
  }
  private async part(name: string): Promise<Part> { const model = await loadModel(name), mat = modelMaterial(textureOf(model), model.bones.length, { view: true, rim: 0.05 }), mesh = new THREE.Mesh(geometry(model), mat); mesh.frustumCulled = false; mesh.visible = false; this.scene.add(mesh); return { model, mat, mesh, mats: mat.uniforms.uB.value as THREE.Matrix4[] }; }
  async load(): Promise<void> { this.hands = await this.part("hands"); this.bang = await this.part("flashbang"); for (const g of ["m4a1", "mp5a5", "r870", "glock17", "taser7"]) this.guns.set(g, await this.part(g)); }
  fired(t: number, k: number): void { this.shot = t; this.kick = Math.min(1.6, this.kick + 0.45 + k * 14); this.roll = (Math.random() - 0.5) * 0.05; }
  private set(p: Part, bone: string, m: THREE.Matrix4, base: THREE.Matrix4): void { const i = p.model.bones.findIndex((b) => b.name === bone); if (i >= 0) p.mats[i].multiplyMatrices(base, m); }
  /** toss: 0..1 던지는 동작, -1이면 던지지 않는다. */
  update(w: World, a: Actor, dt: number, look: { x: number; y: number }, toss: number, hidden: boolean, view: THREE.Camera): void {
    const g = w.gunOf(a), id = g?.id ?? "glock17", G = GUNS[id as GunId], P = POINTS[id], p = this.guns.get(id); if (!p) return;
    const busy = w.hold.k !== "" || hidden || toss >= 0, sp = Math.hypot(a.vx, a.vz);
    // 바꿔 들 때는 내렸다가 올린다
    if (id !== this.id) { this.id = id; this.low = 1; for (const [n, q] of this.guns) q.mesh.visible = n === id; }
    this.low = damp(this.low, busy || a.swap > 0.05 ? 1 : 0, busy ? 14 : 10, dt); this.ads = damp(this.ads, a.ads, 24, dt); this.kick = damp(this.kick, 0, 13, dt); this.roll = damp(this.roll, 0, 9, dt); this.run = damp(this.run, a.run && sp > 2 ? 1 : 0, 9, dt);
    this.sway.x = damp(this.sway.x, clamp(-look.x * 0.0011, -0.05, 0.05), 9, dt); this.sway.y = damp(this.sway.y, clamp(look.y * 0.0011, -0.04, 0.04), 9, dt); this.bob = a.dist * (a.run ? 3.5 : 4.4);
    const A = ease(this.ads), h = 1 - A, mv = clamp(sp / 2.6), bx = Math.sin(this.bob) * 0.007 * mv * (h * 0.85 + 0.12), by = -Math.abs(Math.cos(this.bob)) * 0.008 * mv * (h * 0.85 + 0.1), br = Math.sin(w.t * 1.5) * 0.0016 * (h + 0.2);
    const long = !P.pistol, hip = long ? V(0.105, -0.175, -0.39) : V(0.085, -0.15, -0.44), s = cm(P.sight), aim = V(-s.x, -s.y, (long ? -0.2 : -0.4) - s.z), pos = hip.lerp(aim, A);
    pos.x += bx + this.sway.x * (0.35 * h + 0.08); pos.y += by + br + this.sway.y * (0.3 * h + 0.08) - this.low * 0.32 - this.run * 0.05; pos.z += this.kick * (0.028 + A * 0.004) + this.low * 0.05; pos.x -= this.run * 0.03;
    const R = g && a.reload > 0 ? clamp(1 - a.reload / G.reload) : -1; this.rel = damp(this.rel, R >= 0 ? 1 : 0, 9, dt);
    const e = new THREE.Euler(this.kick * 0.05 * (1 - A * 0.7) + this.sway.y * 0.5 * h - this.low * 0.7 + this.run * -0.35 + this.rel * (long ? 0.12 : 0.22), this.sway.x * 0.9 * h + (0.045 * h) + this.run * 0.75 + this.rel * 0.12, this.roll + bx * 0.8 - a.lean * 0.05 - this.rel * (G.single ? -0.32 : 0.38) + this.run * 0.15, "YXZ");
    const base = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(e), V(1, 1, 1)), I = new THREE.Matrix4(); for (const m of p.mats) m.copy(base);
    // ---- 움직이는 부품과 왼손
    const T = w.t - this.shot, left = cm(P.left); let lRot = new THREE.Euler(0, 0, P.pistol ? -1.45 : 0), fold = 0; const M = new THREE.Matrix4();
    if (id === "r870") { const k = T < 0.75 ? seg(T, 0.14, 0.32) * (1 - seg(T, 0.38, 0.56)) : 0; this.set(p, "pump", M.makeTranslation(0, 0, k * 0.095), base); left.z += k * 0.095; }
    if (id === "glock17") { const k = T < 0.09 ? 1 - T / 0.09 : 0; this.empty = damp(this.empty, g && g.load === 0 && R < 0.75 ? 1 : 0, 30, dt); this.set(p, "slide", M.makeTranslation(0, 0, Math.max(k, this.empty) * 0.035), base); }
    this.set(p, "trigger", M.makeRotationX(T < 0.08 ? 0.35 : 0), base);
    if (R >= 0 && P.mag) {
      const m = cm(P.mag);
      if (G.single) { // 한 발씩: 허리춤에서 꺼내 밑으로 밀어 넣는다
        const k = seg(R, 0.05, 0.5), q = seg(R, 0.5, 0.78), port = V(0, -0.045, -0.13), from = V(-0.16, -0.3, 0.06); left.copy(from).lerp(port, k).add(V(0, q * 0.02, -q * 0.02)); lRot = new THREE.Euler(0.3, 0.2, 0.2); this.set(p, "shell", M.makeTranslation(left.x, left.y + 0.04 - 0.003, left.z + 0.13 - 0.01), base); fold = 1;
      } else {
        const go = seg(R, 0.02, 0.17), out = seg(R, 0.17, 0.34), back = seg(R, 0.46, 0.66), fin = seg(R, 0.86, 1), grab = m.clone().add(V(P.pistol ? 0 : -0.005, -0.02, 0)), away = V(-0.12, -0.34, 0.12), off = V(-0.03, -0.3, 0.1);
        const mag = off.clone().multiplyScalar(out * (1 - back)), rest = cm(P.left); left.copy(rest).lerp(grab, go); left.add(mag); if (R > 0.34 && R < 0.46) left.add(away.clone().multiplyScalar(Math.sin(((R - 0.34) / 0.12) * Math.PI) * 0.3));
        const tap = P.pistol ? V(0, 0.07, 0.01) : id === "mp5a5" ? V(-0.03, 0.1, -0.2) : V(-0.035, 0.05, -0.08), tp = seg(R, 0.68, 0.76) * (1 - fin); left.lerp(tap, tp); left.lerp(rest, fin); lRot = new THREE.Euler(0.25 * go * (1 - fin), 0, (P.pistol ? -1.45 : 0) * (1 - go + fin) - 0.2 * tp);
        this.set(p, "mag", M.makeTranslation(mag.x, mag.y, mag.z), base); if (id === "mp5a5") this.set(p, "bolt", M.makeTranslation(0, 0, (seg(R, 0.2, 0.26) * (1 - seg(R, 0.76, 0.8))) * 0.07), base); if (id === "m4a1") this.set(p, "bolt", M.makeTranslation(0, 0, Math.sin(clamp((R - 0.74) / 0.1) * Math.PI) * 0.05), base);
      }
    } else if (id === "r870") this.set(p, "shell", M.makeScale(0.0001, 0.0001, 0.0001), base);
    void fold;
    // ---- 손과 팔뚝
    const H = this.hands, hR = base.clone(), wrist = V(), z = V(0, 0, 1), q = new THREE.Quaternion();
    if (toss >= 0) { // 섬광탄: 뒤로 당겼다가 앞으로 뿌린다
      const k = seg(toss, 0, 0.35), f = seg(toss, 0.42, 0.62), u = seg(toss, 0.75, 1), hp = V(0.19, -0.2, -0.46).lerp(V(0.24, -0.05, -0.36), k).lerp(V(0.06, -0.06, -0.62), f).lerp(V(0.2, -0.55, -0.4), u); hR.compose(hp, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 * k - 1.2 * f, 0.1, -0.3)), V(1, 1, 1)); this.bang.mesh.visible = toss < 0.5; const bm = hR.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.01, -0.008)); for (const m of this.bang.mats) m.copy(bm);
    } else this.bang.mesh.visible = false;
    this.set(H, "handR", I, hR); wrist.set(0.018, -0.02, 0.05).applyMatrix4(hR); this.fore(H, "foreR", wrist, V(0.25, -0.42, 0.22), q, z);
    const hL = base.clone().multiply(new THREE.Matrix4().compose(left, new THREE.Quaternion().setFromEuler(lRot), V(1, 1, 1))); this.set(H, "handL", I, hL); wrist.set(0, -0.016, 0.048).applyMatrix4(hL); this.fore(H, "foreL", wrist, V(-0.26, -0.44, 0.12), q, z);
    p.mesh.visible = this.low < 0.97; H.mesh.visible = p.mesh.visible || toss >= 0; this.dot.visible = !!P.optic && this.ads > 0.55 && R < 0; (this.dot.material as THREE.MeshBasicMaterial).opacity = clamp((this.ads - 0.55) * 3); this.dot.position.set(this.sway.x * 0.06, this.sway.y * 0.06, -0.6);
    this.muzzle.copy(cm(P.muzzle)).applyMatrix4(base); this.eject.copy(cm(P.eject)).applyMatrix4(base);
    const at = V(0, -0.1, -0.35).applyMatrix4(view.matrixWorld); for (const m of [p, H, this.bang]) (m.mat.uniforms.uAt.value as THREE.Vector3).copy(at); void shared; void this.lamp;
  }
  private fore(H: Part, bone: string, wrist: THREE.Vector3, elbow: THREE.Vector3, q: THREE.Quaternion, z: THREE.Vector3): void { q.setFromUnitVectors(z, elbow.sub(wrist).normalize()); this.set(H, bone, new THREE.Matrix4(), new THREE.Matrix4().compose(wrist, q, V(1, 1, 1))); }
  hide(): void { for (const q of this.guns.values()) q.mesh.visible = false; this.hands.mesh.visible = this.bang.mesh.visible = this.dot.visible = false; }
}
