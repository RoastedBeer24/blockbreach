// 들어 옮기기: 묶인 사람과 쓰러진 사람을 어깨에 메고 걷다가, 빈자리에 내려놓는다. 멘 몸은 쓰러진 몸(ragdoll)의 셈으로 늘어진다.
import { clamp, dist3, fwd, lerp, v3, type V3 } from "./math";
import { COUNT, makeRag, middle, stepRag } from "./ragdoll";
import type { Actor, World } from "./world";

export interface Haul { id: number; t: number; /** 내려놓는 중: 놓을 자리 */ to: V3 | null; yaw: number; from: V3[] }
const UP = 0.95, DOWN = 0.85;
/** 메고 있을 때의 걸음 (맨몸이 1). */
export const HAUL_SPEED = 0.55;
export const canHaul = (w: World, b: Actor): boolean => w.mission && !w.haul && !w.hauled(b.id) && !(b.man && b.hp > 0) && b !== w.me && b.held < 0 && b.grab < 0 && (b.pose === "cuffed" || ((b.pose === "dead" || b.pose === "down") && !!b.rag && b.rag.t > 0.8));
/** 잡을 자리들: 누운 몸은 가운데와 머리와 무릎. */
export const bodyAt = (b: Actor): V3[] => (b.rag ? [middle(b.rag), ...[0, 2, 4, 9, 10].map((i) => v3(b.rag!.p[i * 3], b.rag!.p[i * 3 + 1], b.rag!.p[i * 3 + 2]))] : [v3(b.x, b.y + 0.62, b.z), v3(b.x, b.y + 0.95, b.z)]);
const four = (b: Actor): V3[] => [0, 1, 2, 3].map((i) => v3(b.rag!.p[i * 3], b.rag!.p[i * 3 + 1], b.rag!.p[i * 3 + 2]));

