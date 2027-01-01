// 본부 지하의 훈련장: 여기서만 쏘고 던지고 부술 수 있다. 쓰러지면 준비실에서 다시 일어나고, 모두 나가면 처음처럼 정리된다.
// 함께할 때 맞았는지는 쏜 사람의 화면으로 가리고(harm), 얼마나 다쳤는지는 맞은 사람이 셈한다(suffer).
import { BACK } from "../maps/drill";
import { BLOWS, type AmmoId, type Blow, type Zone } from "./arms";
import { wrapOn } from "./bola";
import { dist3, v3, type V3 } from "./math";
import { zapAgain } from "./shock";
import type { Actor, World } from "./world";

/** 쏜 사람이 맞은 사람에게 알리는 것. oc 최루액, zap은 꽂힌 침에 다시 흘린 전기 */
export interface Harm { ammo: AmmoId | "zap"; zone: Zone; front: boolean; k: number; p: V3; d: V3 }
/** 쓰러진 뒤 다시 일어서기까지 (초) */
export const OUT = 2.6;
/** 지하에 있는가 (계단의 아래쪽부터). */
export const below = (a: { y: number }): boolean => a.y < -0.6;
/** 쏠 수 있고 맞을 수 있는 자리: 준비실과 계단을 뺀 훈련장. */
export function inDrill(w: World, a: { x: number; y: number; z: number }): boolean {
  if (w.mission || a.y < -3.6 || a.y > -1.2) return false; const r = w.roomOf(a); if (r >= 0) return w.map.def.rooms[r].id.startsWith("t_");
  return a.x > 0.3 && !(a.x < 4.5 && a.z > 6.6 && a.z < 11.4); // 문틀 속은 방이 아니다
}
/** 남을 맞혔다. 내 화면에서는 아무것도 바꾸지 않고 알리기만 한다. */
export function harm(w: World, b: Actor, h: Harm): void { if (b.man && b !== w.me && inDrill(w, b) && inDrill(w, w.me)) w.ev.push({ t: "harm", to: b.id, h }); }
/** 내가 맞았다. by는 쏜 사람. */
export function suffer(w: World, by: Actor, h: Harm): void {
  const m = w.me; if (m.hp <= 0 || !inDrill(w, m)) return; w.foe = by.id;
  if (h.ammo === "oc") { if (!m.masked) m.gas = Math.min(1.4, m.gas + 0.13); return; }
  if (h.ammo === "bola") return wrapOn(w, m);
  if (h.ammo === "zap") return void zapAgain(w, by, m);
  w.wound(m, by, h.ammo, h.zone, h.front, h.k, h.p, h.d); w.flinch(m, by, h.p, h.d, h.ammo === "buck");
  const B = BLOWS[h.ammo as Blow]; if (B && m.hp > 0) w.stun(m, B.stun * (h.zone === "head" ? 1.3 : 1));
}
/** 쓰러졌다. */
export function fall(w: World, d: V3): void {
  const m = w.me; m.pose = "dead"; m.hp = 0; m.deadT = w.t; m.climb = null; m.zap = undefined; m.stun = m.wrap = m.pain = 0; m.aiming = false; m.seat = null; m.vx = m.vz = 0; w.letGo();
  m.fall = Math.cos(Math.atan2(-d.x, -d.z) - m.yaw) < 0 ? 0 : 1; w.ev.push({ t: "down", id: m.id, by: w.foe }); w.foe = -1;
}
const heal = (m: Actor): void => { m.hp = 100; m.pose = "stand"; m.bleed = m.leak = m.legs = m.arms = m.gas = m.stun = m.blind = m.wrap = m.pain = m.hit = m.crouch = m.lean = 0; m.plate = 100; m.zap = undefined; m.rag = null; };
/** 준비실에서 다시 일어난다. 남이 서 있는 자리는 피한다. */
export function back(w: World): void {
  const m = w.me, q = [...BACK].sort((a, b) => room(b) - room(a))[0]; function room(s: (typeof BACK)[0]): number { return Math.min(1.2, ...w.actors.filter((a) => a.man && a !== m && !a.gone).map((a) => dist3(a, s))); }
  heal(m); m.x = m.px = q.x; m.y = m.py = q.y; m.z = m.pz = q.z; m.yaw = q.yaw; m.pitch = 0; m.slot = 0; w.charges = w.charges.filter((c) => c.by !== m.id); w.equip(w.kit); w.ev.push({ t: "back", id: m.id });
}
/** 한 틱. */
export function stepDrill(w: World): void {
  const m = w.me; if (m.hp <= 0 && w.t - m.deadT > OUT) back(w);
  if (below(m)) { if (!w.trained && !w.lamp && !m.nv) m.torch = true; w.trained = true; } else if (w.trained && m.y > -0.05 && m.hp > 0) { w.trained = false; m.torch = false; if (m.hp < 100 || m.bleed || m.legs || m.arms) heal(m); } // 올라오면 상처는 남지 않는다
  if (w.actors.some((a) => a.man && !a.gone && below(a))) { w.used = true; return; } if (w.used) { w.used = false; tidy(w); }
}
/** 아무도 없으면 문과 유리를 고치고 흔적을 치운다. */
export function tidy(w: World): void {
  for (const d of w.sp.doors) if (d.def.y < -1) w.sp.mend(d); for (const g of w.sp.glass) if (g.b.y0 < 0) { g.broken = false; g.hits = []; }
  w.lamp = 0; w.charges = []; w.bot = null; w.wild = null; w.glows = []; w.bangs = []; w.gas.puffs.length = 0; w.ev.push({ t: "tidy" });
}
/** 다른 사람이 터뜨린 문 폭약이나 부순 문에 휘청인다. */
export const nearDoor = (w: World, i: number, far: number): boolean => { const d = w.sp.doors[i]; return !!d && inDrill(w, w.me) && dist3(w.me, v3(d.def.x, d.def.y, d.def.z)) < far; };
