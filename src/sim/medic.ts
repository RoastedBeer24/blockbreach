// 구급 키트: 쓰러졌지만 아직 숨이 있는 사람을 살린다. 대원은 비틀거리며 다시 일어서고, 민간인과 용의자는 누운 채 숨을 잇는다.
import { clamp, damp, dist2, dist3, fwd, turnTo, v3, yawTo, type V3 } from "./math";
import { bodyAt } from "./haul";
import { middle } from "./ragdoll";
import { DT, type Actor, type World } from "./world";

/** 쓰러지고 나서 살릴 수 있는 시간(초). 그 뒤에는 숨을 거둔다. */
export const SAVE = 100;
/** 처치하는 데 걸리는 시간(초): 사람과 팀원 */
export const TREAT = 4.6, TREAT_AI = 6;
export const savable = (w: World, b: Actor): boolean => w.mission && b.pose === "down" && b.hp <= 0 && !b.saved && !w.hauled(b.id) && (!b.rag || b.rag.t > 0.8);
export const hasKit = (a: Actor): boolean => a.gear === "medkit" && a.gearN > 0;
/** 바라보고 있는, 살릴 수 있는 사람. */
export function patient(w: World): number {
  const m = w.me; if (!hasKit(m)) return -1; const e = w.eye(m), d = fwd(m.yaw, m.pitch); let best = -1, bs = 0.82;
  for (const b of w.actors) if (b !== m && savable(w, b)) for (const c of bodyAt(b)) { const L = dist3(e, c); if (L > 2.2) continue; const q = ((c.x - e.x) * d.x + (c.y - e.y) * d.y + (c.z - e.z) * d.z) / L + (m.pitch < -0.45 && Math.hypot(c.x - m.x, c.z - m.z) < 1.1 ? 0.2 : 0); if (q > bs && !w.sp.walled(e, c)) (bs = q), (best = b.id); }
  return best;
}
export function treat(w: World, by: Actor, b: Actor): boolean {
  if (w.link) { w.link("treat", [b.id]); return hasKit(by); }
  if (!hasKit(by) || !savable(w, b) || dist3(by, b) > 2.8 || (!by.man && !w.handy(by, b))) return false; by.gearN--; b.saved = true; w.stats.saved++;
  if (b.side === "cop") { w.stats.mates--; stand(w, b); } else if (b.side === "civ") w.stats.civDead--;
  w.ev.push({ t: "ui", k: "order", text: `${b.side === "cop" ? b.name : b.side === "civ" ? "민간인" : "용의자"}의 숨을 붙잡았다` }); return true;
}
/** 누운 데서 다시 일어선다. 팔다리가 성치 않아 느리고 잘 못 쏜다. */
function stand(w: World, b: Actor): void {
  const r = b.rag, c = r ? middle(r) : v3(b.x, b.y, b.z), head = r ? v3(r.p[12], 0, r.p[14]) : c, n = w.nav.near(c.x, b.y, c.z, 2), p = n >= 0 && dist2(c, { x: w.nav.x[n], z: w.nav.z[n] }) > 0.3 && w.sp.blocked(c.x, b.y, c.z, 0.2, 1.6) ? v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]) : v3(c.x, b.y, c.z);
  const g = w.sp.ground(p.x, b.y + 0.3, p.z, 0.15), back = b.fall === 0; b.yaw = yawTo(c.x, c.z, head.x, head.z) + (back ? Math.PI : 0); b.x = b.px = p.x; b.z = b.pz = p.z; b.y = b.py = g > -5 ? g : b.y; if (b.far) Object.assign(b.far, { x: b.x, y: b.y, z: b.z, yaw: b.yaw, rag: undefined });
  b.rag = null; b.pose = "stand"; b.hp = 32; b.bleed = b.leak = 0; b.legs = Math.max(b.legs, 0.6); b.arms = Math.max(b.arms, 0.5); b.pain = b.stun = 0; b.vx = b.vz = b.vy = 0; b.nav.path = []; b.reload = 0; b.slot = b.slot === 1 ? 1 : 0;
  b.guns = b.spare ?? b.guns; b.spare = undefined; w.ev.push({ t: "up", id: b.id }); if (!b.man) b.order = { k: "follow" };
  b.zap = { by: b.id, t: 0.9, len: 0, end: 2.7, lie: 1, how: back ? "back" : "front", yaw: b.yaw, wire: false, up: true }; b.stun = 1.8;
}
/** 때를 놓친 사람은 숨을 거둔다. */
export function stepMedic(w: World): void { for (const b of w.actors) if (b.pose === "down" && b.side !== "sus" && !b.saved && w.t - b.deadT > SAVE && !w.actors.some((a) => a.tend === b.id)) { b.pose = "dead"; b.spare = undefined; } }
/** 구급 키트를 맡은 팀원이 살리러 갈 사람: 대원 먼저, 급한 차례로. */
export const nextPatient = (w: World, ok: (b: Actor) => boolean): Actor | undefined => w.actors.filter((b) => b.side !== "sus" && savable(w, b) && !w.actors.some((a) => a.order?.k === "treat" && a.order.id === b.id || a.tend === b.id) && ok(b)).sort((p, q) => (p.side === "cop" ? 0 : 1) - (q.side === "cop" ? 0 : 1) || p.deadT - q.deadT)[0];
/** 처치할 자리: 누운 몸의 옆구리. 벽이나 가구에 막혔으면 반대쪽. */
function besides(w: World, a: Actor, b: Actor, c: V3): V3 {
  const r = b.rag; if (!r) return v3(c.x, b.y, c.z); const x = r.p[12] - c.x, z = r.p[14] - c.z, l = Math.hypot(x, z) || 1, ok = [1, -1].map((s) => v3(c.x - (z / l) * 0.68 * s, b.y, c.z + (x / l) * 0.68 * s)).filter((p) => w.sp.fits(p.x, p.y, p.z, 0.18, 1.6) && w.sp.clear(v3(p.x, p.y + 0.5, p.z), v3(c.x, b.y + 0.5, c.z))).sort((p, q) => dist2(a, p) - dist2(a, q));
  return ok[0] ?? v3(c.x, b.y, c.z);
}
/** 팀원의 한 틱. 끝났거나 할 수 없으면 참. */
export function stepTreat(w: World, a: Actor, o: { id: number; t: number }, danger: boolean): boolean {
  const b = w.actors[o.id]; if (!savable(w, b) || !hasKit(a) || danger) return true; const c: V3 = b.rag ? middle(b.rag) : b; a.aiming = false;
  const near = dist2(a, c) < 0.95 && Math.abs(a.y - b.y) < 0.8 && w.handy(a, b); if (!near || o.t <= 0) { const p = besides(w, a, b, c), at = dist2(a, p) < 0.3; if (!at && !(near && a.nav.fail)) { o.t = 0; if (!w.go(a, p, near ? 1.6 : 3.1, 0.25)) { if (!a.nav.fail) return false; if (!near) return true; } } }
  w.halt(a); a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, c.x, c.z), DT * 7); a.pitch = damp(a.pitch, -0.7, 5, DT); a.crouch = damp(a.crouch, 1, 7, DT); a.tend = b.id; o.t += DT; if (o.t < TREAT_AI) return false; treat(w, a, b); return true;
}
export const left = (w: World, b: Actor): number => Math.ceil(clamp((SAVE - (w.t - b.deadT)) / SAVE) * SAVE);
