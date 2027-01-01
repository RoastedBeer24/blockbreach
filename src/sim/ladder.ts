// 접이식 사다리: 2층 창 밑의 바깥에 세우고, 올라가 창으로 들어간다. 사다리에서는 두 손이 묶여 쏘지 못한다.
import { clamp, damp, dist2, near, turnTo, v3, wrap, yawTo, type V3 } from "./math";
import type { Leap, Space } from "./space";
import type { Nav } from "./nav";
import { DT, type Actor, type World } from "./world";

/** 사다리를 세울 수 있는 자리: 바깥에서 닿는 2층의 창마다 하나. */
export interface Perch { i: number; pane: number; /** 다리를 놓는 바닥 */ x: number; z: number; g: number; /** 벽 쪽 (단위) */ dx: number; dz: number; /** 창틀 바로 밑, 사다리 끝이 기대는 자리 */ tx: number; tz: number; ty: number; /** 안쪽 바닥의 높이 */ y: number; /** 꼭대기에서 안으로, 안에서 꼭대기로 */ inn: Leap; out: Leap }
/** 다리와 벽 사이, 몸과 사다리 사이, 세우고 접는 시간(초), 꼭대기에 섰을 때 발이 바닥보다 낮은 정도 */
const FOOT = 0.95, BODY = 0.34, LOW = 0.2, GAP = 1.5;
export const RAISE = 2.6, FOLD = 1.6, RUNG = 0.3;
export const facing = (p: Perch): number => Math.atan2(-p.dx, -p.dz);
/** 발의 높이가 h(바닥에서)일 때 몸이 벽에서 떨어진 거리. 사다리가 기운 만큼 오를수록 벽에 다가간다. */
const gapAt = (p: Perch, h: number): number => Math.max(0.03, FOOT * (1 - (h + 1) / (p.ty - p.g))) + BODY;
export const spotAt = (p: Perch, y: number): { x: number; z: number } => { const d = gapAt(p, y - p.g); return { x: p.tx - p.dx * d, z: p.tz - p.dz * d }; };
export const topOf = (p: Perch): number => p.y - LOW;
export function perchesOf(sp: Space): Perch[] {
  const out: Perch[] = []; sp.glass.forEach(({ b }, pane) => {
    if (b.y0 < 2.9 || b.y0 > 4.6) return; const ax = b.x1 - b.x0 > b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    for (const s of [1, -1]) { // s: 벽을 보는 쪽
      const dx = ax ? 0 : s, dz = ax ? s : 0, inside = sp.ground(cx + dx * 0.75, b.y0 - 0.3, cz + dz * 0.75, 0.15); if (inside < 2.4 || b.y0 - inside > 1.42 || inside > Math.max(...(sp.map.def.floors ?? [0, 3]).filter((f) => f < b.y0)) + 0.3) continue; // 창 밑에 침대나 책상이 있으면 내려설 데가 없다
      // 벽의 바깥 면: 유리에서 밖으로 나가며 창턱 밑이 비는 데
      let w = 0; while (w < 0.5 && !sp.fits(cx - dx * (w + 0.06), b.y0 - 0.5, cz - dz * (w + 0.06), 0.04, 0.3)) w += 0.02; if (w >= 0.5) continue; const tx = cx - dx * w, tz = cz - dz * w, x = tx - dx * FOOT, z = tz - dz * FOOT;
      const g = sp.ground(x, 0.3, z, 0.12); if (g < -0.3 || g > 0.35) continue; const p: Perch = { i: out.length, pane, x, z, g, dx, dz, tx, tz, ty: b.y0 - 0.02, y: inside, inn: null as unknown as Leap, out: null as unknown as Leap };
      // 오르는 길이 비어 있고, 꼭대기에서 창을 넘을 수 있어야 한다
      let ok = true; for (let y = g; y < inside - LOW; y += 0.2) { const q = spotAt(p, y); if (!sp.fits(q.x, y + 0.1, q.z, 0.2, 1.6)) { ok = false; break; } } if (!ok) continue;
      // 사다리가 지나는 자리에도, 문짝이 도는 자리에도 걸리는 것이 없어야 한다
      for (let Y = 0.12; Y < p.ty - g - 0.25; Y += 0.15) for (const u of [-0.2, 0, 0.2]) { const k = Y / (p.ty - g); if (!sp.fits(x + (tx - x) * k - dz * u, g + Y, z + (tz - z) * k + dx * u, 0.03, 0.1)) ok = false; }
      for (const d of sp.doors) if (Math.abs(d.def.y - g) < 1) for (let q = -1; q <= 1; q += 0.1) for (const f of [0.35, 0.7, 1]) { const l = sp.leaf(d, q); if (under(p, d.hx + (l.x - d.hx) * f, d.hz + (l.z - d.hz) * f, 0.06)) ok = false; } if (!ok) continue;
      const top = spotAt(p, inside - LOW), l = sp.leap({ x: top.x, y: inside, z: top.z }, facing(p)); if (!l || l === "high" || !l.over || Math.abs(l.y1 - inside) > 0.3) continue;
      p.inn = { ...l, x: top.x, z: top.z, pane }; p.out = { x: l.x1, z: l.z1, x1: top.x, z1: top.z, y1: inside - LOW, top: l.top, over: true, pane, rung: p.i }; out.push(p);
    }
  }); return out;
}
/** 사다리와 벽 사이, 사람이 지나가지 못하는 자리인가. pad는 몸의 반지름. */
export function under(p: Perch, x: number, z: number, pad: number): boolean { const out = (p.tx - x) * p.dx + (p.tz - z) * p.dz, lat = Math.abs((x - p.tx) * -p.dz + (z - p.tz) * p.dx); return out > -0.3 && out < FOOT + pad && lat < 0.24 + pad; }
/** 서 있는 사람은 사다리를 지나가지 못한다: 가까운 옆이나 앞으로 밀려난다. */
export function keepOff(w: World, l: Actor[]): void {
  for (const i of w.ladders) { const p = w.perches[i]; for (const a of l) { if (a.hp <= 0 || a.rung !== undefined || a.climb || a.rope || a.seat || Math.abs(a.y - p.g) > 1.2) continue; const pad = 0.18; if (!under(p, a.x, a.z, pad)) continue;
    const out = (p.tx - a.x) * p.dx + (p.tz - a.z) * p.dz, lat = (a.x - p.tx) * -p.dz + (a.z - p.tz) * p.dx, side = 0.24 + pad - Math.abs(lat), front = FOOT + pad - out, s = lat < 0 ? -1 : 1, [mx, mz] = front < side ? [-p.dx * front, -p.dz * front] : [-p.dz * s * side, p.dx * s * side], m = Math.hypot(mx, mz) || 1, k = Math.min(m, 0.06) / m; w.sp.walk(a, mx * k, mz * k, 0.17, 1.6, 0); } }
}
/** 길에 사다리를 넣고 뺀다. */
export function linkNav(nav: Nav, p: Perch, on: boolean): void { nav.span(p.i, on, v3(p.x - p.dx * 0.3, p.g, p.z - p.dz * 0.3), v3(p.inn.x1, p.inn.y1, p.inn.z1), p.pane, p.inn, p.out, (x, y, z) => Math.abs(y - p.g) < 1 && under(p, x, z, 0.17)); }
const hasOne = (a: Actor): boolean => a.gear === "ladder" && a.gearN > 0;
export const onIt = (w: World, i: number, but?: Actor): boolean => w.actors.some((a) => a !== but && a.hp > 0 && (a.rung === i || a.climb?.to.rung === i));
/** 이 창 앞에 레펠 줄이 걸려 있다. */
const roped = (w: World, p: Perch): boolean => w.actors.some((a) => a.hp > 0 && a.rope?.a.holes.some((h) => h.pane === p.pane));
/** 꼭대기에 발을 얹을 자리가 있는가. 올라오는 사람이 있으면 기다린다. */
export const topFree = (w: World, i: number, me: Actor): boolean => !w.actors.some((b) => b !== me && b.hp > 0 && ((b.rung === i && (b.y > topOf(w.perches[i]) - GAP || b.rungGo === 1)) || b.climb?.to.rung === i));
/** 손이 닿는 사다리 자리. 세워진 것, 아니면 (사다리가 있으면) 세울 데. */
export function perchNear(w: World): number {
  const m = w.me; if (!w.mission || m.rung !== undefined || m.rope || m.climb || m.air || m.seat) return -1; let best = -1, bd = 1.5;
  for (const p of w.perches) { const up = w.ladders.includes(p.i); if (!up && !hasOne(m)) continue; if (Math.abs(m.y - p.g) > 0.6) continue; const d = Math.min(dist2(m, p), Math.hypot(m.x - p.tx + p.dx * 0.5, m.z - p.tz + p.dz * 0.5)); if (d < bd && Math.cos(wrap(m.yaw - facing(p))) > 0.5) (bd = d), (best = p.i); }
  return best;
}
/** 안에서 내려갈 수 있는 사다리. */
export function downNear(w: World, yaw: number): number { const m = w.me; if (m.rope || m.rung !== undefined || m.climb) return -1; return w.ladders.find((i) => { const p = w.perches[i]; return Math.abs(m.y - p.y) < 0.4 && Math.hypot(m.x - p.out.x, m.z - p.out.z) < 0.95 && Math.cos(wrap(yaw - facing(p) - Math.PI)) > 0.6; }) ?? -1; }
export function raise(w: World, a: Actor, i: number): boolean {
  if (w.link) { w.link("ladder", [i, true]); return true; } const p = w.perches[i]; if (!p || !hasOne(a) || w.ladders.includes(i) || roped(w, p) || dist2(a, p) > 3 || Math.abs(a.y - p.g) > 1) return false;
  a.gearN--; w.ladders.push(i); linkNav(w.nav, p, true); w.ev.push({ t: "ladder", k: "up", p: v3(p.tx, p.ty - 1, p.tz) }); w.noise(v3(p.tx, p.ty, p.tz), 6, a); return true;
}
export function fold(w: World, a: Actor, i: number): boolean {
  if (w.link) { w.link("ladder", [i, false]); return true; } const p = w.perches[i]; if (!p || a.gear !== "ladder" || a.gearN > 0 || !w.ladders.includes(i) || onIt(w, i) || dist2(a, p) > 3) return false;
  a.gearN++; w.ladders = w.ladders.filter((q) => q !== i); linkNav(w.nav, p, false); w.ev.push({ t: "ladder", k: "down", p: v3(p.x, p.g + 1, p.z) }); w.noise(a, 4, a); return true;
}
/** 발을 얹는다. go는 팀원이 가는 쪽 (1 위로, -1 아래로). */
export function mount(w: World, a: Actor, i: number, go: 1 | -1 = 1): boolean {
  if (!w.ladders.includes(i) || a.climb || a.rope || a.rung !== undefined || a.y > topOf(w.perches[i]) + 0.1 || (a.y < w.perches[i].g + 1 && w.actors.some((b) => b !== a && b.hp > 0 && ((b.rung === i && b.rungGo === -1) || b.climb?.to.rung === i))) || (go > 0 && w.actors.some((b) => b !== a && b.hp > 0 && b.rung === i && Math.abs(b.y - a.y) < GAP))) return false; // 내려오는 사람이 있으면 밑에서 기다린다. 창을 넘어 나온 사람은 허공에 둘 수 없으니 늘 얹는다
  a.rung = i; a.rungGo = go; a.vx = a.vz = a.vy = 0; a.air = false; a.reload = 0; a.ads = a.pt = a.lean = 0; a.run = false; if (a === w.me) w.letGo(); w.ev.push({ t: "ladder", k: "step", p: v3(a.x, a.y, a.z), id: a.id }); return true;
}
function off(w: World, a: Actor): void { a.rung = a.rungGo = undefined; a.nav.path = []; a.nav.t = -9; a.nav.jam = 0; a.vx = a.vz = a.vy = 0; if (a === w.me) { w.trail.length = 0; w.trail.push(v3(a.x, a.y, a.z)); } }
/** 사다리 위의 한 틱. v: 오르는 쪽이 1. enter: 꼭대기에서 창으로 들어간다. */
export function stepRung(w: World, a: Actor, v: number, fast: boolean, enter: boolean): void {
  const p = w.perches[a.rung!]; if (!p || !w.ladders.includes(p.i)) { off(w, a); return; } const top = topOf(p), y = a.y; a.swap = Math.max(a.swap, 0.62); a.vx = a.vz = a.vy = 0; a.air = a.run = a.aiming = false; a.crouch = near(a.crouch, 0, DT * 4);
  const stop = w.actors.some((b) => b !== a && b.hp > 0 && b.rung === p.i && (b.y - a.y) * v > 0 && Math.abs(b.y - a.y) < GAP); // 앞사람의 발을 밟지 않는다
  const sp = v * (fast ? 1.55 : 1.05) * (v < 0 ? 1.25 : 1) * (1 - a.legs * 0.35) * (1 - a.arms * 0.25) * (a.stun > 0 ? 0.35 : 1); a.y = clamp(a.y + (stop ? 0 : sp) * DT, p.g, top); const q = spotAt(p, a.y); a.x = damp(a.x, q.x, 9, DT); a.z = damp(a.z, q.z, 9, DT);
  if (Math.floor((a.y - p.g) / RUNG) !== Math.floor((y - p.g) / RUNG)) { w.ev.push({ t: "ladder", k: "step", p: v3(a.x, a.y, a.z), id: a.id }); w.noise(a, fast ? 7 : 3, a); }
  if (enter && a.y > top - 0.35 && dist2(a, q) < 0.15 && (clearIn(w, a, p) || (a.nav.jam = (a.nav.jam ?? 0) + DT) > 1.2)) { a.nav.jam = 0; a.rung = a.rungGo = undefined; w.climb(a, { ...p.inn, y1: p.y }); return; }
  if (v < 0 && a.y <= p.g + 0.01) { a.y = p.g; off(w, a); }
}
/** 창 안의 내려설 자리가 비었는가. 오래 비지 않으면 비집고 들어간다 (서로 밀려난다). */
const clearIn = (w: World, a: Actor, p: Perch): boolean => !w.actors.some((b) => b !== a && b.hp > 0 && Math.abs(b.y - p.y) < 1 && dist2(b, { x: p.inn.x1, z: p.inn.z1 }) < 0.35);
/** 사다리 위의 팀원. */
export function rungMate(w: World, a: Actor): void { const p = w.perches[a.rung!], go = a.rungGo ?? -1; if (p) { a.yaw = turnTo(a.yaw, facing(p), DT * 5); a.pitch = damp(a.pitch, go > 0 ? 0.35 : -0.4, 4, DT); } a.nav.stuck = 0; const y = a.y; stepRung(w, a, a.zap ? 0 : go, false, go > 0);
  // 마주쳐 오도 가도 못하면 비켜 준다: 밑의 사람이 도로 내려간다
  if (a.rung !== undefined && !a.zap && Math.abs(a.y - y) < 1e-4 && go > 0 && w.actors.some((b) => b !== a && b.hp > 0 && b.rung === a.rung && b.y > a.y && b.y - a.y < GAP && b.rungGo !== 1)) { a.nav.wait = (a.nav.wait ?? 0) + DT; if (a.nav.wait > 0.8) { a.nav.wait = 0; a.rungGo = -1; } } else a.nav.wait = 0; }
