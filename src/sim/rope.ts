// 레펠: 옥상의 고리에 줄을 걸고, 벽을 디디며 내려가, 창을 차고 들어간다. 줄에 매달린 동안에는 한 손이 묶여 권총만 쓴다.
import { clamp, damp, dist2, dist3, lerp, near, turnTo, v3, wrap, yawTo, type V3 } from "./math";
import type { Door, Space } from "./space";
import { enter, type Breach } from "./squad";
import { DT, type Actor, type World } from "./world";

/** 줄이 지나는 창. */
export interface Hole { pane: number; /** 그 층의 바닥 */ y: number; cx: number }
export interface Anchor { i: number; x: number; z: number; /** 바깥벽의 자리와 밖을 보는 쪽 */ wall: number; out: 1 | -1; top: number; holes: Hole[] }
export interface Rope { a: Anchor; s: "over" | "hang" | "in" | "back"; t: number; /** 줄에서 옆으로 벌린 정도 */ lat: number; x0: number; y0: number; z0: number; to?: Hole; vy: number; slot: number; /** 벽을 디딘 걸음 */ walk: number; /** 옆으로 흔들리는 빠르기 */ vl: number; /** 줄이 늘었다 돌아오는 정도와 빠르기 */ sag: number; vs: number; /** 벽을 차고 떠 있는 정도와 빠르기 */ off: number; vo: number; /** 창으로 뛰려고 모은 힘 0..1, 없으면 -1 */ pow: number; /** 난간을 넘기 시작할 때 벽을 보는 쪽에서 틀어져 있던 각과, 걸터앉아 도는 쪽 */ yaw0: number; turn: 1 | -1 }
/** 팀원의 레펠: 창 옆에 매달려 기다리다가 신호에 함께 들어간다. */
export interface Drop { a: Anchor; to: Hole; ids: number[]; how: "in" | "bang"; hold: boolean; stage: "go" | "ready" | "act" | "bang" | "done"; t: number }

export const HANG = 0.6, LAT = 1.02, EDGE = 1.55;
/** 난간을 넘는 시간, 도로 올라오는 시간, 창으로 뛰어드는 시간. */
export const OVER = 2.7, BACK = 2.4, leapLen = (pow: number): number => 1.3 - Math.max(0, pow) * 0.16;
const PAR = 0.9;
/** 줄에 매달린 사람이 보는 쪽 (벽 쪽). */
export const inward = (A: Anchor): number => (A.out > 0 ? 0 : Math.PI);
const seg = (k: number, a: number, b: number): number => { const q = clamp((k - a) / (b - a)); return q * q * (3 - 2 * q); };
/** 난간을 넘는 몸. d는 벽의 바깥 면에서 밖으로, h는 옥상 바닥에서의 높이, yaw는 벽을 보는 쪽에서 틀어진 각.
 *  다가가서 난간에 걸터앉고, 바깥 다리와 안쪽 다리를 차례로 넘긴 뒤, 줄에 몸을 맡기며 뒤로 기댄다. */
