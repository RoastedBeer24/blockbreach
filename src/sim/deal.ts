// 모텔 총기 거래: 누가 어느 방에 있는지 모른 채 시작한다. 숙박부를 보면 알게 된다.
// 조용하면 방마다 따로 싸우고, 시끄러우면 다른 방의 일당이 깨어나 장부를 없애거나, 모이거나, 달아난다.
import { GUESTS, type Guest } from "../maps/motel";
import { GUNS } from "./arms";
import type { Spot } from "../maps/types";
import { layTraps } from "./duty";
import { rise } from "./habits";
import { dist2, dist3, v3, type V3 } from "./math";
import { DT, type Actor, type World } from "./world";

export interface Proof { k: "crate" | "ledger"; x: number; y: number; z: number; turn: number; room: number; state: "there" | "held" | "got" | "lost"; by: number }
export interface Stay { g: Guest; who: "gang" | "guest" | "none" }
export interface Deal { stays: Stay[]; /** 숙박부를 보았다 */ known: boolean; /** 단서로 알게 된 방 */ hint: Set<string>; proofs: Proof[]; /** 일당이 열고 다니는 문 */ keys: Set<number>; /** 달아난 수 */ gone: number; /** 벌어진 소란의 수. 잇따른 총성과 경보는 한 번으로 친다 */ loud: number; /** 마지막 큰 소리의 때 */ loudT: number; /** 달아나기로 한 수 */ runs: number }
/** 소리를 듣고 하려는 일. */
export interface Job { k: "burn" | "run" | "join"; to: V3; t: number; stage: number; wait: number }

/** 방의 침대 위. */
const onBed = (g: Guest): { x: number; z: number; turn: number } => { const [x, z] = g.at(g.twin ? 4.82 : 4.85, g.twin ? 2.83 : 1.76); return { x, z, turn: g.out > 0 ? 0 : 2 }; };

