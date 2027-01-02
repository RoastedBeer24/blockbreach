// 이펙트와 자국: 미리 그려 둔 pixelfx 그림을 판에 올리고, 총알 자국과 탄피와 궤적을 함께 맡는다.
import * as THREE from "three";
import { clearFrame, createFrame, createFx } from "pixelfx";
import { FX } from "../art/fx";
import { v3, type V3 } from "../sim/math";
import type { Space } from "../sim/space";
import { bloodMaterial, BURSTS, looseMaterial, shardMaterial, shared, spriteMaterial } from "./material";

interface Sheet { tex: THREE.DataTexture; n: number; cols: number; rows: number; w: number; h: number; ox: number; oy: number; fps: number }
const sheets = new Map<string, Sheet>();
export const sheetOf = (name: string): Sheet | undefined => sheets.get(name);
function draw(name: string): Sheet {
  const m = FX[name], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, fps = m.meta.fps ?? 24, n = Math.ceil(m.meta.duration * fps), cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), W = w * cols, H = h * rows, px = new Uint8Array(W * H * 4), f = createFrame(w, h, -ox, -oy), fx = createFx(m);
  for (let i = 0; i < n; i++) {
    clearFrame(f); fx.draw(f); const X = (i % cols) * w, Y = Math.floor(i / cols) * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f.color[y * w + x], l = f.light[y * w + x], a = (c >>> 24) / 255, o = ((Y + y) * W + X + x) * 4; for (let k = 0; k < 3; k++) px[o + k] = Math.min(255, ((c >>> (k * 8)) & 255) * a + ((l >>> (k * 8)) & 255)); px[o + 3] = a * 255; }
    fx.update(1 / fps);
  }
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  return { tex, n, cols, rows, w, h, ox, oy, fps };
}
export async function loadFx(step: (k: number) => void): Promise<void> { const l = Object.keys(FX).filter((k) => !sheets.has(k)); for (let i = 0; i < l.length; i++) { sheets.set(l[i], draw(l[i])); if (i % 3 === 2) { step(i / l.length); await new Promise((r) => setTimeout(r)); } } }

