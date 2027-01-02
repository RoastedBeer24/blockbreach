// BolaWrap: 두 추에 이은 줄이 옆으로 펼쳐져 날아가 사람을 감는다. 다리가 묶이면 걷지 못하지만 두 팔은 자유롭다.
import { clamp, dist3, v3, type V3 } from "./math";
import { slip } from "./friend";
import { harm } from "./drill";
import { GUNS, type Zone } from "./arms";
import { DT, type Actor, type World } from "./world";

/** 줄이 다 펼쳐지는 거리, 힘이 다하는 거리, 줄의 길이 (미터). 제조사의 10~25피트와 8피트. */
export const NEAR = 3, FAR = 7.6, CORD = 2.4;
/** 스스로 풀거나 끊기까지 (초). */
const HOLD = 15;

/** 쏜다: 가운데 줄기와 양옆으로 조금 넓게 훑어 가장 먼저 걸리는 사람을 감는다. */
export function bola(w: World, a: Actor, dir: V3, o: V3): void {
  const l = Math.hypot(dir.x, dir.y, dir.z), d = v3(dir.x / l, dir.y / l, dir.z / l), h = Math.hypot(d.x, d.z) || 1, sx = -d.z / h, sz = d.x / h;
  let who: Actor | null = null, zone: Zone = "leg", T = FAR; const wall = w.sp.ray(o, d, FAR, true); if (wall) T = wall.t;
  for (const s of [0, 0.16, -0.16]) { const e = v3(o.x + sx * s, o.y, o.z + sz * s); if (s && !w.sp.clear(o, e)) continue; const q = w.touch(a, e, d, T); if (q && q.t < T - 0.02) (who = q.who), (zone = q.zone), (T = q.t); }
  const p = v3(o.x + d.x * T, o.y + d.y * T, o.z + d.z * T); w.noise(o, 20, a);
  const legs = zone === "leg" || zone === "belly", ok = !!who && T >= NEAR * 0.8 && zone !== "head" && w.rng.chance(legs ? 0.95 : 0.5) && !(who.guard > 0.5 && w.inFov(who, a.x, a.z, 0.9));
  w.ev.push({ t: "bola", id: a.id, to: ok ? who!.id : -1, from: o, p, k: ok ? "hit" : who ? "fail" : "miss" }); if (w.link || !who) return; const b = who; if (!w.mission) { if (ok) harm(w, b, { ammo: "bola", zone, front: true, k: 1, p, d }); return; }
  if (a.side === "cop" && b.side === "sus" && !b.wronged && (b.pose === "hands" || b.pose === "kneel" || b.pose === "cuffed") && w.t - (b.quitT ?? -9) > 0.45) { b.wronged = true; w.stats.bad++; w.ev.push({ t: "ui", k: "note", text: "저항하지 못하는 용의자에게 줄을 쏘았다", only: a.id }); } slip(w, a, b, GUNS.bola.name, true);
  if (!ok) { if (b.brain) b.brain.press += 0.06; if (T < NEAR * 0.8) w.ev.push({ t: "ui", k: "note", text: "너무 가까워 줄이 펴지지 않았다", only: a.id }); return; }
  wrapOn(w, b);
}
/** 다리가 감겼다. 뛰던 사람은 무릎을 꿇으며 넘어진다. */
export function wrapOn(w: World, b: Actor): void {
  const v = Math.hypot(b.vx, b.vz), seen = b.wrap <= 0; b.wrap = HOLD; b.vx = b.vz = 0; b.run = false; b.nav.path = []; if (v > 1.9 && b.pose === "stand") { b.pain = Math.max(b.pain, 1.7); b.painK = 0.8; b.painZone = "leg"; b.painT = w.t; } if (b.side === "cop") return;
  b.talkT = -9; w.say(b, "wrapped", true); const q = b.brain; if (!q) { if (b.pose === "stand") b.pose = "cower"; return; }
  q.press += 0.3; q.goal = null; const armed = !!w.gunOf(b); if (seen && b.pose === "stand" && b.grab < 0 && !w.crush && w.rng.chance(clamp((armed ? 0.3 : 0.85) + q.press * 0.25 - q.nerve * 0.45, 0.04, 0.95))) w.yieldTo(b);
}
/** 한 틱: 발이 묶인 채 버둥거린다. 칼을 든 사람은 금세 끊는다. */
export function stepWrap(w: World, a: Actor): void {
  if (a.wrap <= 0) return; a.run = false; a.vx = a.vz = 0; if (w.link) return; if (a.hp <= 0 || a.pose === "cuffed") { if (a.pose === "cuffed") a.wrap = 0; return; }
  const help = a.side === "cop" && w.actors.some((c) => c.side === "cop" && c !== a && c.hp > 0 && dist3(c, a) < 1.6); a.wrap = Math.max(0, a.wrap - DT * (w.gunOf(a)?.id === "knife" ? 3 : a.side === "cop" ? (help ? 5 : 2.5) : a.pose === "stand" ? 1 : 0));
  if (!a.wrap) w.ev.push({ t: "bola", id: a.id, to: a.id, from: w.chest(a), p: v3(a.x, a.y + 0.3, a.z), k: "free" });
}
