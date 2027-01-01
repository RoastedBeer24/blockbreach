// 냉동 창고 점거: 일당과 야간 직원이 섞여 있다. 일당의 일부는 직원의 조끼를 입었으므로, 옷이 아니라 손을 보아야 한다.
import { GUNS } from "./arms";
import { layTraps } from "./duty";
import type { Spot } from "../maps/types";
import { dist3, v3 } from "./math";
import type { Actor, World } from "./world";

/** 직원의 조끼를 입은 사람. */
export const inVest = (a: Actor): boolean => a.model.startsWith("worker_");
export function castCold(w: World): void {
  const R = w.rng, D = w.map.def, T = D.tune!, n = R.int(T.sus[0], T.sus[1]), used = new Map<string, number>(); w.setEase(T.ease);
  const cap = (r: string): number => (r === "hall" ? 3 : r === "dock" ? 2 : 1), take = (l: Spot[], far = 0): Spot | undefined => { const i = l.findIndex((s) => (used.get(s.room) ?? 0) < cap(s.room) && !w.actors.some((a) => a.side !== "cop" && dist3(a, s) < Math.max(1, far))); if (i < 0) return undefined; const [s] = l.splice(i, 1); used.set(s.room, (used.get(s.room) ?? 0) + 1); return s; };
  // 일당: 무장이 센 둘, 직원의 조끼를 입은 하나나 둘, 나머지는 제 옷
  const vests = w.ease > 0.75 ? 1 : R.int(1, 2), kinds = ["sus_heavy", ...(R.chance(0.7) ? ["sus_tank"] : []), ...R.shuffle(["worker_a", "worker_c"]).slice(0, vests), ...R.shuffle(["sus_jacket", "sus_hood", "sus_red", "sus_hood_b", "sus_jacket_b", "sus_track"])].slice(0, n), spots = R.shuffle([...D.sus]);
  // 한 사람은 늘 철제 통로에서 내려다본다
  const high = R.pick(spots.filter((s) => s.room === "hall" && s.y > 1)); spots.splice(spots.indexOf(high), 1);
  kinds.forEach((k, i) => { const s = i === 1 ? high : take(spots) ?? spots.pop()!, a = w.enlist(s, k, T.vest), b = a.brain!; if (i === 1) { b.rover = true; used.set("hall", 1); } });
  layTraps(w, w.sp.doors.filter((d) => /냉동실 옆문|자료실 문|관제실 문|기계실 문|탈의실 문/.test(d.def.name ?? "")), 0.14 + (1 - w.ease) * 0.3);
  // 직원 다섯이나 여섯: 흩어져 숨었거나 붙들려 있다
  used.clear(); const cs = R.shuffle([...D.civ]), m = R.int(5, 6), who = R.shuffle(["worker_a", "worker_b", "worker_c", "worker_b", "civ_man", "civ_woman_b"]);
  for (let i = 0; i < m; i++) { const s = take(cs) ?? cs.pop()!, a = w.add({ side: "civ", model: who[i], name: "야간 직원", x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) }); a.pose = R.chance(0.6) ? "cower" : "stand"; a.torch = false; }
  if (R.chance(T.hostage)) { // 권총을 든 하나가 직원과 같은 방에 있다가 방패로 삼는다
    const l = w.actors.filter((a) => a.brain && !a.brain.rover && GUNS[a.guns[0]!.id].pistol), c = R.shuffle(w.actors.filter((a) => a.side === "civ" && a.y < 1)), a = l.length ? R.pick(l) : undefined, hit = a && c.map((q) => ({ q, s: D.sus.find((s) => s.room === D.rooms[w.roomOf(q)]?.id && Math.abs(s.y - q.y) < 1 && !w.actors.some((o) => o !== a && dist3(o, s) < 1)) })).find((o) => o.s);
    if (a && hit) { const s = hit.s!, b = a.brain!, y = w.sp.ground(s.x, s.y, s.z, 0.2); Object.assign(a, { x: s.x, px: s.x, z: s.z, pz: s.z, y: y > -5 ? y : s.y, py: y > -5 ? y : s.y }); b.home = v3(s.x, s.y, s.z); b.taker = true; b.nerve = R.range(0.3, 0.75); }
  }
  // 숨은 직원인 척 웅크린 일당: 등을 보이면 권총을 꺼낸다
  if (n < T.sus[1] + 1 && (n === T.sus[0] || R.chance(0.3 + (1 - w.ease) * 0.4))) { const s = take(cs); if (s) { const a = w.enlist(s, R.pick(["worker_a", "worker_c", "worker_b"]), 0); a.pose = "cower"; a.guise = true; a.name = "야간 직원"; a.guns = [null, null, null]; a.brain!.fakeT = R.range(2.5, 6); a.brain!.rover = false; } }
}
