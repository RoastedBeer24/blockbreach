// 이펙트와 자국: 미리 그려 둔 pixelfx 그림을 판에 올리고, 총알 자국과 탄피와 궤적을 함께 맡는다.
import * as THREE from "three";
import { clearFrame, createFrame, createFx } from "pixelfx";
import { FX } from "../art/fx";
import type { V3 } from "../sim/math";
import type { Space } from "../sim/space";
import { FLASHES, shared } from "./material";

interface Sheet { tex: THREE.DataTexture; n: number; cols: number; rows: number; w: number; h: number; ox: number; oy: number; fps: number }
const sheets = new Map<string, Sheet>();
function draw(name: string): Sheet {
  const m = FX[name], [w, h] = m.meta.size, [ox, oy] = m.meta.origin, fps = 24, n = Math.ceil(m.meta.duration * fps), cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols), W = w * cols, H = h * rows, px = new Uint8Array(W * H * 4), f = createFrame(w, h, -ox, -oy), fx = createFx(m);
  for (let i = 0; i < n; i++) {
    clearFrame(f); fx.draw(f); const X = (i % cols) * w, Y = Math.floor(i / cols) * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f.color[y * w + x], l = f.light[y * w + x], a = (c >>> 24) / 255, o = ((Y + y) * W + X + x) * 4; for (let k = 0; k < 3; k++) px[o + k] = Math.min(255, ((c >>> (k * 8)) & 255) * a + ((l >>> (k * 8)) & 255)); px[o + 3] = a * 255; }
    fx.update(1 / fps);
  }
  const tex = new THREE.DataTexture(px, W, H, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  return { tex, n, cols, rows, w, h, ox, oy, fps };
}
export async function loadFx(step: (k: number) => void): Promise<void> { const l = Object.keys(FX).filter((k) => !sheets.has(k)); for (let i = 0; i < l.length; i++) { sheets.set(l[i], draw(l[i])); if (i % 3 === 2) { step(i / l.length); await new Promise((r) => setTimeout(r)); } } }

