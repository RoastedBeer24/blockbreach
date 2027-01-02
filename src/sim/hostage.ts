// 인질극. 권총이나 칼을 든 용의자가 가까운 민간인을 방패로 삼는다.
// 다가가고 겨누고 쏘면 긴장(grip)이 오르고, 총을 내리고 떨어져서 말을 걸면 믿음(trust)이 쌓인다.
import { clamp, damp, dist2, dist3, fwd, turnTo, v3, yawTo, type V3 } from "./math";
import { DT, type Actor, type World } from "./world";

const FIT = new Set(["glock17", "m10", "knife"]);
/** 붙잡을 만한 민간인을 찾는다. 인질극은 한 번에 하나뿐이다. */
export function prey(w: World, a: Actor): Actor | null {
  const g = w.gunOf(a); if (!g || !FIT.has(g.id) || w.actors.some((b) => b.held >= 0 || (b !== a && b.brain?.mode === "take" && b.hp > 0))) return null; let best: Actor | null = null, bd = 6.5;
  for (const b of w.actors) if (b.side === "civ" && b.hp > 0 && !b.safe && b.held < 0) { const d = dist3(a, b); if (d < bd && w.roomOf(b) === w.roomOf(a)) (bd = d), (best = b); } return best;
}
export function seize(w: World, a: Actor, c: Actor): void {
  const b = a.brain!; b.mode = "hostage"; a.grab = c.id; c.held = a.id; c.pose = "held"; c.nav.path = []; b.grip = clamp(0.5 - b.nerve * 0.2, 0.3, 0.5); b.trust = 0; b.since = w.t; b.jolt = 0; b.shotAt = w.t; b.wait = 0; b.warned = false; b.more = 0; b.told = 0; a.crouch = 0; w.say(a, "demand", true); b.goal = corner(w, a);
}
/** 등을 벽에 대고 문을 바라볼 수 있는 구석. */
function corner(w: World, a: Actor): V3 | null {
  const l = w.nav.inRoom(w.roomOf(a)); let best = -1, bs = -1e9; if (!l.length) return null;
  for (let i = 0; i < 40; i++) { const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(a, p); if (d > 3.5 || Math.abs(p.y - a.y) > 0.5) continue; let s = -d * 0.35, wall = 0; for (let q = 0; q < 8; q++) if (!w.sp.clear(v3(p.x, p.y + 1.2, p.z), v3(p.x + Math.cos(q * 0.785) * 0.7, p.y + 1.2, p.z + Math.sin(q * 0.785) * 0.7))) wall++; s += Math.min(3, wall) * 0.5; for (const D of w.sp.doors) if (Math.abs(D.def.y - p.y) < 1) s += Math.min(3, dist2(p, D.def)) * 0.15; if (s > bs) (bs = s), (best = n); }
  return best < 0 ? null : v3(w.nav.x[best], w.nav.y[best], w.nav.z[best]);
}
/** 말을 건다. 총을 내리고 떨어져서 말해야 통한다. */
export function parley(w: World, a: Actor, by: Actor): void {
  const b = a.brain!; if (by !== w.me || w.t < b.talkAt) return; b.talkAt = w.t + 1.5; const d = dist2(a, by);
  if (by.ads > 0.4 || d < 2.2) { b.grip += 0.06; w.say(a, "back", true); return; }
  b.grip = Math.max(0, b.grip - w.rng.range(0.07, 0.13)); b.trust += w.rng.range(0.16, 0.26) * (1.25 - b.nerve * 0.6);
  if (!w.crush && b.trust >= 1 && b.grip < 0.45) { w.say(a, "release", true); w.yieldTo(a); } else w.say(a, b.trust > 0.55 ? "waver" : "demand", true);
}
export const tension = (g: number): "진정" | "불안" | "흥분" => (g < 0.34 ? "진정" : g < 0.68 ? "불안" : "흥분");
/** 결판이 나기까지 남은 시간(초). 물러서 주면 늘어난다. */
export const patience = (w: World, a: Actor): number => 65 + a.brain!.nerve * 40 + (a.brain!.more ?? 0) - (w.t - a.brain!.since);
export function stepHostage(w: World, a: Actor): void {
  const b = a.brain!, c = w.actors[a.grab]; a.threat = w.t; a.aiming = true; a.crouch = damp(a.crouch, 0, 6, DT); if ((b.wait -= DT) <= 0) { b.wait = w.rng.range(1.2, 3.2) * (b.peek ? 1 : 1.3 + b.grip); b.peek = !b.peek; } a.lean = damp(a.lean, b.peek ? -0.55 : -0.06, 5, DT); // 머리를 내밀었다가 인질 뒤로 숨긴다
  const eyes = w.cops().filter((q) => dist3(q, a) < 14 && w.sees(a, q, 3.2, 14)); let near = 99, T: Actor | null = null; for (const q of eyes) { const d = dist2(q, a); if (d < near) (near = d), (T = q); }
  let up = eyes.length ? 0.006 : -0.03; if (near < 2.2) up += 0.2; else if (near < 3.3) up += 0.05; if (eyes.length > 2) up += 0.008 * (eyes.length - 2); if (eyes.includes(w.me) && w.me.ads > 0.5 && w.inFov(w.me, a.x, a.z, 0.3)) up += 0.03;
  if (eyes.includes(w.me) && near > 4 && w.me.ads < 0.4 && w.me.pt < 0.4 && dist2(w.me, a) > 4) { up -= 0.022; b.trust = Math.min(0.9, b.trust + DT * 0.006); b.more = Math.min(25, (b.more ?? 0) + DT * 0.4); } // 총을 내리고 물러서 있으면 조금씩 가라앉는다
  { const l = patience(w, a), n = l < 10 ? 2 : l < 27 ? 1 : 0; if (n > (b.told ?? 0)) { b.told = n; w.say(a, n === 2 ? "last" : "hurry", true); } } // 시간이 다 되어 감을 알린다
  if (w.t - b.since < 5) up *= 0.35; if (near < 3.3 && dist2(w.me, a) > 3.3) up *= 0.5; // 막 붙잡은 때에는 말할 틈을 준다. 팀원보다 내가 다가설 때 더 놀란다
  if (w.actors.some((q) => q.order?.k === "snipe" && eyes.includes(q) && Math.hypot(q.vx, q.vz) > 0.5)) up += 0.04; // 옆으로 돌아가는 것이 보인다
  b.grip = clamp(b.grip + up * DT, 0, 2); const bang = w.actors.find((q) => w.t - q.lastShot < DT * 1.5 && dist3(q, a) < 14); if (bang && w.t > b.jolt) { b.jolt = w.t + 1.3; b.grip += w.roomOf(bang) === w.roomOf(a) || eyes.includes(bang) ? 0.14 : 0.03; } // 같은 자리의 총소리에 크게 놀란다
  if (T) { b.last = v3(T.x, T.y, T.z); a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, T.x, T.z), DT * 2.6); } else if (b.last) a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, b.last.x, b.last.z), DT * 1.5); a.pitch = damp(a.pitch, 0, 4, DT);
  if (b.goal) { if (w.go(a, b.goal, 0.8, 0.25, false) || a.nav.fail) b.goal = null; } else { w.halt(a); if (near < 1.9 && w.rng.chance(DT * 0.8)) b.goal = corner(w, a); }
  if (b.grip > 0.7 && !b.warned) { b.warned = true; w.say(a, "last", true); } else if (b.grip < 0.5) b.warned = false; if (T && w.t - a.talkT > 7) w.say(a, near < 3.3 ? "back" : "demand"); if (w.rng.chance(DT * 0.12)) w.say(c, "civ");
  // 끝없이 버티지는 못한다: 오래 끌면 지쳐서 놓아 주거나, 아무도 보지 않으면 버리고 달아나거나, 남은 것을 걸고 터뜨린다
  if (patience(w, a) < 0 && b.grip < 1) { if (!w.crush && (b.nerve < 0.5 || b.trust > 0.35)) { w.say(a, "tired", true); w.yieldTo(a); return; } if (!eyes.length) { a.grab = -1; free(w, c); a.lean = 0; b.mode = "alert"; b.t = 20; b.taker = false; b.goal = null; w.say(a, "flee", true); return; } b.grip += DT * 0.09; }
  if (b.grip < 1) return;
  // 한계를 넘었다: 인질을 쏘거나, 밀쳐 내고 싸운다
  const mean = w.rng.chance(0.4 + b.nerve * 0.2); a.grab = -1; free(w, c, false); b.mode = "fight"; b.react = 0.25; b.goal = null; b.press = 0; a.lean = 0; b.grip = 0;
  if (mean) { c.pose = "stand"; const f = fwd(a.yaw), e = w.eye(c), at = v3(e.x - f.x * 0.3, e.y + 0.02, e.z - f.z * 0.3), g = w.gunOf(a)!; if (g.id === "knife" || g.load <= 0) w.wound(c, a, "38", "head", true, 1, e, f); else w.shoot(a, v3(f.x, 0, f.z), at); a.cool = 0.6; }
}
/** 풀려난 이는 그 자리에 웅크린다. */
export function free(w: World, c: Actor, saved = true): void { c.held = -1; if (c.hp <= 0) return; c.pose = "cower"; c.vx = c.vz = 0; if (saved) { w.stats.freed++; w.ev.push({ t: "ui", k: "order", text: "인질이 풀려났다" }); } }
/** 붙잡힌 이를 끌고 다닌다. 붙잡은 이가 쓰러지거나 휘청이거나 항복하면 놓친다. */
export function carry(w: World, a: Actor): void {
  const c = w.actors[a.grab]; if (!c) return;
  if (c.hp <= 0) { a.grab = -1; c.held = -1; a.lean = 0; if (a.brain && a.hp > 0 && a.pose === "stand") { a.brain.mode = "fight"; a.brain.react = 0.4; } return; }
  if (a.hp <= 0 || a.pose !== "stand" || a.stun > 0 || a.brain!.mode !== "hostage") { a.grab = -1; a.lean = 0; free(w, c); if (a.brain!.mode === "hostage") a.brain!.mode = "fight"; return; }
  const f = fwd(a.yaw); let d = 0.32; while (d > 0.13 && !w.sp.fits(a.x + f.x * d, a.y, a.z + f.z * d, 0.12, 1.5)) d -= 0.05; const tx = a.x + f.x * d, tz = a.z + f.z * d, k = (w.t - a.brain!.since) / 0.5; c.y = a.y; c.vx = a.vx; c.vz = a.vz; c.pitch = 0;
  if (k >= 0 && k < 1) { const q = 1 - Math.exp(-DT * (5 + 30 * k * k)); c.x += (tx - c.x) * q; c.z += (tz - c.z) * q; c.yaw = turnTo(c.yaw, a.yaw, DT * (6 + 20 * k)); } else { c.x = tx; c.z = tz; c.yaw = a.yaw; } // 끌어당기는 동안은 이어서 움직인다
}
