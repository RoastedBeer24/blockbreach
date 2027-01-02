// 불이 붙는 증기: 제조실과 건조실에 차 있다. 그 안에서 총을 쏘거나 섬광탄이 터지면 불이 붙어 번진다. 환풍기를 켜면 일 분쯤 뒤에 걷힌다.
import { GUNS, type GunId } from "./arms";
import { clamp, dist2, dist3, v3, type V3 } from "./math";
import { DT, type Actor, type World } from "./world";

/** 불붙은 자리. at은 불이 붙고 나서 타기 시작할 때까지의 시간. */
export interface Flame { x: number; y: number; z: number; at: number }
export interface Fumes { rooms: number[]; /** 진하기 0..1 */ level: number; fan: boolean; /** 불이 붙은 때와 자리. 한 번 타면 증기는 없어진다 */ lit: number; from: V3 | null; /** 불이 붙은 때마다 번지는 차례를 셈해 둔 것 */ flames: Flame[] }
/** 환풍기가 증기를 다 빼는 시간, 한 자리가 타는 시간, 번지는 빠르기(초마다 미터). */
export const VENT = 60, BURNS = 13, SPREAD = 1.15;
const THIN = 0.3, STEP = 0.9;
/** 불꽃이 나지 않는 것: 테이저, 최루액, 줄, 압축 가스로 쏘는 가루탄, 나이프. */
const COLD = new Set<string>(["taser7", "spray", "bola", "vks", "strongarm", "hawk", "baton", "knife"]);
export const sparks = (g: string): boolean => !COLD.has(g) && !!GUNS[g as GunId];

