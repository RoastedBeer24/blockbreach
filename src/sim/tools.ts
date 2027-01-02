// 진입 도구: 방탄 방패가 막는 자리, 문을 여는 네 가지 방법, 정찰 로봇.
import { ignite } from "./fumes";
import { shieldy } from "./arms";
import { slip } from "./friend";
import { inDrill } from "./drill";
import { launch, reachable, stepDrone } from "./drone";
import { clamp, damp, dist2, dist3, fwd, near, v3, wrap, yawTo, type V3 } from "./math";
import { CELL_U, type Door } from "./space";
import { hearSuspect } from "./suspects";
import { DT, type Actor, type GunState, type World } from "./world";

// ---- 방패
/** 방패의 크기 (미터). 그림의 크기(art/model/entry.ts)와 같다. */
/** 방패를 세우고 앉으면 머리까지 들어가게 더 웅크린다 0..1. */
export const tuck = (a: Actor): number => (shieldy(a.gear) && a.hp > 0 ? a.guard : 0);
export const PLATE = { half: 0.255, top: 0.13, tall: 0.86, z: -0.5, x: -0.055, back: 0.36 };
export interface Rect { x0: number; x1: number; y0: number; y1: number; z: number }
/** 든 방패나 등에 멘 방패가 가리는 네모 (몸의 좌표). 총알은 그림이 있는 데서만 막힌다. */
export function plateOf(w: World, a: Actor): Rect | null {
  if (!shieldy(a.gear) || a.hp <= 0 || a.climb || a.rung !== undefined || a.seat) return null; const P = PLATE, L = a.lean * 0.34;
  if (a.guard > 0.5) { const y = w.eyeH(a) + P.top - (1 - a.guard) * 0.5; return { x0: P.x - P.half + L, x1: P.x + P.half + L, y0: Math.max(0.03, y - P.tall), y1: y, z: P.z }; }
  if (a.guard > 0.05 || a.pose !== "stand") return null; const y = 1.56 - 0.3 * a.crouch; return { x0: -P.half + L * 0.7, x1: P.half + L * 0.7, y0: y - P.tall, y1: y, z: P.back };
}
/** 몸의 좌표로 돌린 빛살이 방패에 닿는 거리. 창 위쪽의 잘린 모서리는 비어 있다. */
export function onPlate(r: Rect, X: number, Y: number, Z: number, dx: number, dy: number, dz: number): { t: number; u: number; v: number } | null {
  if (Math.abs(dz) < 1e-4) return null; const t = (r.z - Z) / dz; if (t < 0) return null; const x = X + dx * t, y = Y + dy * t; if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) return null;
  const u = x - (r.x0 + r.x1) / 2, v = y - (r.y1 - PLATE.tall); return v > 0.61 && Math.abs(u) > 0.195 ? null : { t, u, v };
}
/** 방패를 들 수 있는 때: 한 손으로 쓰는 것을 들었을 때. 두 손이 필요하면 등에 멘다. 사람은 들기로 했을 때만 든다 (raised). */
export function stepGuard(w: World, a: Actor): void {
  if (!shieldy(a.gear)) { a.guard = 0; return; }
  const one = (!a.man || !!a.raised) && (a.slot === 1 || a.slot === 2) && a.hp > 0 && a.pose === "stand" && !a.climb && a.rung === undefined && !a.seat && a.cuffer < 0 && !a.tool && !(a === w.me && (w.haul || w.hands)) && a.order?.k !== "mend";
  a.guard = near(a.guard, !one ? 0 : a.run ? 0.72 : a.reload > 0 ? 0.55 : 1, DT * (one ? 3.4 : 4.4));
}

