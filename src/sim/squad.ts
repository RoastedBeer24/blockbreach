// 팀원 AI와 명령. 명령은 전체, 조, 한 명 단위로 내린다.
import { fumy, hush, sparks } from "./fumes";
import { GUNS, like, fits870, shieldy } from "./arms";
import { clamp, damp, dist2, dist3, fwd, turnTo, v3, wrap, yawTo, type V3 } from "./math";
import type { Door } from "./space";
import { blow, force, NEEDS, plant, risk, standoff, workAt, WORK, type Force } from "./tools";
import { disarm, spot, stepChore, type Chore, type Task } from "./duty";
import { hasCam } from "./cam";
import { hasKit, nextPatient, savable, stepTreat } from "./medic";
import { refused, type Cry } from "./friend";
import { heard, initiative, place, stepWits, struck, type Flow } from "./wits";
import { sendDrop, walkDrop, type Drop } from "./rope";
import { DT, type Actor, type World } from "./world";

export type Method = "open" | "ram" | "bang" | "cs" | Force;
export type Order =
  | { k: "follow" } | { k: "idle"; yaw: number } | { k: "hold"; p: V3; yaw: number; /** 이 자리를 겨눈 채 지킨다 */ mark?: V3 } | { k: "stack"; p: V3; yaw: number; g: Breach } | { k: "enter"; pts: V3[]; i: number; yaw: number; wait: number; g: Breach; t: number } | { k: "cuff"; id: number; back: Order; t: number } | { k: "snipe"; id: number; back: Order; t: number; w: number; p: V3 | null } | { k: "mend"; back: Order; t: number } | { k: "treat"; id: number; back: Order; t: number } | { k: "rope"; g: Drop; lat: number } | Chore;
export interface Breach { door: Door; side: number; ids: number[]; how: Method; hold: boolean; stage: "stack" | "ready" | "act" | "bang" | "gas" | "enter" | "done"; t: number; room: number; tries: number; /** 함정을 살핀 횟수, 푸는 시간 */ looked?: number; fix?: number; /** 문을 맡은 사람, 물러설 자리, 폭약을 붙였는가 */ worker?: number; back?: V3; set?: boolean; warn?: number; /** 안 보이는 데를 확인하러 간 횟수 */ sweeps?: number; /** 스스로 붙은 문: 이끄는 사람 */ own?: number }
export interface Squad { /** 누가 마지막으로 외친 때 */ cryT?: number; /** 스스로 할 일을 살피는 때와, 명령을 받고 잠시 미루는 때 */ tendT: number; restT: number; /** 우리가 들어가 본 방 */ seen: Set<number>; /** 적이 버티고 있어 아직 확보하지 못한 방 */ hot: Set<number>; /** 아직이라고 알려 준 문 */ told: Set<number>; pick: 0 | 1 | 2 | number; groups: Breach[]; mem: Map<number, { target: number; react: number; shout: number; burst: number; next: number; think: number; quiet: number; /** 비켜 앉을 자리와 고른 때 */ cov?: V3 | null; covT?: number; /** 대신 지켜볼 쪽 */ watch?: number; watchT?: number; /** 옆으로 비켜 사선을 여는 때 */ slipT?: number; wideT?: number; /** 맡은 문이나 모퉁이 */ sector?: number; secT?: number; /** 맞은 쪽과 때 */ alarm?: { p: V3; t: number }; /** 적이 사라진 자리 */ last?: { p: V3; t: number } | null; told?: boolean; /** 받쳐 줄 자리 */ sup?: V3 | null; supT?: number }>; /** 마지막으로 싸움이 난 자리 */ heat?: { p: V3; t: number }; /** 이끄는 사람마다 방 안에서 맡은 자리 */ flow: Map<number, Flow>; /** 스스로 붙어 본 문 */ auto: Set<number>; /** 오인사격 뒤에 총을 내리는 때와 쏜 사람 */ cease: number; at: number; /** 사람마다 잘못 쏜 수 */ strikes: Map<number, number>; /** 총구가 동료를 향한 시간 */ muzzle: Map<number, number>; /** 미뤄 둔 말 */ cries: Cry[]; look?: number }
export type Cmd = { k: "follow" } | { k: "move"; p: V3; yaw: number } | { k: "door"; door: number; how: Method; hold: boolean } | { k: "stack"; door: number } | { k: "cuff"; id: number } | { k: "snipe"; id: number } | { k: "go" } | { k: "wait" } | { k: "rope"; anchor: number; hole: number; how: Drop["how"] } | { k: "task"; what: Task; door?: number; room?: number; p?: V3 } | { k: "cover"; p: V3 } | { k: "treat"; id: number };

export const makeSquad = (w: World): Squad => { for (const a of w.actors) if (a.side === "cop" && !a.man) a.order = { k: "follow" }; return { pick: 0, groups: [], mem: new Map(), tendT: 0, restT: 0, seen: new Set(), hot: new Set(), told: new Set(), cease: -9, at: -1, strikes: new Map(), muzzle: new Map(), cries: [], flow: new Map(), auto: new Set() }; };
/** 지금 고른 팀원. pick: 0 전체, 1 A조, 2 B조, 10+번호는 한 명. */
export const picked = (w: World): Actor[] => w.actors.filter((a) => a.side === "cop" && !a.man && a.hp > 0 && (w.squad.pick === 0 || a.team === w.squad.pick || w.squad.pick === 10 + a.id) && !a.rope && a.rung === undefined);
const leave = (w: World, l: Actor[]) => { for (const g of w.drops) g.ids = g.ids.filter((i) => !l.some((a) => a.id === i)); for (const g of w.squad.groups) g.ids = g.ids.filter((i) => !l.some((a) => a.id === i)); w.squad.groups = w.squad.groups.filter((g) => g.ids.length); };

