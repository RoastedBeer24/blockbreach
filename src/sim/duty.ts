// 팀원에게 맡기는 일(문틈 확인, 쐐기, 수색, 섬광탄 던지기, 함정 풀기)과, 문의 함정, 가구에 숨은 사람.
import type { Line } from "./talk";
import { readClue } from "./clues";
import { proofsLeft, takeProof } from "./deal";
import { unseat } from "./habits";
import { damp, dist2, dist3, fwd, turnTo, v3, yawTo, type V3 } from "./math";
import type { Door } from "./space";
import { beyond, type Order } from "./squad";
import { setWedge } from "./tools";
import { DT, type Actor, type World } from "./world";

export type Task = "peek" | "wedge" | "search" | "bang" | "smoke" | "disarm";
export interface Chore { k: "chore"; what: Task; door: number; room: number; p: V3 | null; back: Order; t: number; work: number; spots?: V3[] }
// ---- 함정
export interface Trap { k: "alarm" | "flash"; /** 안쪽 */ side: number; known: boolean; ring: number }
const TRAP = { alarm: "경보기", flash: "섬광 덫" };
/** 문을 넓게 열면 터진다. 살짝 여는 것과 문 밑의 카메라로는 터지지 않고, 줄이 보인다. */
export function stepTraps(w: World): void {
  for (const d of w.sp.doors) {
    const t = d.trap; if (!t) continue; const p = v3(d.def.x, d.def.y + 1, d.def.z);
    if (t.ring > 0) { const was = Math.floor(t.ring / 0.45); t.ring -= DT; if (Math.floor(t.ring / 0.45) !== was) { w.ev.push({ t: "alarm", p }); w.noise(p, 34, null); } if (t.ring <= 0) d.trap = undefined; continue; }
    if (!t.known && w.cops().some((c) => (Math.abs(d.open) > 0.08 || w.sp.side(d, c.x, c.z) === t.side) && dist2(c, d.def) < 1.8 && Math.abs(c.y - d.def.y) < 1 && w.inFov(c, d.def.x, d.def.z, 0.7))) spot(w, d);
    if (Math.abs(d.open) < 0.34 && !d.broken) continue;
    if (t.k === "alarm") { t.ring = 7; t.known = true; w.ev.push({ t: "ui", k: "note", text: "경보기가 울린다! 모두 깨어난다" }); }
    else { const n = -t.side * 0.55, ax = d.def.axis === "x"; w.bangs.push({ x: d.def.x + (ax ? 0 : -n), y: d.def.y + 1.1, z: d.def.z + (ax ? n : 0), vx: 0, vy: 0, vz: 0, fuse: 0.04, by: w.actors.findIndex((a) => a.side === "sus"), spin: 0, kind: "bang" }); d.trap = undefined; w.ev.push({ t: "ui", k: "note", text: "섬광 덫이 터졌다!" }); }
  }
}
export function spot(w: World, d: Door, quiet = false): void { if (w.link) { w.link("spot", [d.i]); return; } if (!d.trap || d.trap.known) return; d.trap.known = true; if (!quiet) w.ev.push({ t: "ui", k: "note", text: `문에 ${TRAP[d.trap.k]}가 걸려 있다. F를 길게 눌러 풀 수 있다` }); }
export function disarm(w: World, d: Door): boolean { if (w.link) { w.link("disarm", [d.i]); return !!d.trap; } if (!d.trap || d.trap.ring > 0) return false; d.trap = undefined; w.ev.push({ t: "door", door: d.i, how: "picked", p: v3(d.def.x, d.def.y + 1, d.def.z) }, { t: "ui", k: "order", text: "함정을 풀었다" }); return true; }
/** 일당의 방문에 함정을 건다. 어려울수록 많다. */
export function layTraps(w: World, doors: Door[], odds: number): void { for (const d of doors) if (w.rng.chance(odds)) d.trap = { k: w.rng.chance(0.6) ? "alarm" : "flash", side: d.inner || 1, known: false, ring: 0 }; }
/** 문 너머에서 카메라로 본 것. */
export function scan(w: World, d: Door, side: number): { sus: number; civ: number; armed: number } {
  if (d.trap && Math.abs(side) === 1) spot(w, d); const r = beyond(w, d, side), ax = d.def.axis === "x", n = -side * 0.25, e = v3(d.def.x + (ax ? 0 : -n), d.def.y + 0.13, d.def.z + (ax ? n : 0)), o = { sus: 0, civ: 0, armed: 0 };
  for (const b of w.actors) if (b.side !== "cop" && b.hp > 0 && !b.safe && !b.nest && Math.abs(b.y - d.def.y) < 1 && (w.roomOf(b) === r || dist2(b, e) < 7) && (w.sp.clear(e, w.chest(b)) || w.sp.clear(e, v3(b.x, b.y + 0.4, b.z)))) { if (b.side === "civ" || b.guise) o.civ++; else o.sus++; if (w.gunOf(b)) o.armed++; }
  return o;
}
// ---- 가구에 숨기
export interface Nest { prop: number; k: "closet" | "bed"; t: number; x: number; z: number }
const NESTS: Record<string, Nest["k"]> = { wardrobe: "closet", locker: "closet", bed_double: "bed", bed_single: "bed" };
/** 그 자리에서 가까운, 아직 아무도 없는 숨을 가구와 그 앞의 설 자리. */
export function nestNear(w: World, p: V3, far: number): { prop: number; k: Nest["k"]; at: V3 } | null {
  let best: { prop: number; k: Nest["k"]; at: V3 } | null = null, bd = far; w.map.def.props.forEach((q, i) => { const k = NESTS[q.m]; if (!k || Math.abs((q.y ?? 0) - p.y) > 0.6) return; const d = dist2(q, p); if (d >= bd || w.sp.room(q.x, (q.y ?? 0), q.z) < 0 && k === "bed") return; const f = fwd([Math.PI, -Math.PI / 2, 0, Math.PI / 2][q.turn ?? 0]), n = w.nav.near(q.x + f.x * (k === "bed" ? 0 : 0.7), p.y, q.z + f.z * (k === "bed" ? 0 : 0.7), k === "bed" ? 9 : 3); if (n < 0 || w.sp.room(w.nav.x[n], w.nav.y[n], w.nav.z[n]) !== w.sp.room(p.x, p.y, p.z)) return; bd = d; best = { prop: i, k, at: v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]) }; }); return best;
}
export function crawl(w: World, a: Actor, n: { prop: number; k: Nest["k"] }): void { const q = w.map.def.props[n.prop]; unseat(a); a.nest = { prop: n.prop, k: n.k, t: 0, x: a.x, z: a.z }; a.x = a.px = q.x; a.z = a.pz = q.z; a.vx = a.vz = 0; a.crouch = 1; a.aiming = false; w.ev.push({ t: "door", door: -1, how: "peek", p: v3(q.x, a.y + 0.6, q.z) }); }
/** 숨은 데서 나온다. 들켜서 나오면 대개 손을 들고, 기회를 보아 나오면 쏜다. */
export function emerge(w: World, a: Actor, found: boolean): void {
  const n = a.nest; if (!n) return; a.nest = undefined; a.x = a.px = n.x; a.z = a.pz = n.z; a.crouch = 0.5; const b = a.brain; if (!b) { a.pose = "cower"; return; } b.t = 14; b.goal = null; const me = w.cops().sort((p, q) => dist2(p, a) - dist2(q, a))[0];
  if (found && !w.crush && w.rng.chance(0.72 - b.nerve * 0.45)) { w.yieldTo(a); b.fakeT = w.rng.range(4, 8); return; } b.mode = "fight"; b.seen = false; b.notice = 1; b.react = found ? w.rng.range(0.25, 0.5) : 0.12; b.shotAt = -9; if (me) { b.last = v3(me.x, me.y, me.z); b.lastT = w.t; a.yaw = yawTo(a.x, a.z, me.x, me.z); } w.say(a, "ambush", true);
}
export function stepNest(w: World, a: Actor): void {
  const n = a.nest!; n.t += DT; a.vx = a.vz = 0; const l = w.cops().filter((c) => dist2(c, a) < 4 && Math.abs(c.y - a.y) < 1); if (w.rng.chance(DT * 0.05) && l.length) w.ev.push({ t: "breath", id: a.id, p: w.eye(a) });
  if (a.stun > 0 || a.gas > 0.35 || a.hit > 0.5) return emerge(w, a, true); const b = a.brain; if (!b || !w.gunOf(a)) return; b.wait = l.length && l.every((c) => !w.inFov(c, a.x, a.z, 1.1)) ? b.wait + DT : 0; if (n.t > 3 && b.wait > 0.7 && b.nerve > 0.35) { b.wait = 0; emerge(w, a, false); } else if (n.t > 90 && !l.length) { emerge(w, a, false); b.mode = "alert"; }
}
/** 숨을 만한 가구를 뒤져 본다. */
export const rummage = (w: World, prop: number): boolean => { if (w.link) { w.link("rummage", [prop]); return true; } const a = w.actors.find((q) => q.nest?.prop === prop && q.hp > 0); if (a) emerge(w, a, true); w.searched.add(prop); return !!a; };
/** 눈앞의 뒤질 가구. 한 번 뒤진 것은 누가 또 숨기 전에는 권하지 않는다. */
export function hollowNear(w: World): number { const m = w.me, f = fwd(m.yaw); let best = -1, bd = 1.75; w.map.def.props.forEach((q, i) => { if (!NESTS[q.m] || w.searched.has(i) || Math.abs((q.y ?? 0) - m.y) > 0.6) return; const d = dist2(q, m), h = d || 1; if (d < bd && ((q.x - m.x) * f.x + (q.z - m.z) * f.z) / h > 0.8 && !w.sp.walled(w.eye(m), v3(q.x, (q.y ?? 0) + 0.5, q.z), undefined, 0.3)) (bd = d), (best = i); }); return best; }
// ---- 팀원의 일
const at = (d: Door, side: number, off: number, lat = 0): V3 => (d.def.axis === "x" ? v3(d.def.x + lat, d.def.y, d.def.z + side * off) : v3(d.def.x - side * off, d.def.y, d.def.z + lat));
export function stepChore(w: World, a: Actor, o: Chore, busy: boolean): void {
  const done = (say?: string, k?: Line) => { if (say && k) tell(w, a, say, k); a.order = o.back; a.tool = ""; }, d = o.door >= 0 ? w.sp.doors[o.door] : null; o.t += DT; if (o.t > 45 || (a.nav.fail && o.t > 4)) { a.nav.fail = false; w.say(a, "cant", true); return done(); } if (busy) return;
  if (d && o.what !== "search" && o.what !== "bang" && o.what !== "smoke") {
    const side = w.sp.side(d, a.x, a.z), p = at(d, side, 0.62, o.what === "peek" ? 0.1 : 0.22); if (o.work <= 0 && !w.go(a, p, 2.9, 0.3)) return; w.halt(a); a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, d.def.x, d.def.z), DT * 7); a.crouch = damp(a.crouch, 1, 6, DT); a.pitch = damp(a.pitch, -0.5, 5, DT); a.aiming = false; o.work += DT;
    if (o.what === "peek") { if (o.work < 2.6) return; const s = scan(w, d, side), n = w.roomName(beyond(w, d, side), d.def.y); return done(...((d.trap?.known ? [`${n}: 문에 함정이 있다. 열지 마.`, "peekTrap"] : s.armed ? [`${n}: 무장한 놈 ${s.armed}명${s.civ ? `, 민간인 ${s.civ}명` : ""}.`, "peekArmed"] : s.sus ? [`${n}: 수상한 놈 ${s.sus}명. 무기는 안 보인다.`, "peekSus"] : s.civ ? [`${n}: 민간인으로 보이는 사람 ${s.civ}명.`, "peekCiv"] : [`${n}: 보이는 데는 비었다. 구석은 모른다.`, "peekNone"]) as [string, Line])); }
    if (o.what === "wedge") { if (Math.abs(d.to) > 0.05 && !d.broken && o.work < 0.1) w.openDoor(d, a, "close"); if (o.work < 1.5) return; if (d.broken || Math.abs(d.open) > 0.1) return done("이 문은 못 막는다.", "noWedge"); setWedge(w, d, a, true); return done("문 막았다.", "wedged"); }
    if (o.work < 3.2) return; const off = disarm(w, d); return done(off ? "함정 풀었다." : "풀 것이 없다.", off ? "defused" : "noTrap");
  }
  if (o.what === "bang" || o.what === "smoke") { const kind = o.what, p = o.p!, e = w.eye(a), L = dist2(a, p); a.crouch = damp(a.crouch, 0, 5, DT); if (w.left[kind] <= 0) return done("던질 게 없다.", "noBang"); if (L > 9 || !w.sp.clear(e, v3(p.x, p.y + 0.5, p.z))) { if (w.go(a, p, 3, 1.5)) o.work = 9; else return; } w.halt(a); a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, p.x, p.z), DT * 8); if ((o.work += DT) < 0.55) return; w.left[kind]--; const v = Math.min(9, 2.4 + L * 0.95), q = Math.max(0.3, L); w.say(a, kind, true); w.toss(a, v3((p.x - a.x) / q, 0.12 - Math.max(0, L - 5) * 0.004, (p.z - a.z) / q), v, kind); return done(); }
  // 수색: 방을 돌며 숨을 데를 뒤지고 증거를 챙긴다
  if (!o.spots) { const R = w.map.def.rooms[o.room]; o.spots = []; w.map.def.props.forEach((q, i) => { if (!NESTS[q.m] || w.searched.has(i) || !R || Math.abs((q.y ?? 0) - a.y) > 0.6 || w.sp.room(q.x, a.y, q.z) !== o.room && !R.rects.some((r) => q.x > r[0] && q.x < r[2] && q.z > r[1] && q.z < r[3])) return; const n = nestAt(w, i, a.y); if (n) o.spots!.push({ ...n, prop: i } as V3); }); for (const p of w.deal?.proofs ?? []) if (p.state === "there" && p.room === o.room) { const n = w.nav.near(p.x, a.y, p.z, 9); if (n >= 0) o.spots.push(v3(w.nav.x[n], w.nav.y[n], w.nav.z[n])); } for (const c of w.clues) if (!c.read && c.room === o.room) { const n = w.nav.near(c.x, a.y, c.z, 7); if (n >= 0) o.spots.push(v3(w.nav.x[n], w.nav.y[n], w.nav.z[n])); } const l = w.nav.inRoom(o.room).filter((n) => Math.abs(w.nav.y[n] - a.y) < 0.6); for (let i = 1; i < 4 && l.length; i++) { const n = l[Math.floor((l.length * i) / 4)]; o.spots.push(v3(w.nav.x[n], w.nav.y[n], w.nav.z[n])); } }
  const s = o.spots[0] as (V3 & { prop?: number }) | undefined; a.crouch = damp(a.crouch, 0, 5, DT); if (!s) { const left = proofsLeft(w); return done(o.p ? `${w.roomName(o.room)} 수색 끝. 찾은 것이 있다.${left ? "" : " 증거는 다 모았다."}` : `${w.roomName(o.room)} 수색 끝. 더 없다.`, o.p ? "foundIt" : "foundNo"); }
  if (o.work <= 0 && !w.go(a, s, 2.4, 0.4) && !a.nav.fail) return; a.nav.fail = false; w.halt(a); o.work += DT; if (s.prop !== undefined) { const q = w.map.def.props[s.prop]; a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, q.x, q.z), DT * 7); } if (o.work < (s.prop !== undefined ? 1.1 : 0.7)) return; o.work = 0; o.spots.shift(); o.t = 0;
  const eye = w.eye(a); if (s.prop !== undefined && dist2(a, s) < 1.3 && rummage(w, s.prop)) o.p = s; w.clues.forEach((c, i) => { if (!c.read && c.room === o.room && dist3(a, c) < 2.3 && !w.sp.walled(eye, v3(c.x, c.y + 0.15, c.z))) { readClue(w, i); o.p = s; } }); w.deal?.proofs.forEach((p, i) => { if (p.state === "there" && dist3(a, p) < 2.3 && !w.sp.walled(eye, v3(p.x, p.y + 0.25, p.z))) { takeProof(w, i); o.p = s; } });
}
function nestAt(w: World, i: number, y: number): V3 | null { const q = w.map.def.props[i], f = fwd([Math.PI, -Math.PI / 2, 0, Math.PI / 2][q.turn ?? 0]), n = w.nav.near(q.x + f.x * 0.75, y, q.z + f.z * 0.75, 8); return n < 0 ? null : v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]); }
function tell(w: World, a: Actor, text: string, k: Line): void { a.talkT = w.t; w.ev.push({ t: "say", id: a.id, text, loud: true, c: `${k}.0` }); }
