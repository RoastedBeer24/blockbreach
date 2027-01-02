// 금융 센터 강도: 인질은 객장 바닥에 모여 있고, 일당은 객장과 지하 금고로 나뉘어 있다. 시간이 지나면 금고의 일당이 돈을 들고 객장으로 올라온다.
import type { Spot } from "../maps/types";
import { GUNS } from "./arms";
import { layTraps } from "./duty";
import { rise } from "./habits";
import { dist2, dist3, v3, type V3 } from "./math";
import type { Actor, World } from "./world";

/** 금고의 일당: 누구인지, 언제 올라오는지, 지금 어디까지 왔는지 (0 챙기는 중, 1 곧 나온다, 2 올라온다) */
export interface Heist { crew: number[]; at: number; stage: 0 | 1 | 2; to: V3[] }
const DOWN = new Set(["vhall", "vault", "boxes", "count"]);
/** 방독면을 쓴 적: 최루탄과 최루액이 듣지 않는다. */
export const hood = (a: Actor): void => { a.mask = a.masked = true; };
export function castBank(w: World): void {
  const R = w.rng, D = w.map.def, T = D.tune!, n = R.int(T.sus[0], T.sus[1]), below = R.int(3, 4); w.setEase(T.ease);
  const clear = (s: Spot, d = 1.1) => w.actors.every((a) => a.side === "cop" || dist3(a, s) > d), take = (l: Spot[], ok: (s: Spot) => boolean, cap = 1): Spot | undefined => { const used = (s: Spot) => w.actors.filter((a) => a.brain && w.roomOf(a) >= 0 && D.rooms[w.roomOf(a)].id === s.room).length, i = l.findIndex((s) => ok(s) && clear(s) && used(s) < cap); return i < 0 ? undefined : l.splice(i, 1)[0]; };
  const spots = R.shuffle([...D.sus]), light = R.shuffle(["sus_hood", "sus_jacket", "sus_red", "sus_hood_b", "sus_jacket_b", "sus_track"]); let k = 0; const plain = () => light[k++ % light.length];
  // 객장: 바닥의 둘과 회랑의 하나가 인질을 지킨다. 그 가운데 하나는 센 총을 든다
  const floor = (s: Spot) => s.room === "lobby" && s.y < 1, high = (s: Spot) => s.room === "lobby" && s.y > 1, up: Actor[] = []; for (const [f, kind] of [[floor, "sus_heavy"], [floor, "sus_hood"], [high, plain()]] as const) { const s = take(spots, f, 3); if (s) up.push(w.enlist(s, kind, T.vest)); } up.forEach((a) => (a.brain!.rover = false)); up[2] && (up[2].brain!.rover = true);
  // 지하: 금고를 터는 셋이나 넷
  const crew: Actor[] = []; for (let i = 0; i < below; i++) { const s = take(spots, (q) => DOWN.has(q.room), i < 2 ? 1 : 2); if (!s) break; const a = w.enlist(s, i || !R.chance(0.7) ? plain() : "sus_tank", T.vest); a.brain!.rover = false; crew.push(a); }
  // 나머지는 위층과 직원의 방을 돈다
  for (let i = up.length + crew.length; i < n; i++) { const s = take(spots, (q) => q.room !== "lobby" && !DOWN.has(q.room)); if (!s) break; w.enlist(s, plain(), T.vest); }
  layTraps(w, w.sp.doors.filter((d) => /뒷문|차고 안문|창구 뒷문|지하 동쪽 계단문|지하 북쪽 계단문|옥상 문/.test(d.def.name ?? "")), 0.1 + (1 - w.ease) * 0.2);
  { const l = R.shuffle(w.actors.filter((a) => a.brain && !/tank|heavy/.test(a.model))), k = R.int(2, 3); l.slice(0, k).forEach(hood); w.actors.filter((a) => a.model === "sus_heavy").slice(0, 1).forEach(hood); } // 몇은 방독면을 쓰고 왔다
  // 인질: 여섯쯤은 객장 바닥에, 하나나 둘은 지하에, 나머지는 들키지 않고 숨어 있다
  const cs = R.shuffle([...D.civ]), m = R.int(8, 10), deep = R.int(1, 2), who = R.shuffle(["civ_man", "civ_woman", "civ_man_b", "civ_woman_b", "civ_elder", "clerk", "civ_woman", "civ_man_b", "civ_woman_b", "civ_man"]);
  const seat = (s: Spot, name: string, kept: boolean) => { const a = w.add({ side: "civ", model: who.pop()!, name, x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) }); a.pose = kept || R.chance(0.7) ? "cower" : "stand"; a.torch = false; a.kept = kept; return a; };
  const group = cs.filter((s) => s.room === "lobby"), sly = R.chance(0.15 + (1 - w.ease) * 0.25); let left = m; for (let i = 0; i < 6 && group.length; i++, left--) seat(group.pop()!, "인질", true);
  for (let i = 0; i < deep; i++) { const s = take(cs, (q) => DOWN.has(q.room) && crew.some((a) => dist3(a, q) < 9), 9); if (s) seat(s, "은행 직원", true), left--; }
  for (; left > 0; left--) { const s = take(cs, (q) => q.room !== "lobby" && !DOWN.has(q.room) && !w.actors.some((a) => a.brain && w.roomOf(a) >= 0 && D.rooms[w.roomOf(a)].id === q.room), 9); if (!s) break; seat(s, R.chance(0.5) ? "손님" : "은행 직원", false); }
  if (sly && group.length) { const a = w.enlist(group.pop()!, R.pick(["civ_man", "civ_woman_b", "civ_man_b"]), 0); Object.assign(a, { pose: "cower", guise: true, name: "인질", guns: [null, null, null] }); a.brain!.fakeT = R.range(2.5, 6); a.brain!.rover = false; }
  if (R.chance(T.hostage)) { const l = up.slice(0, 2).filter((a) => GUNS[a.guns[0]!.id].pistol), a = l[0], c = a && w.actors.filter((q) => q.side === "civ" && q.kept && q.y > -1).sort((p, q) => dist2(p, a) - dist2(q, a))[0]; if (a && c) { const b = a.brain!; b.taker = true; b.nerve = R.range(0.3, 0.75); } }
  w.heist = { crew: crew.map((a) => a.id), at: R.range(270, 340) + w.ease * 50, stage: 0, to: R.shuffle(D.sus.filter(floor)).map((s) => v3(s.x, s.y, s.z)) };
}
/** 금고의 일당은 돈을 챙길 때까지 지하를 떠나지 않는다: 총소리가 나도 내려오는 길을 지킨다. */
export const stays = (w: World, a: Actor, p: V3): boolean => !!w.heist && w.heist.stage < 2 && p.y > -1.5 && a.y < -1.5 && w.heist.crew.includes(a.id);
/** 금고의 일당이 올라오는 때를 본다. 싸움이 붙은 사람은 제 싸움을 먼저 한다. */
export function stepHeist(w: World): void {
  const H = w.heist; if (!H || H.stage === 2) return; const free = H.crew.map((i) => w.actors[i]).filter((a) => a.hp > 0 && !a.safe && a.pose === "stand" && w.gunOf(a) && a.grab < 0 && a.y < -1);
  if (H.stage === 0) { if (w.t > H.at - 50) { H.stage = 1; if (free.length) w.call("bankSoon"); } return; } if (w.t < H.at) return; H.stage = 2; const go = free.filter((a) => a.brain!.mode === "calm" || a.brain!.mode === "alert"); if (!go.length) return; w.call("bankUp");
  go.forEach((a, i) => { const b = a.brain!, p = H.to[i % H.to.length]; rise(a); b.habit = undefined; b.home = v3(p.x, p.y, p.z); b.goal = v3(p.x, p.y, p.z); b.post = b.mode === "alert"; b.t = 45; a.nav.fail = false; });
}