// ---- 문을 여는 방법
export type Force = "slug" | "pry" | "pick" | "charge";
/** 팀원이 걸리는 시간 (초). 나는 main.ts의 동작 길이를 따른다. */
export const WORK: Record<Force, number> = { slug: 0.9, pry: 3.4, pick: 6, charge: 2.4 };
export const NEEDS = { slug: "slugs", pry: "halligan", pick: "picks", charge: "charge" } as const;
/** 자물쇠의 자리: 경첩의 반대쪽. */
export function lockAt(d: Door, side = 0, off = 0, k = 0.72): V3 { const x = d.def.x * 2 - d.hx, z = d.def.z * 2 - d.hz; return d.def.axis === "x" ? v3(d.def.x + (x - d.def.x) * k, d.def.y + 1.02, d.def.z + side * off) : v3(d.def.x - side * off, d.def.y + 1.02, d.def.z + (z - d.def.z) * k); }
/** 자물쇠를 다루려고 서는 자리. */
export function workAt(d: Door, side: number, how: Force): V3 { const p = lockAt(d, side, how === "slug" ? 0.8 : 0.62); return v3(p.x, d.def.y, p.z); }
const mid = (d: Door) => v3(d.def.x, d.def.y + 1, d.def.z);
/** 총열 밑의 산탄총 (있으면). */
export const mkOf = (a: Actor): GunState | null => { const u = a.guns[0]?.under; return u?.id === "masterkey" ? u : null; };
/** 문을 연다. 된 일이 있으면 참. */
export function force(w: World, d: Door, by: Actor, how: Exclude<Force, "charge">): boolean {
  const mk = how === "slug" && !(by.gear === "slugs" && by.gearN > 0) ? mkOf(by) : null; if (mk && mk.load > 0) { mk.load--; mk.chamber = mk.load > 0; } else if (mk) return false;
  if (w.link) { w.link("force", [d.i, how]); return how !== "pick" || d.locked; }
  const p = mid(d), side = w.sp.side(d, by.x, by.z), L = lockAt(d); if (d.broken) return false;
  if (how === "pick") { d.tried = true; if (!d.locked) return false; d.locked = false; w.ev.push({ t: "door", door: d.i, how: "picked", p: L }); w.noise(L, 1.5, by); return true; }
  if (how === "slug") {
    if (!mk) { if (by.gearN <= 0) return false; by.gearN--; } by.lastShot = w.t; w.ev.push({ t: "door", door: d.i, how: "slug", p: L, id: by.id }); w.noise(p, 34, by);
    if (d.def.model !== "door_steel") { const c = w.sp.cell(d, d.w - 0.1, 1.02), gone = c >= 0 && d.cells[c] > 0 ? [c] : []; for (const g of gone) d.cells[g] = 0; d.holed = d.holed || !!gone.length; w.ev.push({ t: "hole", door: d.i, u: d.w - 0.1, v: 1.02, r: 0.009, gone }); } d.lock = 0; w.burst(d, side, p, by); return true;
  }
  // 지렛대: 소리가 작고, 문은 밀려 열린다. 뒤에 선 사람이 휘청이지 않는다
  d.locked = d.wedged = false; d.lock = 0; d.tried = true; d.to = side; d.speed = 3.2; w.ev.push({ t: "door", door: d.i, how: "pry", p: L }); w.noise(p, 7, by); void CELL_U; return true;
}
export interface Charge { door: number; side: number; by: number }
export function plant(w: World, d: Door, by: Actor): boolean { if (w.link) { w.link("plant", [d.i]); return by.gearN > 0 && !d.broken; } if (by.gear !== "charge" || by.gearN <= 0 || d.broken || Math.abs(d.to) > 0.3 || Math.abs(d.open) > 0.3 || w.charges.some((c) => c.door === d.i)) return false; by.gearN--; w.charges.push({ door: d.i, side: w.sp.side(d, by.x, by.z), by: by.id }); w.ev.push({ t: "door", door: d.i, how: "wedge", p: mid(d) }); w.noise(mid(d), 2, by); return true; }
/** 폭약을 붙인 쪽 정면의 위험한 자리인가. */
const front = (w: World, c: Charge, p: V3, wide = 0.8) => { const d = w.sp.doors[c.door].def; return Math.abs(p.y - d.y) < 1.4 && dist2(p, d) < 3 && Math.abs(d.axis === "x" ? p.x - d.x : p.z - d.z) < wide && w.sp.side(w.sp.doors[c.door], p.x, p.z) === c.side; };
export function risk(w: World, c: Charge): Actor[] { return w.actors.filter((a) => a.side === "cop" && a.hp > 0 && front(w, c, a)); }
/** 터뜨리기 전에 물러설 자리들: 문에서 가깝되 정면은 아닌 곳. */
export function standoff(w: World, c: Charge, n: number): V3[] {
  const d = w.sp.doors[c.door], l: { p: V3; s: number }[] = [], o: V3[] = [], N = w.nav; for (let i = 0; i < N.x.length; i++) { const p = v3(N.x[i], N.y[i], N.z[i]), D = dist2(p, d.def); if (D > 6 || D < 1.1 || Math.abs(p.y - d.def.y) > 0.5 || N.door[i] >= 0 || w.sp.side(d, p.x, p.z) !== c.side || front(w, c, p, 1.05)) continue; const off = Math.abs(d.def.axis === "x" ? p.z - d.def.z : p.x - d.def.x); if (off < 0.45) continue; l.push({ p, s: D }); }
  l.sort((a, b) => a.s - b.s); for (const q of l) { if (o.length >= n) break; if (o.some((r) => dist2(r, q.p) < 0.55)) continue; const path = N.path(w.actors[c.by], q.p, (i) => (Math.abs(w.sp.doors[i].to) > 0.5 || w.sp.doors[i].broken ? 0 : -1)); if (path && path.length < 40) o.push(q.p); } return o;
}
/** 폭약을 터뜨린다: 문짝은 날아가고, 너머 가까이 있던 사람은 크게 휘청인다. 붙인 쪽도 문 정면은 위험하다. */
export function blow(w: World, c: Charge): void {
  if (w.link) { w.link("detonate", [c.door]); return; }
  const d = w.sp.doors[c.door], by = w.actors[c.by], ax = d.def.axis === "x", ajar = !d.broken && Math.abs(d.open) > 0.3, e = w.sp.leaf(d), p = ajar ? v3((d.hx + e.x) / 2, d.def.y + 1, (d.hz + e.z) / 2) : mid(d); w.charges = w.charges.filter((q) => q !== c); w.ev.push({ t: "blast", p, side: c.side, ax, door: d.i, ajar }); if (w.fumes) for (const n of [-0.7, 0.7]) ignite(w, ax ? v3(p.x, p.y, p.z + n) : v3(p.x + n, p.y, p.z), by); if (d.broken) return;
  d.locked = d.wedged = false; d.hp = 0; d.tried = true; d.to = c.side * 0.02; d.broken = d.fallen = true; d.fallTo = c.side; w.ev.push({ t: "door", door: d.i, how: "burst", p }); w.noise(p, 45, by); gust(w, d, c.side, p, ajar, by);
}
/** 터진 바람: 가까운 사람마다. 본부에서는 저마다 제 몸만 셈한다. */
export function gust(w: World, d: Door, from: number, p: V3, ajar: boolean, by: Actor | undefined): void {
  const c = { side: from }, ax = d.def.axis === "x"; for (const a of w.actors) {
    if (!w.mission && (a !== w.me || !inDrill(w, a))) continue; if (a.hp <= 0 || Math.abs(a.y - d.def.y) > 1.4) continue; const D = dist2(a, p); if (D > 5.5) continue; const far = !ajar && w.sp.side(d, a.x, a.z) !== c.side, lat = ajar ? 0 : Math.abs(ax ? a.x - d.def.x : a.z - d.def.z), n = ajar ? 0 : (far ? -1 : 1) * c.side * 0.3, o = ax ? v3(p.x, p.y + 0.3, p.z + n) : v3(p.x - n, p.y + 0.3, p.z); if (!w.sp.clear(o, w.chest(a))) continue;
    const s = far ? clamp((6 - D) / 4, 0.2, 1) : lat < 0.62 ? clamp((2.8 - D) / 1.8) : 0; if (s <= 0) { a.blind = Math.max(a.blind, 0.25); continue; }
    const held = a.guard > 0.5 && w.inFov(a, d.def.x, d.def.z, 0.7) ? 0.35 : 1, hurt = (far ? clamp((1.9 - D) / 1.2) * 55 : s * 40) * held; a.blind = Math.max(a.blind, 1.6 * s * held);
    if (hurt > 1 && !(a.man && w.god)) { a.hp = Math.max(6, a.hp - hurt); a.hit = 1; const l = D || 1, u = v3((a.x - p.x) / l, 0, (a.z - p.z) / l); w.ev.push({ t: "body", id: a.id, p: w.chest(a), d: u, armor: true, zone: "chest", front: true, dmg: 0 }); if (a.man) w.ev.push({ t: "hurt", dir: wrap(Math.atan2(u.x, u.z) - a.yaw), dmg: hurt, armor: false, only: a.id }); if (a.side !== "sus" && by) slip(w, by, a, "문 폭약", true); }
    if (a.side !== "cop") { w.stun(a, 6 * s); a.brain && (a.brain.press += 0.5 * s); } else if (!far) w.stun(a, 1.2 * s);
  }
}

