// 몸에 붙은 불: 용의 숨결 탄의 불똥이 옷에 붙어 몇 초 탄다. 겨누지 못하고 허둥대며, 증기 속이면 불이 번진다.
import { fumy, ignite } from "./fumes";
import { v3 } from "./math";
import { DT, type Actor, type World } from "./world";
/** 가장 오래 타는 시간과, 초마다 잃는 체력. */
export const LONG = 3.6, SEAR = 8;
/** 불똥 한 알이 붙는다. */
export function kindle(w: World, b: Actor, s: number): void {
  if (w.link || b.hp <= 0) return; const fresh = !b.burn; b.burn = Math.min(LONG, (b.burn ?? 0) + s);
  if (fresh && b.brain) { b.brain.press += 0.35; b.brain.react = Math.max(b.brain.react, 0.5); }
}
export function stepBurn(w: World, a: Actor): void {
  const was = a.burn!; a.burn = a.hp > 0 ? Math.max(0, was - DT) : 0; if (w.link || a.hp <= 0) return;
  const beat = (t: number, every: number) => Math.floor(t / every) !== Math.floor(was / every); if (beat(a.burn, 0.25)) { w.scorch(a, SEAR * 0.25); if (w.fumes && fumy(w, v3(a.x, a.y + 0.9, a.z))) ignite(w, w.chest(a), null); }
  if (a.brain) { a.brain.pin = Math.max(a.brain.pin ?? 0, w.t + 0.3); a.brain.press += DT * 0.16; } if (a.side !== "cop" && a.hp > 0 && a.pose === "stand" && beat(a.burn, 0.9)) w.stun(a, 0.55);
}
