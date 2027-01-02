// 적의 꾀: 큰일을 겪은 뒤에는 경계를 풀지 않고, 찾아 나서거나 한패에게 모이거나 자리를 옮긴다. 밀리면 물러나 다음 문을 지킨다.
import { clamp, dist2, dist3, lerp, v3, type V3 } from "./math";
import type { Brain } from "./suspects";
import type { Actor, World } from "./world";

/** 이보다 큰 소리(문을 부수는 소리, 총소리)를 들으면 다시는 마음을 놓지 않는다. */
export const ALARM = 12;
const armed = (w: World, o: Actor) => !!o.brain && w.able(o) && !!w.gunOf(o) && o.grab < 0;
/** 지금 찾아 나선 사람의 수와, 한꺼번에 나설 수 있는 수. */
const hunting = (w: World) => w.actors.filter((o) => o.brain && o.hp > 0 && (o.brain.mode === "look" || o.brain.flank)).length, packs = (w: World) => (w.ease > 0.75 ? 1 : w.ease > 0.3 ? 2 : 3) + (w.crush && w.ease < 0.75 ? 1 : 0);
/** 얼마나 나서는가 0..1. 배짱과 난이도에 그때의 기분을 더한다. */
const bold = (w: World, b: Brain) => clamp(b.nerve * 0.65 + (1 - w.ease) * 0.35 + w.rng.range(-0.18, 0.18));
const spot = (w: World, n: number): V3 => v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]);
/** 그 자리 둘레의 설 만한 데. */
function beside(w: World, p: V3, r: number): V3 | null { for (let i = 0; i < 10; i++) { const a = w.rng.range(0, 6.28), n = w.nav.near(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, 2); if (n >= 0 && w.nav.door[n] < 0 && w.sp.clear(v3(p.x, p.y + 1, p.z), v3(w.nav.x[n], w.nav.y[n] + 1, w.nav.z[n]))) return spot(w, n); } return null; }
/** 경계하며 기다리다 할 일을 다시 정한다. 정했으면 참. 거짓이면 그 방에서 다른 자리로 옮겨 숨는다. */
export function plan(w: World, a: Actor): boolean {
  const b = a.brain!, R = w.rng, k = bold(w, b); b.t = R.range(5, 10) * (0.75 + w.ease * 0.6); if (b.taker || !w.gunOf(a)) return false;
  const known = !!b.last && w.t - b.lastT < 50 && (Math.abs(b.last.y - a.y) < 1.5 || R.chance(0.3)), mates = w.actors.filter((o) => o !== a && armed(w, o) && (o.brain!.mode === "alert" || o.brain!.mode === "fight") && Math.abs(o.y - a.y) < 1.5).sort((p, q) => dist2(p, a) - dist2(q, a)), m = mates[0];
  if (known && k > 0.42 && hunting(w) < packs(w)) { // 둘이 짝을 지어 찾아 나선다
    hunt(a, b.last!, R.range(0.2, 0.9)); w.say(a, "hear"); const o = mates.find((q) => q.brain!.mode === "alert" && dist2(q, a) < 9 && q.brain!.nerve > 0.3 && !q.brain!.taker); if (o && hunting(w) < packs(w)) { o.brain!.last = b.last; hunt(o, beside(w, b.last!, 1.6) ?? b.last!, R.range(1, 2)); w.say(o, "flank"); } return true;
  }
  if (m && dist2(m, a) > 4 && dist2(m, a) < 16 && R.chance(0.45)) { const p = beside(w, m, 1.7); if (p) { b.goal = p; b.post = true; b.last ??= m.brain!.last; w.say(a, "gather"); return true; } }
  return false;
}
/** 그리로 찾아간다. rush면 뛰어간다. */
export function hunt(a: Actor, p: V3, wait: number, rush = false): void { const b = a.brain!; b.mode = "look"; b.goal = v3(p.x, p.y, p.z); b.t = rush ? 7 : 14; b.wait = wait; b.post = false; b.flank = false; b.rush = rush; a.nav.fail = false; }
/** 곁에서 한패가 싸우고 있다: 도우러 뛰어간다. 나섰으면 참. */
export function aid(w: World, a: Actor): boolean {
  const b = a.brain!; if (b.taker || w.t < (b.helpT ?? 0) || !w.gunOf(a) || a.legs > 0.5) return false; const o = w.actors.find((q) => q !== a && q.brain?.mode === "fight" && q.hp > 0 && w.t - q.brain.lastT < 1.5 && Math.abs(q.y - a.y) < 1.5 && dist3(q, a) < 17); if (!o) return false;
  b.helpT = w.t + 6; b.wary = 2; b.last = o.brain!.last; b.lastT = w.t; if (bold(w, b) < 0.38 + w.ease * 0.12 || hunting(w) >= packs(w)) return false; const p = beside(w, o, 1.8); if (!p) return false; hunt(a, p, 0, true); return true;
}
/** 밀린다 싶으면 보이지 않는 옆방으로 물러나 그 문을 지킨다. 혼자 여럿을 맞서 서 있지 않는다. */
export function giveGround(w: World, a: Actor): boolean {
  const b = a.brain!; if (b.taker || w.t < (b.backT ?? 0) || a.legs > 0.6) return false; const near = w.cops().filter((c) => dist2(c, a) < 14 && Math.abs(c.y - a.y) < 1.5), pals = w.actors.filter((o) => o !== a && armed(w, o) && o.brain!.mode === "fight" && dist2(o, a) < 9).length, bad = 0.12 + (b.cops - pals) * 0.2 + (100 - a.hp) * 0.006 + b.press * 0.35 - b.nerve * 0.3;
  b.backT = w.t + 1.2; if (!w.rng.chance(clamp(bad * (1.15 - w.ease * 0.5), 0, 0.75))) return false; let best: V3 | null = null, bs = 0.4; const r = w.roomOf(a);
  for (let i = 0; i < 44; i++) { const n = w.rng.int(0, w.nav.x.length - 1), p = spot(w, n), d = dist2(p, a); if (d < 2.5 || d > 12 || Math.abs(p.y - a.y) > 0.6 || w.nav.door[n] >= 0 || w.nav.room[n] < 0 || w.nav.room[n] === r) continue; const e = v3(p.x, p.y + 1.3, p.z); let s = 1.6 - d * 0.1; for (const c of near) { if (w.sp.clear(w.eye(c), e)) s -= 2; s -= Math.max(0, 4 - dist2(c, p)) * 0.5; if (dist2(c, p) < d * 0.8) s -= 1; } if (s > bs) (bs = s), (best = p); }
  if (!best) return false; b.mode = "flee"; b.goal = best; b.t = 6; b.nook = null; b.backT = w.t + 14; b.seen = false; a.nav.fail = false; w.say(a, "flee"); return true;
}
const LIT = new WeakMap<World, Map<number, { x: number; y: number; z: number; power: number }[]>>();
/** 그 자리가 얼마나 밝은가 0..1. 같은 방의 등만 본다 (그리는 빛과 같은 세기를 쓴다). */
export function bright(w: World, p: V3): number {
  const D = w.map.def; if (D.day && p.y > -1) return 1; /* 한낮의 땅 위는 어디나 밝다 */ if (!w.power) return 0; let M = LIT.get(w); if (!M) { M = new Map(); for (const l of D.lamps) { const r = w.sp.room(l.x, l.y - 1, l.z), q = M.get(r); if (q) q.push(l); else M.set(r, [l]); } LIT.set(w, M); }
  let s = 0; for (const l of M.get(w.roomOf(p as Actor)) ?? []) s += (l.power * 4.4 * (D.mood?.lamp ?? 1)) / ((l.x - p.x) ** 2 + (l.y - p.y - 1.2) ** 2 + (l.z - p.z) ** 2 + 1.1); return clamp(s / 0.14);
}
/** 안에서 그 사람이 보이는 거리 (미터). 어두운 데 선 사람은 가까워야 보인다. */
export const sightOf = (w: World, c: Actor): number => (w.power || (w.map.def.day && c.y > -1) ? lerp(6.5, 20, Math.sqrt(bright(w, c))) : 5.5);
