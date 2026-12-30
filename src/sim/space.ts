// 막히는 것들: 벽과 소품의 상자, 여닫는 문. 빛살과 걸음이 모두 여기에 묻는다.
import type { Built } from "../maps";
import { carveDoor, DOOR_H, DOOR_W, type Solid } from "../maps/solid";
import type { DoorDef, Stuff } from "../maps/types";
import { box, clamp, rayBox, type Box, type V3 } from "./math";

export const SWING = 1.75;
export interface Door { i: number; def: DoorDef; hx: number; hz: number; base: number; w: number; h: number; /** -1..1, 0이 닫힘 */ open: number; to: number; speed: number; locked: boolean; broken: boolean; wedged: boolean; hp: number; area: Box; tried: boolean }
export interface Hit { t: number; out: number; x: number; y: number; z: number; n: V3; stuff: Stuff; solid?: Solid; door?: Door; glass?: number }
const N: V3[] = [{ x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }];

export class Space {
  readonly doors: Door[];
  readonly glass: { b: Box; broken: boolean }[];
  private bins = new Map<number, number[]>();
  private stamp: Uint32Array;
  private tick = 0;
  constructor(readonly map: Built) {
    const s = map.solids;
    this.stamp = new Uint32Array(s.length);
    s.forEach((b, i) => { for (let x = Math.floor(b.x0); x <= Math.floor(b.x1); x++) for (let z = Math.floor(b.z0); z <= Math.floor(b.z1); z++) { const k = this.key(x, z), l = this.bins.get(k); if (l) l.push(i); else this.bins.set(k, [i]); } });
    this.doors = map.def.doors.map((def, i) => {
      const w = def.w ?? DOOR_W, h = def.h ?? DOOR_H;
      return { i, def, hx: def.axis === "x" ? def.x - w / 2 : def.x, hz: def.axis === "x" ? def.z : def.z - w / 2, base: def.axis === "x" ? 0 : -Math.PI / 2, w, h, open: 0, to: 0, speed: 3, locked: !!def.locked, broken: false, wedged: false, hp: 100, area: carveDoor(def), tried: false };
    });
    this.glass = map.glass.map((b) => ({ b, broken: false }));
  }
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
      if (q.broken && Math.abs(q.open) > 0.99) continue;
      if (Math.hypot(q.def.x - o.x, q.def.z - o.z) > lim + 1.2 || o.y < q.def.y - 3 || o.y > q.def.y + 5) continue;
      const [x, z] = this.local(q, o.x, o.z), a = q.base + q.open * SWING, c = Math.cos(a), s = Math.sin(a), dx = d.x * c - d.z * s, dz = d.x * s + d.z * c;
      const h = rayBox(x, o.y - q.def.y, z, dx, d.y, dz, box(0.01, 0.01, -0.024, q.w - 0.01, q.h - 0.01, 0.024), lim);
      if (h && h[2] >= 0) { lim = h[0]; const m = N[h[2]]; best = { t: h[0], out: h[1], x: 0, y: 0, z: 0, n: { x: m.x * c + m.z * s, y: m.y, z: -m.x * s + m.z * c }, stuff: q.def.model === "door_steel" ? "metal" : "wood", door: q }; }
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
  private blocked(x: number, y: number, z: number, r: number, h: number): boolean {
    let hit = false;
    this.around(x - r, z - r, x + r, z + r, (s) => { if (!hit && s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 > y + 0.42 && s.y0 < y + h) hit = true; });
    if (hit) return true;
    for (const d of this.doors) if (Math.abs(d.open) < 0.45 && y > d.def.y - 1 && y < d.def.y + 1.5) {
      const b = d.area, e = 0.12; // 문짝의 두께만 막는다
      const bx0 = d.def.axis === "x" ? b.x0 : d.def.x - 0.03, bx1 = d.def.axis === "x" ? b.x1 : d.def.x + 0.03, bz0 = d.def.axis === "x" ? d.def.z - 0.03 : b.z0, bz1 = d.def.axis === "x" ? d.def.z + 0.03 : b.z1;
      if (bx1 > x - r + e * 0 && bx0 < x + r && bz1 > z - r && bz0 < z + r) return true;
    }
    return false;
  }
  ground(x: number, y: number, z: number, r: number): number {
    let g = -9;
    this.around(x - r, z - r, x + r, z + r, (s) => { if (s.x1 > x - r && s.x0 < x + r && s.z1 > z - r && s.z0 < z + r && s.y1 <= y + 0.43 && s.y1 > g) g = s.y1; });
    return g;
  }
  /** 걸음. 축마다 따로 밀어 벽을 타고 미끄러진다. */
  walk(p: { x: number; y: number; z: number; vy: number }, dx: number, dz: number, r: number, h: number, dt: number): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.12));
    for (let i = 0; i < n; i++) {
      if (dx && (!this.blocked(p.x + dx / n, p.y, p.z, r, h) || this.blocked(p.x, p.y, p.z, r, h) && !this.blocked(p.x + dx / n, p.y, p.z, r * 0.6, h))) p.x += dx / n;
      if (dz && (!this.blocked(p.x, p.y, p.z + dz / n, r, h) || this.blocked(p.x, p.y, p.z, r, h) && !this.blocked(p.x, p.y, p.z + dz / n, r * 0.6, h))) p.z += dz / n;
    }
    const g = this.ground(p.x, p.y, p.z, r * 0.8);
    if (g >= p.y - 0.42 && p.vy <= 0) { p.y = g; p.vy = 0; } else { p.vy = Math.max(-12, p.vy - 12 * dt); p.y = Math.max(g, p.y + p.vy * dt); if (p.y === g) p.vy = 0; }
    const b = this.map.def.bounds;
    p.x = clamp(p.x, b.x0 + 0.5, b.x1 - 0.5); p.z = clamp(p.z, b.z0 + 0.5, b.z1 - 0.5);
  }
  room(x: number, y: number, z: number): number { return this.map.shell.roomAt(x, y + 0.5, z); }
  step(dt: number): void {
    for (const d of this.doors) if (d.open !== d.to) { const s = d.speed * dt; d.open = Math.abs(d.to - d.open) <= s ? d.to : d.open + Math.sign(d.to - d.open) * s; }
  }
}
