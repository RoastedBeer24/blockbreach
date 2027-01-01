// 길 찾기. 설 수 있는 자리를 0.2미터 간격으로 뽑아 잇는다. 계단과 두 층이 저절로 이어진다.
import type { V3 } from "./math";
import { LOW, type Leap, type Space } from "./space";

const S = 0.2, R = 0.21;
export interface Step { x: number; y: number; z: number; door: number; /** 창을 넘어서 닿는 자리면 그 번호 */ hop?: number }
export interface Hop { a: number; b: number; pane: number; leap: Leap; /** 사다리로 오르내리는 길 (ladder.ts) */ rung?: { i: number; up: boolean; on: boolean } }
export class Nav {
  readonly x: Float32Array; readonly y: Float32Array; readonly z: Float32Array; readonly door: Int8Array; readonly room: Int8Array;
  private edge: Float32Array; private links: Int32Array; private cells = new Map<number, number[]>();
  private g: Float32Array; private from: Int32Array; private seen: Uint32Array; private shut: Uint32Array; private run = 0;
  private zone: Int32Array; /** 아무 데로도 이어지지 않는 작은 틈 (옷장 뒤 같은). 가까운 설 자리로 뽑지 않는다 */ private nook: Uint8Array; private gates: { z: number; /** 그 덩어리가 문의 어느 쪽인가 */ s: number }[][] = []; readonly hops: Hop[] = []; private hopAt = new Map<number, number[]>(); private via: Int16Array; private bar: Uint32Array; private leaves = new Map<number, number[]>();
  constructor(private sp: Space) {
    const b = sp.map.def.bounds, FL = sp.map.def.floors ?? [0, 3], TOP = Math.max(...FL) + 0.3, LOWEST = Math.min(0, ...FL) - 0.05, X: number[] = [], Y: number[] = [], Z: number[] = [];
    for (let i = Math.ceil((b.x0 + 0.6) / S); i * S < b.x1 - 0.6; i++) for (let k = Math.ceil((b.z0 + 0.6) / S); k * S < b.z1 - 0.6; k++) {
      const x = i * S + 0.1, z = k * S + 0.1, tops: number[] = [], boxes: [number, number, number][] = [], mid: [number, number][] = [];
      sp.around(x - R, z - R, x + R, z + R, (s) => {
        if (s.x1 <= x - R || s.x0 >= x + R || s.z1 <= z - R || s.z0 >= z + R) return;
        boxes.push([s.y0, s.y1, s.prop === undefined ? 0.41 : LOW]);
        if (s.x1 > x && s.x0 <= x && s.z1 > z && s.z0 <= z) mid.push([s.y0, s.y1]);
        if (s.walk && s.x1 > x && s.x0 <= x && s.z1 > z && s.z0 <= z && s.y1 > LOWEST && s.y1 < TOP) tops.push(s.y1);
      });
      for (const h of new Set(tops)) if (!mid.some(([lo, hi]) => lo <= h + 0.01 && hi > h + 0.001) && !boxes.some(([lo, hi, up]) => hi > h + up && lo < h + 1.75)) { const n = X.length, key = this.key(i, k); X.push(x); Y.push(h); Z.push(z); const l = this.cells.get(key); if (l) l.push(n); else this.cells.set(key, [n]); }
    }
    const n = X.length;
    this.x = Float32Array.from(X); this.y = Float32Array.from(Y); this.z = Float32Array.from(Z); this.door = new Int8Array(n).fill(-1); this.room = new Int8Array(n); this.edge = new Float32Array(n);
    this.links = new Int32Array(n * 8).fill(-1); this.g = new Float32Array(n); this.from = new Int32Array(n); this.seen = new Uint32Array(n); this.shut = new Uint32Array(n); this.via = new Int16Array(n); this.bar = new Uint32Array(n); this.cover = new Uint8Array(n);
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let a = 0; a < n; a++) {
      const i = Math.round((X[a] - 0.1) / S), k = Math.round((Z[a] - 0.1) / S);
      this.room[a] = sp.room(X[a], Y[a], Z[a]);
      sp.doors.forEach((d) => { const q = d.area, m = 0.02; if (X[a] > q.x0 - m && X[a] < q.x1 + m && Z[a] > q.z0 - m && Z[a] < q.z1 + m && Math.abs(Y[a] - q.y0) < 0.5) this.door[a] = d.i; });
      const at = (di: number, dk: number) => (this.cells.get(this.key(i + di, k + dk)) ?? []).find((m) => Math.abs(Y[m] - Y[a]) <= 0.41) ?? -1;
      let miss = 0;
      D.forEach(([di, dk], q) => { let m = at(di, dk); if (m >= 0 && q > 3 && (at(di, 0) < 0 || at(0, dk) < 0)) m = -1; this.links[a * 8 + q] = m; if (m < 0) miss++; });
      this.edge[a] = miss * 0.05;
    }
    // 한쪽으로만 이어진 것은 끊는다 (되돌아올 수 없는 길이 된다)
    const BACK = [1, 0, 3, 2, 7, 6, 5, 4];
    for (let a = 0; a < n; a++) for (let q = 0; q < 8; q++) { const m = this.links[a * 8 + q]; if (m >= 0 && this.links[m * 8 + BACK[q]] !== a) this.links[a * 8 + q] = -1; }
    // 문을 모두 닫았을 때 이어진 덩어리들. 못 가는 곳인지 먼저 가려, 온 맵을 헛되이 뒤지지 않는다
    const root = new Int32Array(n).map((_, i) => i), find = (i: number) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    for (let a = 0; a < n; a++) if (this.door[a] < 0) for (let q = 0; q < 8; q++) { const k = this.links[a * 8 + q]; if (k >= 0 && this.door[k] < 0) root[find(k)] = find(a); }
    this.zone = new Int32Array(n).map((_, i) => (this.door[i] >= 0 ? -1 : find(i)));
    this.gates = sp.doors.map(() => []);
    for (let a = 0; a < n; a++) if (this.door[a] >= 0) for (let q = 0; q < 8; q++) { const k = this.links[a * 8 + q], g = this.gates[this.door[a]]; if (k >= 0 && this.zone[k] >= 0 && !g.some((o) => o.z === this.zone[k])) g.push({ z: this.zone[k], s: sp.side(sp.doors[this.door[a]], X[k], Z[k]) }); }
    const size = new Map<number, number>(); for (const z of this.zone) if (z >= 0) size.set(z, (size.get(z) ?? 0) + 1);
    const open = new Set(this.gates.flat().map((g) => g.z)); this.nook = Uint8Array.from(this.zone, (z) => (z >= 0 && !open.has(z) && size.get(z)! < 60 ? 1 : 0));
    // 1층의 창: 양쪽에 설 수 있고 넘을 수 있으면 잇는다. 유리가 깨진 뒤에만 쓴다
    sp.glass.forEach(({ b }, pane) => {
      if (b.y0 > 1.6 || b.y0 < 0) return; const ax = b.x1 - b.x0 > b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      for (const s of [1, -1]) { const x = ax ? cx : cx - s * 0.5, z = ax ? cz - s * 0.5 : cz, y = sp.ground(x, 0.2, z, 0.15), l = y > -1 ? sp.leap({ x, y, z }, Math.atan2(ax ? 0 : -s, ax ? -s : 0)) : null; if (!l || l === "high" || !l.over) continue; const a = this.near(x, y, z, 2), e = this.near(l.x1, l.y1, l.z1, 2); if (a < 0 || e < 0 || this.zone[a] < 0 || this.zone[e] < 0) continue; const h = this.hops.push({ a, b: e, pane, leap: l }) - 1, q = this.hopAt.get(a); if (q) q.push(h); else this.hopAt.set(a, [h]); }
    });
  }
  private cover = new Uint8Array(0);
  private passable(h: Hop): boolean { return h.rung ? h.rung.on : this.sp.glass[h.pane].broken; }
  /** 사다리를 세우면 바깥과 2층을 잇고, 접으면 끊는다. */
  span(i: number, on: boolean, low: V3, high: V3, pane: number, inn: Leap, out: Leap, covers: (x: number, y: number, z: number) => boolean): void {
    for (let n = 0; n < this.x.length; n++) if (covers(this.x[n], this.y[n], this.z[n])) this.cover[n] = on ? 1 : 0; // 사다리 밑으로는 지나가지 못한다
    const l = this.hops.filter((h) => h.rung?.i === i); if (l.length) { for (const h of l) h.rung!.on = on; return; } if (!on) return; const a = this.near(low.x, low.y, low.z, 4), b = this.near(high.x, high.y, high.z, 3); if (a < 0 || b < 0 || this.zone[a] < 0 || this.zone[b] < 0) return;
    for (const [s, e, up] of [[a, b, true], [b, a, false]] as const) { const n = this.hops.push({ a: s, b: e, pane, leap: up ? inn : out, rung: { i, up, on } }) - 1, q = this.hopAt.get(s); if (q) q.push(n); else this.hopAt.set(s, [n]); }
  }
  private linked(s: number, e: number, doors: (d: number, side: number) => number, hop: boolean): boolean {
    const a = this.zone[s], b = this.zone[e]; if (a < 0 || b < 0 || a === b) return true;
    const seen = new Set([a]), st = [a];
    while (st.length) { const z = st.pop()!; if (hop) for (const h of this.hops) if (this.passable(h) && this.zone[h.a] === z) { const k = this.zone[h.b]; if (k === b) return true; if (!seen.has(k)) { seen.add(k); st.push(k); } } for (let d = 0; d < this.gates.length; d++) { const G = this.gates[d], me = G.find((o) => o.z === z); if (me && doors(d, me.s) >= 0) for (const { z: k } of G) if (!seen.has(k)) { if (k === b) return true; seen.add(k); st.push(k); } } }
    return false;
  }
  private key(i: number, k: number) { return (i + 400) * 2048 + k + 400; }
  /** 바로 이웃한 자리들. */
  beside(a: number, f: (b: number) => void): void { for (let q = 0; q < 8; q++) { const b = this.links[a * 8 + q]; if (b >= 0) f(b); } }
  /** 가장 가까운 설 자리. */
  near(x: number, y: number, z: number, reach = 6): number {
    const i = Math.round((x - 0.1) / S), k = Math.round((z - 0.1) / S);
    let best = -1, bd = 1e9;
    for (let r = 0; r <= reach; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; for (const n of this.cells.get(this.key(i + a, k + b)) ?? []) { if (this.nook[n] || this.cover[n]) continue; const d = Math.hypot(this.x[n] - x, this.z[n] - z) + Math.abs(this.y[n] - y) * 3; if (Math.abs(this.y[n] - y) < 1.2 && d < bd) (bd = d), (best = n); } }
      if (best >= 0 && r > 0) break;
    }
    return best;
  }
  /** 열린 문짝이 가로막은 자리들. 그 위로는 길을 내지 않는다. */
  private under(d: number, s: number): number[] {
    const k = d * 2 + (s > 0 ? 1 : 0); let l = this.leaves.get(k); if (l) return l; l = []; const D = this.sp.doors[d], e = this.sp.leaf(D, s), X = e.x - D.hx, Z = e.z - D.hz, L = X * X + Z * Z;
    for (let i = 0; i < this.x.length; i++) { if (Math.abs(this.y[i] - D.def.y) > 1) continue; const x = this.x[i] - D.hx, z = this.z[i] - D.hz; if (x * x + z * z > 2.5) continue; const q = Math.max(0, Math.min(1, (x * X + z * Z) / L)); if (q >= 0.12 && Math.hypot(x - X * q, z - Z * q) < 0.25) l.push(i); }
    this.leaves.set(k, l); return l;
  }
  /** doors: 문마다의 덤 (음수면 못 지난다). side는 문의 어느 쪽에서 다가가는가. */
  path(a: V3, b: V3, doors: (d: number, side: number) => number, limit = Math.max(26000, this.x.length), hop = false, /** 곧게 펴지 않고 칸을 따라간다 (모서리에 걸렸을 때) */ rough = false): Step[] | null {
    const s = this.near(a.x, a.y, a.z), e = this.near(b.x, b.y, b.z, 9);
    if (s < 0 || e < 0) return null;
    if (s === e) return [{ x: b.x, y: b.y, z: b.z, door: -1 }];
    if (!this.linked(s, e, doors, hop)) return null;
    const run = ++this.run; for (const d of this.sp.doors) if (!d.broken && Math.abs(d.to) > 0.5) for (const i of this.under(d.i, d.to)) this.bar[i] = run;
    const  heap: number[] = [], f: number[] = [], { x, y, z, g, from, seen } = this;
    const h = (n: number) => (Math.hypot(x[n] - x[e], z[n] - z[e]) + Math.abs(y[n] - y[e]) * 1.2) * 1.15;
    const push = (n: number, v: number) => { let i = heap.length; heap.push(n); f.push(v); while (i) { const p = (i - 1) >> 1; if (f[p] <= f[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [f[p], f[i]] = [f[i], f[p]]; i = p; } };
    const pop = () => { const n = heap[0], L = heap.pop()!, F = f.pop()!; if (heap.length) { heap[0] = L; f[0] = F; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && f[c + 1] < f[c]) c++; if (f[i] <= f[c]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; [f[c], f[i]] = [f[i], f[c]]; i = c; } } return n; };
    const done = this.shut; let count = 0;
    g[s] = 0; from[s] = -1; seen[s] = run; this.via[s] = -1; push(s, h(s));
    while (heap.length && count < limit) {
      const n = pop();
      if (n === e) break;
      if (done[n] === run) continue;
      done[n] = run; count++;
      if (hop) for (const i of this.hopAt.get(n) ?? []) { const q = this.hops[i], m = q.b, c = q.rung ? 9 : 3.5; if (!this.passable(q) || done[m] === run) continue; if (seen[m] !== run || g[n] + c < g[m]) { seen[m] = run; g[m] = g[n] + c; from[m] = n; this.via[m] = i; push(m, g[m] + h(m)); } }
      for (let q = 0; q < 8; q++) {
        const m = this.links[n * 8 + q]; if (m < 0 || done[m] === run || (this.cover[m] && !this.cover[n])) continue;
        let c = (q > 3 ? 0.283 : 0.2) * (1 + this.edge[m]) + (this.bar[m] === run ? 3 : 0);
        if (this.door[m] >= 0 && this.door[n] !== this.door[m]) { const D = this.sp.doors[this.door[m]], w = doors(this.door[m], this.sp.side(D, x[n], z[n])); if (w < 0) continue; c += w; }
        if (seen[m] !== run || g[n] + c < g[m]) { seen[m] = run; g[m] = g[n] + c; from[m] = n; this.via[m] = -1; push(m, g[m] + h(m)); }
      }
    }
    if (seen[e] !== run) return null;
    const l: number[] = [];
    for (let n = e; n >= 0; n = from[n]) l.push(n);
    l.reverse();
    // 곧게 갈 수 있는 데는 곧게 편다. 문은 가운데를 지난다
    const out: Step[] = [];
    let i = 0;
    while (i < l.length - 1) {
      let j = Math.min(l.length - 1, i + (rough ? 1 : 45));
      for (let q = i + 1; q <= j; q++) if (this.via[l[q]] >= 0) { j = q === i + 1 ? q : q - 1; break; }
      while (j > i + 1 && !this.straight(l, i, j)) j--;
      out.push({ x: x[l[j]], y: y[l[j]], z: z[l[j]], door: this.door[l[j]], hop: j === i + 1 ? this.via[l[j]] : -1 });
      i = j;
    }
    if (out.length) { const t = out[out.length - 1]; if (Math.hypot(t.x - b.x, t.z - b.z) < 0.3) (t.x = b.x), (t.z = b.z); }
    return out;
  }
  private straight(l: number[], i: number, j: number): boolean {
    const a = l[i], b = l[j];
    if (Math.abs(this.y[a] - this.y[b]) > 0.02) return false;
    for (let q = i + 1; q < j; q++) if (this.door[l[q]] >= 0 && this.door[a] < 0) return false;
    if (this.door[b] >= 0) return false;
    const n = Math.ceil(Math.hypot(this.x[a] - this.x[b], this.z[a] - this.z[b]) / 0.1);
    for (let q = 1; q < n; q++) { const X = this.x[a] + ((this.x[b] - this.x[a]) * q) / n, Z = this.z[a] + ((this.z[b] - this.z[a]) * q) / n; const c = this.cells.get(this.key(Math.round((X - 0.1) / S), Math.round((Z - 0.1) / S))); if (!c || !c.some((m) => Math.abs(this.y[m] - this.y[a]) < 0.05 && this.bar[m] !== this.run)) return false; }
    return true;
  }
  /** 방 안의 설 자리들. */
  inRoom(r: number): number[] { const o: number[] = []; for (let i = 0; i < this.room.length; i++) if (this.room[i] === r && this.door[i] < 0) o.push(i); return o; }
}