/** 폭약을 붙인 문이 다른 까닭으로 부서지면 떨어진 것을 도로 챙긴다. */
export function shedCharges(w: World): void { for (const c of w.charges) if (w.sp.doors[c.door].broken) { const a = w.actors[c.by]; w.charges = w.charges.filter((q) => q !== c); if (a?.gear === "charge") a.gearN++; if (a?.man) w.ev.push({ t: "ui", k: "note", text: "문이 부서져 폭약이 떨어졌다. 다시 챙겼다", only: a.id }); } }

// ---- 정찰 로봇
export interface Bot { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; /** 날아가며 구른 정도 */ spin: number; fly: boolean; /** 두 바퀴가 구른 정도 */ l: number; r: number; v: number; hum: number; eye: number; heard: number; /** 나는 드론 (drone.ts) */ air?: boolean; /** 맞아 떨어졌다 */ out?: boolean }
const R = 0.1, H = 0.14;
export function throwBot(w: World, a: Actor, dir: V3, speed: number): void { if (w.link) { w.link("robot", [dir, speed]); return; } if (a.gear === "drone") return void launch(w, a); if (a.gearN <= 0 || w.bot) return; a.gearN--; const e = w.eye(a); w.bot = { x: e.x + Math.cos(a.yaw) * 0.14, y: e.y - 0.1, z: e.z - Math.sin(a.yaw) * 0.14, vx: dir.x * speed, vy: dir.y * speed + 1.1, vz: dir.z * speed, yaw: a.yaw, spin: 0, fly: true, l: 0, r: 0, v: 0, hum: 0, eye: 0, heard: -9 }; w.ev.push({ t: "throw", id: a.id }); }
/** 떨어질 때까지는 구르고, 멈추면 바로 서서 조종을 따른다. turn은 왼쪽이 +, go는 앞이 +. */
export function stepBot(w: World, turn: number, go: number): void {
  const b = w.bot; if (!b) return; if (b.air) return stepDrone(w, b);
  if (b.fly) {
    b.vy -= 9.81 * DT; b.spin += Math.hypot(b.vx, b.vy, b.vz) * DT * 6; let left = DT;
    for (let n = 0; n < 3 && left > 1e-5; n++) {
      const v = Math.hypot(b.vx, b.vy, b.vz); if (v < 0.02) break; const h = w.sp.ray(b, v3(b.vx / v, b.vy / v, b.vz / v), v * left + 0.07, true); if (!h || h.t > v * left + 0.06) { b.x += b.vx * left; b.y += b.vy * left; b.z += b.vz * left; break; }
      const q = Math.max(0, h.t - 0.065); b.x += (b.vx / v) * q; b.y += (b.vy / v) * q; b.z += (b.vz / v) * q; left -= q / v; if (h.glass !== undefined && v > 4) { w.hitGlass(h.glass, v3(b.x, b.y, b.z), v3(b.vx / v, b.vy / v, b.vz / v), 9, null); b.vx *= 0.7; b.vz *= 0.7; continue; }
      const k = b.vx * h.n.x + b.vy * h.n.y + b.vz * h.n.z; if (k >= 0) break; for (const c of ["x", "y", "z"] as const) b[`v${c}`] = (b[`v${c}`] - h.n[c] * k * 1.35) * 0.68; if (-k > 0.8) { w.ev.push({ t: "bounce", p: v3(b.x, b.y, b.z), v: -k }); w.noise(b, 5, null); }
    }
    if (b.y < -0.6) { let k = 0, bd = 1e9; for (let i = 0; i < w.nav.x.length; i++) { const D = Math.hypot(w.nav.x[i] - b.x, w.nav.z[i] - b.z) + Math.abs(w.nav.y[i]) * 3; if (D < bd) (bd = D), (k = i); } Object.assign(b, { x: w.nav.x[k], y: w.nav.y[k], z: w.nav.z[k], vx: 0, vy: 0, vz: 0, fly: false }); return; } // 지도 끝을 넘어가면 가장 가까운 땅에 선다
    const g = w.sp.ground(b.x, b.y - 0.3, b.z, 0.06); if (g > -5 && b.y - g < 0.13 && Math.hypot(b.vx, b.vy, b.vz) < 0.7) { b.fly = false; b.y = g; b.vx = b.vy = b.vz = 0; if (!w.sp.fits(b.x, b.y + 0.04, b.z, R, H)) { const i = w.nav.near(b.x, b.y, b.z, 2); if (i >= 0) { b.x = w.nav.x[i]; b.z = w.nav.z[i]; b.y = w.nav.y[i]; } } }
    return;
  }
  b.yaw = wrap(b.yaw + turn * 2.2 * DT); b.v = damp(b.v, go * 0.8, 7, DT); const f = fwd(b.yaw), x = b.x, z = b.z, s = b.v * DT; for (const [nx, nz] of [[b.x + f.x * s, b.z], [b.x, b.z + f.z * s]]) { if (w.sp.fits(b.x === nx ? b.x : nx, b.y + 0.04, b.z === nz ? b.z : nz, R, H)) { b.x = nx; b.z = nz; } }
  const real = (b.x - x) * f.x + (b.z - z) * f.z; b.l += (real - turn * 2.2 * DT * 0.08) / 0.057; b.r += (real + turn * 2.2 * DT * 0.08) / 0.057;
  const g = w.sp.ground(b.x, b.y, b.z, 0.08); if (g < b.y - 0.01) { b.vy -= 9.81 * DT; b.y = Math.max(g, b.y + b.vy * DT); if (b.y === g) { w.ev.push({ t: "bounce", p: v3(b.x, b.y, b.z), v: 2 }); w.noise(b, 4, null); b.vy = 0; } } else { b.y = g; b.vy = 0; }
  const live = Math.abs(go) + Math.abs(turn) > 0.1; if (live && (b.hum += DT) > 0.3) { b.hum = 0; w.ev.push({ t: "hum", p: v3(b.x, b.y, b.z) }); if (w.rng.chance(0.5)) w.noise(b, 2.2, null); }
  // 가까이서 본 용의자는 그쪽을 경계한다
  if ((b.eye += DT) > 0.3) { b.eye = 0; if (w.t - b.heard > 4) for (const a of w.actors) if (a.brain && w.able(a) && dist3(a, b) < 5 && w.inFov(a, b.x, b.z, 0.9) && w.sp.clear(w.eye(a), v3(b.x, b.y + 0.1, b.z))) { b.heard = w.t; hearSuspect(w, a, v3(b.x, b.y + 1, b.z), 9, null); } }
}
/** 로봇을 주울 수 있는 자리에 있는가. */
export function botNear(w: World): boolean { const b = w.bot, m = w.me; if (!b || b.fly || b.out || m.hp <= 0) return false; if (b.air) return reachable(w, b); return dist2(m, b) < 1.5 && Math.abs(m.y - b.y) < 0.8 && Math.abs(wrap(yawTo(m.x, m.z, b.x, b.z) - m.yaw)) < 0.7 && m.pitch < -0.25 && !w.sp.walled(w.eye(m), v3(b.x, b.y + 0.12, b.z)); }
export function takeBot(w: World): void { if (w.link) { w.link("takeBot", []); w.bot = null; return; } if (!w.bot) return; w.bot = null; w.me.gearN++; }
/** 쐐기를 박거나 뺀다. 문 밑에 괴는 것이라 박은 쪽에서만 뺄 수 있다. */
export function setWedge(w: World, d: Door, by: Actor, on: boolean, but?: number): boolean {
  const side = w.sp.side(d, by.x, by.z); if (on ? d.wedged || d.broken || Math.abs(d.to) > 0.01 || Math.abs(d.open) > 0.1 : !d.wedged || d.wedge !== side) return false;
  w.link?.("wedge", [d.i, on]); d.wedged = on; d.wedge = on ? side : 0; w.ev.push({ t: "door", door: d.i, how: "wedge", p: mid(d), id: by.id, ...(but === undefined ? {} : { but }) }); w.noise(mid(d), 2, by); return true;
}
