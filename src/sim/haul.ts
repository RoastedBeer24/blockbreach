// 들어 옮기기: 묶인 사람과 쓰러진 사람을 어깨에 메고 걷다가, 빈자리에 내려놓는다. 멘 몸은 쓰러진 몸(ragdoll)의 셈으로 늘어진다.
import { clamp, dist3, fwd, lerp, v3, type V3 } from "./math";
import { makeRag, middle, stepRag } from "./ragdoll";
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
export function drop(w: World): void { const h = w.haul; if (!h) return; const b = w.actors[h.id]; w.haul = null; if (b.rag) { b.rag.pin = undefined; b.rag.t = 3; b.rag.still = 0; b.rag.asleep = false; } }
export function stepHaul(w: World, dt: number): void {
  const h = w.haul; if (!h) return; const m = w.me, b = w.actors[h.id], r = b.rag; if (!r || m.hp <= 0) return drop(w); h.t += dt;
  const k = clamp(h.t / (h.to ? DOWN : UP)), s = k * k * (3 - 2 * k), S = b.size, f = fwd(m.yaw), rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw), top = m.y + w.eyeH(m) - 0.2 + Math.abs(Math.sin(m.dist * 4.4)) * 0.018, at = (R: number, F: number, y: number): V3 => v3(m.x + rx * R + f.x * F, y, m.z + rz * R + f.z * F);
  // 어깨에 멘 자리: 엉덩이가 오른어깨에 걸리고 윗몸은 등 뒤로, 다리는 앞으로 늘어진다
  let to = [at(0.24, -0.37 * S, top - 0.25), at(0.54, -0.33 * S, top - 0.31), at(0.27, 0.16, top - 0.02), at(0.49, 0.16, top - 0.06)];
  if (h.to) { const p = h.to, c = Math.cos(h.yaw), n = Math.sin(h.yaw), kn = b.pose === "cuffed", q = (X: number, Y: number, Z: number): V3 => v3(p.x + X * c + Z * n, p.y + Y, p.z - X * n + Z * c); to = kn ? [q(0.24 * S, 0.98 * S, 0.02), q(-0.24 * S, 0.98 * S, 0.02), q(0.11 * S, 0.46 * S, 0), q(-0.11 * S, 0.46 * S, 0)] : [q(0.27 * S, 0.13, 0.24 * S), q(0.27 * S, 0.13, -0.24 * S), q(-0.27 * S, 0.12, 0.11 * S), q(-0.27 * S, 0.12, -0.11 * S)]; }
  const arc = Math.sin(k * Math.PI) * (h.to ? 0.1 : 0.12); const side = Math.sin(k * Math.PI) * (h.to ? 0.24 : 0.34); // 머리가 내 얼굴 앞을 지나지 않게 오른쪽으로 돌려 멘다
  r.pin = to.map((p, i) => ({ i, x: lerp(h.from[i].x, p.x, s) + rx * side, y: lerp(h.from[i].y, p.y, s) + arc * (i > 1 ? 1 : -1), z: lerp(h.from[i].z, p.z, s) + rz * side }));
  r.asleep = false; r.t = 3; r.still = 0; stepRag(w.sp, r, dt); b.x = m.x; b.y = m.y; b.z = m.z; b.vx = b.vz = 0;
  if (h.to && k >= 1) { const p = h.to; b.x = b.px = p.x; b.y = b.py = p.y; b.z = b.pz = p.z; b.yaw = h.yaw; b.aside = undefined; b.hands = 0; w.haul = null; r.pin = undefined; if (b.pose === "cuffed") b.rag = null; w.noise(p, 3, m); }
}
