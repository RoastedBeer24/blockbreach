// 귀: 소리가 벽을 뚫고 오는지 열린 문을 돌아오는지, 그리고 서 있는 방이 얼마나 울리는지를 셈한다.
import { dist3, v3, type V3 } from "../sim/math";
import type { World } from "../sim/world";

/** 벽 너머에서 들린 소리: 어느 쪽에서, 얼마나 크고 맑게 들리는가. */
export interface Heard { /** 들려오는 곳 (문을 돌아오면 그 문 쪽이고, 걸어온 길만큼 멀다) */ p: V3; gain: number; /** 이 위의 높이는 깎인다 (Hz) */ cut: number }
/** 벽을 바로 뚫고 온 소리. */
const WALL = { gain: 0.62, cut: 620 };
interface Gap { a: number; b: number; x: number; y: number; z: number; door: number; pane: number; n: number }
const NONE = 1e9, loud = (g: number, d: number) => g / (0.55 + (d / 14) * 4);
export class Ears {
  /** 이어진 자리의 덩어리마다: 방과 문. 사이의 틈으로 소리가 지난다 */ private comp: Int32Array; private gaps: Gap[] = []; private of: number[][] = []; private at: Float32Array; private gain: Float32Array; private cut: Float32Array; private via: Int32Array; private when = -9; private ear = v3(0, -99, 0); private here = -1; private rt: number[];
  constructor(private w: World) {
    const N = w.nav, n = N.x.length, c = (this.comp = new Int32Array(n).fill(-1)); let k = 0; const stack: number[] = [];
    for (let s = 0; s < n; s++) { if (c[s] >= 0) continue; c[s] = k; stack.push(s); while (stack.length) { const a = stack.pop()!; N.beside(a, (b) => { if (c[b] < 0 && N.room[b] === N.room[a] && N.door[b] === N.door[a]) { c[b] = k; stack.push(b); } }); } k++; }
    const by = new Map<string, Gap>(); for (let a = 0; a < n; a++) N.beside(a, (b) => { if (c[a] >= c[b]) return; const key = `${c[a]}|${c[b]}|${Math.round(N.x[a] / 4)}|${Math.round(N.z[a] / 4)}`; let g = by.get(key); if (!g) by.set(key, (g = { a: c[a], b: c[b], x: 0, y: 0, z: 0, door: Math.max(N.door[a], N.door[b]), pane: -1, n: 0 })); g.x += N.x[a]; g.y += N.y[a]; g.z += N.z[a]; g.n++; });
    for (const g of by.values()) this.gaps.push({ ...g, x: g.x / g.n, y: g.y / g.n + 1.2, z: g.z / g.n });
    w.sp.glass.forEach(({ b }, pane) => { const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2, z = (b.z0 + b.z1) / 2, ax = b.x1 - b.x0 > b.z1 - b.z0, q = [0.9, -0.9].map((s) => N.near(x + (ax ? 0 : s), Math.max(Math.min(0, w.map.def.floors?.[0] ?? 0), y - 1.5), z + (ax ? s : 0), 3)); if (q[0] >= 0 && q[1] >= 0 && c[q[0]] !== c[q[1]]) this.gaps.push({ a: c[q[0]], b: c[q[1]], x, y, z, door: -1, pane, n: 1 }); });
    this.of = Array.from({ length: k }, () => []); this.gaps.forEach((g, i) => { this.of[g.a].push(i); this.of[g.b].push(i); }); const m = this.gaps.length; this.at = new Float32Array(m); this.gain = new Float32Array(m); this.cut = new Float32Array(m); this.via = new Int32Array(m); this.rt = w.map.def.rooms.map((_, i) => ringOf(w, i));
  }
  private spot(p: V3): number { const i = this.w.nav.near(p.x, p.y - 1, p.z, 4); return i < 0 ? -1 : this.comp[i]; }
  /** 틈 하나를 지날 때 남는 크기와 높이. */
  private pass(g: Gap): [number, number] { if (g.pane >= 0) return this.w.sp.glass[g.pane].broken ? [0.75, 9000] : [0.14, 420]; if (g.door < 0) return [0.95, 14000]; const d = this.w.sp.doors[g.door], o = d.broken && d.hp <= 0 ? 1 : Math.min(1, Math.abs(d.open) * 2.4); return [0.3 + 0.67 * o, 520 * (16000 / 520) ** o]; }
  /** 귀에서 모든 틈까지의 길을 한 번에 셈해 두고 0.12초 동안 쓴다. */
  private spread(ear: V3): void {
    if (Math.abs(this.w.t - this.when) < 0.12 && dist3(ear, this.ear) < 0.25) return; this.when = this.w.t; this.ear = { ...ear }; this.here = this.spot(ear); const { at, gain, cut, via } = this, done = new Uint8Array(at.length); at.fill(NONE); if (this.here < 0) return;
    for (const i of this.of[this.here]) { const g = this.gaps[i], [k, f] = this.pass(g); at[i] = dist3(ear, g); gain[i] = k; cut[i] = f; via[i] = -1; }
    for (;;) { let b = -1, best = NONE; for (let i = 0; i < at.length; i++) if (!done[i] && at[i] < NONE) { const c = at[i] + 14 * (1 - gain[i]); if (c < best) { best = c; b = i; } } if (b < 0) break; done[b] = 1; const G = this.gaps[b]; if (at[b] > 60 || gain[b] < 0.03) continue; for (const c of [G.a, G.b]) for (const i of this.of[c]) { if (done[i]) continue; const g = this.gaps[i], [k, f] = this.pass(g), d = at[b] + dist3(G, g), q = gain[b] * k, was = at[i] < NONE ? at[i] + 14 * (1 - gain[i]) : NONE; if (d + 14 * (1 - q) < was) { at[i] = d; gain[i] = q; cut[i] = Math.min(cut[b], f); via[i] = b; } } }
  }
  /** 막힌 곳 너머의 소리. 바로 보이면 null. */
  over(ear: V3, p: V3): Heard | null {
    const d = dist3(ear, p); if (d < 1 || this.w.sp.clear(ear, v3(p.x, p.y + 0.1, p.z))) return null; this.spread(ear); const wall = { p, ...WALL }, c = this.spot(p); if (c < 0 || this.here < 0) return wall;
    if (c === this.here) return { p, gain: 0.9, cut: 5200 }; // 같은 방의 가구나 모퉁이 뒤
    let best = loud(WALL.gain, d), at = -1, L = 0; for (const i of this.of[c]) { if (this.at[i] >= NONE) continue; const l = this.at[i] + dist3(this.gaps[i], p), v = loud(this.gain[i], l) * (0.55 + 0.45 * Math.min(1, this.cut[i] / 6000)); if (v > best) { best = v; at = i; L = l; } } if (at < 0) return wall;
    // 소리가 들어오는 첫 틈. 바로 곁이면 그다음 틈의 쪽으로
    const way: number[] = []; for (let i = at; i >= 0 && way.length < 40; i = this.via[i]) way.push(i); const first = [...way].reverse().find((i) => dist3(ear, this.gaps[i]) > 0.9), q = first === undefined ? p : this.gaps[first], l = Math.max(0.5, dist3(ear, q)); return { p: v3(ear.x + ((q.x - ear.x) / l) * L, ear.y + ((q.y - ear.y) / l) * L, ear.z + ((q.z - ear.z) / l) * L), gain: this.gain[at], cut: Math.max(620, this.cut[at] * 0.8) };
  }
  /** 서 있는 곳의 울림 (초). 바깥이면 -1. */
  ring(ear: V3): number { const r = this.w.sp.room(ear.x, ear.y - 1, ear.z); return r < 0 ? (this.near0(ear) ?? -1) : this.rt[r]; }
  /** 문간의 벽 속은 방이 아니다. 곁의 방을 쓴다 */
  private near0(e: V3): number | null { for (const [x, z] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { const r = this.w.sp.room(e.x + x, e.y - 1, e.z + z), q = this.w.sp.room(e.x - x, e.y - 1, e.z - z); if (r >= 0 && q >= 0) return this.rt[r]; } return null; }
}
/** 면 1제곱미터가 소리를 얼마나 먹는가. */
const soft = (m: string): number => (/carpet/.test(m) ? 0.34 : /tile|bath/.test(m) ? 0.03 : /marble|limestone|vault|concrete|raw|steel|metal|stone|panel_cold|cold|epoxy/.test(m) ? 0.035 : /oak|wood|lino/.test(m) ? 0.08 : /ceil/.test(m) ? 0.13 : 0.075);
/** 방의 울림: 부피를 먹는 면으로 나눈다 (세이빈). 살림이 많을수록 짧다. */
export function ringOf(w: World, i: number): number {
  const R = w.map.def.rooms[i]; let A = 0, P = 0; for (const [a, b, c, d] of R.rects) { A += (c - a) * (d - b); P += 2 * (c - a + d - b) * (R.rects.length > 1 ? 0.8 : 1); } const stuff = w.map.def.props.filter((q) => w.sp.room(q.x, (q.y ?? 0) + 0.2, q.z) === i), cloth = stuff.filter((q) => /sofa|bed|rug|curtain|armchair|laundry|linen|towel|coats/.test(q.m)).length;
  return Math.max(0.16, Math.min(2.4, (0.161 * A * R.h) / (A * (soft(R.floor) + soft(R.ceil)) + P * R.h * soft(R.wall) + stuff.length * 0.3 + cloth * 1.9)));
}
/** 쉬지 않고 소리를 내는 살림: [녹음, 크기, 들리는 거리, 전기로 도는가]. */
export const HUMS: Record<string, [string, number, number, boolean]> = { fridge: ["fridge", 0.03, 5, true], vending: ["fridge", 0.034, 7, true], water_cooler: ["fridge", 0.014, 3.5, true], ice_machine: ["fridge", 0.036, 7, true], tv: ["tvtalk", 0.05, 8, true], washer: ["laundry", 0.022, 6, true], boiler: ["laundry", 0.032, 8, true], tube_lamp: ["buzz", 0.011, 3.4, true], evap: ["freezer", 0.05, 14, true], roof_ac: ["freezer", 0.026, 10, true], reefer: ["idle", 0.05, 16, false], van: ["idle", 0.016, 7, false], ambulance: ["idle", 0.026, 10, false] };
export interface Hum { key: string; p: V3; gain: number; far: number; live: boolean }
export const humsOf = (w: World): Hum[] => w.map.def.props.flatMap((q) => { const h = !w.mission && HUMS[q.m]?.[0] === "idle" ? undefined : HUMS[q.m]; /* 본부의 차는 시동이 꺼져 있다 */ return h ? [{ key: h[0], p: v3(q.x, (q.y ?? 0) + (q.m === "tube_lamp" ? -0.1 : 0.9), q.z), gain: h[1], far: h[2], live: h[3] }] : []; });
