// 막히는 것들: 벽과 소품의 상자, 여닫는 문. 빛살과 걸음이 모두 여기에 묻는다.
import type { Built } from "../maps";
import { carveDoor, DOOR_H, DOOR_W, type Solid } from "../maps/solid";
import type { DoorDef, Stuff } from "../maps/types";
import { DOORS } from "./arms";
import { box, clamp, rayBox, type Box, type V3 } from "./math";

export const SWING = 1.75;
export interface Door { /** 걸린 함정 (duty.ts) */ trap?: { k: "alarm" | "flash"; side: number; known: boolean; ring: number }; /** 안쪽: 손으로 잠금을 풀 수 있는 쪽 (1, -1). 0이면 없다 */ inner: number; /** 여닫힌 쪽과 마지막으로 바뀐 때. 길 찾기가 본다 */ was?: number; turn?: number; /** 이때까지는 AI가 열지 않는다 */ rest?: number; i: number; def: DoorDef; hx: number; hz: number; base: number; w: number; h: number; /** -1..1, 0이 닫힘 */ open: number; to: number; speed: number; locked: boolean; broken: boolean; wedged: boolean; /** 쐐기를 박은 쪽 (1, -1). 그쪽에서만 뺄 수 있다. 0이면 모른다 */ wedge: number; hp: number; area: Box; tried: boolean; /** 판을 나눈 칸마다 남은 힘. 0이면 뚫렸다 */ cells: Float32Array; lock: number; /** 구멍이 나서 너머가 보인다 */ holed?: boolean; /** 경첩 셋의 남은 힘 */ hinge: number[]; /** 떨어질 때 넘어가는 쪽 */ fallTo: number; /** 경첩에서 떨어져 쓰러졌다 */ fallen: boolean }
export const CELL_U = 6, CELL_V = 13;
export interface Hit { t: number; out: number; x: number; y: number; z: number; n: V3; stuff: Stuff; solid?: Solid; door?: Door; glass?: number }
const N: V3[] = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];