/** 탄피의 모양: [앞에서 뒤로 잰 자리, 반지름, 색] (밀리미터). 앞은 -Z. */
const BRASS = [0.62, 0.43, 0.13], RIM = [0.5, 0.34, 0.1], DARK = [0.03, 0.025, 0.02], RED = [0.42, 0.03, 0.025], PRIMER = [0.55, 0.36, 0.2];
const CASE: Record<string, [number, number, number[]][]> = {
  nine: [[-9.5, 4.8, BRASS], [8, 4.9, BRASS], [8.2, 4.2, RIM], [9.2, 4.9, RIM], [9.6, 4.9, PRIMER]], rifle: [[-22, 3.1, BRASS], [-17, 3.1, BRASS], [-13, 4.5, BRASS], [20, 4.8, BRASS], [20.4, 4, RIM], [21.8, 4.8, RIM], [22.4, 4.8, PRIMER]], ak: [[-19, 4.1, [0.2, 0.22, 0.2]], [-14, 4.2, [0.2, 0.22, 0.2]], [-11, 5.2, [0.2, 0.22, 0.2]], [18, 5.6, [0.2, 0.22, 0.2]], [18.6, 4.8, RIM], [19.6, 5.6, RIM]],
  big: [[-25.5, 3.9, BRASS], [-18, 3.9, BRASS], [-14, 5.7, BRASS], [23, 6, BRASS], [23.5, 5, RIM], [25, 6, RIM], [25.6, 6, PRIMER]],
  small: [[-15, 2.4, BRASS], [-12, 2.4, BRASS], [-9, 3.9, BRASS], [14, 4, BRASS], [14.4, 3.3, RIM], [15.4, 4, PRIMER]], fat: [[-11.4, 5.9, BRASS], [9.6, 6, BRASS], [9.9, 5, RIM], [11, 6, RIM], [11.4, 6, PRIMER]],
  long: [[-31.5, 4.3, BRASS], [-23, 4.3, BRASS], [-18, 5.6, BRASS], [28, 6, BRASS], [28.6, 5, RIM], [30.4, 6, RIM], [31, 6, PRIMER]], fifty: [[-16.3, 6.9, BRASS], [13.6, 6.9, BRASS], [14, 5.6, RIM], [15.6, 6.5, RIM], [16.2, 6.5, PRIMER]],
  wheel: [[-16.5, 4.8, BRASS], [15, 4.8, BRASS], [15.2, 5.6, RIM], [16.5, 5.6, PRIMER]],
  shell: [[-33, 9.2, RED], [-31, 9.9, RED], [18, 10.1, RED], [18.3, 10.4, BRASS], [30, 10.4, BRASS], [30.3, 11.2, RIM], [32, 11.2, RIM]],
};
function caseGeometry(rows: [number, number, number[]][]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], S = 8, quad = (z0: number, r0: number, z1: number, r1: number, c: number[], cap = 0) => { for (let i = 0; i < S; i++) { const a = (i / S) * 6.2832, b = ((i + 1) / S) * 6.2832, m = (a + b) / 2, o = pos.length / 3; for (const [an, z, r] of [[a, z0, r0], [b, z0, r0], [b, z1, r1], [a, z1, r1]]) { pos.push(Math.cos(an) * r * 0.001, Math.sin(an) * r * 0.001, z * 0.001); if (cap) nor.push(0, 0, cap); else nor.push(Math.cos(m), Math.sin(m), 0); col.push(...c); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
  for (let i = 0; i < rows.length - 1; i++) quad(rows[i][0], rows[i][1], rows[i + 1][0], rows[i + 1][1], rows[i][2]); const f = rows[0], b = rows[rows.length - 1]; quad(f[0], 0.01, f[0], f[1], DARK, -1); quad(b[0], b[1], b[0], b[1] * 0.45, RIM, 1); quad(b[0], b[1] * 0.45, b[0], 0.01, PRIMER, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("tone", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
export const CASING: Partial<Record<string, keyof typeof CASE>> = { m4a1: "rifle", mp5a5: "nine", glock17: "nine", wasr10: "ak", masterkey: "shell", r870: "shell", r870bb: "shell", m500: "shell", uzi: "nine", hk416: "rifle", rattler: "rifle", mp7: "small", p90: "small", benelli: "shell", p320: "nine", usp45: "fat", sr25: "big", mp5sd: "nine", ump45: "fat", m590m: "shell", staccato: "nine", garand: "long", k2: "rifle", ksg: "shell", g36c: "rifle", deagle: "fifty", thompson: "fat", scarh: "big", x95: "rifle", fiveseven: "small", m1911: "fat", minimi: "rifle", pkm: "big", aa12: "shell", vector: "fat", glock18: "nine" };
interface Bit { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: THREE.Vector3; t: number; rest: boolean; /** 처음 크기의 배수: 눈앞의 총에서 나온 것은 크게 보이다 제 크기로 */ grow: number }
/** 튀고 구르다 바닥에 남는 작은 것들. */
class Loose {
  readonly mesh: THREE.InstancedMesh; private l: Bit[] = []; private n = 0; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private S = new THREE.Vector3();
  constructor(root: THREE.Group, g: THREE.BufferGeometry, mat: THREE.Material, private max: number, private o: { bounce: number; flat: number; lie: "flat" | "side" | "any"; /** 닿으면 사라진다 (핏방울) */ splat?: boolean }, private hit?: (p: V3) => void) { this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.count = 0; this.mesh.frustumCulled = false; root.add(this.mesh); }
  add(p: THREE.Vector3, v: THREE.Vector3, spin: number, s: THREE.Vector3, r: THREE.Euler, grow = 1, c?: THREE.Color): void { const R = () => (Math.random() - 0.5) * spin, b: Bit = { p: p.clone(), v: v.clone(), r, w: new THREE.Vector3(R(), R(), R()), s, t: 0, rest: false, grow }; let i = this.l.length; if (i < this.max) this.l.push(b); else this.l[(i = this.n++ % this.max)] = b; if (c) this.mesh.setColorAt(i, c); if (c && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true; }
  clear(): void { this.l = []; this.n = 0; this.mesh.count = 0; }
  update(dt: number, sp: Space): void {
    let dirty = false; this.l.forEach((b, i) => {
      if (b.rest) return; dirty = true; b.t += dt; b.v.y -= 9.8 * dt; const ox = b.p.x, oz = b.p.z; b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; b.r.z += b.w.z * dt;
      const h = Math.hypot(b.p.x - ox, b.p.z - oz); if (h > 0.004) { const d = { x: (b.p.x - ox) / h, y: 0, z: (b.p.z - oz) / h }, q = sp.ray({ x: ox, y: b.p.y, z: oz }, d, h + 0.01); if (q) { b.p.x = ox; b.p.z = oz; if (q.n.x) b.v.x *= -0.35; if (q.n.z) b.v.z *= -0.35; } }
      const g = sp.ground(b.p.x, b.p.y - 0.36, b.p.z, 0.01); if (g > -5 && b.p.y < g + this.o.flat) { b.p.y = g + this.o.flat + (i % 9) * 0.0006; if (this.o.splat) { b.rest = true; this.hit?.(b.p); this.mesh.setMatrixAt(i, this.M.makeScale(0, 0, 0)); return; } if (b.v.y < -1.1) { if (b.v.y < -1.8) this.hit?.(b.p); b.v.y *= -this.o.bounce; b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(0.6); } else { b.rest = true; if (this.o.lie === "flat") (b.r.x = (i % 5) * 0.03 - 0.06), (b.r.z = (i % 7) * 0.02 - 0.06); else if (this.o.lie === "side") b.r.x = b.r.z = 0; } }
      if (b.t > 5) b.rest = true; const k = 1 + (b.grow - 1) * Math.max(0, 1 - b.t / 0.3); this.M.compose(b.p, this.Q.setFromEuler(b.r), this.S.copy(b.s).multiplyScalar(k)); this.mesh.setMatrixAt(i, this.M);
    });
    this.mesh.count = this.l.length; if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** 벽에서 튀는 조각의 색. */
const CHIP: Record<string, [number, number]> = { plaster: [0.72, 7], stone: [0.42, 8], brick: [0.36, 9], wood: [0.3, 8], ceramic: [0.85, 9], soil: [0.12, 8], metal: [0.4, 0], cloth: [0.5, 2], glass: [0, 0] };
interface Live { m: THREE.Mesh; mat: THREE.ShaderMaterial; s: Sheet; t: number; roll: number; on: boolean }
export class FxLayer {
  readonly root = new THREE.Group(); readonly viewRoot = new THREE.Group();
  private pool: Live[] = []; private vpool: Live[] = []; private flashes: { t: number; life: number; c: THREE.Color; r: number; p: THREE.Vector3 }[] = [];
  private holes: THREE.InstancedMesh; private holeN = 0; private cases = new Map<string, Loose>(); private stains: THREE.InstancedMesh; private kinds: THREE.InstancedBufferAttribute; private stainN = 0; private bits: Loose; private chips: Loose; private drops: Loose; private now = 0; private sp: Space | null = null;
  private lines: { m: THREE.Mesh; t: number; a: THREE.Vector3; d: THREE.Vector3; l: number }[] = [];
  onCase: ((p: V3) => void) | null = null; /** 연기와 파편의 양 (화질 설정) */ amount = 1;
  private M = new THREE.Matrix4(); private Qt = new THREE.Quaternion();
  constructor() {
    const mk = (root: THREE.Group, n: number) => Array.from({ length: n }, (): Live => { const mat = spriteMaterial(), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.visible = false; m.renderOrder = 10; root.add(m); return { m, mat, s: null as unknown as Sheet, t: 0, roll: 0, on: false }; });
    this.pool = mk(this.root, 64); this.vpool = mk(this.viewRoot, 4);
    // 총알 자국: 벽에서 살짝 띄운 판. 가운데가 검고 둘레가 깨져 있다
    const px = new Uint8Array(12 * 12 * 4); for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const d = Math.hypot(x - 5.5, y - 5.5) + ((x * 7 + y * 13) % 5) * 0.28, o = (y * 12 + x) * 4, c = d < 2.4 ? 14 : d < 3.6 ? 52 : 150; px.set([c, c, c * 0.95, d < 3.6 ? 255 : d < 5 ? 150 : 0], o); }
    const tx = new THREE.DataTexture(px, 12, 12, THREE.RGBAFormat); tx.magFilter = THREE.NearestFilter; tx.needsUpdate = true;
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.055, 0.055), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, color: 0x9a9a9a }), 160); this.holes.count = 0; this.holes.frustumCulled = false; this.holes.renderOrder = 3;
    this.root.add(this.holes); const brass = looseMaterial(1); for (const [k, r] of Object.entries(CASE)) this.cases.set(k, new Loose(this.root, caseGeometry(r), brass, k === "shell" ? 24 : 70, { bounce: 0.36, flat: k === "shell" ? 0.0105 : 0.0052, lie: "side" }, (p) => this.onCase?.(p)));
    const ball = new THREE.IcosahedronGeometry(0.5, 1); ball.setAttribute("tone", new THREE.Float32BufferAttribute(Array.from({ length: ball.attributes.position.count }, () => [0.2, 0.006, 0.006]).flat(), 3)); this.drops = new Loose(this.root, ball, looseMaterial(1.4), 160, { bounce: 0, flat: 0.001, lie: "any", splat: true }, (p) => { if (this.sp && Math.random() < 0.7) this.stain(this.sp, v3(p.x, this.sp.ground(p.x, p.y - 0.3, p.z, 0.01), p.z), v3(0, 1, 0), 0, 0.02 + Math.random() * 0.045); });
    const cube = new THREE.BoxGeometry(1, 1, 1); cube.setAttribute("tone", new THREE.Float32BufferAttribute(new Array(cube.attributes.position.count * 3).fill(1), 3)); this.chips = new Loose(this.root, cube, looseMaterial(0), 260, { bounce: 0.25, flat: 0.005, lie: "any" }); this.chips.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    const pg = new THREE.PlaneGeometry(1, 1); this.kinds = new THREE.InstancedBufferAttribute(new Float32Array(420 * 4), 4); pg.setAttribute("kind", this.kinds); this.stains = new THREE.InstancedMesh(pg, bloodMaterial(), 420); this.stains.count = 0; this.stains.frustumCulled = false; this.stains.renderOrder = 3; this.root.add(this.stains);
    const tri = new THREE.BufferGeometry(); tri.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, -0.42, 0.5, 0, -0.2, -0.08, 0, 0.62], 3)); tri.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); this.bits = new Loose(this.root, tri, shardMaterial(), 360, { bounce: 0.22, flat: 0.005, lie: "flat" }); this.bits.mesh.renderOrder = 4;
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; this.root.add(m); this.lines.push({ m, t: 0, a: new THREE.Vector3(), d: new THREE.Vector3(), l: 0 }); }
  }
  spawn(name: string, p: V3, size: number, o: { mul?: number; roll?: number; view?: boolean; lit?: boolean } = {}): void {
    if (this.amount < 1 && /^(wisp|dust|smoke)/.test(name) && Math.random() > this.amount) return; const s = sheets.get(name); if (!s) return; const l = o.view ? this.vpool : this.pool, q = l.find((e) => !e.on) ?? l.reduce((a, b) => (a.t > b.t ? a : b)); q.on = true; q.s = s; q.t = 0; q.roll = o.roll ?? 0; q.mat.uniforms.tMap.value = s.tex; q.mat.uniforms.uMul.value = o.mul ?? 1; q.mat.uniforms.uLit.value = o.lit ? 1 : 0; (q.mat.uniforms.uAt.value as THREE.Vector3).set(p.x, p.y, p.z); q.m.position.set(p.x, p.y, p.z); q.m.scale.set((s.w / 64) * size, (s.h / 64) * size, 1); q.m.visible = true;
  }
  flash(p: V3, color: number, r: number, k: number, life: number): void { if (this.flashes.length >= BURSTS) this.flashes.shift(); this.flashes.push({ t: 0, life, c: new THREE.Color(color).multiplyScalar(k), r, p: new THREE.Vector3(p.x, p.y, p.z) }); }
  /** 총알 자국. 모서리 밖 허공에 걸치면 면에 다 얹힐 만큼 줄인다. */
  hole(sp: Space | null, p: V3, n: V3): void { const N = new THREE.Vector3(n.x, n.y, n.z); this.Qt.setFromUnitVectors(new THREE.Vector3(0, 0, 1), N); this.Qt.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6.28)); let z = (sp ? 0.75 : 0.5) + Math.random() * (sp ? 0.55 : 0.25); if (sp) { const X = new THREE.Vector3(1, 0, 0).applyQuaternion(this.Qt), Y = new THREE.Vector3(0, 1, 0).applyQuaternion(this.Qt), on = (r: number) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([i, j]) => { const h = sp.ray(v3(p.x + n.x * 0.03 + (X.x * i + Y.x * j) * r, p.y + n.y * 0.03 + (X.y * i + Y.y * j) * r, p.z + n.z * 0.03 + (X.z * i + Y.z * j) * r), v3(-n.x, -n.y, -n.z), 0.05); return !!h && !h.door; }); while (z > 0.3 && !on(0.0275 * z)) z -= 0.15; if (z <= 0.3) { if (!on(0.006)) return; z = 0.3; } } this.M.compose(new THREE.Vector3(p.x, p.y, p.z).addScaledVector(N, 0.006 + (this.holeN % 7) * 0.0004), this.Qt, new THREE.Vector3(z, z, 1)); const i = this.holeN++ % 160; this.holes.setMatrixAt(i, this.M); this.holes.count = Math.min(160, this.holeN); this.holes.instanceMatrix.needsUpdate = true; }
  /** 유리가 무너진다. d는 친 쪽에서 가는 방향, n은 조각 수. */
  shatter(at: () => THREE.Vector3, d: V3, n: number, size: number): void {
    const R = (k: number) => (Math.random() - 0.5) * k; for (let i = 0; i < n; i++) { const f = Math.random() < 0.72 ? 1 : -0.5, v = 0.3 + Math.random() * 1.5, big = Math.random() ** 2; this.bits.add(at(), new THREE.Vector3(d.x * v * f + R(0.7), R(0.8), d.z * v * f + R(0.7)), 16, new THREE.Vector3(1, 1, 0.6 + Math.random()).multiplyScalar(size * (0.35 + big * 1.6)), new THREE.Euler(R(6), R(6), R(6))); }
  }
  tracer(a: V3, b: V3): void { const q = this.lines.find((e) => !e.m.visible); if (!q) return; q.a.set(a.x, a.y, a.z); q.d.set(b.x - a.x, b.y - a.y, b.z - a.z); q.l = q.d.length(); if (q.l < 1.5) return; q.d.divideScalar(q.l); q.t = 0; q.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), q.d); q.m.visible = true; }
  /** 탄피. grow는 눈앞의 총에서 나올 때의 크기. */
  shell(kind: string, p: THREE.Vector3, v: THREE.Vector3, yaw: number, grow = 1): void { this.cases.get(kind)?.add(p, v, 34, new THREE.Vector3(1, 1, 1), new THREE.Euler(0, yaw, 0), grow); }
  /** 핏자국 하나. 벽 모서리 밖으로 삐져나가지 않게, 네 귀퉁이가 면에 닿을 때까지 줄인다. at을 주면 그 자리의 것을 고친다. */
  stain(sp: Space, p: V3, n: V3, kind: 0 | 1 | 2, size: number, at = -1, seed = Math.random() * 90): number {
    const N = new THREE.Vector3(n.x, n.y, n.z), up = Math.abs(n.y) > 0.7 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, N).normalize(), Y = new THREE.Vector3().crossVectors(N, X), P = new THREE.Vector3(p.x, p.y, p.z); if (kind !== 1) { const a = seed, x = X.clone(); X.multiplyScalar(Math.cos(a)).addScaledVector(Y, Math.sin(a)); Y.multiplyScalar(Math.cos(a)).addScaledVector(x, -Math.sin(a)); }
    for (let k = 0; k < 4; k++) { const o = size * (kind === 1 ? 0.24 : 0.36); if ([[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => { const c = P.clone().addScaledVector(X, a * o).addScaledVector(Y, b * o).addScaledVector(N, 0.05), h = sp.ray(c, { x: -n.x, y: -n.y, z: -n.z }, 0.12); return !!h && !h.door; })) break; size *= 0.62; if (k === 3) return -1; }
    const i = at >= 0 ? at : this.stainN++ % 420; this.M.makeBasis(X.multiplyScalar(size), Y.multiplyScalar(size), N).setPosition(P.addScaledVector(N, 0.004 + (i % 11) * 0.0005)); this.stains.setMatrixAt(i, this.M); if (at < 0) this.kinds.setW(i, this.now); this.kinds.setX(i, kind); this.kinds.setY(i, seed); this.kinds.setZ(i, size); this.kinds.needsUpdate = this.stains.instanceMatrix.needsUpdate = true; this.stains.count = Math.min(420, Math.max(this.stains.count, i + 1)); return i;
  }
  /** 튀는 핏방울. */
  spray(p: V3, d: V3, n: number): void { const R = (k: number) => (Math.random() - 0.5) * k; for (let i = 0; i < n; i++) { const v = 0.5 + Math.random() * 2.6, s = 0.004 + Math.random() ** 2 * 0.012; this.drops.add(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(d.x * v + R(1.5), d.y * v + R(1.3) + 0.5, d.z * v + R(1.5)), 6, new THREE.Vector3(s, s * (1 + Math.random()), s), new THREE.Euler(R(6), R(6), 0)); } }
  /** 맞은 자리에서 조각이 튄다. */
  /** 사방으로 튀는 고무공. */
  burst(p: V3): void { for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, u = Math.random() * 1.1 - 0.1, v = 5 + Math.random() * 7, h = Math.sqrt(Math.max(0, 1 - u * u)); this.chips.add(new THREE.Vector3(p.x, p.y + 0.15, p.z), new THREE.Vector3(Math.cos(a) * h * v, u * v * 0.8 + 0.6, Math.sin(a) * h * v), 20, new THREE.Vector3(0.012, 0.012, 0.012), new THREE.Euler(0, 0, 0), 1, new THREE.Color(0.045, 0.045, 0.05)); } }
  debris(p: V3, n: V3, stuff: string, many = 1): void { const [c, k] = CHIP[stuff] ?? CHIP.plaster, R = (q: number) => (Math.random() - 0.5) * q; for (let i = 0; i < k * many * this.amount; i++) { const v = 0.6 + Math.random() * 2.4, s = 0.004 + Math.random() ** 3 * 0.02, q = c * (0.75 + Math.random() * 0.5), wood = stuff === "wood"; this.chips.add(new THREE.Vector3(p.x + n.x * 0.02, p.y + n.y * 0.02, p.z + n.z * 0.02), new THREE.Vector3(n.x * v + R(1.6), n.y * v + R(1.8) + 0.5, n.z * v + R(1.6)), 40, new THREE.Vector3(s, s * 0.7, s * (wood ? 3.2 : 1.1)), new THREE.Euler(R(6), R(6), R(6)), 1, stuff === "wood" ? new THREE.Color(q, q * 0.62, q * 0.32) : stuff === "brick" ? new THREE.Color(q, q * 0.5, q * 0.4) : new THREE.Color(q, q * 0.97, q * 0.9)); } }
  reset(): void { for (const c of this.cases.values()) c.clear(); this.bits.clear(); this.chips.clear(); this.drops.clear(); this.holeN = this.holes.count = this.stainN = this.stains.count = 0; }
  update(dt: number, cam: THREE.Camera, sp: Space): void {
    for (const l of [this.pool, this.vpool]) for (const e of l) { if (!e.on) continue; const i = Math.floor(e.t * e.s.fps); if (i >= e.s.n) { e.on = false; e.m.visible = false; continue; } e.mat.uniforms.uCell.value.set((i % e.s.cols) / e.s.cols, Math.floor(i / e.s.cols) / e.s.rows, 1 / e.s.cols, 1 / e.s.rows); if (l === this.pool) e.m.quaternion.copy(cam.quaternion); else e.m.quaternion.identity(); if (e.roll) e.m.rotateZ(e.roll); e.t += dt; }
    const P = shared.uFlashP.value, C = shared.uFlashC.value; shared.uFlashN.value = 0; this.flashes = this.flashes.filter((f) => (f.t += dt) < f.life); for (let i = 0; i < BURSTS; i++) { const f = this.flashes[i]; if (!f) { P[i].set(0, -99, 0, 0.01); C[i].setRGB(0, 0, 0); continue; } const k = 1 - f.t / f.life; P[i].set(f.p.x, f.p.y, f.p.z, f.r); shared.uFlashN.value = i + 1; C[i].copy(f.c).multiplyScalar(k * k); }
    for (const l of this.lines) { if (!l.m.visible) continue; const v = 190, s = Math.min(l.l, l.t * v), e = Math.min(l.l, s + 3.2); if (l.t > 0 && s >= l.l) { l.m.visible = false; continue; } l.m.position.copy(l.a).addScaledVector(l.d, (s + e) / 2); l.m.scale.set(0.012, 0.012, Math.max(0.02, e - s)); l.t += dt; }
    for (const c of this.cases.values()) c.update(dt, sp); this.sp = sp; this.now += dt; (this.stains.material as THREE.ShaderMaterial).uniforms.uNow.value = this.now; this.bits.update(dt, sp); this.chips.update(dt, sp); this.drops.update(dt, sp);
  }
}