/** 길에서 만난 사다리에 오르거나, 창을 넘어 내려선다. 자리가 나기를 기다리면 거짓. */
export function takeHop(w: World, a: Actor, i: number, up: boolean): boolean {
  const p = w.perches[i]; if (up) return mount(w, a, i, 1);
  if (!topFree(w, i, a) || w.actors.some((b) => b !== a && b.hp > 0 && b.rung === i && b.rungGo !== -1)) return false; a.yaw = yawTo(a.x, a.z, p.tx, p.tz); w.climb(a, p.out); return true;
}
/** 내가 사다리에서 볼 때의 안내. */
export const rungHint = (w: World): "" | "top" | "mid" => { const a = w.me; return a.rung === undefined ? "" : a.y > topOf(w.perches[a.rung]) - 0.35 ? "top" : "mid"; };
/** 사다리를 디디고 쥔 자리 (세계). side는 오른쪽 1, 왼쪽 -1. 손과 발이 엇갈려 한 단씩 건너뛴다. */
export function holdAt(p: Perch, y: number, side: 1 | -1): { foot: V3; hand: V3 } {
  const H = p.ty - p.g, h = y - p.g, two = RUNG * 2, step = (o: number): number => { const k = (h + o) / two, b = Math.floor(k), u = clamp((k - b - 0.05) / 0.45); return (b + u * u * (3 - 2 * u)) * two - o; };
  const at = (Y: number, w: number, out: number): V3 => { const k = clamp(Y / H), x = p.x + (p.tx - p.x) * k, z = p.z + (p.tz - p.z) * k; return v3(x - p.dz * side * w - p.dx * out, p.g + Y, z + p.dx * side * w - p.dz * out); };
  const f = step(side > 0 ? 0 : RUNG), g = step(side > 0 ? RUNG : 0) + RUNG * 5, hand = at(Math.min(g, H - 0.02), 0.15, 0.02); if (g > H - 0.02) { hand.y = p.ty + 0.05; hand.x += p.dx * 0.05; hand.z += p.dz * 0.05; } // 꼭대기에서는 창턱을 짚는다
  return { foot: at(Math.max(0, f), 0.11, 0.07), hand };
}
