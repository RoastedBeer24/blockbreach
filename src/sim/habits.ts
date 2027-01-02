// 용의자의 버릇: 평온할 때 하는 일, 엄폐물에 붙어 내다보며 싸우기, 항복을 마음먹는 저울.
import { clamp, damp, dist2, dist3, fwd, lerp, near, turnTo, v3, yawTo, type V3 } from "./math";
import { DT, type Actor, type World } from "./world";

export type Level = "easy" | "normal" | "hard";
/** 난이도: 솜씨의 바탕, 우리가 받는 피해, 항복에 더하는 값. */
export const LEVELS: Record<Level, { name: string; note: string; skill: number; hurt: number; give: number }> = {
  easy: { name: "쉬움", note: "늦게 알아채고 쉽게 항복한다", skill: 0.35, hurt: 0.62, give: 0.14 },
  normal: { name: "보통", note: "숨어서 기다리고 함께 움직인다", skill: 0.75, hurt: 0.82, give: 0 },
  hard: { name: "어려움", note: "빠르고 끈질기다. 한두 발이면 쓰러진다", skill: 1.1, hurt: 1, give: -0.1 },
};
// ---- 평온할 때
const SEATS: Record<string, number> = { sofa: 0.48, sofa_dark: 0.48, armchair: 0.48, chair: 0.47, office_chair: 0.5 };
export interface Habit { k: "sit" | "watch" | "round" | "talk"; to: V3; yaw: number; t: number; at?: boolean; seat?: number }
const face = (turn = 0) => [Math.PI, -Math.PI / 2, 0, Math.PI / 2][turn];
/** 다음에 할 일을 고른다: 앉기, 창밖이나 문 보기, 한 바퀴 돌기, 곁의 동료와 이야기하기. */
export function pickHabit(w: World, a: Actor): Habit | null {
  const D = w.map.def, r = w.roomOf(a), b = a.brain!, R = w.rng, roll = R.next(), mate = w.actors.find((o) => o !== a && o.brain && w.able(o) && o.brain.mode === "calm" && !o.seat && w.roomOf(o) === r && Math.abs(o.y - a.y) < 1 && dist2(o, a) < 6);
  if (mate && roll < 0.3) { const y = R.range(0, 6.28), i = w.nav.near(mate.x + Math.cos(y) * 1.1, mate.y, mate.z + Math.sin(y) * 1.1, 2); if (i >= 0 && w.sp.clear(w.eye(mate), v3(w.nav.x[i], mate.y + 1.4, w.nav.z[i]))) return { k: "talk", to: v3(w.nav.x[i], w.nav.y[i], w.nav.z[i]), yaw: yawTo(w.nav.x[i], w.nav.z[i], mate.x, mate.z), t: R.range(7, 14) }; }
  if (!b.rover && roll < 0.62) { // 빈 자리에 앉는다
    const l = D.props.map((p, i) => ({ p, i })).filter(({ p }) => SEATS[p.m] && Math.abs((p.y ?? 0) - a.y) < 0.6 && dist2(p, a) < 7 && !w.actors.some((o) => o !== a && ((o.brain?.habit?.seat ?? -1) >= 0 || o.seat) && dist2(o.brain?.habit?.to ?? o, p) < 0.9));
    if (l.length) { const { p, i } = R.pick(l), yaw = face(p.turn), f = fwd(yaw), x = p.x + f.x * 0.62, z = p.z + f.z * 0.62; if (w.sp.fits(x, a.y, z, 0.17, 1.6) && w.sp.room(x, a.y, z) === r) return { k: "sit", to: v3(x, a.y, z), yaw, t: R.range(18, 45), seat: i }; }
  }
  if (b.rover && roll < 0.8) { // 순찰: 복도와 다른 방을 돈다
    const rs = D.rooms.map((_, i) => i).filter((i) => i !== r && Math.abs(D.rooms[i].y - a.y) < 1 && !/^b\d/.test(D.rooms[i].id)), l = rs.length ? w.nav.inRoom(R.pick(rs)) : []; if (l.length) { const n = R.pick(l), g = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]); if (Math.abs(g.y - a.y) < 0.6) return { k: "round", to: g, yaw: R.range(-3, 3), t: R.range(2, 5) }; }
  }
  const l = w.nav.inRoom(r).filter((n) => Math.abs(w.nav.y[n] - a.y) < 0.5); if (!l.length) return null; let best: Habit | null = null, bs = -9;
  for (let k = 0; k < 10; k++) { const n = R.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]); if (w.nav.door[n] >= 0) continue; const see = [...D.windows.filter((q) => Math.abs(q.y - a.y) < 1).map((q) => ({ x: q.x, z: q.z, s: 0.6 })), ...w.sp.doors.filter((q) => Math.abs(q.def.y - a.y) < 1).map((q) => ({ x: q.def.x, z: q.def.z, s: 1 }))].filter((q) => dist2(q, p) < 5 && dist2(q, p) > 1); for (const q of see) { const s = q.s - dist2(q, p) * 0.12 + R.next() * 0.6; if (s > bs) (bs = s), (best = { k: "watch", to: p, yaw: yawTo(p.x, p.z, q.x, q.z), t: R.range(4, 11) }); } }
  return best;
}
/** 놀라 벌떡 일어난다. 의자 앞까지는 stepRise가 몇 틱에 걸쳐 옮긴다. */
export function rise(a: Actor): void { if (a.seat) a.seat.up = a.seat.rush = true; }
/** 앉은 자리에서 곧바로 벗어난다 (숨으러 기어들 때, 다 일어섰을 때). */
export function unseat(a: Actor): void { if (!a.seat) return; a.x = a.seat.fx; a.z = a.seat.fz; a.y = a.seat.y0; a.seat = null; }
/** 벌떡 일어서는 한 틱: 엉덩이를 떼며 앞으로 쏠린다. 다 서면 참. */
export function stepRise(a: Actor): boolean { const q = a.seat!; q.k = near(q.k, 0, DT / 0.42); const e = q.k * q.k * (3 - 2 * q.k); a.x = lerp(q.fx, q.x, e); a.z = lerp(q.fz, q.z, e); a.y = q.y0; a.vx = a.vz = 0; if (q.k > 0) return false; unseat(a); return true; }
export function stepCalm(w: World, a: Actor): void {
  const b = a.brain!; a.aiming = false; let h = b.habit;
  if (a.seat) { const q = a.seat; q.k = near(q.k, q.up ? 0 : 1, DT / (q.up ? 0.6 : 0.8)); const e = q.k * q.k * (3 - 2 * q.k); a.x = lerp(q.fx, q.x, e); a.z = lerp(q.fz, q.z, e); a.y = q.y0; a.vx = a.vz = 0; if (h && (h.t -= DT) <= 0) q.up = true; if (q.up && q.k <= 0) { unseat(a); b.habit = undefined; b.t = w.rng.range(1, 4); } a.yaw = turnTo(a.yaw, q.yaw + Math.sin(w.t * 0.35 + a.id) * 0.45, DT * 1.5); return; }
  if (b.goal) { if (w.go(a, b.goal, 1.25) || a.nav.fail) b.goal = null; return; }
  if (!h) { w.halt(a); if ((b.t -= DT) > 0) return; h = b.habit = pickHabit(w, a) ?? undefined; b.t = w.rng.range(2, 6); a.nav.fail = false; if (!h) return; }
  if (!h.at) { if (w.go(a, h.to, h.k === "round" ? 1.35 : 1.15, 0.18)) h.at = true; else if (a.nav.fail) { b.habit = undefined; a.nav.fail = false; } return; }
  w.halt(a);
  if (h.k === "sit" && h.seat !== undefined) { const p = w.map.def.props[h.seat]; a.seat = { x: p.x + fwd(h.yaw).x * 0.05, y: SEATS[p.m], z: p.z + fwd(h.yaw).z * 0.05, yaw: h.yaw, go: 1, k: 0, up: false, x0: a.x, y0: a.y, z0: a.z, fx: a.x, fz: a.z, len: 1 }; return; }
  a.yaw = turnTo(a.yaw, h.yaw + Math.sin(w.t * 0.8 + a.id * 2) * 0.25, DT * 2.4); if (h.k === "talk" && w.rng.chance(DT * 0.16)) w.say(a, (w.seed + Math.floor(w.t)) % 2 ? "chat" : w.map.def.id === "cold" ? "chatCold" : w.map.def.id === "bank" ? "chatBank" : w.map.def.id === "dye" ? "chatDye" : w.map.def.id === "motel" ? "chatMotel" : "chatHouse"); if ((h.t -= DT) <= 0) { b.habit = undefined; b.t = w.rng.range(0.5, 3); }
}
// ---- 항복을 마음먹는 저울
/** 지금 처지가 얼마나 나쁜가. 외친 횟수가 아니라 처지가 바뀌어야 오른다. */
export function plight(w: World, a: Actor, surprised: boolean): number {
  const b = a.brain!, g = w.gunOf(a), aimed = w.cops().filter((c) => w.inFov(c, a.x, a.z, 0.25) && w.sees(c, a, 0.4)), wide = aimed.some((c) => aimed.some((o) => Math.abs(Math.atan2(Math.sin(yawTo(a.x, a.z, c.x, c.z) - yawTo(a.x, a.z, o.x, o.z)), Math.cos(yawTo(a.x, a.z, c.x, c.z) - yawTo(a.x, a.z, o.x, o.z)))) > 1.2)), alone = !w.actors.some((o) => o !== a && o.brain && w.able(o) && w.gunOf(o) && Math.abs(o.y - a.y) < 1.5 && dist3(o, a) < 9);
  return 0.06 + (a.stun > 0 ? 0.48 : 0) + (surprised ? 0.15 : 0) + Math.min(3, aimed.length) * 0.08 + (wide ? 0.14 : 0) + (alone ? 0.07 : 0) + (aimed.some((c) => c.laser === "vis") ? 0.06 : 0) + (100 - a.hp) * 0.0045 + Math.min(0.5, b.press * 0.42) + (!g ? 0.5 : g.load <= 0 ? 0.22 : 0) + a.gas * 0.2 + LEVELS[w.level].give - b.nerve * 0.3 - (g?.id === "wasr10" ? 0.06 : 0);
}
// ---- 엄폐
export interface Nook { hide: V3; peek: V3; low: boolean; at: "go" | "hide" | "peek"; t: number; foe: number }
/** 몸을 숨길 자리와, 거기서 한 걸음 나와 쏠 자리의 짝. */
export function nook(w: World, a: Actor, T: Actor): Nook | null {
  const e = w.eye(T), N = w.nav, best = { s: 0.15, k: null as Nook | null }, r = w.roomOf(a), l: number[] = []; for (let i = 0; i < 46; i++) { const n = N.near(a.x + w.rng.range(-4.2, 4.2), a.y, a.z + w.rng.range(-4.2, 4.2), 1); if (n >= 0 && Math.abs(N.y[n] - a.y) < 0.5 && N.door[n] < 0) l.push(n); }
  const sees = (p: V3, h: number) => w.sp.clear(v3(p.x, p.y + h, p.z), e);
  for (const n of l) {
    const p = v3(N.x[n], N.y[n], N.z[n]), d = dist2(a, p); if (d > 5 || dist2(p, T) < 1.6 || w.actors.some((o) => o !== a && o.hp > 0 && dist2(o, p) < 0.7) || (w.sp.room(p.x, p.y, p.z) !== r && !w.sp.clear(v3(a.x, a.y + 0.9, a.z), v3(p.x, p.y + 0.9, p.z)))) continue;
    const low = !sees(p, 0.8), tall = !sees(p, 1.6); if (!low) continue; let peek: V3 | null = null;
    if (!tall) peek = p; else for (let q = 0; q < 8 && !peek; q++) { const m = N.near(p.x + Math.cos(q * 0.785) * 0.62, p.y, p.z + Math.sin(q * 0.785) * 0.62, 1); if (m < 0) continue; const c = v3(N.x[m], N.y[m], N.z[m]); if (dist2(c, p) < 1 && Math.abs(c.y - p.y) < 0.2 && sees(c, 1.6)) peek = c; }
    if (!peek) continue; const s = 1.4 - d * 0.24 - Math.abs(dist2(p, T) - 5) * 0.05 + (tall ? 0.25 : 0); if (s > best.s) (best.s = s), (best.k = { hide: p, peek, low: !tall, at: "go", t: 0, foe: T.id });
  } return best.k;
}
/** 엄폐물에서 싸운다. 쏠 수 있는 때면 참을 돌려준다. */
export function stepNook(w: World, a: Actor, k: Nook): boolean {
  const s = 1 - w.ease; k.t -= DT; { const p = (a.brain?.pin ?? 0) - w.t; if (p > 0.3 && k.at !== "go") { k.at = "hide"; k.t = Math.max(k.t, 0.3); } } // 제압 사격을 받는 동안에는 나오지 않는다
  if (k.at === "go") { const there = w.go(a, k.hide, 3.3, 0.2, false); a.crouch = damp(a.crouch, there ? 1 : 0, 7, DT); if (there || a.nav.fail) { k.at = "hide"; k.t = w.rng.range(0.25, 0.7); } return true; } // 뛰면서도 쏜다 (맞히기는 어렵다)
  if (k.at === "hide") { w.go(a, k.hide, 2.4, 0.12, false); a.crouch = damp(a.crouch, 1, 9, DT); if (k.t <= 0 && a.reload <= 0) { k.at = "peek"; k.t = w.rng.range(0.9, 1.7) * lerp(1.1, 0.9, clamp(s)); } return false; }
  const out = w.go(a, k.peek, 2.6, 0.12, false); a.crouch = damp(a.crouch, 0, 9, DT); if (k.t <= 0 || a.reload > 0 || a.hit > 0.6) { k.at = "hide"; k.t = w.rng.range(0.5, 1.5) * lerp(1.3, 0.8, clamp(s)) + (a.reload > 0 ? 0.6 : 0); } return out || dist2(a, k.peek) < 0.35;
}