/** 사람과 증거를 놓는다. */
export function castDeal(w: World): void {
  const R = w.rng, D = w.map.def, order = R.shuffle([...GUESTS]), pair = R.chance(0.5) ? ["201", "202"] : ["304", "305"], n = R.int(3, 4), gang = [...GUESTS.filter((g) => pair.includes(g.no)), ...order.filter((g) => !pair.includes(g.no) && g.y > 0)].slice(0, n), rest = order.filter((g) => !gang.includes(g)), stay = rest.slice(0, 3);
  const deal: Deal = (w.deal = { stays: GUESTS.map((g) => ({ g, who: gang.includes(g) ? "gang" : stay.includes(g) ? "guest" : "none" })), known: false, hint: new Set(), proofs: [], keys: new Set(), gone: 0, loud: 0, loudT: -99, runs: 0 });
  // 잠긴 방: 일당은 대개, 손님은 자주, 빈방은 가끔
  for (const s of deal.stays) { w.sp.doors[s.g.door].locked = R.chance(s.who === "gang" ? 0.8 : s.who === "guest" ? 0.6 : 0.3); if (s.who === "gang") { deal.keys.add(s.g.door); deal.keys.add(s.g.door + 1); } }
  w.sp.doors.forEach((d) => { if (/옆문|뒷문|사잇문/.test(d.def.name ?? "")) deal.keys.add(d.i); });
  // 용의자: 방마다 둘쯤, 하나는 복도나 로비에서 망을 본다
  const T = D.tune!, count = R.int(T.sus[0], T.sus[1]), heavy = R.chance(0.6) ? 2 : 1, kinds = [...R.shuffle(["sus_heavy", "sus_tank"]).slice(0, heavy), "sus_dealer", ...R.shuffle(["sus_track", "sus_jacket", "sus_red", "sus_hood_b", "sus_jacket_b", "sus_hood", "sus_track"])]; w.setEase(T.ease);
  const spots = gang.map((g) => R.shuffle(D.sus.filter((s) => s.room === `r${g.no}`))), out: Spot[] = R.shuffle(D.sus.filter((s) => !/^r\d/.test(s.room))), folk = gang.map(() => 0);
  for (let i = 0; i < count; i++) {
    const watch = i === count - 1 && R.chance(0.75), q = i % gang.length, s = watch ? out[0] : spots[q].shift() ?? out.pop()!, a = w.enlist(s, kinds[i], T.vest), b = a.brain!; if (!watch) folk[q]++;
    b.rover = watch; b.nerve = Math.min(0.95, b.nerve + 0.08); if (a.vest === "none" && R.chance(0.3)) a.vest = "soft"; // 파는 물건을 입고 있다
  }
  layTraps(w, deal.stays.filter((s) => s.who === "gang").map((s) => w.sp.doors[s.g.door]), 0.3 + (1 - w.ease) * 0.35);
  // 손님과 직원
  const who = R.shuffle(["civ_woman", "civ_woman_b", "civ_man", "civ_elder"]), clerk = R.pick(D.civ.filter((s) => s.room === "lobby" || s.room === "office")), civ: Spot[] = [clerk, ...stay.map((g) => R.pick(D.civ.filter((s) => s.room === `r${g.no}` || s.room === `b${g.no}`)))], m = R.int(4, 6);
  if (m > 4) civ.push(R.pick(D.civ.filter((s) => s.room === `r${stay[0].no}` && !civ.includes(s)))); if (m > 5) civ.push(R.pick(D.civ.filter((s) => s.room === "laundry")));
  civ.forEach((s, i) => { const a = w.add({ side: "civ", model: i ? who[(i - 1) % who.length] : "civ_man_b", name: i ? "투숙객" : "야간 직원", x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) }); a.pose = i && R.chance(0.35) ? "cower" : "stand"; a.torch = false; });
  // 때로는 투숙객 하나가 일당의 방에 붙들려 있다: 권총을 든 하나가 인질로 삼으려 든다
  if (R.chance(T.hostage)) { const l = w.actors.filter((a) => a.brain && !a.gone && GUNS[a.guns[0]!.id].pistol && gang.some((g) => g.room === w.roomOf(a))), c = w.actors.filter((a) => a.side === "civ" && a.name === "투숙객").pop(); if (l.length && c) { const a = R.pick(l), s = D.civ.find((q) => q.room === D.rooms[w.roomOf(a)].id && !w.actors.some((o) => dist3(o, q) < 0.8)); if (s) { Object.assign(c, { x: s.x, y: s.y, z: s.z, px: s.x, py: s.y, pz: s.z, pose: "cower" }); const b = a.brain!; b.taker = true; b.rover = false; b.nerve = R.range(0.3, 0.75); } } }
  // 투숙객인 척 웅크린 일당: 등을 돌리면 권총을 꺼낸다
  if (R.chance(0.15 + (1 - w.ease) * 0.4)) { const l = w.actors.filter((a) => a.brain && !a.brain.taker && a.vest === "none" && GUNS[a.guns[0]!.id].pistol), c = stay.map((g) => D.civ.find((s) => s.room === `r${g.no}` && !w.actors.some((o) => dist3(o, s) < 0.8))).find(Boolean); if (l.length > 3 && c) { const a = l[l.length - 1], y = w.sp.ground(c.x, c.y, c.z, 0.2); Object.assign(a, { x: c.x, y: y > -5 ? y : c.y, z: c.z, px: c.x, py: c.y, pz: c.z, pose: "cower", guise: true, name: "투숙객", model: R.pick(["civ_man", "civ_man_b", "civ_woman_b"]) }); a.guns = [null, null, null]; a.brain!.fakeT = R.range(2.5, 6); a.brain!.home = v3(c.x, c.y, c.z); } }
  // 증거: 총기 상자 둘과 장부. 저마다 다른 방의 침대 위에 있다
  R.shuffle([...gang]).slice(0, 3).forEach((g, i) => { const p = onBed(g), y = w.sp.ground(p.x, g.y + 0.5, p.z, 0.05); deal.proofs.push({ k: i < 2 ? "crate" : "ledger", ...p, y: (y > g.y ? y : g.y + 0.55) + (i < 2 ? 0.037 : 0), room: g.room, state: "there", by: -1 }); });
}
/** 그 방의 일당인가. 장부를 맡은 이는 장부가 있는 방의 첫 사람이다. */
const keeper = (w: World, a: Actor): boolean => { const p = w.deal!.proofs.find((q) => q.k === "ledger"); return !!p && p.state === "there" && w.sp.room(a.x, a.y, a.z) === p.room && !w.actors.some((o) => o.brain?.job?.k === "burn" && w.able(o)); };
const EXITS = [v3(28.6, 0, 22), v3(-5.6, 0, 14), v3(27.6, 0, -4), v3(-5, 0, -4)];

/** 이만큼 조용했다가 다시 나는 소리라야 새 소란이다 (초). */
const QUIET = 8;
/** 난이도마다: 장부를 없애기까지의 소란, 찢어 흘려보내는 시간, 달아날 마음을 먹는 정도, 많아야 달아나는 수. */
const DEAL = { easy: { burn: 5, rip: 60, run: 0.15, runs: 1 }, normal: { burn: 4, rip: 45, run: 0.3, runs: 1 }, hard: { burn: 2, rip: 34, run: 0.45, runs: 2 } };
const floorOf = (a: { y: number }): string => `${Math.max(1, Math.round(a.y / 3) + 1)}층`;

