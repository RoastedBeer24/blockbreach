// 쥐기를 셈한다: 손바닥을 면에 붙이고, 손가락마다 닿을 때까지 마디를 굽힌다.
// 모델의 블록을 그대로 재므로 총이나 부품이 바뀌어도 손가락이 뜨거나 파고들지 않는다.
import * as THREE from "three";
import { MODELS } from "../art/model";
import { FINGERS, type Finger } from "../art/model/gear";
import { wrist, type Curl, type Hold } from "./hands";

const RAD = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export interface Shape { c: THREE.Vector3; h: THREE.Vector3; inv: THREE.Matrix4 | null; lo: THREE.Vector3; hi: THREE.Vector3 }
/** 모델에서 잴 블록들. 보이지 않는 부품과 움직이는 작은 것은 뺀다. (센티미터) */
export function shapes(name: string, skip: (bone: string) => boolean): Shape[] {
  return MODELS[name].boxes.filter((b) => !skip(b.bone)).map((b) => {
    const c = V((b.from[0] + b.to[0]) / 2, (b.from[1] + b.to[1]) / 2, (b.from[2] + b.to[2]) / 2), h = V(Math.abs(b.to[0] - b.from[0]) / 2, Math.abs(b.to[1] - b.from[1]) / 2, Math.abs(b.to[2] - b.from[2]) / 2); let inv: THREE.Matrix4 | null = null; const M = new THREE.Matrix4();
    if (b.rot) { const p = b.pivot ?? [c.x, c.y, c.z]; M.makeTranslation(p[0], p[1], p[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(b.rot[0] * RAD, b.rot[1] * RAD, b.rot[2] * RAD, "ZYX"))).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); inv = M.clone().invert(); }
    const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (let i = 0; i < 8; i++) { const q = V(c.x + (i & 1 ? h.x : -h.x), c.y + (i & 2 ? h.y : -h.y), c.z + (i & 4 ? h.z : -h.z)); if (b.rot) q.applyMatrix4(M); lo.min(q); hi.max(q); }
    return { c, h, inv, lo, hi };
  });
}
/** 팔각 원통의 한 토막. */
export function cyl(r: number, y0: number, y1: number, deg: number): Shape { const c = V(0, (y0 + y1) / 2, 0), w = r * Math.tan(Math.PI / 8), h = V(w, (y1 - y0) / 2, r), inv = new THREE.Matrix4().makeRotationY(-deg * RAD); return { c, h, inv, lo: V(-r * 1.1, y0, -r * 1.1), hi: V(r * 1.1, y1, r * 1.1) }; }
const tmp = V();
/** 가장 가까운 면까지의 거리 (안쪽이면 음수). */
export function gap(S: Shape[], p: THREE.Vector3): number {
  let d = 9; for (const s of S) {
    const ex = Math.max(s.lo.x - p.x, p.x - s.hi.x, 0), ey = Math.max(s.lo.y - p.y, p.y - s.hi.y, 0), ez = Math.max(s.lo.z - p.z, p.z - s.hi.z, 0); if (ex + ey + ez > 0 && ex * ex + ey * ey + ez * ez >= d * d && d > 0) continue;
    tmp.copy(p); if (s.inv) tmp.applyMatrix4(s.inv); const x = Math.abs(tmp.x - s.c.x) - s.h.x, y = Math.abs(tmp.y - s.c.y) - s.h.y, z = Math.abs(tmp.z - s.c.z) - s.h.z, o = Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(0, Math.max(x, y, z)); if (o < d) d = o;
  } return d;
}
const R4 = new THREE.Matrix4(), T4 = new THREE.Matrix4(), E = new THREE.Euler();
/** 손가락 마디마다의 행렬 (hands.ts의 layHand와 같은 셈, 센티미터). */
function chain(side: "R" | "L", W: THREE.Matrix4, f: Finger, k: number[]): THREE.Matrix4[] {
  const m = side === "R" ? 1 : -1, q = FINGERS[f], th = f === "thumb", J = W.clone().multiply(T4.makeTranslation(q.x * m, th ? -0.5 : 0, q.z)).multiply(R4.makeRotationFromEuler(E.set(-k[1] * RAD, k[0] * m * RAD, th ? -k[2] * m * RAD : 0, "YXZ"))), o = [J.clone()];
  for (let i = 1; i < 3; i++) { J.multiply(T4.makeTranslation(0, 0, -q.len[i - 1])).multiply(R4.makeRotationX(-k[(th ? 2 : 1) + i] * RAD)); o.push(J.clone()); } return o;
}
/** 마디 안쪽 면의 점들이 가장 깊이 들어간 정도와 평균 거리. */
function feel(S: Shape[], M: THREE.Matrix4, f: Finger, i: number): { min: number; mean: number } {
  const q = FINGERS[f], l = q.len[i], r = q.r * (1 - i * 0.07), p = V(); let min = 9, sum = 0, n = 0; for (const t of [0.15, 0.4, 0.7, 1]) for (const x of [-0.6, 0.6]) { const d = gap(S, p.set(x * r, -r * 0.98, -l * t).applyMatrix4(M)); min = Math.min(min, d, gap(S, p.set(x * r, -r * 0.2, -l * t).applyMatrix4(M))); sum += Math.min(4, Math.abs(d)); n++; } return { min, mean: sum / n };
}
const mat = (h: Pick<Hold, "at" | "f" | "p">): THREE.Matrix4 => { const m = wrist(h); m.setPosition(h.at[0], h.at[1], h.at[2]); return m; };
const LIMIT = [92, 108, 68], STEP = [2, 2.4, 1.5];
/** 손가락 하나를 닿을 때까지 굽힌다. 방아쇠울 같은 데 걸려 멈추지 않게 시작 각을 바꿔 가며 가장 잘 감기는 것을 고른다. */
function close(S: Shape[], side: "R" | "L", W: THREE.Matrix4, f: Finger, spread: number, soft: number): number[] {
  let best: number[] | null = null, bs = 1e9;
  for (let a = -14; a <= 82; a += 6) {
    const k = [spread, a, 4, 4], live = [true, true, true]; if (chain(side, W, f, k).some((m, i) => feel(S, m, f, i).min < -soft)) continue;
    for (let n = 0; n < 90 && live.some(Boolean); n++) for (let j = 0; j < 3; j++) { if (!live[j]) continue; const old = k[j + 1]; k[j + 1] += STEP[j]; const c = chain(side, W, f, k); let hit = k[j + 1] > LIMIT[j]; for (let i = j; i < 3 && !hit; i++) if (feel(S, c[i], f, i).min < -soft) { hit = true; for (let q = j; q < i; q++) live[q] = false; } if (hit) { k[j + 1] = old; live[j] = false; } }
    const c = chain(side, W, f, k).map((m, i) => feel(S, m, f, i).mean), s = c[0] * 0.5 + c[1] + c[2] * 1.2; if (s < bs) (bs = s), (best = k);
  }
  return best ?? [spread, 60, 60, 40];
}
export interface Opt { /** 손바닥을 면까지 옮길 최대 거리 */ slide?: number; /** 그대로 둘 손가락 */ keep?: Finger[]; /** 살이 눌리는 깊이 */ soft?: number }
/** 엄지: 적어 둔 모양의 둘레를 훑어, 파고들지 않으면서 면에 가장 잘 붙는 자리를 고른다. */
function lay(S: Shape[], side: "R" | "L", W: THREE.Matrix4, k0: number[], soft: number): number[] {
  let best = k0, bs = 1e9; const walk = (c0: number[], wide: number[], step: number[]) => { for (let y = c0[0] - wide[0]; y <= c0[0] + wide[0]; y += step[0]) for (let p = c0[1] - wide[1]; p <= c0[1] + wide[1]; p += step[1]) for (let a = c0[3] - wide[2]; a <= c0[3] + wide[2]; a += step[2]) for (let b = c0[4] - wide[3]; b <= c0[4] + wide[3]; b += step[3]) {
    if (a < -62 || a > 60 || b < -28 || b > 66) continue; const k = [y, p, k0[2], a, b], c = chain(side, W, "thumb", k), q = c.map((m, i) => feel(S, m, "thumb", i)), deep = q.reduce((n, v) => n + Math.max(0, -soft - v.min), 0), s = deep * 6 + q[1].mean * 0.8 + q[2].mean * 1.3 + q[0].mean * 0.15 + (Math.abs(y - k0[0]) + Math.abs(p - k0[1]) + Math.abs(a - k0[3]) * 0.7 + Math.abs(b - k0[4]) * 0.7) * 0.008; if (s < bs) (bs = s), (best = k);
  } }; walk(k0, [24, 32, 32, 16], [8, 8, 8, 8]); walk(best, [4, 4, 4, 4], [2, 2, 2, 4]); return best;
}
/** 먼저 쥔 손도 다음 손이 닿을 면이 된다 (두 손으로 쥔 권총). */
export function handShapes(side: "R" | "L", h: Hold): Shape[] {
  const W = mat(h), out: Shape[] = [], put = (M: THREE.Matrix4, c: THREE.Vector3, q: THREE.Vector3) => { const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9); for (let i = 0; i < 8; i++) { const v = V(c.x + (i & 1 ? q.x : -q.x), c.y + (i & 2 ? q.y : -q.y), c.z + (i & 4 ? q.z : -q.z)).applyMatrix4(M); lo.min(v); hi.max(v); } out.push({ c, h: q, inv: M.clone().invert(), lo, hi }); };
  put(W, V(0, 0.1, -4.6), V(3.5, 1.3, 4.4)); for (const f of Object.keys(FINGERS) as Finger[]) chain(side, W, f, h.c[f]).forEach((m, i) => { const l = FINGERS[f].len[i], r = FINGERS[f].r * (1 - i * 0.07); put(m, V(0, 0, -l / 2), V(r, r, l / 2)); }); return out;
}
/** 적어 둔 손의 자리를 실제 면에 맞춘다. */
export function grasp(A: Shape[], side: "R" | "L", h: Hold, o: Opt = {}): Hold {
  const S = A.filter((s) => s.lo.x < h.at[0] + 17 && s.hi.x > h.at[0] - 17 && s.lo.y < h.at[1] + 17 && s.hi.y > h.at[1] - 17 && s.lo.z < h.at[2] + 17 && s.hi.z > h.at[2] - 17);
  const at = [...h.at], P = V(h.p[0], h.p[1], h.p[2]), F = V(h.f[0], h.f[1], h.f[2]).normalize(), soft = o.soft ?? 0.18, far = o.slide ?? 3.5; P.addScaledVector(F, -P.dot(F)).normalize();
  // 손바닥: 뒤로 물렸다가 닿을 때까지 민다
  const pts: THREE.Vector3[] = []; for (const x of [-2.6, 0, 2.6]) for (const z of [-7.9, -5.8, -3.6]) pts.push(V(x, z < -7 ? -1.5 : -1.35, z)); const W0 = mat({ ...h, at }), local = pts.map((p) => p.clone().applyMatrix4(W0)); let go = far; for (let s = -far; s <= far; s += 0.1) if (local.some((p) => gap(S, p.clone().addScaledVector(P, s)) < 0)) { go = s; break; } if (go < far) { at[0] += P.x * go; at[1] += P.y * go; at[2] += P.z * go; }
  const W = mat({ ...h, at }), c = { ...h.c }, keep = new Set(o.keep ?? []); for (const f of ["index", "middle", "ring", "pinky"] as const) if (!keep.has(f)) c[f] = close(S, side, W, f, h.c[f][0], soft); if (!keep.has("thumb")) c.thumb = lay(S, side, W, h.c.thumb, soft);
  const q = (v: number) => Math.round(v * 100) / 100; for (const f of Object.keys(c) as Finger[]) c[f] = c[f].map(q); return { ...h, at: at.map(q), c };
}
/** 시험과 점검: 손가락마다 면에서 얼마나 뜨고 파고드는가. */
export function check(S: Shape[], side: "R" | "L", h: Hold): Record<Finger | "palm", { min: number; mean: number }> {
  const W = mat(h), o = {} as Record<Finger | "palm", { min: number; mean: number }>; for (const f of Object.keys(FINGERS) as Finger[]) { const c = chain(side, W, f, h.c[f]), l = c.map((m, i) => feel(S, m, f, i)); o[f] = { min: Math.min(...l.map((q) => q.min)), mean: Math.min(l[1].mean, l[2].mean) }; } let min = 9; for (const x of [-2.6, 0, 2.6]) for (const z of [-7.9, -5.8, -3.6]) min = Math.min(min, gap(S, V(x, -1.4, z).applyMatrix4(W))); o.palm = { min, mean: min }; return o;
}
export type { Curl };
