// 민간인: 겁에 질려 웅크리거나 얼어붙는다. 총소리에 놀라 다른 방으로 달아나기도 하고, 위험이 가신 듯하면 경찰에게 달려온다.
import { airOut } from "./gas";
import { DT, type Actor, type World } from "./world";
import { clamp, damp, dist2, dist3, turnTo, v3, yawTo, type V3 } from "./math";

/** 달아날 곳: 총소리와 무기 든 이에게서 멀고, 문에서 비켜선 자리. */
function refuge(w: World, a: Actor, from: V3): V3 | null {
  let best: V3 | null = null, bs = -1e9; const here = w.roomOf(a), rs = w.map.def.rooms.map((_, i) => i).filter((i) => Math.abs(w.map.def.rooms[i].y - a.y) < 1);
  for (let i = 0; i < 14; i++) { const l = w.nav.inRoom(w.rng.pick(rs)); if (!l.length) continue; const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(a, p); if (d > 11 || w.nav.door[n] >= 0) continue; let s = Math.min(9, dist2(p, from)) - d * 0.35 + (w.sp.room(p.x, p.y, p.z) !== here ? 1.5 : 0); for (const o of w.actors) if (o.side === "sus" && o.hp > 0 && !o.safe && dist3(o, p) < 4) s -= 5; if (s > bs) (bs = s), (best = p); } return best;
}
/** 아는 것을 말한다: 무기 든 이가 있는 방. */
function tell(w: World, a: Actor): void {
  const l = w.actors.filter((b) => b.side === "sus" && b.hp > 0 && !b.safe && b.pose === "stand" && w.gunOf(b)); a.talkT = w.t; let text = "더는 못 봤어요. 고마워요…", c = "gunNone.0"; if (l.length) { const b = l.reduce((x, y) => (dist3(x, a) < dist3(y, a) ? x : y)), up = b.y - a.y; c = Math.abs(up) > 1.5 ? (up > 0 ? "gunUp.0" : "gunDown.0") : "gunHere.0"; text = `${Math.abs(up) > 1.5 ? (up > 0 ? "위층, " : "아래층, ") : ""}${w.roomName(w.roomOf(b))} 쪽에 무기 든 사람이 있어요!`; } w.ev.push({ t: "say", id: a.id, text, loud: false, c });
}
export function stepCiv(w: World, a: Actor): void {
  if (a.held >= 0) return; w.halt(a);
  if (!w.mission) { if (dist2(a, w.me) < 3.2) a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, w.me.x, w.me.z), DT * 3); return; }
  const c = (a.civ ??= { k: "freeze", to: null, t: 0, told: false, brave: w.rng.next() });
  if (a.safe) { c.t += DT; if (!c.told && c.t > 1.1) { c.told = true; if (w.rng.chance(0.75)) tell(w, a); } a.pitch = damp(a.pitch, 0, 4, DT); return; }
  const armed = w.actors.some((b) => b.side === "sus" && b.hp > 0 && !b.safe && b.pose === "stand" && w.gunOf(b) && dist3(a, b) < 9 && w.sp.clear(w.eye(a), w.eye(b)));
  if (c.k !== "freeze") { // 뛰는 중
    c.t -= DT; a.pose = "stand"; const to = c.to; if (!to || c.t <= 0 || a.nav.fail || a.stun > 0 || (c.k === "run" && armed)) { c.k = "freeze"; a.pose = "cower"; a.run = false; return; }
    if (c.k === "run") { const q = w.cops().filter((b) => dist3(a, b) < 9).sort((x, y) => dist2(a, x) - dist2(a, y))[0]; if (q) c.to = v3(q.x, q.y, q.z); if (q && dist2(a, q) < 1.5) { c.k = "freeze"; a.pose = "cower"; w.halt(a); return; } }
    if (w.go(a, c.to!, c.k === "bolt" ? 3.6 : 2.7, 0.4)) { c.k = "freeze"; a.pose = "cower"; } return;
  }
  if (a.gas > 0.28 && a.stun <= 0) { const p = airOut(w, a); if (p) { c.k = "bolt"; c.to = p; c.t = 7; a.nav.fail = false; return; } }
  // 조용해지고 가까이에 경찰만 보이면, 용기 있는 이는 달려온다
  if (a.pose === "cower" && c.brave > 0.55 && !armed) { const q = w.cops().find((b) => dist3(a, b) < 6.5 && dist3(a, b) > 2 && w.sees(a, b, 3.2)); if (q && !w.actors.some((b) => w.t - b.lastShot < 2.5 && dist3(a, b) < 14)) { c.t += DT; if (c.t > 1.4 + (1 - c.brave) * 2) { c.k = "run"; c.t = 6; c.to = v3(q.x, q.y, q.z); c.brave = 0; a.nav.fail = false; w.say(a, "runTo", true); return; } } else c.t = 0; }
  // 모여 앉은 인질: 코앞에서 총소리가 나면 몇은 놀라 달린다. 경찰이 외치면 멈춘다 (world.shout)
  if (a.kept && a.pose === "cower" && !c.jumped && w.actors.some((b) => w.t - b.lastShot < 0.1 && dist2(a, b) < 11 && Math.abs(a.y - b.y) < 2)) { c.jumped = true; const b = w.actors.find((q) => w.t - q.lastShot < 0.1)!; if (w.rng.chance(0.3 - w.ease * 0.12)) { const to = refuge(w, a, b); if (to) { c.k = "bolt"; c.to = to; c.t = 7; a.nav.fail = false; w.say(a, "bolt", true); return; } } }
  if (a.pose !== "stand") { a.pitch = damp(a.pitch, 0, 4, DT); return; }
  const near = w.cops().find((c) => dist2(a, c) < 5 && w.sees(a, c, 3.2));
  if (near) { a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, near.x, near.z), DT * 5); if (w.rng.chance(0.004)) w.say(a, "civ"); }
  // 가까이에서 총소리가 나면 웅크린다
  if (w.actors.some((b) => w.t - b.lastShot < 0.2 && dist2(a, b) < 12 && Math.abs(a.y - b.y) < 2) || a.stun > 0) {
    const b = w.actors.find((q) => w.t - q.lastShot < 0.2); if (b && a.stun <= 0 && w.rng.chance(clamp(0.5 - w.ease * 0.15))) { const to = refuge(w, a, b); if (to) { c.k = "bolt"; c.to = to; c.t = 7; a.nav.fail = false; w.say(a, "bolt", true); return; } } a.pose = "cower"; w.say(a, "civ"); }
}