export function command(w: World, c: Cmd): boolean {
  if (w.link) { w.link("command", [c, w.squad.pick]); return c.k === "go" ? w.squad.groups.some((q) => q.hold) || w.drops.some((q) => q.hold) : picked(w).length > 0; }
  if (refused(w, w.me.id)) { const a = picked(w)[0]; if (a && w.t - a.talkT > 1.5) w.say(a, "refuse", true); return false; }
  if (w.crew) for (const a of picked(w)) a.boss = w.me.id;
  if (c.k === "go") { const g = w.squad.groups.filter((q) => q.stage === "ready" || (q.stage === "stack" && q.hold)), r = w.drops.filter((q) => q.hold); if (!g.length && !r.length) return false; /* 아직 내려가는 조는 자리에 닿는 대로 들어간다 */ for (const q of [...g, ...r]) q.hold = false; w.say(w.actors[(g[0] ?? r[0]).ids[0]], "enter", true); return true; }
  const l = picked(w); if (!l.length) return false;
  if (c.k === "rope") { const A = w.anchors[c.anchor]; leave(w, l); if (!sendDrop(w, l, A, A.holes[c.hole], c.how)) { w.say(l[0], "cant", true); return false; } for (const a of l) if (a.order?.k !== "rope") a.order = { k: "hold", p: v3(a.x, a.y, a.z), yaw: a.yaw }; w.squad.restT = w.t + 4; w.say(l.find((a) => a.order?.k === "rope") ?? l[0], "rope", true); return true; }
  if (c.k === "treat") { const b = w.actors[c.id], m = l.filter(hasKit).sort((p, q) => dist3(p, b) - dist3(q, b))[0]; if (!m || !savable(w, b)) { w.say(l[0], "cant", true); return false; } leave(w, [m]); m.nav.fail = false; m.order = { k: "treat", id: c.id, back: { k: "follow" }, t: 0 }; w.say(m, "yes", true); return true; }
  const near = (p: { x: number; z: number }) => [...l].sort((a, b) => dist2(a, p) - dist2(b, p));
  if (c.k === "follow" || c.k === "wait" || c.k === "move") w.squad.restT = w.t + 4; // 방금 내린 명령이 먼저다
  if (c.k === "follow") { leave(w, l); for (const a of l) a.order = { k: "follow" }; w.say(l[0], "follow", true); return true; }
  if (c.k === "wait") { leave(w, l); for (const a of l) a.order = { k: "hold", p: v3(a.x, a.y, a.z), yaw: a.yaw }; w.say(l[0], "wait", true); return true; }
  if (c.k === "move") {
    leave(w, l); const spots = spread(w, c.p, l.length); if (!spots.length) { w.say(l[0], "cant", true); return false; }
    near(c.p).forEach((a, i) => { a.order = { k: "hold", p: spots[i % spots.length], yaw: wrap(c.yaw + [0, 0.9, -0.9, 2.6][i % 4]) }; }); w.say(l[0], "yes", true); return true;
  }
  if (c.k === "task") { // 한 명이 맡는다: 가장 가까운 한가한 사람
    const p = c.p ?? (c.door !== undefined ? v3(w.sp.doors[c.door].def.x, w.sp.doors[c.door].def.y, w.sp.doors[c.door].def.z) : null), free = l.filter((a) => a.order?.k !== "chore" && a.order?.k !== "cuff" && (c.what !== "peek" || hasCam(a))); if (!free.length) return false; const a = p ? free.sort((x, y) => dist3(x, p) - dist3(y, p))[0] : free[0]; leave(w, [a]); a.nav.fail = false; a.nav.path = []; a.order = { k: "chore", what: c.what, door: c.door ?? -1, room: c.room ?? w.roomOf(a), p: c.what === "bang" ? c.p ?? null : null, back: a.order?.k === "follow" || a.order?.k === "hold" ? a.order : { k: "follow" }, t: 0, work: 0 }; w.squad.restT = w.t + 3; w.say(a, "task", true); return true;
  }
  if (c.k === "cover") { leave(w, l); near(c.p).forEach((a, i) => { const near2 = w.sp.clear(w.eye(a), v3(c.p.x, c.p.y + 1, c.p.z)), s = near2 ? v3(a.x, a.y, a.z) : spread(w, w.me, l.length)[i] ?? v3(w.me.x, w.me.y, w.me.z); a.order = { k: "hold", p: s, yaw: yawTo(s.x, s.z, c.p.x, c.p.z), mark: v3(c.p.x, c.p.y + 1.15, c.p.z) }; }); w.squad.restT = w.t + 4; w.say(l[0], "yes", true); return true; }
  if (c.k === "cuff") { const a = near(w.actors[c.id])[0]; if (a.order?.k === "cuff") return false; a.order = { k: "cuff", id: c.id, back: a.order ?? { k: "follow" }, t: 0 }; w.say(a, "yes", true); return true; }
  if (c.k === "snipe") { if (w.actors[c.id].grab < 0) return false; leave(w, l); for (const a of l) if (a.order?.k !== "snipe") a.order = { k: "snipe", id: c.id, back: { k: "follow" }, t: 0, w: 9, p: null }; w.say(l[0], "snipe", true); return true; }
  // 문: 붙고, 열고, 들어간다
  const d = w.sp.doors[c.door]; leave(w, l);
  const side = ownSide(w, d, w.me), room = beyond(w, d, side), only = c.k === "stack";
  const g: Breach = { door: d, side, ids: [], how: only ? "open" : c.how, hold: only || (c.k === "door" && c.hold), stage: "stack", t: 0, room, tries: 0 };
  const slots = stackSlots(w, d, side, l.length), who: Actor[] = []; for (const p of slots) { const q = l.filter((a) => !who.includes(a)).sort((a, b) => dist3(a, p) - dist3(b, p))[0]; if (q) who.push(q); } if (!who.length) { w.say(l[0], "cant", true); return false; } // 자리마다 가까운 사람을 세워 서로 엇갈리지 않게 한다
  for (const a of l) if (!who.includes(a)) a.order = { k: "hold", p: v3(a.x, a.y, a.z), yaw: a.yaw };
  // 방패를 든 사람이 앞에 서고, 문은 도구를 가진 사람이 맡는다
  const lead = who.findIndex((a) => shieldy(a.gear)); if (lead > 0) [who[0], who[lead]] = [who[lead], who[0]];
  if (g.how in NEEDS) { const q = who.find((a) => able(a, g.how as Force)); if (q) g.worker = q.id; else { g.how = "open"; w.say(who[0], "cant", true); } } g.worker ??= (who.find((a) => !shieldy(a.gear)) ?? who[0]).id;
  g.ids = who.map((a) => a.id);
  who.forEach((a, i) => { const p = slots[i]; a.order = { k: "stack", p, yaw: yawTo(p.x, p.z, d.def.x, d.def.z), g }; });
  w.squad.groups.push(g); w.say(who[0], "stack", true);
  return true;
}
/** 그 방법을 쓸 도구를 가졌는가. */
export const able = (a: Actor, how: Force): boolean => a.gear === NEEDS[how] && a.hp > 0 && (how === "slug" || how === "charge" ? a.gearN > 0 : true) && (how !== "slug" || fits870("slugs", a.guns[0]?.id ?? "m4a1"));
function spread(w: World, p: V3, n: number): V3[] {
  const o: V3[] = [];
  for (const [x, z] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8], [0.8, 0.8], [-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8]]) { const i = w.nav.near(p.x + x, p.y, p.z + z, 2); if (i < 0) continue; const q = v3(w.nav.x[i], w.nav.y[i], w.nav.z[i]); if (o.every((r) => dist2(r, q) > 0.6) && (!o.length || w.sp.clear(v3(o[0].x, o[0].y + 0.9, o[0].z), v3(q.x, q.y + 0.9, q.z)))) o.push(q); if (o.length >= n) break; }
  return o;
}
/** 문 너머의 방. */
export function beyond(w: World, d: Door, side: number): number { const k = -side * 0.7; return d.def.axis === "x" ? w.sp.room(d.def.x, d.def.y, d.def.z + k) : w.sp.room(d.def.x - k, d.def.y, d.def.z); }
/** 길을 따라간 거리와 지나는 방들. 닫힌 문은 지나지 못하는 것으로 본다. */
function reach(w: World, a: V3, b: V3, no = -1): { len: number; rooms: Set<number> } | null {
  const p = w.nav.path(a, b, (i) => { const q = w.sp.doors[i]; return i !== no && (Math.abs(q.to) > 0.5 || q.broken) ? 0 : -1; }); if (!p) return null; const rooms = new Set<number>(); let len = 0, o: V3 = a;
  for (const q of p) { const L = dist3(o, q), n = Math.max(1, Math.ceil(L / 0.4)); for (let k = 1; k <= n; k++) rooms.add(w.sp.room(o.x + ((q.x - o.x) * k) / n, o.y + ((q.y - o.y) * k) / n, o.z + ((q.z - o.z) * k) / n)); len += L; o = q; } return { len, rooms };
}
/** 내가 문의 어느 쪽에 서 있는가. 문이 놓인 선의 좌우가 아니라, 어느 쪽 공간에 있거나 더 가까이 이어지는지로 정한다. */
export function ownSide(w: World, d: Door, p: V3): number {
  const plain = w.sp.side(d, p.x, p.z) || 1, r = w.sp.room(p.x, p.y, p.z), A = beyond(w, d, -1), B = beyond(w, d, 1); if (A !== B) { if (r === A) return 1; if (r === B) return -1; }
  const at = (s: number): V3 | null => { const [x, z] = d.def.axis === "x" ? [d.def.x, d.def.z + s * 0.75] : [d.def.x - s * 0.75, d.def.z], k = w.nav.near(x, d.def.y, z, 1); return k < 0 ? null : v3(w.nav.x[k], w.nav.y[k], w.nav.z[k]); }, len = (s: number) => { const q = at(s); return (q && reach(w, p, q, d.i)?.len) ?? 1e9; }, a = len(1), b = len(-1); return a === b ? plain : a < b ? 1 : -1;
}
/** 문 앞에 붙는 자리: 우리가 선 쪽의 같은 공간에서만, 문 앞에서 보이는 데로 고른다. 자리가 모자라면 모자란 채로 준다. */
export function stackSlots(w: World, d: Door, side: number, n: number): V3[] {
  const o: V3[] = [], ax = d.def.axis === "x", here = beyond(w, d, -side), front = ax ? v3(d.def.x, d.def.y + 1, d.def.z + side * 0.45) : v3(d.def.x - side * 0.45, d.def.y + 1, d.def.z);
  const ok = (p: V3, gap: number) => Math.abs(p.y - d.def.y) < 0.5 && w.sp.side(d, p.x, p.z) === side && w.sp.room(p.x, p.y, p.z) === here && o.every((q) => dist2(p, q) >= gap) && !w.sp.doors.some((q) => !q.broken && Math.abs(q.to) > 0.5 && Math.abs(q.def.y - p.y) < 1 && w.sp.toLeaf(q, p.x, p.z).l < 0.32) && w.sp.clear(front, v3(p.x, p.y + 1, p.z));
  for (let i = 0; i < 12 && o.length < n; i++) {
    const s = i % 2 ? -1 : 1, along = s * (0.8 + Math.floor(i / 2) * 0.62), off = side * 0.5, [x, z] = ax ? [d.def.x + along, d.def.z + off] : [d.def.x - off, d.def.z + along];
    const k = w.nav.near(x, d.def.y, z, 1); if (k < 0) continue; const p = v3(w.nav.x[k], w.nav.y[k], w.nav.z[k]); if (dist2(p, { x, z }) <= 0.35 && ok(p, 0.5)) o.push(p);
  }
  // 모자라면 문 정면을 비켜 가까운 데부터, 그래도 모자라면 좁혀 선다
  for (const [gap, off] of [[0.55, 0.42], [0.42, 0]] as const) { if (o.length >= n) break; const l: { p: V3; s: number }[] = []; for (let i = 0; i < w.nav.x.length; i++) { if (Math.abs(w.nav.x[i] - d.def.x) > 4 || Math.abs(w.nav.z[i] - d.def.z) > 4) continue; const p = v3(w.nav.x[i], w.nav.y[i], w.nav.z[i]), D = dist2(p, d.def), lat = Math.abs(ax ? p.x - d.def.x : p.z - d.def.z); if (D > 4 || D < 0.6 || lat < off || Math.abs(p.y - d.def.y) > 0.5) continue; l.push({ p, s: D - lat * 0.4 }); } l.sort((a, b) => a.s - b.s); for (const q of l) { if (o.length >= n) break; if (ok(q.p, gap)) o.push(q.p); } }
  return o;
}
/** 방의 구석들: 문에서 떨어지고 서로도 떨어진 자리. 앞의 둘은 들어서자마자의 양쪽 구석이다. */
function corners(w: World, d: Door, room: number, n: number): V3[] {
  const l = w.nav.inRoom(room).filter((i) => Math.abs(w.nav.y[i] - d.def.y) < 0.5), o: V3[] = [], D = d.def;
  if (!l.length) return [];
  for (let k = 0; k < n; k++) {
    let best = l[0], bs = -1e9;
    for (let q = 0; q < l.length; q += 3) { const i = l[q], p = { x: w.nav.x[i], z: w.nav.z[i] }, dd = dist2(p, D), lat = Math.abs(D.axis === "x" ? p.x - D.x : p.z - D.z); let s = Math.min(dd, k < 2 ? 3.2 : 6) + lat * (k < 2 ? 0.7 : 0.2) - Math.max(0, dd - (k < 2 ? 4 : 7)) * 0.8 - (dd < 1.3 ? 4 : 0); for (const r of o) s -= Math.max(0, 3.2 - dist2(r, p)) * 1.6; if (s > bs) (bs = s), (best = i); }
    o.push(v3(w.nav.x[best], w.nav.y[best], w.nav.z[best]));
  }
  return o;
}
export function stepSquad(w: World): void {
  if (w.t >= w.squad.tendT) { w.squad.tendT = w.t + 0.3; for (const a of w.cops()) { const r = w.roomOf(a); if (r >= 0) w.squad.seen.add(r); } for (const r of w.squad.hot) { const l = w.cops().filter((a) => !a.man && w.roomOf(a) === r); if (l.length && !armed(w, r, l) && l.every((a) => (w.squad.mem.get(a.id)?.target ?? -1) < 0)) secure(w, r, l[0], l); } if (w.t >= w.squad.restT) tend(w); initiative(w, 0.3); }
  for (const g of w.squad.groups) {
    const l = g.ids.map((i) => w.actors[i]).filter((a) => a.hp > 0), d = g.door; g.t += DT; if (!l.length) { g.stage = "done"; continue; }
    const next = (s: Breach["stage"]) => { g.stage = s; g.t = 0; }, lead = l[0], open = Math.abs(d.to) > 0.5 || d.broken, W = l.find((a) => a.id === g.worker) ?? lead, own = g.how in NEEDS ? (g.how as Force) : null;
    if (g.stage === "stack") { const at = l.every((a) => a.order?.k === "stack" && dist2(a, a.order.p) < 0.5); if ((at && g.t > 0.4) || (g.t > 9 && l.some((a) => dist2(a, d.def) < 2.2 && Math.abs(a.y - d.def.y) < 1 && w.sp.room(a.x, a.y, a.z) === beyond(w, d, -g.side))) || g.t > 40) { next("ready"); if (g.hold) w.say(lead, "ready", true); } }
    else if (g.stage === "ready") { if (d.trap && !d.trap.known && !open && (g.looked ?? 0) < (g.t > 2 ? 2 : 1)) { g.looked = (g.looked ?? 0) + 1; if (w.rng.chance(0.4)) { spot(w, d); w.say(W, "trap", true); } } if (!g.hold) { next("act"); w.say(open ? lead : W, open ? "enter" : g.how === "ram" || own ? (g.how as "ram") : "open", true); } }
    else if (g.stage === "act") {
      if (d.trap?.known && !d.trap.ring && !open) { g.fix = (g.fix ?? 0) + DT; g.t = 0; if (g.fix > 2.6) disarm(w, d); continue; } // 아는 함정은 먼저 푼다
      if (own && !open) { // 도구를 가진 한 명이 자물쇠 앞에 붙어 일한다
        if (!able(W, own) && !g.set) { g.how = "ram"; g.t = 0; continue; } if (W.order?.k !== "stack") continue;
        if (g.set) {
          const c = w.charges.find((q) => q.door === d.i); if (!c) { if (g.t > 1) g.how = "ram"; continue; } if (g.t < 0.8) continue; const far = l.some((a) => a.order?.k === "stack" && dist2(a, a.order.p) > 0.5), l2 = risk(w, c);
          for (const a of l2) if (!a.man && a.order?.k !== "stack" && a.order?.k !== "hold") { const p = standoff(w, c, 6).pop(); if (p) a.order = { k: "hold", p, yaw: a.yaw }; } if (l2.some((a) => a.man)) { if (w.t - (g.warn ?? -9) > 4) { g.warn = w.t; w.say(W, "aside", true); w.ev.push({ t: "ui", k: "note", text: "문 정면에서 비켜서면 터뜨린다" }); } continue; } if ((far && g.t < 6) || (l2.length && g.t < 12)) continue; w.say(W, "blast", true); blow(w, c); g.t = 0; continue;
        }
        const p = workAt(d, g.side, own); g.back ??= W.order.p; W.order.p = p; W.order.yaw = yawTo(p.x, p.z, d.def.x, d.def.z); if (dist2(W, p) > 0.35 && g.tries < 300) { g.tries++; g.t = 0; continue; } if (g.t < WORK[own]) continue;
        if (own === "charge") { if (plant(w, d, W)) { g.set = true; g.t = 0; const q = standoff(w, w.charges.find((c) => c.door === d.i)!, l.length); for (const a of l) if (a.order?.k === "stack") { const p = q.sort((x, y) => dist2(a, x) - dist2(a, y)).shift(); if (p) { a.order.p = p; a.order.yaw = yawTo(p.x, p.z, d.def.x, d.def.z); } } continue; } else g.how = "ram"; } else if (own === "pick") { force(w, d, W, "pick"); w.openDoor(d, W, "open"); if (d.wedged) g.how = "ram"; } else force(w, d, W, own); W.order.p = g.back; g.t = 0; continue;
      }
      if (!open && g.how === "ram" && W.order?.k === "stack") {
        // 파성추는 문 정면에서 친다
        const n = g.side * 0.82, p = d.def.axis === "x" ? v3(d.def.x, d.def.y, d.def.z + n) : v3(d.def.x - n, d.def.y, d.def.z); W.order.p = p; W.order.yaw = yawTo(p.x, p.z, d.def.x, d.def.z);
        if (dist2(W, p) > 0.4 && g.tries < 240) { g.tries++; g.t = 0; }
      }
      if (!open) {
        if ((d.locked || d.wedged) && g.how !== "ram") { if (w.openDoor(d, W, "open")) continue; /* 안쪽에서는 손으로 푼다 */ g.how = g.how === "bang" ? "bang" : "ram"; g.tries++; w.say(W, "locked", true); d.tried = true; if (g.how === "bang") { g.t = -0.6; d.locked = false; w.openDoor(d, W, "ram"); } else g.t = -0.4; }
        else if (g.t > (g.how === "ram" ? 1.1 : 0.35)) w.openDoor(d, W, g.how === "ram" ? "ram" : "open");
      } else if (g.how === "bang" && w.fumes && [-1, 1].some((n) => fumy(w, d.def.axis === "x" ? v3(d.def.x, d.def.y + 0.5, d.def.z + n * 0.6) : v3(d.def.x + n * 0.6, d.def.y + 0.5, d.def.z)))) { g.how = "open"; w.ev.push({ t: "ui", k: "note", text: "인화성 증기가 있다. 섬광탄 없이 진입한다" }); }
      else if (g.how === "bang" || g.how === "cs") { if (g.t > 0.3) { const cs = g.how === "cs" && w.left.cs > 0; const T = l[1] ?? lead, c = corners(w, d, g.room, 1)[0], n = -g.side, mid = d.def.axis === "x" ? v3(d.def.x, d.def.y + 1.4, d.def.z + n * 0.5) : v3(d.def.x - n * 0.5, d.def.y + 1.4, d.def.z), to = c ?? mid, L = Math.max(1.5, dist2(mid, to)); w.say(T, cs ? "gas" : "bang", true); if (cs) w.left.cs--; w.bangs.push({ ...mid, vx: ((to.x - mid.x) / L) * Math.min(4.2, L * 1.3), vy: 0.6, vz: ((to.z - mid.z) / L) * Math.min(4.2, L * 1.3), fuse: 1.25, by: T.id, spin: 0, kind: cs ? "cs" : "bang" }); w.ev.push({ t: "throw", id: T.id }); next(cs ? "gas" : "bang"); } }
      else if (g.t > 0.15) enter(w, g, l, next);
    } else if (g.stage === "bang") { if (g.t > 1.4) enter(w, g, l, next); }
    else if (g.stage === "gas") { if (g.t > 9) enter(w, g, l, next); } // 가스가 방에 차기를 기다린다
    else if (g.stage === "enter") {
      const all = l.every((a) => a.order?.k !== "enter" || a.order.i >= a.order.pts.length), calm = !l.some((a) => (w.squad.mem.get(a.id)?.target ?? -1) >= 0);
      const foe = g.room >= 0 ? armed(w, g.room, l) : undefined;
      if ((all && calm && !foe && g.t > 2.2) || g.t > 16) {
        // 가구 뒤처럼 아무에게도 안 보이는 데가 남았으면, 가까운 한 명이 가서 본다
        const blind = !foe && g.t <= 16 && (g.sweeps ?? 0) < 3 ? unseen(w, g.room, l) : null, who = blind && l.filter((a) => a.order?.k === "enter").sort((a, b) => dist2(a, blind) - dist2(b, blind))[0];
        if (blind && who) { g.sweeps = (g.sweeps ?? 0) + 1; g.t = 1; who.order = { k: "enter", pts: [blind], i: 0, yaw: yawTo(who.x, who.z, blind.x, blind.z), wait: 0, g, t: 0 }; continue; }
        next("done"); for (const a of l) if (a.order?.k === "enter") a.order = g.own !== undefined ? { k: "follow" } : { k: "hold", p: v3(a.x, a.y, a.z), yaw: a.order.yaw };
        if (foe) { w.squad.hot.add(g.room); w.say(lead, foe.grab >= 0 ? "standoff" : "notClear", true); w.ev.push({ t: "ui", k: "order", text: `${w.roomName(g.room, d.def.y)}: ${foe.grab >= 0 ? "인질극" : "적이 남아 있음"}` }); }
        else secure(w, g.room, lead, l, d.def.y);
      }
    }
  }
  w.squad.groups = w.squad.groups.filter((g) => g.stage !== "done");
}
export function enter(w: World, g: Breach, l: Actor[], next: (s: Breach["stage"]) => void): void {
  const pts = corners(w, g.door, g.room, l.length), c = pts.reduce((s, p) => v3(s.x + p.x / pts.length, s.y, s.z + p.z / pts.length), v3());
  if (!pts.length) { const n = -g.side * 1.8, D = g.door.def; pts.push(...spread(w, D.axis === "x" ? v3(D.x, D.y, D.z + n) : v3(D.x - n, D.y, D.z), l.length)); }
  l.forEach((a, i) => { const p = pts[i % Math.max(1, pts.length)] ?? v3(a.x, a.y, a.z); a.order = { k: "enter", pts: [p], i: 0, yaw: yawTo(p.x, p.z, c.x, c.z), wait: i * 0.32, g, t: 0 }; });
  w.say(l[l.length > 1 ? 1 : 0], "enter", true); next("enter");
}
/** 그 방에 무기를 들고 버티는 적. 우리가 보았거나, 인질을 잡고 소리치고 있어 아는 이만 친다. */
function armed(w: World, room: number, l: Actor[]): Actor | undefined {
  return w.actors.find((b) => b.side === "sus" && b.hp > 0 && !b.safe && b.pose === "stand" && !!w.gunOf(b) && w.roomOf(b) === room && (b.grab >= 0 || l.some((a) => w.squad.mem.get(a.id)?.target === b.id || w.sees(a, b, 3.2, 18))));
}
/** 방에서 아무에게도 안 보이는, 사람이 설 만한 자리. */
export function unseen(w: World, room: number, l: Actor[]): V3 | null {
  const n = w.nav.inRoom(room), q = Math.max(1, Math.ceil(n.length / 110)), eyes = l.filter((a) => Math.abs(a.y - (w.nav.y[n[0]] ?? 0)) < 1).map((a) => w.eye(a)), o: V3[] = []; if (!eyes.length) return null;
  for (let i = 0; i < n.length; i += q) { const p = v3(w.nav.x[n[i]], w.nav.y[n[i]], w.nav.z[n[i]]), t = v3(p.x, p.y + 1.25, p.z); if (!eyes.some((e) => w.sp.clear(e, t))) o.push(p); }
  return o.find((p) => o.filter((r) => dist2(p, r) < 0.6).length >= (q > 3 ? 1 : 3)) ?? null; // 한두 점은 모서리에 걸린 것이다
}
function secure(w: World, room: number, lead: Actor, l: Actor[], y = lead.y): void {
  w.say(lead, "clear", true); if (room >= 0) { w.squad.hot.delete(room); w.ev.push({ t: "ui", k: "order", text: `${w.roomName(room, y)} 확보` }); } tidy(w, room, l);
}
/** 확보한 방에서 항복한 사람을 묶고 민간인을 지킨다. */
function tidy(w: World, room: number, l: Actor[]): void {
  const free = [...l]; for (const b of w.actors) if (w.canCuff(b) && !(w.crush && b.side === "sus") && w.roomOf(b) === room && free.length && !w.actors.some((a) => a.order?.k === "cuff" && a.order.id === b.id)) { free.sort((p, q) => dist2(p, b) - dist2(q, b)); const a = free.shift()!; a.order = { k: "cuff", id: b.id, back: a.order ?? { k: "follow" }, t: 0 }; }
}
/** 그 자리가 안전한가: 같은 방이나 가까운 데에 싸울 수 있는 적이 없고, 우리 눈에 보이는 적도 없다. 집 안 먼 곳의 일은 따지지 않는다. */
export function calmAt(w: World, p: Actor): boolean {
  const r = w.roomOf(p); return !w.actors.some((b) => { if (b.side !== "sus" || b.hp <= 0 || b.safe || b === p || b.pose !== "stand" || b.stun > 1) return false; if (b.grab >= 0 && w.roomOf(b) === r) return true; const d = dist3(b, p); if (w.roomOf(b) === r && Math.abs(b.y - p.y) < 1) return w.sp.clear(w.eye(b), w.chest(p)) || w.t - b.threat < 6; return (d < 10 && w.t - b.threat < 2.5 && Math.abs(b.y - p.y) < 1) || (d < 12 && w.cops().some((c) => c !== w.me && w.squad.mem.get(c.id)?.target === b.id)); });
}
/** 명령이 없어도 하는 일: 안전해지면 항복한 이를 묶고, 민간인을 보호하고, 다친 데를 감는다. 둘 이상이면 한 명은 지켜본다. 새 방에는 들어가지 않는다. */
function tend(w: World): void {
  const S = w.squad, idle = w.cops().filter((a) => !a.man && (a.order?.k === "follow" || a.order?.k === "hold") && a.reload <= 0 && a.pain <= 0 && (S.mem.get(a.id)?.target ?? -1) < 0); if (!idle.length) return;
  const at = (b: Actor) => w.actors.some((c) => c.order?.k === "cuff" && c.order.id === b.id) || (w.hold.k === "cuff" && w.hold.id === b.id), l = w.actors.filter((b) => w.canCuff(b) && !(w.crush && b.side === "sus") /* 진압에서는 묶으러 다니지 않는다 */ && !at(b) && (b.side === "sus" || (b.civ?.k ?? "freeze") === "freeze") && dist3(b, w.me) < 11 && calmAt(w, b)).sort((p, q) => (p.side === "sus" ? 0 : 1) - (q.side === "sus" ? 0 : 1));
  // 이미 들어가 본 방이고, 열린 길로 가깝게 이어질 때만 나선다. 창 너머로 보인다고 뛰어들지 않는다
  const near = (a: Actor, b: Actor) => { const q0 = w.roomOf(b), open = b.side === "sus" && dist2(a, b) < 7 && w.sp.clear(w.eye(a), v3(b.x, b.y + 0.9, b.z)); /* 트인 옆방에서 손든 것이 보이면 간다 */ if (Math.abs(a.y - b.y) >= 1 || dist2(a, b) >= 8 || (q0 >= 0 && !S.seen.has(q0) && !open)) return false; const r = reach(w, a, b); return !!r && r.len < (open ? 8 : 10) && [...r.rooms].every((q) => q < 0 || S.seen.has(q) || (open && q === q0)); }; let free = [...idle], room = Math.max(1, idle.length - 1);
  for (const b of l) {
    if (room <= 0) break; const c = free.filter((a) => near(a, b)).sort((p, q) => dist2(p, b) - dist2(q, b)); if (!c.length) continue; const a = c[0]; a.order = { k: "cuff", id: b.id, back: a.order!, t: 0 }; w.say(a, b.side === "sus" ? "bind" : "care", true); free = free.filter((q) => q !== a); room--;
    const g = b.side === "sus" ? c.find((q) => q !== a) : null, m = g && S.mem.get(g.id); if (g && m) { m.watch = yawTo(g.x, g.z, b.x, b.z); m.watchT = w.t + 4; } // 묶는 동안 다른 한 명이 겨누고 지켜본다
  }
  for (const a of free) if (hasKit(a)) { const b = nextPatient(w, (q) => { if (!calmAt(w, q)) return false; const r = reach(w, a, q); return !!r && r.len < 24 && [...r.rooms].every((n) => n < 0 || S.seen.has(n)); }); if (b) { a.order = { k: "treat", id: b.id, back: a.order!, t: 0 }; w.say(a, b.side === "cop" ? "mend" : "care", true); free = free.filter((q) => q !== a); room--; } }
  for (const a of free) if (free.length > 0 && room > 0 && a.kits > 0 && (a.bleed > 0.3 || a.hp < 55) && calmAt(w, a) && w.t - a.painT > 3) { a.order = { k: "mend", back: a.order!, t: 0 }; w.say(a, "mend", true); room--; }
  // 멈춰 서 있을 때, 아직 들어가 보지 않은 방의 문을 한 번씩 알려 준다
  if (Math.hypot(w.me.vx, w.me.vz) < 0.2) for (const a of free) for (const d of w.sp.doors) { if (S.told.has(d.i) || d.broken || Math.abs(d.def.y - a.y) > 1 || dist2(a, d.def) > 3.6 || dist2(w.me, d.def) > 5) continue; const q = beyond(w, d, w.sp.side(d, a.x, a.z)); if (q < 0 || S.seen.has(q) || !w.sp.clear(w.eye(a), v3(d.def.x + (a.x - d.def.x) * 0.15, d.def.y + 1.3, d.def.z + (a.z - d.def.z) * 0.15)) || w.t - a.talkT < 3 || w.actors.some((b) => b.side === "sus" && w.t - b.threat < 5 && b.hp > 0)) continue; S.told.add(d.i); w.say(a, Math.abs(d.to) > 0.1 ? "ajar" : "unseen", true); return; }
}
/** 밖에 선 팀원이 창 너머로 본 적: 우리를 겨누거나 쏘지 않는 한 건드리지 않는다. 먼저 쏘면 건물 전체가 깨어난다. */
function afar(w: World, a: Actor, b: Actor): boolean { return w.roomOf(a) < 0 && w.roomOf(b) >= 0 && b.grab < 0 && a.order?.k !== "enter" && dist2(a, b) > 4 && w.t - b.lastShot > 1.5 && !(b.brain?.mode === "fight" && b.brain.seen && b.aiming); }
export function stepOfficer(w: World, a: Actor): void {
  if ((a.order?.k === "enter" || a.order?.k === "stack") && !w.squad.groups.includes(a.order.g)) a.order = { k: "hold", p: v3(a.x, a.y, a.z), yaw: a.yaw }; // 묶고 돌아와 보니 진입이 이미 끝났다: 그 자리를 지킨다
  a.tend = undefined; const o = a.order ?? { k: "follow" };
  a.tool = o.k === "stack" && o.g.stage === "act" && (o.g.worker ?? o.g.ids[0]) === a.id && Math.abs(o.g.door.to) < 0.5 && dist2(a, o.p) < 0.5 && !o.g.set ? { ram: "ram", pry: "halligan", pick: "picks", charge: "charge" }[o.g.how as "ram"] ?? "" : "";
  if (o.k === "chore" && o.work > 0 && (o.what === "peek" || o.what === "disarm" || o.what === "wedge")) a.tool = o.what === "peek" ? "udcam" : o.what === "wedge" ? "wedge" : "picks"; if (o.k === "stack" && (o.g.fix ?? 0) > 0 && o.g.door.trap && (o.g.worker ?? o.g.ids[0]) === a.id) a.tool = "picks";
  if (o.k === "idle") { w.halt(a); a.aiming = false; a.torch = false; a.yaw = turnTo(a.yaw, dist2(a, w.me) < 2.2 ? yawTo(a.x, a.z, w.me.x, w.me.z) : o.yaw, DT * 2.5); return; }
  let m = w.squad.mem.get(a.id); if (!m) w.squad.mem.set(a.id, (m = { target: -1, react: 0, shout: -9, burst: 0, next: 0, think: a.id * 0.02, quiet: 0 }));
  m.think -= DT; m.react = Math.max(0, m.react - DT);
  if (m.think <= 0) {
    m.think = 0.1; let best: Actor | null = null, bs = 1e9;
    for (const b of w.actors) { if (b.side !== "sus" || b.hp <= 0 || b.safe || b.pose !== "stand" || !w.gunOf(b)) continue; if (afar(w, a, b)) continue; const d = dist3(a, b) - (b.grab >= 0 ? -6 : w.t - b.threat < 1 ? 4 : 0) + (w.actors.some((o) => o !== a && o.side === "cop" && o.hp > 0 && w.squad.mem.get(o.id)?.target === b.id) ? 3.5 : 0); /* 적이 여럿이면 나눠 맡는다 */ if (d < bs && w.sees(a, b, 1.5, 18)) (bs = d), (best = b); }
    if (best) { if (m.target !== best.id) { m.react = w.rng.range(0.32, 0.54); if (m.target < 0) w.say(a, "contact"); m.target = best.id; } m.quiet = 0; m.last = null; m.alarm = undefined; w.squad.heat = { p: v3(best.x, best.y, best.z), t: w.t }; } else if (m.target >= 0 && (m.quiet += 0.1) > 0.8) { const t = w.actors[m.target]; if (t.hp <= 0) w.say(a, "down"); else if (!t.safe && t.pose === "stand") { m.last = { p: v3(t.x, t.y, t.z), t: w.t }; w.squad.heat = { p: m.last.p, t: w.t }; } m.target = -1; }
  }
  if (w.t < w.squad.cease && m.target < 0 && (o.k === "follow" || o.k === "hold")) { const q = w.actors[w.squad.at]; w.halt(a); a.aiming = false; if (q) { a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, q.x, q.z), DT * 5); a.pitch = damp(a.pitch, -0.1, 5, DT); } return; } // 동료가 맞았다: 총을 내리고 쏜 사람을 본다
  const T = m.target >= 0 ? w.actors[m.target] : null, mv = o.k === "enter";
  a.aiming = true; let busy = false;
  // 인질을 붙잡고 있으면 머리를 겨눈 채 쏘지 않는다. 쏘라는 명령이 있을 때만 틈을 찾는다
  if (o.k === "snipe") { if (!T || T.grab >= 0) return snipe(w, a, o); }
  else if (T && T.hp > 0 && T.grab >= 0) { busy = true; w.aimAt(a, w.eye(T), 6); if (w.t - m.shout > 9) { m.shout = w.t; w.say(a, "noShot"); } const L = dist2(a, T); if (L < 3.6 && o.k !== "cuff") { const k = (3.6 - L) * 1.4; a.vx = damp(a.vx, ((a.x - T.x) / L) * k, 8, DT); a.vz = damp(a.vz, ((a.z - T.z) / L) * k, 8, DT); return; } if (o.k === "enter") { o.i = o.pts.length; w.halt(a); return; } } // 자극하지 않게 떨어져 선다
  else if (T && T.hp > 0 && T.pose === "stand" && m.quiet === 0) {
    const mark = w.sp.clear(w.eye(a), w.chest(T)) ? w.chest(T) : w.eye(T), off = w.aimAt(a, mark, 9), hot = w.t - T.threat < 0.6; busy = true;
    if (w.t - m.shout > 2.4 && T.stun <= 0 && !w.crush) { m.shout = w.t; if (w.t - (w.squad.cryT ?? -9) > 1.3) { w.squad.cryT = w.t; w.shout(a); } else T.warned = w.t; } // 한 사람이 외치면 나머지는 겨눈다
    // 겨누거나 쏘는 놈만 쏜다. 경고한 뒤에도 무기를 든 채면 쏜다
    const soft = !!GUNS[w.gunOf(a)?.id ?? "m4a1"].soft; // 비살상 총은 경고만 듣지 않아도 쏜다
    const free = m.react <= 0 && (T.stun <= 0 || w.crush) && (hot || (w.crush && T.grab < 0) || (w.t - T.warned < 9 && w.t - m.shout > 1.3 && T.aiming) || (soft && w.t - T.warned < 9 && w.t - m.shout > 0.7 && dist2(a, T) < 14)) && off < 0.09;
    const wall = free ? lined(w, a, T) : undefined;
    if (wall && wall.side !== "cop" && dist2(a, wall) < 0.8) { const k = 1.6 / Math.max(0.05, dist2(a, wall)); a.vx = damp(a.vx, (a.x - wall.x) * k, 10, DT); a.vz = damp(a.vz, (a.z - wall.z) * k, 10, DT); return; } // 묶던 사람에게서 비켜서서 쏜다
    if (wall && !mv && !m.cov && w.t > (m.slipT ?? 0)) { m.slipT = w.t + 0.8; m.cov = slip(w, a, T); }
    if (wall && wall.side !== "cop" && wall.side !== "sus" && !mv && !m.cov && w.t > (m.wideT ?? 0)) { m.wideT = w.t + 2.2; m.cov = around(w, a, T); } // 인질 너머의 적: 몇 걸음 돌아 빈 사선을 찾는다
    if (hush(w, a, T) && sparks(w.gunOf(a)?.id ?? "")) { if (free && dist2(a, T) < 1.15 && a.cool <= 0) { if (w.strike(a)) a.cool = 0.9; } else if (free && dist2(a, T) < 6 && hush(w, T)) w.go(a, T, 3.3, 0.8, false); else w.halt(a); return; } // 증기 속에서는 총 대신 몸으로 제압한다
    if (free && !wall) { if (m.burst <= 0) { m.burst = w.rng.int(2, 3); m.next = w.t + w.rng.range(0.12, 0.35); } if (w.t >= m.next && w.pull(a, mark, 0.017 + dist3(a, T) * 0.0009)) { m.burst--; if (like(a.guns[a.slot]?.id ?? "") === "r870") m.burst = 0; } }
    if (!mv) { // 서서 맞지 않는다: 가까운 엄폐물로 비키며 쏘고, 몸을 낮춰도 보이면 앉는다
      if (o.k !== "cuff" && w.t > (m.covT ?? 0)) { m.covT = w.t + (hot ? 1.6 : 3); m.cov = hot || a.hp < 70 ? shelter(w, a, T) ?? (hot ? slip(w, a, T) : null) : null; } const e = v3(a.x, a.y + 1.27 * a.size, a.z), low = w.sp.clear(e, w.chest(T)); a.crouch = damp(a.crouch, (hot || a.reload > 0) && (low || a.reload > 0) ? 1 : 0, 6, DT);
      if (m.cov) { if (w.go(a, m.cov, 2.5, 0.2, false) || a.nav.fail) m.cov = null; } else w.halt(a); if (a.reload > 0) relieve(w, a, m.target); return; }
  }
  if (a.reload > 0 && w.actors.some((b) => b.side === "sus" && w.t - b.threat < 4 && b.hp > 0 && dist3(a, b) < 14)) relieve(w, a, m.target);
  if (!T && stepWits(w, a)) return;
  // 내가 겨누는 사선에 서 있으면 옆으로 비킨다
  if (w.me.hp > 0 && w.me.ads > 0.4 && (o.k === "follow" || o.k === "hold")) { const me = w.me, f = fwd(me.yaw), x = a.x - me.x, z = a.z - me.z, t = x * f.x + z * f.z, s = x * -f.z + z * f.x; if (t > 0.2 && t < 4.5 && Math.abs(s) < 0.42 && Math.abs(a.y - me.y) < 1) { const q = Math.sign(s || (a.id % 2 ? 1 : -1)); a.vx = damp(a.vx, -f.z * q * 1.9, 12, DT); a.vz = damp(a.vz, f.x * q * 1.9, 12, DT); return; } }
  const g = w.gunOf(a); if (!busy && g && like(g.id) !== "r870" && g.load < (GUNS[g.id].clip ? 1 : Math.min(9, GUNS[g.id].mag * 0.55))) w.startReload(a); else if (!busy && g?.twin && g.load <= 0 && g.twin.load > 0) w.swapTube(a); else if (!busy && g && like(g.id) === "r870" && g.load < 3) w.startReload(a);
  switch (o.k) {
    case "treat": if (stepTreat(w, a, o, !!T)) { a.crouch = 0; a.order = o.back; } return;
    case "mend": { // 앉아서 붕대를 감는다. 적이 보이면 위에서 싸움이 먼저 돌아간다
      w.halt(a); a.aiming = false; a.crouch = damp(a.crouch, 1, 6, DT); a.pitch = damp(a.pitch, -0.2, 4, DT); if (T || !calmAt(w, a)) { a.order = o.back; return; } o.t += DT; if (o.t > 3) { a.kits--; a.bleed = a.leak = 0; a.legs *= 0.4; a.arms *= 0.4; a.hp = Math.min(100, a.hp + 30); a.order = o.back; } return;
    }
    case "follow": {
      const mates = w.actors.filter((b) => b.side === "cop" && b !== w.me && b.hp > 0 && b.order?.k === "follow").sort((p, q) => +(shieldy(q.gear)) - +(shieldy(p.gear))), i = mates.indexOf(a), me = w.me;
      // 내가 지나온 길을 줄지어 따른다
      let need = 1.15 + i * 0.85, p: V3 | null = null, prev: V3 = me;
      for (let q = w.trail.length - 1; q >= 0; q--) { const c = w.trail[q], d = dist3(prev, c); if (need <= d) { const k = need / d; p = v3(prev.x + (c.x - prev.x) * k, prev.y + (c.y - prev.y) * k, prev.z + (c.z - prev.z) * k); break; } need -= d; prev = c; }
      if (!p) p = v3(prev.x + (i % 2 ? 0.7 : -0.7), prev.y, prev.z + 0.7 + (i >> 1) * 0.8);
      if (!w.sp.clear(v3(prev.x, prev.y + 1, prev.z), v3(p.x, p.y + 1, p.z))) { const l = spread(w, prev, i + 2); p = l[Math.min(l.length - 1, i + 1)] ?? v3(me.x, me.y, me.z); } // 벽 너머의 자리로는 가지 않는다
      const own = place(w, a); if (own) p = own; const L = dist2(a, p), still = L < (own ? 0.28 : 0.75) && Math.abs(a.y - p.y) < 0.6;
      a.crouch = damp(a.crouch, me.crouch > 0.6 && L < 2 ? 1 : 0, 5, DT);
      if (still) { w.halt(a); const s = [0.5, -0.5, 1.5, 3.1][i % 4]; a.yaw = turnTo(a.yaw, post(w, a, m, i, mates.length, wrap(me.yaw + s)), DT * 3.4); a.pitch = damp(a.pitch, 0, 5, DT); a.nav.path = []; }
      else w.go(a, p, L > 5 ? 4.6 : L > 2 ? 3.4 : 2.4, 0.3, !busy);
      return;
    }
    case "rope": a.crouch = damp(a.crouch, 0, 5, DT); return walkDrop(w, a, o, busy);
    case "chore": return stepChore(w, a, o, busy);
    case "hold": a.crouch = damp(a.crouch, o.mark ? 0.6 : 0, 5, DT); if (w.go(a, o.p, 3, 0.25, !busy)) if (o.mark) { w.halt(a); if (!busy) w.aimAt(a, o.mark, 5); } else look(w, a, o.yaw, busy); return;
    case "stack": a.crouch = damp(a.crouch, a.tool === "picks" ? 1 : 0, 5, DT); if (w.go(a, o.p, 3.1, 0.25, !busy)) look(w, a, o.yaw, busy); return;
    case "enter": {
      o.t += DT; if (o.t < o.wait) return w.halt(a);
      const p = o.pts[o.i];
      if (!p) { w.halt(a); if (!busy) { a.yaw = turnTo(a.yaw, wrap(o.yaw + Math.sin(w.t * 1.6 + a.id) * 0.5), DT * 4); a.pitch = damp(a.pitch, 0, 5, DT); } return; }
      if (w.go(a, p, busy ? 1.7 : 3.2, 0.35, false) || a.nav.fail || o.t > 7) o.i++;
      // 들어서며 구석부터 훑는다
      if (!busy) { const s = a.nav.path[Math.min(a.nav.path.length - 1, a.nav.i + 1)]; a.yaw = turnTo(a.yaw, w.roomOf(a) === o.g.room ? o.yaw : s ? yawTo(a.x, a.z, s.x, s.z) : a.yaw, DT * 7); a.pitch = damp(a.pitch, 0, 5, DT); }
      return;
    }
    case "cuff": {
      const b = w.actors[o.id]; o.t += DT; a.crouch = 0;
      if (!w.canCuff(b) || o.t > 40) { a.order = o.back; a.cuffer = -1; return; }
      const by = w.handy(a, b); if (dist2(a, b) > 0.95 || Math.abs(a.y - b.y) > 0.7 || !by) { w.go(a, b, 2.8, by ? 0.8 : 0.3, !busy); a.cuffer = -1; if (a.nav.fail && o.t > 3) { w.say(a, "cant", true); a.order = o.back; } return; }
      w.halt(a); a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, b.x, b.z), DT * 8); a.pitch = -0.4; a.aiming = false; a.crouch = damp(a.crouch, 0.8, 5, DT);
      a.busy = Math.max(a.busy, 0); if (a.cuffer !== b.id) { a.cuffer = b.id; a.hands = 0; } a.hands += DT; if (a.hands > 2) { w.cuff(b, a); a.cuffer = -1; a.order = o.back; }
      return;
    }
  }
}
/** 인질범의 머리가 드러나는 자리로 돌아가, 곧은 사선이 나면 쏜다. */
function snipe(w: World, a: Actor, o: Extract<Order, { k: "snipe" }>): void {
  const b = w.actors[o.id], g = w.gunOf(a); if (b.hp <= 0 || b.grab < 0) { if (a.slot && !shieldy(a.gear)) { a.slot = 0; a.swap = 0.5; } a.order = o.back; return; }
  if (g && (like(g.id) === "r870" || GUNS[g.id].soft) && a.slot !== 1) { a.slot = 1; a.swap = 0.5; } a.aiming = true; const at = w.eye(b), e = w.eye(a), off = w.aimAt(a, at, 6);
  if (dist2(a, b) < 9 && w.clearShot(e, at, a, b)) { w.halt(a); o.t += DT; if (o.t > 0.7 && off < 0.012 && a.swap <= 0) w.pull(a, at, 0.004); return; }
  o.t = 0; o.w += DT;
  if (o.w > 2.5 && w.rng.chance(0.1)) {
    o.w = 0; let bs = -1e9; o.p = null;
    for (let i = 0; i < 70; i++) { const n = w.rng.int(0, w.nav.x.length - 1), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(p, b); if (Math.abs(p.y - b.y) > 0.5 || d > 7 || d < 1.8 || w.nav.door[n] >= 0) continue; const s = -dist2(a, p) * 0.4 - Math.max(0, 3.4 - d) * 1.5 - (w.actors.some((q) => q !== a && q.side === "cop" && dist2(q, p) < 0.7) ? 3 : 0); if (s > bs && w.clearShot(v3(p.x, p.y + 1.64 * a.size, p.z), at, a, b)) (bs = s), (o.p = p); }
  }
  if (o.p) w.go(a, o.p, 1.5, 0.2, false); else w.halt(a);
}
function look(w: World, a: Actor, yaw: number, busy: boolean): void { w.halt(a); if (busy) return; const m = w.squad.mem.get(a.id); if (m?.watchT && w.t < m.watchT) yaw = m.watch!; a.yaw = turnTo(a.yaw, wrap(yaw + Math.sin(w.t * 0.7 + a.id * 2) * 0.22), DT * 4); a.pitch = damp(a.pitch, 0, 5, DT); }
/** 사람이 사선을 막을 때: 방 안에서 그 적이 사람에 가리지 않고 보이는 가까운 자리. */
function around(w: World, a: Actor, T: Actor): V3 | null {
  const l = w.nav.inRoom(w.roomOf(a)), was = [a.x, a.y, a.z]; let best: V3 | null = null, bs = -99;
  for (let i = 0; i < 26 && l.length; i++) { const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(a, p); if (d > 5.5 || d < 0.5 || Math.abs(p.y - a.y) > 0.4 || w.nav.door[n] >= 0 || dist2(p, T) < 2.5 || !w.sp.clear(v3(p.x, p.y + 1.55, p.z), w.chest(T)) || w.actors.some((b) => b !== a && b.hp > 0 && dist2(b, p) < 0.6)) continue; [a.x, a.y, a.z] = [p.x, p.y, p.z]; const free = !lined(w, a, T); [a.x, a.y, a.z] = was; if (free && -d > bs) (bs = -d), (best = p); }
  return best;
}
/** 옆으로 한두 걸음: 동료에게 가리지 않고 쏠 수 있는 자리. 서서 맞지 않으려는 걸음이기도 하다. */
function slip(w: World, a: Actor, T: Actor): V3 | null {
  const y = yawTo(a.x, a.z, T.x, T.z), was = [a.x, a.y, a.z]; let best: V3 | null = null, bs = -9;
  for (const q of [0.7, -0.7, 1.2, -1.2]) { const k = w.nav.near(a.x + Math.cos(y) * q, a.y, a.z - Math.sin(y) * q, 1); if (k < 0 || w.nav.door[k] >= 0) continue; const p = v3(w.nav.x[k], w.nav.y[k], w.nav.z[k]); if (Math.abs(p.y - a.y) > 0.3 || dist2(p, a) < 0.35 || !w.sp.clear(v3(p.x, p.y + 1.55, p.z), w.chest(T)) || w.actors.some((b) => b !== a && b.hp > 0 && dist2(b, p) < 0.55)) continue; [a.x, a.y, a.z] = [p.x, p.y, p.z]; const free = !lined(w, a, T); [a.x, a.y, a.z] = was; const s = (free ? 1 : -1) - Math.abs(q) * 0.3 + w.rng.next() * 0.3; if (s > bs) (bs = s), (best = p); }
  return best;
}
/** 쏠 수는 있고 몸은 가려지는 가까운 자리. */
function shelter(w: World, a: Actor, T: Actor): V3 | null {
  const l = w.nav.inRoom(w.roomOf(a)), t = w.eye(T); let best: V3 | null = null, bs = 0.4; for (let i = 0; i < 22 && l.length; i++) { const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(a, p); if (d > 2.6 || d < 0.35 || Math.abs(p.y - a.y) > 0.4 || w.nav.door[n] >= 0 || w.actors.some((b) => b !== a && b.side === "cop" && b.hp > 0 && dist2(b, p) < 0.6)) continue; if (!w.sp.clear(v3(p.x, p.y + 1.6 * a.size, p.z), t)) continue; const s = (w.sp.clear(v3(p.x, p.y + 0.55, p.z), t) ? 0 : 1.4) + (w.sp.clear(v3(p.x, p.y + 1, p.z), t) ? 0 : 0.5) - d * 0.22; if (s > bs) (bs = s), (best = p); } return best;
}
/** 장전하는 동료가 보던 쪽을 가장 가까운 한가한 팀원이 맡는다. */
export function relieve(w: World, a: Actor, target: number): void {
  const T = target >= 0 ? w.actors[target] : null, yaw = T ? yawTo(a.x, a.z, T.x, T.z) : a.yaw; if (w.actors.some((b) => b.side === "cop" && b !== a && (w.squad.mem.get(b.id)?.watchT ?? 0) > w.t && dist2(a, b) < 6)) return; let best: Actor | null = null, bd = 6; for (const b of w.actors) { if (b.side !== "cop" || b === a || b.man || b.hp <= 0 || b.reload > 0 || (w.squad.mem.get(b.id)?.target ?? -1) >= 0 || Math.abs(b.y - a.y) > 1) continue; const d = dist2(a, b); if (d < bd) (bd = d), (best = b); } if (!best) return; const m = w.squad.mem.get(best.id); if (!m) return; m.watch = yaw; m.watchT = w.t + 2.6; w.say(best, "cover");
}
/** 멈춰 선 대형: 저마다 다른 문과 모퉁이를 맡고, 맨 뒤는 지나온 쪽을 본다. */
function post(w: World, a: Actor, m: { sector?: number; secT?: number; watch?: number; watchT?: number }, i: number, n: number, plain: number): number {
  if (m.watchT && w.t < m.watchT) return m.watch!; if (w.t < (m.secT ?? 0) && m.sector !== undefined) return m.sector; m.secT = w.t + 0.9 + i * 0.13; const e = w.eye(a), l: { y: number; s: number }[] = [];
  for (const d of w.sp.doors) { if (Math.abs(d.def.y - a.y) > 1) continue; const k = dist2(a, d.def); if (k > 8 || k < 0.6) continue; const p = v3(d.def.x + (a.x - d.def.x) * 0.1, d.def.y + 1.3, d.def.z + (a.z - d.def.z) * 0.1); if (w.sp.clear(e, p)) l.push({ y: yawTo(a.x, a.z, d.def.x, d.def.z), s: (w.squad.seen.has(beyond(w, d, w.sp.side(d, a.x, a.z))) ? 2.5 : 0) + (Math.abs(d.to) > 0.3 || d.broken ? 0 : 1) + k * 0.35 }); }
  l.sort((p, q) => p.s - q.s); const taken = [w.me.yaw, ...w.actors.filter((b) => b.side === "cop" && b !== a && !b.man && b.hp > 0 && b.order?.k === "follow" && dist2(a, b) < 5).map((b) => w.squad.mem.get(b.id)?.sector ?? 99)]; const pick = l.find((q) => taken.every((t) => t > 90 || Math.abs(wrap(t - q.y)) > 0.6)); void n; m.sector = pick ? pick.y : plain; return m.sector;
}
/** 사선을 막는 우리 편, 민간인, 항복한 적. 눈에서 가슴까지를 높이까지 따져 본다 (계단에서는 위아래로 비스듬하다). 표적을 지나간 총알이 닿을 사람도 본다. */
export function lined(w: World, a: Actor, T: Actor): Actor | undefined {
  const L = Math.max(0.1, dist2(a, T)), d = fwd(yawTo(a.x, a.z, T.x, T.z)), e = w.eye(a), c = w.chest(T), wide = like(w.gunOf(a)?.id ?? "") === "r870" ? 0.035 : 0.02;
  return w.actors.find((b) => {
    if (b === a || b === T || b.hp <= 0 || (b.side === "sus" && !b.safe && b.pose === "stand")) return false; // 손을 들거나 무릎 꿇은 이도 비켜 준다
    const x = b.x - a.x, z = b.z - a.z, t = x * d.x + z * d.z, off = Math.abs(x * d.z - z * d.x); if (b.side !== "cop" && Math.hypot(x, z) < 0.5 && Math.abs(b.y - a.y) < 1) return t > -0.3; // 묶느라 붙어 있으면 총구가 그 몸을 지난다
    const h = e.y + ((c.y - e.y) * t) / L; if (h < b.y - 0.15 || h > b.y + w.eyeH(b) + (b.pose === "hands" ? 0.6 : 0.3) /* 든 손까지 */) return false;
    if (t <= 0.2) return false; if (t < L) return off < 0.36 + t * wide; return b.side !== "cop" && t < L + 4 && off < 0.3 + (t - L) * 0.04 && w.sp.clear(c, w.chest(b));
  });
}
void clamp; export { heard, struck };
