// 염색공장: 세 건물과 지하에 나뉜 일당, 붙들려 일하는 사람들, 건물 사이의 지원, 남은 사람의 위치를 알리는 본부.
import { STASH, WINGS } from "../maps/dye";
import type { Spot } from "../maps/types";
import { GUNS } from "./arms";
import { hood } from "./bank";
import { layTraps } from "./duty";
import { rise } from "./habits";
import { dist3, v3, type V3 } from "./math";
import type { Call } from "./talk";
import { DT, type Actor, type World } from "./world";

export interface Plant { /** 방마다의 건물 번호 */ wing: number[]; /** 건물마다 마지막으로 시끄러웠던 때 */ loud: number[]; /** 지원을 보낸 때와 횟수, 지금 오는 중인 소식 */ sentT: number; sent: number; due: { at: number; wing: number } | null; told: boolean; /** 비운 것을 알린 건물 */ clear: Set<number> }
const SENDS = { easy: 1, normal: 2, hard: 3 };
export const wingOf = (w: World, a: V3): number => { const r = w.sp.room(a.x, a.y + 0.4, a.z); return r < 0 || !w.plant ? -1 : w.plant.wing[r]; };
export function makePlant(w: World): void { const R = w.map.def.rooms; w.plant = { wing: R.map((r) => WINGS.findIndex((q) => q.rooms.includes(r.id))), loud: WINGS.map(() => -99), sentT: -99, sent: 0, due: null, told: false, clear: new Set() }; }
/** 증거를 둔다: 제조 장부 하나와 포장한 가루 상자 둘. */
export function stashDye(w: World): void {
  const R = w.rng, pick = [R.pick(STASH.filter((s) => s.k === "ledger")), ...R.shuffle(STASH.filter((s) => s.k === "powder")).filter((s, i, l) => l.findIndex((q) => q.room === s.room) === i).slice(0, 2)];
  w.deal = { stays: [], known: true, hint: new Set(), keys: new Set(), loud: 0, loudT: -99, proofs: pick.map((s) => { const g = w.sp.ground(s.x, s.y + 1.25, s.z, 0.03); return { k: s.k, x: s.x, y: g > s.y ? g : s.y, z: s.z, turn: R.int(0, 3), room: w.sp.room(s.x, s.y + 0.3, s.z), state: "there" as const, by: -1 }; }) };
}
export function castDye(w: World): void {
  const R = w.rng, D = w.map.def, T = D.tune!, n = R.int(T.sus[0], T.sus[1]); w.setEase(T.ease); makePlant(w); stashDye(w); const P = w.plant!, at = (s: Spot) => P.wing[D.rooms.findIndex((r) => r.id === s.room)], used = new Map<string, number>();
  const clear = (s: Spot, d = 1.1) => w.actors.every((a) => a.side === "cop" || dist3(a, s) > d), take = (l: Spot[], ok: (s: Spot) => boolean, cap = 1): Spot | undefined => { const i = l.findIndex((s) => ok(s) && clear(s) && (used.get(s.room) ?? 0) < (s.room === "works" ? 3 : cap)); if (i < 0) return undefined; const [s] = l.splice(i, 1); used.set(s.room, (used.get(s.room) ?? 0) + 1); return s; };
  const spots = R.shuffle([...D.sus]), light = R.shuffle(["sus_hood", "sus_jacket", "sus_red", "sus_hood_b", "sus_jacket_b", "sus_track", "sus_hood", "sus_jacket"]); let k = 0; const plain = () => light[k++ % light.length];
  // 제조실: 둘이 방독면을 쓰고 일꾼들을 지킨다. 하나는 칼을 든다
  for (let i = 0; i < 2; i++) { const s = take(spots, (q) => q.room === "lab", 2); if (!s) break; const a = w.enlist(s, i ? "sus_red" : plain(), 0); a.brain!.rover = false; hood(a); if (i) a.guns[0] = { id: "knife", ammo: GUNS.knife.ammo[0], load: 1, chamber: true, mags: [] }; }
  // 나머지는 네 곳에 나눠 선다: 지하 둘, 본동 넷, 창고 둘, 기숙동 둘, 남는 수는 아무 데나
  const plan = [1, 0, 2, 0, 3, 0, 1, 2, 3, 0], left = n - w.actors.filter((a) => a.brain).length, vests = R.int(1, 2); for (let i = 0; i < left; i++) { const g = i < plan.length ? plan[i] : R.int(0, 3), s = (i === 1 ? take(spots, (q) => q.room === "works" && q.y > 1) : i === 3 ? take(spots, (q) => q.room === "boss") : undefined) ?? take(spots, (q) => q.room !== "lab" && at(q) === g) ?? take(spots, (q) => q.room !== "lab"); if (!s) break; const a = w.enlist(s, i === 1 ? "sus_heavy" : i === 3 && R.chance(0.7) ? "sus_tank" : plain(), T.vest); if (i >= 4 && i < 4 + vests && a.vest === "none") a.model = R.pick(["worker_a", "worker_c"]); }
  layTraps(w, w.sp.doors.filter((d) => /맨홀 밑 문|배수로와 창고|보일러실 문|건조실 문|다리 남쪽 문|창고 계단문/.test(d.def.name ?? "")), 0.12 + (1 - w.ease) * 0.2);
  // 일꾼: 제조실에 둘이나 셋, 잠긴 방에 둘이나 셋, 나머지는 흩어져 숨었다
  used.clear(); const cs = R.shuffle([...D.civ]), m = R.int(7, 9), who = R.shuffle(["worker_a", "worker_b", "worker_c", "civ_woman", "civ_man_b", "civ_woman_b", "worker_b", "civ_man", "worker_a"]); let c = 0;
  const seat = (s: Spot | undefined, kept: boolean, name = "일꾼") => { if (!s) return; const a = w.add({ side: "civ", model: who[c++ % who.length], name, x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) }); a.pose = R.chance(kept ? 0.7 : 0.6) ? "cower" : "stand"; a.torch = false; a.kept = kept; };
  const a1 = R.int(2, 3), a2 = R.int(2, 3); for (let i = 0; i < a1; i++) seat(take(cs, (q) => q.room === "lab", 3), true); for (let i = 0; i < a2; i++) seat(take(cs, (q) => q.room === "cell", 3), true); while (c < m) { const s = take(cs, (q) => q.room !== "lab" && q.room !== "cell" && !w.actors.some((a) => a.brain && D.rooms[w.roomOf(a)]?.id === q.room && dist3(a, q) < 3)) ?? take(cs, () => true, 9); if (!s) break; seat(s, false); }
  if (R.chance(T.hostage)) { const l = w.actors.filter((a) => a.brain && GUNS[a.guns[0]!.id].pistol && w.actors.some((q) => q.side === "civ" && w.roomOf(q) === w.roomOf(a)) && D.rooms[w.roomOf(a)]?.id !== "lab"); if (l.length) { const b = R.pick(l).brain!; b.taker = true; b.rover = false; b.nerve = R.range(0.3, 0.75); } }
  if (R.chance(0.15 + (1 - w.ease) * 0.3)) { const s = take(cs, (q) => q.room !== "lab" && q.room !== "cell", 9); if (s) { const a = w.enlist(s, R.pick(["worker_a", "worker_c"]), 0); Object.assign(a, { pose: "cower", guise: true, name: "일꾼", guns: [null, null, null] }); a.brain!.fakeT = R.range(2.5, 6); a.brain!.rover = false; } }
}
/** 큰 소리가 난 건물을 적어 둔다. */
export function stirred(w: World, p: V3, radius: number): void { const P = w.plant; if (!P || radius < 24) return; const i = wingOf(w, p); if (i >= 0) P.loud[i] = w.t; }
/** 다른 건물에서 몇이 건너온다. 경찰이 그곳에 없을 때, 정해진 횟수만. 그리고 마지막 한둘이 남으면 본부가 어느 건물인지 알려 준다. */
export function stepPlant(w: World): void {
  const P = w.plant; if (!P || Math.floor(w.t / 0.5) === Math.floor((w.t - DT) / 0.5)) return; const foes = w.actors.filter((a) => a.brain && a.hp > 0 && !a.safe);
  P.wing.length && WINGS.forEach((q, i) => { if (!P.clear.has(i) && q.rooms.every((r) => { const n = w.map.def.rooms.findIndex((o) => o.id === r); return w.squad.seen.has(n); }) && !foes.some((a) => wingOf(w, a) === i)) { P.clear.add(i); w.ev.push({ t: "ui", k: "order", text: `${q.name} 확보` }); } });
  const hot = P.loud.findIndex((t) => w.t - t < 5); if (hot >= 0 && !P.due && P.sent < SENDS[w.level] && w.t - P.sentT > 45) P.due = { at: w.t + w.rng.range(6, 11), wing: hot };
  if (P.due && w.t > P.due.at) {
    const to = P.due.wing; P.due = null; P.sentT = w.t; const from = foes.filter((a) => w.able(a) && w.gunOf(a) && !a.guise && a.grab < 0 && a.brain!.rover && !a.brain!.seen && (a.brain!.mode === "calm" || a.brain!.mode === "alert") && ((i) => i >= 0 && i !== to)(wingOf(w, a)) && !w.cops().some((c) => dist3(c, a) < 9)), home = from.length ? wingOf(w, w.rng.pick(from)) : -1, go = from.filter((a) => wingOf(w, a) === home).slice(0, w.rng.int(1, 2));
    if (go.length) { P.sent++; w.call("dyeCross"); go.forEach((a, i) => cross(w, a, WINGS[to].at, i)); }
  }
  if (!P.told && w.t > 90 && foes.length && foes.length <= 2) { const i = wingOf(w, foes[0]); if (i >= 0) { P.told = true; w.call((["leftMain", "leftUnder", "leftStore", "leftDorm"] as Call[])[i]); } }
}
function cross(w: World, a: Actor, p: readonly number[], i: number): void { const b = a.brain!, n = w.nav.near(p[0] + i * 0.9, p[1], p[2], 8); if (n < 0) return; rise(a); b.habit = undefined; b.mode = "alert"; b.wary = 2; b.home = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]); b.goal = { ...b.home }; b.post = true; b.t = 70; a.nav.fail = false; if (!i) w.say(a, "gather", true); }
