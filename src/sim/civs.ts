// 민간인: 겁에 질려 웅크리거나 얼어붙는다. 총소리에 놀라 달아나기도 한다.
import { DT, type Actor, type World } from "./world";
import { damp, dist2, turnTo, yawTo } from "./math";

export function stepCiv(w: World, a: Actor): void {
  if (a.held >= 0) return; w.halt(a);
  if (!w.mission) { if (dist2(a, w.me) < 3.2) a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, w.me.x, w.me.z), DT * 3); return; }
  if (a.safe || a.pose !== "stand") { a.pitch = damp(a.pitch, 0, 4, DT); return; }
  const near = w.cops().find((c) => dist2(a, c) < 5 && w.sees(a, c, 3.2));
  if (near) { a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, near.x, near.z), DT * 5); if (w.rng.chance(0.004)) w.say(a, "civ"); }
  // 가까이에서 총소리가 나면 웅크린다
  if (w.actors.some((b) => w.t - b.lastShot < 0.2 && dist2(a, b) < 12 && Math.abs(a.y - b.y) < 2) || a.stun > 0) { a.pose = "cower"; w.say(a, "civ"); }
}