export function makeFumes(w: World): Fumes | undefined { const rooms = w.map.def.rooms.flatMap((r, i) => (r.fumes ? [i] : [])); return rooms.length ? { rooms, level: 1, fan: false, lit: -1, from: null, flames: [] } : undefined; }
/** 그 자리의 증기에 불이 붙을 수 있는가. */
export const fumy = (w: World, p: V3): boolean => { const F = w.fumes; return !!F && F.lit < 0 && F.level > THIN && F.rooms.includes(w.sp.room(p.x, p.y, p.z)); };
/** 총을 쏘면 안 되는 처지인가: 내가 그 안에 있거나 상대가 그 안에 있다. */
export const hush = (w: World, a: Actor, T?: Actor | null): boolean => !!w.fumes && w.fumes.lit < 0 && w.fumes.level > THIN && (fumy(w, a) || (!!T && fumy(w, T)));
/** 환풍기를 켠다. 큰 소리가 나서 지하의 적이 알아챈다. */
export function setFan(w: World, on: boolean): void {
  if (w.link) { w.link("fan", [on]); return; } const F = w.fumes, u = w.map.def.uses.find((q) => q.k === "vent"); if (!F || !u || F.fan === on) return; F.fan = on; w.ev.push({ t: "ui", k: "fan", p: v3(u.x, u.y, u.z) });
  if (on) { w.noise(v3(u.x - 1, u.y - 1.4, u.z), 22, w.me); w.ev.push({ t: "ui", k: "order", text: F.level > THIN ? "환풍기가 돈다. 일 분쯤 지나면 증기가 걷힌다" : "환풍기가 돈다" }); if (F.level > THIN) w.call("fanOn"); }
}
/** 번지는 차례: 같은 방은 거리대로, 옆방은 문이 열려 있을 때만 문을 지나서 간다. */
function order(w: World, p: V3, old: Flame[]): Flame[] {
  const F = w.fumes!, room = w.sp.room(p.x, p.y, p.z), out: Flame[] = []; if (room < 0) return out;
  const cells = (r: number, from: V3, t0: number): void => { const seen = new Set<string>(); for (const n of w.nav.inRoom(r)) { const x = w.nav.x[n], z = w.nav.z[n], y = w.nav.y[n], k = `${Math.round(x / STEP)},${Math.round(z / STEP)}`; if (seen.has(k) || Math.abs(y - w.map.def.rooms[r].y) > 0.3) continue; seen.add(k); const at = t0 + Math.hypot(x - from.x, z - from.z) / SPREAD; out.push(old.find((q) => q.x === x && q.z === z) ?? { x, y, z, at }); } };
  cells(room, p, 0); for (const d of w.sp.doors) { if (Math.abs(d.def.y - p.y) > 1 || !(d.broken || Math.abs(d.open) > 0.3)) continue; const k = 0.5, ax = d.def.axis === "x", a = w.sp.room(d.def.x - (ax ? 0 : k), d.def.y + 0.5, d.def.z - (ax ? k : 0)), b = w.sp.room(d.def.x + (ax ? 0 : k), d.def.y + 0.5, d.def.z + (ax ? k : 0)), to = a === room ? b : b === room ? a : -1; if (to >= 0 && F.rooms.includes(to) && !out.some((q) => w.sp.room(q.x, q.y + 0.5, q.z) === to)) cells(to, v3(d.def.x, d.def.y, d.def.z), Math.hypot(d.def.x - p.x, d.def.z - p.z) / SPREAD); }
  return out;
}
/** 불이 붙는다. 그 자리에 가까운 사람은 열기에 밀려 넘어질 듯 휘청인다. */
export function ignite(w: World, p: V3, by: Actor | null): boolean {
  const F = w.fumes; if (!F || w.link || !fumy(w, p)) return false; F.lit = w.t; F.from = v3(p.x, w.map.def.rooms[w.sp.room(p.x, p.y, p.z)].y, p.z); F.flames = order(w, F.from, []); w.ev.push({ t: "flare", p: v3(p.x, p.y, p.z) }); w.noise(p, 34, null); w.call("fumesLit"); void by;
  for (const a of w.actors) { if (a.hp <= 0) continue; const d = dist3(w.chest(a), p); if (d > 2.6 || w.sp.walled(p, w.chest(a))) continue; w.scorch(a, 16 * (1 - d / 3.2)); if (!a.man) w.stun(a, 0.6); else { a.kickP += 0.12; a.blind = Math.max(a.blind, 0.5); } } return true;
}
/** 지금 타고 있는 자리들. */
export const burning = (F: Fumes, t: number): Flame[] => (F.lit < 0 ? [] : F.flames.filter((q) => { const k = t - F.lit - q.at; return k > 0 && k < BURNS; }));
/** 불이 꺼질 때까지 남아 있는가. */
export const alight = (w: World): boolean => { const F = w.fumes; return !!F && F.lit >= 0 && w.t - F.lit < 2 + BURNS + F.flames.reduce((m, q) => Math.max(m, q.at), 0); };
/** 불을 피할 자리: 증기가 차 있던 방의 바깥에서 가장 가까운 곳. */
export function outOf(w: World, a: Actor): V3 | null {
  const F = w.fumes!; let best: V3 | null = null, bs = 1e9; for (let i = 0; i < 90; i++) { const n = w.rng.int(0, w.nav.x.length - 1), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(a, p); if (d > 17 || Math.abs(p.y - a.y) > 1 || w.nav.door[n] >= 0 || F.rooms.includes(w.nav.room[n]) || w.nav.room[n] < 0) continue; let s = d + w.rng.next() * 2; if (a.side !== "cop") for (const q of w.cops()) if (dist3(q, p) < 2) s += 3; if (s < bs) (bs = s), (best = p); } return best;
}
/** 불난 방에 있는 사람은 하던 일을 놓고 나온다. 참이면 이번 틱은 이것으로 끝이다. */
export function escape(w: World, a: Actor): boolean {
  const F = w.fumes; if (!F || a.man || a.hp <= 0 || a.held >= 0 || a.grab >= 0) return false; const on = alight(w) && F.rooms.includes(w.roomOf(a)) && w.t - F.lit > 0.35;
  if (!on) { if (a.dash) { if (a.dash.was !== "stand" && a.pose === "stand" && a.side !== "cop") a.pose = a.dash.was; a.dash = undefined; w.halt(a); } return false; }
  if (!a.dash || a.nav.fail) { const to = outOf(w, a); if (!to) return false; a.dash = { to, was: a.dash?.was ?? a.pose }; a.nav.fail = false; if (a.side === "civ") w.say(a, "bolt"); } if (a.pose !== "stand") a.pose = "stand"; a.stun = 0; a.aiming = false; a.crouch = 0; w.go(a, a.dash.to, a.side === "cop" ? 3.9 : 3.6, 0.5); return true;
}
/** 여섯 틱에 한 번. 손님의 세계에서는 번지는 모습만 셈한다. */
export function stepFumes(w: World): void {
  const F = w.fumes; if (!F) return; const dt = DT * 6; if (F.fan && w.power && F.level > 0) F.level = Math.max(0, F.level - dt / VENT); if (F.lit < 0) return; const t = w.t - F.lit;
  if (F.from && t < 8 && Math.floor(t * 10) % 5 === 0) F.flames = order(w, F.from, F.flames); F.level = Math.max(0, F.level - dt / 9); if (w.link) return;
  const B = burning(F, w.t); if (!B.length) return; for (const a of w.actors) { if (a.hp <= 0 || a.gone) continue; let n = 0; for (const q of B) if (Math.abs(q.y - a.y) < 1.2 && dist2(a, q) < 0.72) n++; if (n) w.scorch(a, clamp(n, 1, 2) * 9 * dt); }
}