export function lift(w: World, b: Actor): void { if (w.link) { w.link("lift", [b.id]); return; }
  const m = w.me; if (!canHaul(w, b)) return; b.rag ??= makeRag(w.sp, b, 1); if (b.pose === "cuffed") b.rag.tied = true;
  b.vx = b.vz = 0; b.rag.asleep = false; m.reload = m.ads = m.pt = 0; w.haul = { id: b.id, t: 0, to: null, yaw: m.yaw, from: four(b) };
}
/** 내려놓을 빈자리: 앞부터 둘레를 찾는다. */
function spot(w: World): V3 | null {
  const m = w.me; for (const L of [0.75, 0.6, 0.9]) for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) {
    const d = fwd(m.yaw + a), x = m.x + d.x * L, z = m.z + d.z * L, y = w.sp.ground(x, m.y, z, 0.1); if (Math.abs(y - m.y) > 0.25 || w.sp.blocked(x, y, z, 0.24, 1) || !w.sp.clear(v3(m.x, m.y + 0.8, m.z), v3(x, y + 0.5, z))) continue;
    if (w.sp.doors.some((q) => Math.abs(q.def.y - y) < 1 && Math.hypot(q.def.x - x, q.def.z - z) < 0.75) || w.actors.some((o) => o !== m && o.id !== w.haul?.id && o.hp > 0 && dist3(o, v3(x, y, z)) < 0.42)) continue; return v3(x, y, z);
  } return null;
}
export function lay(w: World): boolean { if (w.link) { w.link("lay", []); return true; }
  const h = w.haul; if (!h || h.to || h.t < UP) return false; const p = spot(w); if (!p) { w.ev.push({ t: "ui", k: "note", text: "여기에는 내려놓을 자리가 없다" }); return false; }
  h.to = p; h.t = 0; h.yaw = w.me.yaw; h.from = four(w.actors[h.id]); return true;
}
/** 쥔 손을 놓는다 (내가 쓰러졌을 때도). */
export function drop(w: World): void { const h = w.haul; if (!h) return; const b = w.actors[h.id]; w.haul = null; w.me.load = w.me.stoop = undefined; if (b.rag) { b.rag.pin = undefined; b.rag.t = 3; b.rag.still = 0; b.rag.asleep = false; } }
/** 몸통(두 어깨와 두 엉덩이)을 통째로 옮기고 돌린다. 네 점을 따로 옮기면 뒤집히는 동안 몸통이 오그라들고 팔다리만 길어 보인다. */
type Ax = [number, number, number]; const unit = (a: Ax): Ax => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: Ax, b: Ax): Ax => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function frame(o: V3[]): { c: Ax; q: number[] } {
  const y = unit([o[0].x + o[1].x - o[2].x - o[3].x, o[0].y + o[1].y - o[2].y - o[3].y, o[0].z + o[1].z - o[2].z - o[3].z]), z = unit(cross([o[0].x - o[1].x + o[2].x - o[3].x, o[0].y - o[1].y + o[2].y - o[3].y, o[0].z - o[1].z + o[2].z - o[3].z], y)), x = cross(y, z), t = x[0] + y[1] + z[2];
  const q = t > 0 ? [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t] : x[0] > y[1] && x[0] > z[2] ? [1 + x[0] - y[1] - z[2], y[0] + x[1], z[0] + x[2], y[2] - z[1]] : y[1] > z[2] ? [y[0] + x[1], 1 + y[1] - x[0] - z[2], z[1] + y[2], z[0] - x[2]] : [z[0] + x[2], z[1] + y[2], 1 + z[2] - x[0] - y[1], x[1] - y[0]], l = Math.hypot(...q);
  return { c: [(o[0].x + o[1].x + o[2].x + o[3].x) / 4, (o[0].y + o[1].y + o[2].y + o[3].y) / 4, (o[0].z + o[1].z + o[2].z + o[3].z) / 4], q: q.map((e) => e / l) };
}
function turnBody(from: V3[], to: V3[], k: number, S: number): V3[] {
  const a = frame(from), b = frame(to), d = a.q.reduce((s, e, i) => s + e * b.q[i], 0), g = d < 0 ? -1 : 1, w = Math.acos(Math.min(1, Math.abs(d))), A = w < 1e-3 ? 1 - k : Math.sin((1 - k) * w) / Math.sin(w), B = (w < 1e-3 ? k : Math.sin(k * w) / Math.sin(w)) * g, q = a.q.map((e, i) => e * A + b.q[i] * B), l = Math.hypot(...q), [x, y, z, n] = q.map((e) => e / l), c = a.c.map((e, i) => lerp(e, b.c[i], k));
  return [[0.244, 0.269], [-0.244, 0.269], [0.109, -0.269], [-0.109, -0.269]].map(([X, Y]) => v3(c[0] + ((1 - 2 * (y * y + z * z)) * X + 2 * (x * y - n * z) * Y) * S, c[1] + (2 * (x * y + n * z) * X + (1 - 2 * (x * x + z * z)) * Y) * S, c[2] + (2 * (x * z - n * y) * X + 2 * (y * z + n * x) * Y) * S));
}
export function stepHaul(w: World, dt: number): void {
  const h = w.haul; if (!h) return; const m = w.me, b = w.actors[h.id], r = b.rag; if (!r || m.hp <= 0) return drop(w); h.t += dt;
  const k = clamp(h.t / (h.to ? DOWN : UP)), s = k * k * (3 - 2 * k), S = b.size, f = fwd(m.yaw), rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw), top = m.y + w.eyeH(m) - 0.2 + Math.abs(Math.sin(m.dist * 4.4)) * 0.018, at = (R: number, F: number, y: number): V3 => v3(m.x + rx * R + f.x * F, y, m.z + rz * R + f.z * F);
  // 어깨에 멘 자리: 엉덩이가 오른어깨에 걸리고 윗몸은 등 뒤로, 다리는 앞으로 늘어진다
  let to = [at(0.24, -0.37 * S, top - 0.25), at(0.54, -0.33 * S, top - 0.31), at(0.27, 0.16, top - 0.02), at(0.49, 0.16, top - 0.06)];
  if (h.to) { const p = h.to, c = Math.cos(h.yaw), n = Math.sin(h.yaw), kn = b.pose === "cuffed", q = (X: number, Y: number, Z: number): V3 => v3(p.x + X * c + Z * n, p.y + Y, p.z - X * n + Z * c); to = kn ? [q(0.24 * S, 0.98 * S, 0.02), q(-0.24 * S, 0.98 * S, 0.02), q(0.11 * S, 0.46 * S, 0), q(-0.11 * S, 0.46 * S, 0)] : [q(0.27 * S, 0.13, 0.24 * S), q(0.27 * S, 0.13, -0.24 * S), q(-0.27 * S, 0.12, 0.11 * S), q(-0.27 * S, 0.12, -0.11 * S)]; }
  const arc = Math.sin(k * Math.PI) * (h.to ? 0.1 : 0.12); const side = Math.sin(k * Math.PI) * (h.to ? 0.24 : 0.34); // 머리가 내 얼굴 앞을 지나지 않게 오른쪽으로 돌려 멘다
  const old = r.pin; r.pin = turnBody(h.from.length === 4 ? h.from : four(b), to, s, S).map((p, i) => ({ i, x: p.x + rx * side, y: p.y + arc, z: p.z + rz * side })); m.load = b.id; m.stoop = h.to ? s : 1 - s;
  r.asleep = false; r.t = 3; r.still = 0; stepRag(w.sp, r, dt);
  if (!h.to && k < 1) { const P = r.p, u = unit([P[6] + P[9] - P[0] - P[3], P[7] + P[10] - P[1] - P[4], P[8] + P[11] - P[2] - P[5]]), d = unit([u[0] + f.x * k, u[1] - k * 1.4, u[2] + f.z * k]); for (let i = 9; i < 13; i++) { const g = (i - 9) % 2, L = (i < 11 ? 0.4 : 0.78) * S, hip = (2 + g) * 3; for (let e = 0; e < 3; e++) { const j = i * 3 + e, c = (P[hip + e] + d[e] * L - P[j]) * 0.14; P[j] += c; r.q[j] += c * 0.9; } } } // 들어 올리는 동안 다리를 안아 앞으로 넘긴다
  // 늘어진 팔다리는 멘 사람의 걸음을 따라 무겁게 흔들린다. 그냥 두면 가벼운 줄처럼 튄다
  if (old) { const c = (o: V3[]) => v3((o[0].x + o[1].x + o[2].x + o[3].x) / 8, (o[0].y + o[1].y + o[2].y + o[3].y) / 8, (o[0].z + o[1].z + o[2].z + o[3].z) / 8), A = c(old), B = c(r.pin), v = [B.x - A.x, B.y - A.y, B.z - A.z]; for (let i = 4; i < COUNT; i++) for (let e = 0; e < 3; e++) { const j = i * 3 + e, u = r.p[j] - r.q[j]; r.q[j] = r.p[j] - (u + (v[e] - u) * (i < 9 ? 0.16 : 0.1)); } }
  b.x = m.x; b.y = m.y; b.z = m.z; b.vx = b.vz = 0;
  if (h.to && k >= 1) { const p = h.to; b.x = b.px = p.x; b.y = b.py = p.y; b.z = b.pz = p.z; b.yaw = h.yaw; b.aside = undefined; b.hands = 0; w.haul = null; m.load = m.stoop = undefined; r.pin = undefined; if (b.pose === "cuffed") b.rag = null; w.noise(p, 3, m); }
}