export function overAt(r: Rope, q: number): { d: number; h: number; x: number; yaw: number } {
  const d0 = (r.z0 - r.a.wall) * r.a.out, d = lerp(lerp(lerp(lerp(d0, -0.5, seg(q, 0, 0.2)), -0.13, seg(q, 0.18, 0.4)), 0.28, seg(q, 0.52, 0.76)), HANG, seg(q, 0.74, 1));
  const h = 0.15 * seg(q, 0.18, 0.4) - 0.42 * seg(q, 0.56, 0.78) - 0.45 * seg(q, 0.76, 1);
  return { d, h, x: lerp(r.x0, r.a.x + r.lat, seg(q, 0, 0.42)), yaw: lerp(lerp(r.yaw0, r.turn * Math.PI * 0.5, seg(q, 0, 0.34)), 0, seg(q, 0.52, 0.8)) };
}
/** 난간을 얼마나 넘었는가 0..1. */
export const overQ = (r: Rope): number => (r.s === "over" ? clamp(r.t / OVER) : r.s === "back" ? 1 - clamp(r.t / BACK) : 1);
/** 넘는 동안의 두 발목. lead는 먼저 넘기는 바깥쪽 발. d와 h는 위와 같고, on은 디딘 자리 대신 이 자리를 따르는 정도. */
export function overFoot(q: number, lead: boolean, body: { d: number; h: number }): { d: number; h: number; ahead: number } {
  const a = lead ? 0.2 : 0.47, up = seg(q, a, a + 0.11), cross = seg(q, a + 0.07, a + 0.2), down = seg(q, a + 0.15, a + 0.3), stand = lead ? body.d + 0.13 : Math.min(body.d - 0.13, -0.4), plant = seg(q, 0.76, 0.94);
  return { d: lerp(lerp(stand, 0.17, cross), 0.08, plant), h: lerp(lerp(lerp(0.09 + Math.max(0, body.h) * 1.2, PAR + 0.17, up), PAR - 0.42, down), body.h + 0.5, plant), ahead: 0.24 * up * (1 - down) };
}
/** 줄을 쥔 왼손 (세계). 난간에서는 허리 앞, 매달려서는 가슴 앞의 줄을 쥔다. */
export function gripAt(r: Rope, x: number, y: number, z: number): V3 {
  const A = r.a, o = A.out, up = r.s === "hang" ? r.vs * 0.02 : r.s === "in" ? 0.04 - clamp(r.t / 0.3) * 0.4 : 0, hx = x - o * 0.15 - r.vl * 0.04, hy = y + 1.38 + up, hz = z - o * (0.36 + Math.max(0, r.pow) * 0.06); if (r.s === "hang" || r.s === "in") return v3(hx, hy, hz);
  const q = overQ(r), yaw = inward(A) + overAt(r, q).yaw, k = seg(q, 0.8, 1), side = -0.1; return v3(lerp(x - Math.sin(yaw) * 0.34 + Math.cos(yaw) * side, hx, k), lerp(y + 1.06, hy, k), lerp(z - Math.cos(yaw) * 0.34 - Math.sin(yaw) * side, hz, k));
}
/** 난간을 짚은 오른손 (세계)과 짚은 정도. */
export function railAt(r: Rope, x: number, z: number): { p: V3; k: number } { const q = overQ(r), A = r.a, yaw = inward(A) + overAt(r, q).yaw; return { p: v3(x - Math.sin(yaw) * 0.3, A.top + PAR + 0.05, A.wall - A.out * 0.1), k: seg(q, 0.1, 0.2) * (1 - seg(q, 0.62, 0.74)) }; }
/** 창으로 뛰어드는 몸: 무릎을 굽혔다가 벽을 차고 물러나, 발부터 창을 깨고 들어가 내려선다. */
export function leapAt(r: Rope, k: number): { d: number; x: number; y: number } {
  const P = Math.max(0, r.pow), H = r.to!, d0 = (r.z0 - r.a.wall) * r.a.out, late = clamp((Math.abs(r.y0 - H.y - 0.24) - 0.6) * 0.22, 0, 0.1), back = (0.5 + P * 0.5) * seg(k, 0.1, 0.42), q = seg(k, 0.4 + late, 0.84), dip = -0.12 * seg(k, 0, 0.1) * (1 - seg(k, 0.1, 0.2));
  return { d: lerp(d0 + dip + back, -(0.95 + P * 0.45), q), x: lerp(r.x0, H.cx, seg(k, 0.1, 0.52)), y: lerp(lerp(r.y0, H.y + 0.26, seg(k, 0.12, 0.54 + late)), H.y, seg(k, 0.8, 0.98)) };
}
export function anchorsOf(sp: Space): Anchor[] {
  const D = sp.map.def, F = D.floors ?? []; if (F.length < 3) return []; const M = D.mass[0].b, top = F[F.length - 1];
  return D.props.filter((p) => p.m === "anchor").map((p, i) => {
    const out = p.z > (M.z0 + M.z1) / 2 ? 1 : -1, wall = out > 0 ? M.z1 : M.z0;
    const holes = sp.glass.map((g, pane) => ({ pane, b: g.b })).filter(({ b }) => Math.abs((b.x0 + b.x1) / 2 - p.x) < 0.35 && Math.abs(b.z0 - wall) < 0.4 && b.y0 > 3).map(({ pane, b }) => ({ pane, cx: (b.x0 + b.x1) / 2, y: F.filter((f) => f < b.y0).pop()! })).sort((a, b) => b.y - a.y);
    return { i, x: p.x, z: p.z, wall, out: out as 1 | -1, top, holes };
  });
}
/** 고리에 손이 닿는가. */
export function anchorNear(w: World): number { const m = w.me; if (m.rope || m.air) return -1; return w.anchors.findIndex((a) => Math.abs(m.y - a.top) < 0.6 && dist2(m, a) < 1.5 && !taken(w, a, m) && !laddered(w, a)); }
/** 줄이 내려갈 길에 사다리가 서 있다. */
const laddered = (w: World, a: Anchor): boolean => w.ladders.some((i) => a.holes.some((h) => h.pane === w.perches[i].pane));
/** 그 줄에 두 명이 이미 매달려 있다. */
const taken = (w: World, a: Anchor, me: Actor): boolean => w.actors.filter((q) => q !== me && q.hp > 0 && q.rope?.a === a).length > 1;
/** 비어 있는 옆자리. 다른 사람이 매달린 쪽을 피한다. */
const sideOfRope = (w: World, a: Anchor, me: Actor): number => { const o = w.actors.find((q) => q !== me && q.hp > 0 && q.rope?.a === a); return o ? (o.rope!.lat > 0 ? -1 : 1) : me.x < a.x ? -1 : 1; };
export function hook(w: World, a: Actor, A: Anchor, lat = sideOfRope(w, A, a)): void {
  const off = wrap(a.yaw - inward(A)); a.rope = { yaw0: off, turn: Math.abs(off) > 0.2 ? (off > 0 ? 1 : -1) : lat > 0 ? 1 : -1, a: A, s: "over", t: 0, lat: lat * 0.99, x0: a.x, y0: a.y, z0: a.z, vy: 0, slot: a.slot, walk: 0, vl: 0, sag: 0, vs: 0, off: 0, vo: 0, pow: -1 }; a.vx = a.vz = a.vy = 0; a.reload = 0; a.crouch = 0; a.run = false; a.nav.path = []; if (a.slot !== 1 && a.guns[1]) { a.slot = 1; a.swap = 0.8; }
  w.ev.push({ t: "rope", id: a.id, k: "hook", p: v3(A.x, A.top + 0.6, A.z) }); w.noise(a, 4, a);
}
/** 지금 차고 들어갈 수 있는 창. */
export function holeOf(a: Actor): Hole | null { const r = a.rope; if (!r || r.s !== "hang") return null; return r.a.holes.find((h) => a.y > h.y - 0.75 && a.y < h.y + 1.1) ?? null; }
/** v: 내려가는 쪽이 1, h: 바깥에서 벽을 볼 때 오른쪽이 1. */
export function stepRope(w: World, a: Actor, i: { v: number; h: number; fast: boolean; jump: boolean; /** 누르고 있다 (놓으면 뛴다) */ hold?: boolean }): void {
  const r = a.rope!, A = r.a; r.t += DT; a.vx = a.vz = a.vy = 0; a.air = false; a.run = false; a.crouch = near(a.crouch, 0, DT * 4);
  const hangZ = A.wall + A.out * HANG, startY = A.top - 0.72;
  if (r.s === "over" || r.s === "back") { // 난간을 넘어 줄에 몸을 싣는다
    a.swap = Math.max(a.swap, 0.62); const k = clamp(r.t / (r.s === "over" ? OVER : BACK)), o = overAt(r, overQ(r)); a.x = o.x; a.y = A.top + o.h; a.z = A.wall + A.out * o.d;
    if (k >= 1) { if (r.s === "back") { a.rope = undefined; a.y = A.top; w.ev.push({ t: "land", id: a.id, p: v3(a.x, a.y, a.z), v: 1 }); restore(a, r); } else { r.s = "hang"; r.t = 0; a.y = startY; a.z = hangZ; r.vs = -0.9; } } return;
  }
  if (r.s === "in") { // 벽을 차고 물러났다가 창으로 뛰어든다
    const P = Math.max(0, r.pow), L = leapLen(P), k = clamp(r.t / L), H = r.to!, o = leapAt(r, k); a.x = o.x; a.y = o.y; a.z = A.wall + A.out * o.d; a.crouch = near(a.crouch, 1, DT * 5);
    if (k > 0.42 && o.d < 0.74 && !w.sp.glass[H.pane].broken) { const b = w.sp.glass[H.pane].b; w.hitGlass(H.pane, v3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), v3(0, 0, -A.out), 9, a); } // 뻗은 발이 먼저 닿는다
    if (k >= 1) { a.rope = undefined; a.y = H.y; a.vz = -A.out * (1.6 + P * 1.2); w.ev.push({ t: "land", id: a.id, p: v3(a.x, a.y, a.z), v: 1.6 }); w.noise(a, 9, a); restore(a, r); crash(w, a, H, P); if (a === w.me) { w.trail.length = 0; w.trail.push(v3(a.x, a.y, a.z)); } } return;
  }
  // 몸에는 무게가 있다: 늦게 미끄러지기 시작하고, 손을 조이면 줄이 출렁이며 선다. 빠르게 내려갈 때는 벽을 차고 뛴다
  const sp = i.fast ? 3.1 : 1.45, H = holeOf(a), brake = Math.abs(i.v) < 0.1, go = i.v * sp * (i.v < 0 ? 0.42 : 1); if (r.pow >= 0) i = { ...i, v: 0, h: 0 };
  const vy0 = r.vy; r.vy = damp(r.vy, r.pow >= 0 ? 0 : -go, brake ? 9 : 4.2, DT); if (brake && vy0 < -0.5 && r.vy > vy0) r.vs += (r.vy - vy0) * 0.55; const y = a.y; a.y = Math.min(startY, a.y + r.vy * DT); if (a.y >= startY) r.vy = Math.min(0, r.vy);
  r.vs += (-r.sag * 90 - r.vs * 7) * DT; r.sag = clamp(r.sag + r.vs * DT, -0.12, 0.12);
  // 옆으로: 발로 벽을 밀어 걷고, 놓으면 가운데로 조금 되돌아온다
  const rope = Math.max(1, A.top + 0.9 - a.y), grip = Math.abs(i.h) > 0.1; r.vl = damp(r.vl, i.h * A.out * 1.2, grip ? 5 : 3.2, DT) - (r.off > 0.12 ? (r.lat / rope) * 9.8 * DT : 0); r.lat += r.vl * DT; if (Math.abs(r.lat) > LAT) { r.lat = Math.sign(r.lat) * LAT; r.vl *= -0.25; }
  a.x = A.x + r.lat; const mv = Math.abs(a.y - y) + Math.abs(r.vl) * DT * 0.8, st = Math.floor(r.walk / 0.62), hop = i.fast && r.vy < -1.4;
  if (hop && r.off <= 0.02) { r.vo = 2.3; r.off = 0.021; w.ev.push({ t: "rope", id: a.id, k: "step", p: v3(a.x, a.y, a.z) }); w.noise(a, 6, a); } if (r.off > 0 || r.vo > 0) { r.vo -= 7.5 * DT; r.off = Math.max(0, r.off + r.vo * DT); if (r.off <= 0) r.vo = 0; } else r.walk += mv;
  const squat = r.pow > 0 ? -0.1 * r.pow : 0; a.z = hangZ + A.out * (Math.min(0.75, r.off) + Math.abs(Math.sin((r.walk / 0.62) * Math.PI)) * 0.07 + squat);
  if (Math.floor(r.walk / 0.62) !== st) { w.ev.push({ t: "rope", id: a.id, k: "step", p: v3(a.x, a.y, a.z) }); w.noise(a, 2, a); }
  const g = w.sp.ground(a.x, a.y, a.z, 0.15); if (g > -5 && a.y <= g + 0.02) { const v = -r.vy; a.y = g; a.rope = undefined; restore(a, r); w.ev.push({ t: "land", id: a.id, p: v3(a.x, a.y, a.z), v: 0.5 + v * 0.4 }, { t: "rope", id: a.id, k: "hook", p: v3(a.x, a.y + 1, a.z) }); if (a === w.me) { w.trail.length = 0; w.trail.push(v3(a.x, a.y, a.z)); } return; }
  const leap = (pow: number) => { if (!H) return; r.pow = pow; r.s = "in"; r.t = 0; r.to = H; r.x0 = a.x; r.y0 = a.y; r.z0 = a.z; w.ev.push({ t: "rope", id: a.id, k: "kick", p: v3(a.x, a.y, a.z) }); };
  if (i.hold !== undefined) { // 나: 누르는 동안 무릎을 굽혀 힘을 모으고, 놓으면 찬다
    if (i.hold && r.pow < 0 && (H || a.y > startY - 0.35) && i.jump) { if (H) r.pow = 0; else { r.s = "back"; r.t = 0; r.x0 = A.x + r.lat; r.y0 = A.top; r.z0 = A.wall - A.out * 0.75; r.yaw0 = r.turn * Math.PI * 0.5; } }
    else if (i.hold && r.pow >= 0) r.pow = Math.min(1, r.pow + DT / 0.75); else if (!i.hold && r.pow >= 0) leap(r.pow);
  } else if (i.jump) leap(0.5);
}
/** 팀원은 줄을 놓으면 주무기로 돌아간다. 나는 들던 권총을 그대로 든다. */
function restore(a: Actor, r: Rope): void { if (a.order && a.guns[r.slot]) { a.slot = r.slot; a.swap = 0.55; } }
/** 창으로 뛰어든 순간: 창가의 사람은 휘청이고, 방 안의 적은 놀란다. */
function crash(w: World, a: Actor, H: Hole, P: number): void {
  for (const b of w.actors) if (b !== a && b.side !== "cop" && b.hp > 0 && Math.abs(b.y - H.y) < 1) { const d = dist2(a, b); if (d < 1.4 + P * 0.5) w.stun(b, 1.1 + P * 1.4); if (b.brain && d < 6 && w.roomOf(b) === w.roomOf(a)) { b.brain.react = Math.max(b.brain.react, 0.3 + P * 0.35); b.brain.err = 0.1; b.brain.press += 0.15; } }
}
// ---- 팀원
/** 고른 팀원에게 이 고리로 그 층의 창 옆까지 내려가 기다리게 한다. */
export function sendDrop(w: World, l: Actor[], A: Anchor, to: Hole, how: Drop["how"]): boolean {
  if (!A || !to || laddered(w, A)) return false;
  const who = l.filter((a) => a.hp > 0 && !a.rope).sort((p, q) => dist3(p, v3(A.x, A.top, A.z)) - dist3(q, v3(A.x, A.top, A.z))).slice(0, 2 - w.actors.filter((q) => q.hp > 0 && q.rope?.a === A).length); if (!who.length) return false;
  const g: Drop = { a: A, to, ids: who.map((a) => a.id), how, hold: true, stage: "go", t: 0 }; w.drops.push(g); who.forEach((a, i) => { a.order = { k: "rope", g, lat: i ? -1 : 1 }; }); if (who.length === 1 && w.me.rope?.a === A) (who[0].order as { lat: number }).lat = w.me.rope.lat > 0 ? -1 : 1; return true;
}
/** 고리까지 걸어가 줄을 건다. */
export function walkDrop(w: World, a: Actor, o: { g: Drop; lat: number }, busy: boolean): void { const A = o.g.a, p = v3(A.x + o.lat * 0.75, A.top, A.wall - A.out * 0.95); if (w.go(a, p, 3.1, 0.3, !busy) && !busy) hook(w, a, A, o.lat); else if (a.nav.fail && o.g.t > 4) { w.say(a, "cant", true); o.g.ids = o.g.ids.filter((i) => i !== a.id); a.order = { k: "follow" }; } }
/** 줄에 매달린 팀원의 한 틱. */
export function hangMate(w: World, a: Actor): void {
  const r = a.rope!, o = a.order?.k === "rope" ? a.order : null, g = o?.g; if (!g) return stepRope(w, a, { v: 1, h: 0, fast: false, jump: false }); // 명령이 사라졌으면 땅까지 내려간다
  const want = g.to.y + 0.18, off = a.y - want, down = off > 0.05 ? 1 : off < -0.05 ? -1 : 0, wait = g.stage === "ready" || g.stage === "go", lat = o.lat - r.lat, foe = r.s === "hang" ? w.actors.find((b) => b.side === "sus" && b.hp > 0 && !b.safe && b.pose === "stand" && w.t - b.threat < 0.6 && b.grab < 0 && dist3(a, b) < 12 && w.sees(a, b, 3.2, 12)) : undefined; a.aiming = !!foe || g.stage !== "go";
  if (foe) { if (w.aimAt(a, w.chest(foe), 8) < 0.1 && a.swap <= 0) w.pull(a, w.chest(foe), 0.03); } else { a.yaw = turnTo(a.yaw, wait && r.s === "hang" && !down ? yawTo(a.x, a.z, g.to.cx, r.a.wall - r.a.out * 0.4) : r.a.out > 0 ? 0 : Math.PI, DT * 4); a.pitch = damp(a.pitch, wait && !down ? 0 : -0.35, 4, DT); }
  const turn = g.ids.indexOf(a.id), go = g.stage === "act" && g.t > turn * 0.5;
  if (r.s === "over" || r.s === "back") { a.yaw = wrap(inward(r.a) + overAt(r, overQ(r)).yaw); a.pitch = damp(a.pitch, -0.45, 4, DT); a.aiming = false; }
  stepRope(w, a, { v: down, h: Math.abs(lat) > 0.06 ? Math.sign(lat) * r.a.out : 0, fast: off > 1.5, jump: go && !!holeOf(a) && r.s === "hang" });
}
export function stepDrops(w: World): void {
  for (const g of w.drops) {
    g.t += DT; const l = g.ids.map((i) => w.actors[i]).filter((a) => a.hp > 0 && a.order?.k === "rope" && a.order.g === g), next = (s: Drop["stage"]) => { g.stage = s; g.t = 0; }; if (!l.length) { next("done"); continue; }
    if (g.stage === "go") { if (l.every((a) => a.rope?.s === "hang" && Math.abs(a.y - g.to.y - 0.18) < 0.12)) { next("ready"); w.say(l[0], "hang", true); } }
    else if (g.stage === "ready") { if (!g.hold) { if (g.how === "bang" && w.left.bang > 0) { w.say(l[0], "bang", true); const A = g.a, b = w.sp.glass[g.to.pane].b, c = v3(g.to.cx, g.to.y + 1.45, A.wall - A.out * 0.35); if (!w.sp.glass[g.to.pane].broken) w.hitGlass(g.to.pane, v3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), v3(0, 0, -A.out), 9, l[0]); w.left.bang--; w.bangs.push({ ...c, vx: 0, vy: 0.4, vz: -A.out * 2.6, fuse: 1.15, by: l[0].id, spin: 0, kind: "bang" }); w.ev.push({ t: "throw", id: l[0].id }); next("bang"); } else next("act"); } }
    else if (g.stage === "bang") { if (g.t > 1.3) next("act"); }
    else if (g.stage === "act" && l.every((a) => !a.rope)) { // 모두 들어왔다: 문으로 들어온 것처럼 방을 훑는다
      const D = { i: -1, def: { x: g.to.cx, z: g.a.wall, y: g.to.y, axis: "x", model: "door_wood" }, open: 1, to: 1, broken: true, locked: false } as unknown as Door, B: Breach = { door: D, side: g.a.out, ids: l.map((a) => a.id), how: "open", hold: false, stage: "enter", t: 0, room: w.sp.room(g.to.cx, g.to.y, g.a.wall - g.a.out * 1.1), tries: 0 };
      w.squad.groups.push(B); enter(w, B, l, (s) => { B.stage = s; B.t = 0; }); next("done");
    }
  }
  w.drops = w.drops.filter((g) => g.stage !== "done");
}
/** 내가 줄에서 볼 때의 안내. */
export function ropeHint(a: Actor): string { const r = a.rope; if (!r) return ""; if (r.s !== "hang") return ""; const H = holeOf(a); return H ? "in" : a.y > r.a.top - 1.05 ? "top" : "mid"; }
