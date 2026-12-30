// 화면과 무관한 계산. 단위는 미터와 초. 방향 0은 -Z(북쪽), 왼쪽으로 돌면 커진다.
export interface V3 { x: number; y: number; z: number }
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const near = (v: number, to: number, step: number) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
export const damp = (v: number, to: number, rate: number, dt: number) => to + (v - to) * Math.exp(-rate * dt);
export const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export const turnTo = (a: number, to: number, step: number) => wrap(a + clamp(wrap(to - a), -step, step));
export const yawTo = (ax: number, az: number, bx: number, bz: number) => Math.atan2(-(bx - ax), -(bz - az));
export const fwd = (yaw: number, pitch = 0): V3 => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
export const dist2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export const dist3 = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** 씨앗이 같으면 같은 수가 나온다. */
export class Rng {
  constructor(private s: number) { this.s = (s >>> 0) || 1; }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(l: readonly T[]): T { return l[Math.floor(this.next() * l.length)]; }
  /** 가운데가 두꺼운 -1..1 */
  bell() { return (this.next() + this.next() + this.next()) / 1.5 - 1; }
  shuffle<T>(l: T[]): T[] {
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    return l;
  }
}

/** 축에 나란한 상자. */
export interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
export const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ x0, y0, z0, x1, y1, z1 });
export const overlap = (a: Box, b: Box, e = 1e-4) => a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.y0 < b.y1 - e && a.y1 > b.y0 + e && a.z0 < b.z1 - e && a.z1 > b.z0 + e;

/** 빛살이 상자에 드는 거리와 나는 거리, 들어간 면. 빗나가면 null. */
export function rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, b: Box, max: number): [number, number, number] | null {
  let t0 = 0, t1 = max, face = -1;
  const O = [ox, oy, oz], D = [dx, dy, dz], lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(D[k]) < 1e-9) { if (O[k] < lo[k] || O[k] > hi[k]) return null; continue; }
    let a = (lo[k] - O[k]) / D[k], c = (hi[k] - O[k]) / D[k], f = k * 2 + 1;
    if (a > c) { const s = a; a = c; c = s; f = k * 2; }
    if (a > t0) { t0 = a; face = f; }
    if (c < t1) t1 = c;
    if (t0 > t1) return null;
  }
  return [t0, t1, face];
}