/** 넘어갈 턱. top은 턱의 높이, pane은 가로막은 유리판(없으면 -1). */
export interface Leap { x: number; z: number; x1: number; y1: number; z1: number; top: number; over: boolean; pane: number; /** 넘고 나면 발을 얹을 사다리 (ladder.ts) */ rung?: number }
export interface Pane { b: Box; broken: boolean; /** 총알이 지나간 자리: 왼쪽 아래에서 잰 미터 */ hits: { u: number; v: number }[] }
/** 가구와 물건은 이보다 높으면 밟고 오르지 않는다 (계단과 턱은 0.42까지). */
export const LOW = 0.2;
const hinges = (m: string): number[] => [1, 1, 1].map(() => (m === "door_steel" ? 26 : m === "door_front" || m === "door_back" ? 20 : 13));
export class Space {
  readonly doors: Door[];
  readonly glass: Pane[];
  private bins = new Map<number, number[]>();
  private stamp: Uint32Array;
  private tick = 0;
  constructor(readonly map: Built) {
    const s = map.solids;
    this.stamp = new Uint32Array(s.length);
    s.forEach((b, i) => { for (let x = Math.floor(b.x0); x <= Math.floor(b.x1); x++) for (let z = Math.floor(b.z0); z <= Math.floor(b.z1); z++) { const k = this.key(x, z), l = this.bins.get(k); if (l) l.push(i); else this.bins.set(k, [i]); } });
    this.doors = map.def.doors.map((def, i) => {
      const w = def.w ?? DOOR_W, h = def.h ?? DOOR_H;
      const R = map.def.rooms, at = (s: number) => map.shell.roomAt(def.axis === "x" ? def.x : def.x - s * 0.6, def.y + 0.5, def.axis === "x" ? def.z + s * 0.6 : def.z), p = at(1), q = at(-1), home = (r: number) => r >= 0 && /^r\d/.test(R[r].id), inner = p < 0 && q >= 0 ? -1 : q < 0 && p >= 0 ? 1 : home(p) && !home(q) ? 1 : home(q) && !home(p) ? -1 : 0;
      return { i, inner, def, hx: def.axis === "x" ? def.x - w / 2 : def.x, hz: def.axis === "x" ? def.z : def.z - w / 2, base: def.axis === "x" ? 0 : -Math.PI / 2, w, h, open: 0, to: 0, speed: 3, locked: !!def.locked, broken: false, wedged: false, wedge: 0, hp: 100, area: carveDoor(def), tried: false, cells: new Float32Array(CELL_U * CELL_V).fill(DOORS[def.model].panel), lock: DOORS[def.model].lock, hinge: hinges(def.model), fallTo: 0, fallen: false };
    });
    this.glass = map.glass.map((b) => ({ b, broken: false, hits: [] }));
  }
  /** 문을 처음처럼 고친다 (훈련장이 비었을 때). */
  mend(d: Door): void { const q = DOORS[d.def.model]; Object.assign(d, { open: 0, to: 0, speed: 3, locked: !!d.def.locked, broken: false, wedged: false, wedge: 0, hp: 100, tried: false, lock: q.lock, hinge: hinges(d.def.model), fallTo: 0, fallen: false, holed: false, trap: undefined, was: undefined }); d.cells.fill(q.panel); }
  private key(x: number, z: number) { return (x + 500) * 4096 + z + 500; }
  /** 이 네모에 닿는 상자를 훑는다. */
  around(x0: number, z0: number, x1: number, z1: number, f: (s: Solid) => void): void {
    const t = ++this.tick;
    for (let x = Math.floor(x0); x <= Math.floor(x1); x++) for (let z = Math.floor(z0); z <= Math.floor(z1); z++) {
      const l = this.bins.get(this.key(x, z)); if (!l) continue;
      for (const i of l) if (this.stamp[i] !== t) { this.stamp[i] = t; f(this.map.solids[i]); }
    }
  }
  private local(d: Door, x: number, z: number): [number, number] {
    const a = d.base + d.open * SWING, c = Math.cos(a), s = Math.sin(a), X = x - d.hx, Z = z - d.hz;
    return [X * c - Z * s, X * s + Z * c];
  }
  /** 문짝 위의 자리: 경첩에서 u, 바닥에서 v (미터). */
  onDoor(d: Door, p: V3): { u: number; v: number } { const [u] = this.local(d, p.x, p.z); return { u, v: p.y - d.def.y }; }
  /** 빛살이 문짝의 판을 지나는 자리 (구멍이 났어도). */
  onLeaf(d: Door, o: V3, r: V3, max: number): V3 | null { if (d.broken) return null; const [x, z] = this.local(d, o.x, o.z), a = d.base + d.open * SWING, c = Math.cos(a), s = Math.sin(a), h = rayBox(x, o.y - d.def.y, z, r.x * c - r.z * s, r.y, r.x * s + r.z * c, box(0.01, 0.01, -0.024, d.w - 0.01, d.h - 0.01, 0.024), max); return h && h[2] >= 0 ? { x: o.x + r.x * h[0], y: o.y + r.y * h[0], z: o.z + r.z * h[0] } : null; }
  cell(d: Door, u: number, v: number): number { return u < 0 || v < 0 || u >= d.w || v >= d.h ? -1 : Math.floor((v / d.h) * CELL_V) * CELL_U + Math.floor((u / d.w) * CELL_U); }
  /** 문짝이 뻗은 끝. s는 연 정도 (-1..1). */
  leaf(d: Door, s = d.open): { x: number; z: number } { const a = d.base + s * SWING; return { x: d.hx + Math.cos(a) * d.w, z: d.hz - Math.sin(a) * d.w }; }
  /** 그쪽으로 열 자리가 비었는가 (가구). */
  swings(d: Door, s: number): boolean { for (const k of [0.3, 0.55, 0.8]) { const e = this.leaf(d, s * k), m = 0.62; let hit = false; for (const [x, z] of [[e.x, e.z], [d.hx + (e.x - d.hx) * m, d.hz + (e.z - d.hz) * m]]) this.around(x - 0.03, z - 0.03, x + 0.03, z + 0.03, (b) => { if (b.prop !== undefined && b.x1 > x - 0.03 && b.x0 < x + 0.03 && b.z1 > z - 0.03 && b.z0 < z + 0.03 && b.y1 > d.def.y + 0.1 && b.y0 < d.def.y + 1.9) hit = true; }); if (hit) return false; } return true; }
  /** 문짝에서 떨어진 거리와 가장 가까운 자리. */
  toLeaf(d: Door, x: number, z: number): { l: number; x: number; z: number; k: number } { const e = this.leaf(d), dx = e.x - d.hx, dz = e.z - d.hz, k = clamp(((x - d.hx) * dx + (z - d.hz) * dz) / (d.w * d.w)), X = d.hx + dx * k, Z = d.hz + dz * k; return { l: Math.hypot(x - X, z - Z), x: X, z: Z, k }; }
  /** 사람이 문의 어느 쪽에 있는가 (닫힌 문짝을 두고 1 또는 -1). */
  side(d: Door, x: number, z: number): number { return (d.def.axis === "x" ? z - d.def.z : -(x - d.def.x)) >= 0 ? 1 : -1; }
  /** 가장 먼저 맞는 것. glass를 주면 깨지지 않은 유리에서도 멈춘다. */
  ray(o: V3, d: V3, max: number, glass = false): Hit | null {
    let best: Hit | null = null, lim = max;
    const t = ++this.tick, step = 0.45, n = Math.ceil(max / step);
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const s = Math.min(max, i * step);
      if (s - step * 1.5 > lim) break;
      for (const [ex, ez] of [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) {
        const k = this.key(Math.floor(o.x + d.x * s + ex), Math.floor(o.z + d.z * s + ez));
        if (k === last) continue;
        if (!ex && !ez) last = k;
        const l = this.bins.get(k); if (!l) continue;
        for (const j of l) {
          if (this.stamp[j] === t) continue;
          this.stamp[j] = t;
          const b = this.map.solids[j], h = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, b, lim);
          if (h && h[2] >= 0) { lim = h[0]; best = { t: h[0], out: h[1], x: 0, y: 0, z: 0, n: N[h[2]], stuff: b.stuff, solid: b }; }
        }
      }
    }
    for (const q of this.doors) {
      if (q.broken) continue;
      if (Math.hypot(q.def.x - o.x, q.def.z - o.z) > lim + 1.2 || o.y < q.def.y - 3 || o.y > q.def.y + 5) continue;
      const [x, z] = this.local(q, o.x, o.z), a = q.base + q.open * SWING, c = Math.cos(a), s = Math.sin(a), dx = d.x * c - d.z * s, dz = d.x * s + d.z * c;
      const h = rayBox(x, o.y - q.def.y, z, dx, d.y, dz, box(0.01, 0.01, -0.024, q.w - 0.01, q.h - 0.01, 0.024), lim);
      if (h && h[2] >= 0 && q.cells[this.cell(q, x + dx * h[0], o.y - q.def.y + d.y * h[0])] !== 0) { lim = h[0]; const m = N[h[2]]; best = { t: h[0], out: h[1], x: 0, y: 0, z: 0, n: { x: m.x * c + m.z * s, y: m.y, z: -m.x * s + m.z * c }, stuff: q.def.model === "door_steel" ? "metal" : "wood", door: q }; }
    }
    if (glass) this.glass.forEach((g, i) => { if (g.broken) return; const h = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, g.b, lim); if (h && h[2] >= 0) { lim = h[0]; best = { t: h[0], out: h[1], x: 0, y: 0, z: 0, n: N[h[2]], stuff: "glass", glass: i }; } });
    if (best) { const b = best as Hit; b.x = o.x + d.x * b.t; b.y = o.y + d.y * b.t; b.z = o.z + d.z * b.t; }
    return best;
  }
  /** 두 자리 사이가 트였는가. */
  clear(a: V3, b: V3): boolean {
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z);
    return l < 0.05 || !this.ray(a, { x: x / l, y: y / l, z: z / l }, l - 0.03);
  }
  /** 문틀 가운데에서 내 쪽으로 조금 나온 자리. */
  before(d: Door, p: { x: number; z: number }, y: number): V3 { const s = this.side(d, p.x, p.z) * 0.14; return d.def.axis === "x" ? { x: d.def.x, y, z: d.def.z + s } : { x: d.def.x - s, y, z: d.def.z }; }
  /** 벽이나 문짝이나 성한 유리가 사이를 막는가. 가구는 팔을 뻗어 넘을 수 있으니 세지 않는다. skip은 세지 않을 문, slack은 끝에서 봐줄 거리(벽에 붙은 것). */
  walled(a: V3, b: V3, skip?: Door, slack = 0.03): boolean {
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z); if (l < 0.05) return false; const d = { x: x / l, y: y / l, z: z / l }; let s = 0; for (const g of this.glass) if (!g.broken) { const B = g.b, h = rayBox(a.x, a.y, a.z, d.x, d.y, d.z, box(B.x0 - 0.06, B.y0 - 0.06, B.z0 - 0.06, B.x1 + 0.06, B.y1 + 0.06, B.z1 + 0.06), l); if (h && h[0] > 0.02 && h[0] < l - 0.14) return true; } // 창틀의 좁은 틈으로도 손이 나가지 않는다
    for (let i = 0; i < 12; i++) { const left = l - slack - s; if (left <= 0) return false; const h = this.ray({ x: a.x + d.x * s, y: a.y + d.y * s, z: a.z + d.z * s }, d, left, true); if (!h) return false; if (h.door ? h.door !== skip : h.solid?.prop === undefined || /door|shutter/.test(this.map.def.props[h.solid.prop].m)) return true; s += Math.max(h.out, h.t) + 0.005; } return false;
  }
  blocked(x: number, y: number, z: number, r: number, h: number): boolean {
    let hit = false;
    this.around(x - r, z - r, x + r, z + r, (s) => { if (!hit && s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 > y + (s.prop === undefined ? 0.42 : LOW) && s.y0 < y + h) hit = true; });
    return hit || this.doorway(x, y, z, r);
  }
  /** 닫힌 문짝에 닿는가. */
  private doorway(x: number, y: number, z: number, r: number): boolean {
    for (const d of this.doors) if (!d.broken && Math.abs(d.open) < 0.45 && y > d.def.y - 1 && y < d.def.y + 1.5) {
      const b = d.area; // 문짝의 두께만 막는다
      const bx0 = d.def.axis === "x" ? b.x0 : d.def.x - 0.03, bx1 = d.def.axis === "x" ? b.x1 : d.def.x + 0.03, bz0 = d.def.axis === "x" ? d.def.z - 0.03 : b.z0, bz1 = d.def.axis === "x" ? d.def.z + 0.03 : b.z1;
      if (bx1 > x - r && bx0 < x + r && bz1 > z - r && bz0 < z + r) return true;
    }
    return false;
  }
  ground(x: number, y: number, z: number, r: number): number {
    let g = -9;
    this.around(x - r, z - r, x + r, z + r, (s) => { if (s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 <= y + (s.prop === undefined ? 0.43 : LOW + 0.01) && s.y1 > g) g = s.y1; });
    return g;
  }
  /** 그 자리의 빈 곳에 몸이 들어가는가. */
  fits(x: number, y: number, z: number, r: number, h: number): boolean {
    let hit = false; this.around(x - r, z - r, x + r, z + r, (s) => { if (!hit && s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 > y + 0.02 && s.y0 < y + h) hit = true; });
    return !hit && !this.doorway(x, y, z, r);
  }
  /** 앞에 있는 턱을 짚고 넘을 수 있는가 (위에 올라서지는 않는다). 너무 높은 데서 떨어지는 쪽이면 "high". */
  leap(p: { x: number; y: number; z: number }, yaw: number): Leap | "high" | null {
    const R = 0.2, MAX = 1.36, y = p.y; let dx = -Math.sin(yaw), dz = -Math.cos(yaw), x = p.x, z = p.z;
    // 창은 똑바로, 유리판의 가운데로 넘는다
    let near = 1.05;
    for (const { b } of this.glass) {
      const ax = b.x1 - b.x0 > b.z1 - b.z0, w = ax ? b.x1 - b.x0 : b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, side = ax ? cz - p.z : cx - p.x, lat = Math.abs(ax ? p.x - cx : p.z - cz), sill = b.y0 - y;
      if (w < 0.55 || b.y1 - b.y0 < 0.85 || sill < 0.42 || sill > MAX + 0.05 || Math.abs(side) > near || lat > w / 2 + 0.2) continue;
      if ((ax ? dz : dx) * Math.sign(side) < 0.62) continue;
      const nx = ax ? cx : p.x, nz = ax ? p.z : cz; if (!this.fits(nx, y + 0.43, nz, R * 0.9, 0.7)) continue;
      near = Math.abs(side); x = nx; z = nz; if (ax) (dx = 0), (dz = Math.sign(side)); else (dz = 0), (dx = Math.sign(side));
    }
    let s0 = -1; for (let s = 0.05; s < 0.72; s += 0.05) if (!this.fits(x + dx * s, y + 0.42, z + dz * s, R, 0.75)) { s0 = s; break; }
    if (s0 < 0) return null;
    const tops: number[] = [], qx = x + dx * (s0 + 0.12), qz = z + dz * (s0 + 0.12);
    this.around(qx - R, qz - R, qx + R, qz + R, (s) => { if (s.x1 > qx - R && s.x0 < qx + R && s.z1 > qz - R && s.z0 < qz + R && s.y1 > y + 0.42 && s.y1 < y + MAX) tops.push(s.y1); });
    for (const top of tops.sort((a, b) => a - b)) {
      if (!this.fits(qx, top, qz, R, 0.85) || !this.fits(x, top, z, R, 0.85)) continue;
      let high = false;
      for (let s = s0 + 0.12; s < s0 + 1.9; s += 0.05) {
        const X = x + dx * s, Z = z + dz * s; if (!this.fits(X, top, Z, R, 0.85)) break;
        const g = this.ground(X, top - 0.42, Z, R * 0.9);
        if (g < top - 0.3) { if (!this.fits(X, g, Z, R, 1.7)) continue; if (y - g > 2.7) { high = true; break; } return { x, z, x1: X, y1: g, z1: Z, top, over: true, pane: this.paneOn(x, top, z, X, Z) }; }
      }
      if (high) return "high";
    }
    return null;
  }
  private paneOn(x: number, y: number, z: number, X: number, Z: number): number { return this.glass.findIndex(({ b, broken }) => { if (broken || b.y0 > y + 0.85 || b.y1 < y) return false; const l = Math.hypot(X - x, Z - z), h = rayBox(x, Math.max(y + 0.3, b.y0 + 0.05), z, (X - x) / l, 0, (Z - z) / l, b, l); return !!h; }); }
  /** 걸음. 축마다 따로 밀어 벽을 타고 미끄러진다. */
  walk(p: { x: number; y: number; z: number; vy: number; air?: boolean }, dx: number, dz: number, r: number, h: number, dt: number): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.12));
    for (let i = 0; i < n; i++) {
      if (dx && (!this.blocked(p.x + dx / n, p.y, p.z, r, h) || this.blocked(p.x, p.y, p.z, r, h) && !this.blocked(p.x + dx / n, p.y, p.z, r * 0.6, h))) p.x += dx / n;
      if (dz && (!this.blocked(p.x, p.y, p.z + dz / n, r, h) || this.blocked(p.x, p.y, p.z, r, h) && !this.blocked(p.x, p.y, p.z + dz / n, r * 0.6, h))) p.z += dz / n;
    }
    const g = this.ground(p.x, p.y, p.z, r * 0.8);
    if (g >= p.y - (p.air ? 0.001 : 0.42) && p.vy <= 0) { p.air = false; p.y = g; p.vy = 0; } else { p.vy = Math.max(-12, p.vy - 9.81 * dt); p.y = Math.max(g, p.y + p.vy * dt); if (p.y === g) { p.vy = 0; p.air = false; } }
    const b = this.map.def.bounds;
    p.x = clamp(p.x, b.x0 + 0.5, b.x1 - 0.5); p.z = clamp(p.z, b.z0 + 0.5, b.z1 - 0.5);
  }
  /** 벽이나 문짝에 끼었으면 가장 가까운 빈자리 쪽으로 조금씩 빼낸다. 벽 너머로는 보내지 않는다. */
  free(p: { x: number; y: number; z: number }, r: number, h: number): boolean {
    if (!this.blocked(p.x, p.y, p.z, r, h)) return false;
    for (let l = 0.03; l < 0.5; l += 0.03) for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, dx = Math.cos(a), dz = Math.sin(a), x = p.x + dx * l, z = p.z + dz * l; if (this.blocked(x, p.y, z, r, h) || !this.clear({ x: p.x, y: p.y + 1, z: p.z }, { x, y: p.y + 1, z })) continue; const k = Math.min(l, 0.025); p.x += dx * k; p.z += dz * k; return true; }
    return false;
  }
  room(x: number, y: number, z: number): number { return this.map.shell.roomAt(x, y + 0.5, z); }
  step(dt: number): void {
    for (const d of this.doors) if (d.open !== d.to) { const s = d.speed * dt; d.open = Math.abs(d.to - d.open) <= s ? d.to : d.open + Math.sign(d.to - d.open) * s; }
  }
}