const VERT = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }";
const FRAG = "uniform sampler2D tMap; uniform vec4 uCell; uniform float uMul; varying vec2 vUv; void main(){ vec4 c = texture2D(tMap, uCell.xy + vec2(vUv.x, 1.0 - vUv.y) * uCell.zw); if (c.a + c.r + c.g + c.b < 0.01) discard; gl_FragColor = vec4(c.rgb * uMul, c.a); }";
interface Live { m: THREE.Mesh; mat: THREE.ShaderMaterial; s: Sheet; t: number; roll: number; on: boolean }
export class FxLayer {
  readonly root = new THREE.Group(); readonly viewRoot = new THREE.Group();
  private pool: Live[] = []; private vpool: Live[] = []; private flashes: { t: number; life: number; c: THREE.Color; r: number; p: THREE.Vector3 }[] = [];
  private holes: THREE.InstancedMesh; private holeN = 0; private cases: THREE.InstancedMesh; private shells: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; t: number; big: boolean; rest: boolean }[] = []; private caseN = 0;
  private lines: { m: THREE.Mesh; t: number; a: THREE.Vector3; d: THREE.Vector3; l: number }[] = [];
  onCase: ((p: V3) => void) | null = null;
  private M = new THREE.Matrix4(); private Qt = new THREE.Quaternion(); private one = new THREE.Vector3(1, 1, 1);
  constructor() {
    const mk = (root: THREE.Group, n: number, view: boolean) => Array.from({ length: n }, (): Live => { const mat = new THREE.ShaderMaterial({ uniforms: { tMap: { value: null }, uCell: { value: new THREE.Vector4() }, uMul: { value: 1 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, depthTest: !view, premultipliedAlpha: true, side: THREE.DoubleSide }), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); m.visible = false; m.renderOrder = 10; root.add(m); return { m, mat, s: null as unknown as Sheet, t: 0, roll: 0, on: false }; });
    this.pool = mk(this.root, 40, false); this.vpool = mk(this.viewRoot, 3, true);
    // 총알 자국: 벽에서 살짝 띄운 판. 가운데가 검고 둘레가 깨져 있다
    const px = new Uint8Array(12 * 12 * 4); for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const d = Math.hypot(x - 5.5, y - 5.5) + ((x * 7 + y * 13) % 5) * 0.28, o = (y * 12 + x) * 4, c = d < 2.4 ? 14 : d < 3.6 ? 52 : 150; px.set([c, c, c * 0.95, d < 3.6 ? 255 : d < 5 ? 150 : 0], o); }
    const tx = new THREE.DataTexture(px, 12, 12, THREE.RGBAFormat); tx.magFilter = THREE.NearestFilter; tx.needsUpdate = true;
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.055, 0.055), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, color: 0x9a9a9a }), 160); this.holes.count = 0; this.holes.frustumCulled = false; this.holes.renderOrder = 3;
    this.cases = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0065, 0.0065, 0.02), new THREE.MeshBasicMaterial({ color: 0xb08a3c }), 90); this.cases.count = 0; this.cases.frustumCulled = false; this.root.add(this.holes, this.cases);
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; this.root.add(m); this.lines.push({ m, t: 0, a: new THREE.Vector3(), d: new THREE.Vector3(), l: 0 }); }
  }
  spawn(name: string, p: V3, size: number, o: { mul?: number; roll?: number; view?: boolean } = {}): void {
    const s = sheets.get(name); if (!s) return; const l = o.view ? this.vpool : this.pool, q = l.find((e) => !e.on) ?? l.reduce((a, b) => (a.t > b.t ? a : b)); q.on = true; q.s = s; q.t = 0; q.roll = o.roll ?? 0; q.mat.uniforms.tMap.value = s.tex; q.mat.uniforms.uMul.value = o.mul ?? 1; q.m.position.set(p.x, p.y, p.z); q.m.scale.set((s.w / 64) * size, (s.h / 64) * size, 1); q.m.visible = true;
  }
  flash(p: V3, color: number, r: number, k: number, life: number): void { if (this.flashes.length >= FLASHES) this.flashes.shift(); this.flashes.push({ t: 0, life, c: new THREE.Color(color).multiplyScalar(k), r, p: new THREE.Vector3(p.x, p.y, p.z) }); }
  hole(p: V3, n: V3): void { const N = new THREE.Vector3(n.x, n.y, n.z); this.Qt.setFromUnitVectors(new THREE.Vector3(0, 0, 1), N); this.M.compose(new THREE.Vector3(p.x, p.y, p.z).addScaledVector(N, 0.006 + (this.holeN % 7) * 0.0004), this.Qt, this.one); const i = this.holeN++ % 160; this.holes.setMatrixAt(i, this.M); this.holes.count = Math.min(160, this.holeN); this.holes.instanceMatrix.needsUpdate = true; }
  tracer(a: V3, b: V3): void { const q = this.lines.find((e) => !e.m.visible); if (!q) return; q.a.set(a.x, a.y, a.z); q.d.set(b.x - a.x, b.y - a.y, b.z - a.z); q.l = q.d.length(); if (q.l < 1.5) return; q.d.divideScalar(q.l); q.t = 0; q.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), q.d); q.m.visible = true; }
  shell(p: THREE.Vector3, v: THREE.Vector3, big: boolean): void { const s = { p: p.clone(), v: v.clone(), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: new THREE.Vector3((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 12), t: 0, big, rest: false }; if (this.shells.length < 90) this.shells.push(s); else this.shells[this.caseN++ % 90] = s; }
  update(dt: number, cam: THREE.Camera, sp: Space): void {
    for (const l of [this.pool, this.vpool]) for (const e of l) { if (!e.on) continue; const i = Math.floor(e.t * e.s.fps); if (i >= e.s.n) { e.on = false; e.m.visible = false; continue; } e.mat.uniforms.uCell.value.set((i % e.s.cols) / e.s.cols, Math.floor(i / e.s.cols) / e.s.rows, 1 / e.s.cols, 1 / e.s.rows); if (l === this.pool) e.m.quaternion.copy(cam.quaternion); else e.m.quaternion.identity(); if (e.roll) e.m.rotateZ(e.roll); e.t += dt; }
    const P = shared.uFlashP.value, C = shared.uFlashC.value; this.flashes = this.flashes.filter((f) => (f.t += dt) < f.life); for (let i = 0; i < FLASHES; i++) { const f = this.flashes[i]; if (!f) { P[i].set(0, -99, 0, 0.01); C[i].setRGB(0, 0, 0); continue; } const k = 1 - f.t / f.life; P[i].set(f.p.x, f.p.y, f.p.z, f.r); C[i].copy(f.c).multiplyScalar(k * k); }
    for (const l of this.lines) { if (!l.m.visible) continue; const v = 190, s = Math.min(l.l, l.t * v), e = Math.min(l.l, s + 3.2); if (l.t > 0 && s >= l.l) { l.m.visible = false; continue; } l.m.position.copy(l.a).addScaledVector(l.d, (s + e) / 2); l.m.scale.set(0.012, 0.012, Math.max(0.02, e - s)); l.t += dt; }
    this.shells.forEach((s, i) => { if (!s.rest) { s.v.y -= 11 * dt; s.p.addScaledVector(s.v, dt); s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; const g = sp.ground(s.p.x, s.p.y + 0.1, s.p.z, 0.02); if (s.p.y < g + 0.006 && g > -5) { s.p.y = g + 0.006; if (s.v.y < -1.2) { this.onCase?.(s.p); s.v.y *= -0.32; s.v.x *= 0.5; s.v.z *= 0.5; } else { s.rest = true; s.r.x = s.r.z = 0; } } if ((s.t += dt) > 4) s.rest = true; } this.M.compose(s.p, this.Qt.setFromEuler(s.r), s.big ? new THREE.Vector3(2.1, 2.1, 2) : this.one); this.cases.setMatrixAt(i, this.M); });
    this.cases.count = this.shells.length; if (this.shells.length) this.cases.instanceMatrix.needsUpdate = true;
  }
}