/** 큰 소리가 났다: 저마다 할 일을 고른다. 참이면 늘 하던 경계 대신 그 일을 한다. */
export function rouse(w: World, a: Actor, p: V3, radius: number): boolean {
  const D = w.deal, b = a.brain!, T = DEAL[w.level]; if (!D || radius < 14) return false; if (w.t - D.loudT > QUIET) D.loud++; D.loudT = w.t; if (b.job) return false;
  const near = dist3(a, p) < 5, go = (k: Job["k"], to: V3, t: number) => { b.job = { k, to, t, stage: 0, wait: k === "burn" ? w.rng.range(8, 16) : w.rng.range(0.3, 1.5) }; b.goal = null; b.post = false; w.say(a, k === "run" ? "flee" : k === "burn" ? "burn" : "gather", true); return true; };
  if (near) return false; rise(a); b.habit = undefined;
  const cops = w.cops(), close = cops.some((c) => Math.abs(c.y - a.y) < 1.5);
  // 장부: 소란이 거듭되거나, 한 번 벌어진 뒤 경찰이 그 층까지 왔을 때
  if (w.t > 45 && keeper(w, a) && (D.loud >= T.burn || (D.loud >= T.burn - 1 && close && cops.length > 0))) { const q = D.proofs.find((o) => o.k === "ledger")!; return go("burn", v3(q.x, a.y, q.z), 40); }
  // 달아나기: 사람마다 한 번만 마음을 정한다. 동료를 잃었거나 경찰이 코앞일 때, 배짱이 없는 이만
  if (b.bolt === undefined && w.t > 60 && b.nerve < 0.5 && (w.actors.some((o) => o !== a && o.side === "sus" && !w.able(o)) || cops.some((c) => dist3(c, a) < 9))) b.bolt = D.runs < T.runs && w.rng.chance(T.run);
  if (b.bolt && D.runs < T.runs) { D.runs++; const l = [...EXITS].sort((x, y) => away(w, y) - away(w, x)); w.ev.push({ t: "ui", k: "note", text: `${floorOf(a)}에서 용의자 한 명이 빠져나가려 한다` }); return go("run", l[0], 60); }
  if (w.rng.chance(0.35)) { const l = w.actors.filter((o) => o !== a && o.brain && w.able(o) && !o.brain.job && w.roomOf(o) !== w.roomOf(a) && Math.abs(o.y - a.y) < 1); if (l.length) { const o = w.rng.pick(l), i = w.nav.near(o.brain!.home.x, o.brain!.home.y, o.brain!.home.z, 3); if (i >= 0) return go("join", v3(w.nav.x[i], w.nav.y[i], w.nav.z[i]), 16); } }
  return false;
}
const away = (w: World, p: V3): number => Math.min(...w.cops().map((c) => dist2(c, p)), 40);
/** 하던 일을 잇는다. 참이면 이번 틱은 이것으로 끝이다. */
export function stepJob(w: World, a: Actor): boolean {
  const b = a.brain!, j = b.job, D = w.deal; if (!j || !D) return false;
  const L = D.proofs.find((q) => q.k === "ledger"), quit = () => { b.job = undefined; b.mode = "alert"; b.t = 20; b.goal = null; b.post = false; return false; };
  if ((j.t -= DT) <= 0 || a.nav.fail && j.stage === 0) { a.nav.fail = false; if (j.k === "burn" && L && L.by === a.id && L.state === "held") dropLedger(w, a); return quit(); }
  // 경찰과 마주치면: 달아나던 이는 멀면 그대로 뛰고, 나머지는 싸운다
  if (b.seen && (b.mode === "fight" || b.mode === "flee")) { const T = w.actors[b.target]; if (j.k !== "run" || !T || dist2(a, T) < 7 || b.press > 0.5) return false; }
  if (b.mode === "fight" || b.mode === "hide" || b.mode === "take" || b.mode === "hostage") return false;
  if (j.wait > 0) { j.wait -= DT; return false; } // 놀라서 머뭇거리는 동안은 늘 하던 대로 경계한다
  a.crouch = Math.max(0, a.crouch - DT * 4); a.aiming = false; b.mode = "alert"; b.t = Math.max(b.t, 8); if (w.gunOf(a)) a.threat = Math.max(a.threat, w.t - 3);
  if (j.k === "join") { if (w.go(a, j.to, 3, 0.7)) quit(); return true; }
  if (j.k === "run") { if (!w.go(a, j.to, 3.7, 0.9)) return true; D.gone++; a.gone = true; a.safe = true; a.x = a.px = -400; a.vx = a.vz = 0; w.ev.push({ t: "ui", k: "note", text: "용의자 한 명이 달아났다" }); return true; }
  if (!L || (L.state !== "there" && L.by !== a.id) || L.state === "got") return quit();
  if (j.stage === 0) { if (dist2(a, L) < 1.7 && Math.abs(a.y - L.y) < 1.2) { L.state = "held"; L.by = a.id; j.stage = 1; w.ev.push({ t: "ui", k: "note", text: `${floorOf(a)}에서 장부를 없애려 한다! 물소리를 따라가 막아라` }); j.t = 40; const g = GUESTS.filter((q) => D.keys.has(q.door)).sort((p, q) => dist2(a, { x: p.x, z: 6 + p.out * 3 }) + Math.abs(p.y - a.y) * 4 - dist2(a, { x: q.x, z: 6 + q.out * 3 }) - Math.abs(q.y - a.y) * 4)[0], [x, z] = g.at(0.95, 1.3); j.to = v3(x, g.y, z); a.nav.fail = false; } else w.go(a, j.to, 3, 0.3); return true; }
  if (j.stage === 1) { if (w.go(a, j.to, 2.8, 0.35)) { j.stage = 2; j.t = DEAL[w.level].rip; w.ev.push({ t: "ui", k: "flush", p: v3(a.x, a.y + 0.6, a.z) }); } if (a.nav.fail) { j.t = DEAL[w.level].rip; j.stage = 2; } return true; }
  w.halt(a); if (Math.floor((j.t + DT) / 7) !== Math.floor(j.t / 7)) w.ev.push({ t: "ui", k: "flush", p: v3(a.x, a.y + 0.6, a.z) }); // 물소리가 되풀이해 들린다: 따라가면 막을 수 있다
  if (j.t < 0.6) { L.state = "lost"; w.ev.push({ t: "ui", k: "note", text: "장부가 찢겨 물에 쓸려 갔다" }); quit(); } return true;
}
function dropLedger(w: World, a: Actor): void { const L = w.deal!.proofs.find((q) => q.by === a.id && q.state === "held"); if (!L) return; L.state = "there"; L.by = -1; const g = w.sp.ground(a.x, a.y + 0.2, a.z, 0.1); L.x = a.x; L.z = a.z; L.y = g > -5 ? g : a.y; L.room = w.roomOf(a); }
/** 장부를 쥔 이가 잡히거나 쓰러지면 그 자리에 떨어진다. */
export function stepDeal(w: World): void { for (const p of w.deal!.proofs) if (p.state === "held") { const a = w.actors[p.by]; if (!w.able(a) || a.pose !== "stand") { dropLedger(w, a); if (a.brain) a.brain.job = undefined; } } }
/** 숙박부: 어느 방에 누가 묵는지 알게 되고, 객실의 여벌 열쇠를 챙긴다. */
export function readBook(w: World): boolean { if (w.link) { w.link("book", []); return !w.deal?.known; } const D = w.deal; if (!D || D.known) return false; D.known = true; for (const s of D.stays) w.sp.doors[s.g.door].locked = false; w.ev.push({ t: "ui", k: "order", text: "숙박부에서 방을 확인하고 객실 열쇠를 챙겼다" }); return true; }
/** 손이 닿는 증거. */
export function proofNear(w: World): number { const D = w.deal, m = w.me; if (!D) return -1; const e = w.eye(m), f = { x: -Math.sin(m.yaw), z: -Math.cos(m.yaw) }; let best = -1, bs = 2.3; D.proofs.forEach((p, i) => { if (p.state !== "there") return; const d = dist3(e, v3(p.x, p.y + 0.2, p.z)), h = dist2(m, p); if (d < bs && (h < 0.7 || ((p.x - m.x) * f.x + (p.z - m.z) * f.z) / h > 0.6) && w.sp.clear(e, v3(p.x, p.y + 0.3, p.z))) (bs = d), (best = i); }); return best; }
export function takeProof(w: World, i: number): void { if (w.link) { w.link("proof", [i]); return; } const D = w.deal!, p = D.proofs[i]; p.state = "got"; p.by = w.me.id; const n = D.proofs.filter((q) => q.state === "got").length; w.ev.push({ t: "ui", k: "order", text: `${p.k === "crate" ? "총기 상자" : "거래 장부"} 확보 (${n}/${D.proofs.length})` }); }
export const proofsLeft = (w: World): number => (w.deal ? w.deal.proofs.filter((p) => p.state === "there" || p.state === "held").length : 0);
