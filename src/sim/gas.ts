// 최루 가스: 연기 덩어리들이 서로 밀며 퍼진다. 벽과 닫힌 문에 막히고 열린 문과 깨진 창으로 흘러 나간다.
// 그리는 연기(render/gas.ts)도 이 덩어리를 그대로 그리므로, 보이는 곳이 곧 매운 곳이다.
import { clamp, dist2, dist3, v3, type V3 } from "./math";
import { DT, type Actor, type World } from "./world";
export interface Puff { x: number; y: number; z: number; vx: number; vz: number; t: number; life: number; r: number; room: number; seed: number; k: number; /** 그 아래의 바닥 */ low: number; /** 연막: 맵지 않고 눈을 가린다 */ s?: boolean }
/** 한 조각이 내뿜는 시간(초). 제품 자료의 20~30초를 따른다. */
export const BURN = 24;
/** 연막탄이 연기를 뿜는 시간(초). 제품 자료의 30~40초를 따른다. */
export const SMOKE = 35;
const LIFE = 46, MAX = 190, REACH = 1.55, THICK = 0.8;
/** 방이 바뀔 때: 정말 트인 데로 지나갔는가. 벽 두께만큼 앞뒤를 더 본다. */
const thru = (w: World, q: Puff, x: number, z: number): boolean => { const l = Math.hypot(q.x - x, q.z - z) || 1, u = (q.x - x) / l, n = (q.z - z) / l; return w.sp.clear(v3(x - u * 0.12, q.y, z - n * 0.12), v3(q.x + u * 0.3, q.y, q.z + n * 0.3)); };
export class Gas {
  readonly puffs: Puff[] = []; private tick = 0; private n = 0;
  get any(): boolean { return this.puffs.length > 0; }
  emit(w: World, p: V3, k = 1, life = LIFE, s = false): void { if (this.puffs.length >= MAX) this.puffs.shift(); const a = this.n * 2.4, v = 0.9 * k; this.puffs.push({ x: p.x, y: p.y + 0.25, z: p.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, t: 0, life, r: 0.3, room: w.sp.room(p.x, p.y, p.z), seed: this.n++ % 97, k, low: Math.max(Math.min(0, w.map.def.floors?.[0] ?? 0) - 1, w.sp.ground(p.x, p.y, p.z, 0.05)), ...(s ? { s } : {}) }); }
  /** 두 눈 사이를 연막이 가리는가. 코앞의 사람은 보인다. */
  veil(w: World, a: V3, b: V3): boolean {
    if (!this.puffs.length) return false; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dy * dy + dz * dz; if (L2 < 1.7) return false; let sum = 0;
    for (const q of this.puffs) { if (!q.s) continue; const t = clamp(((q.x - a.x) * dx + (q.y - a.y) * dy + (q.z - a.z) * dz) / L2), c = v3(a.x + dx * t, a.y + dy * t, a.z + dz * t); if (Math.abs(q.y - c.y) > 1.35) continue; const d = Math.hypot(q.x - c.x, q.z - c.z); if (d > 1.2 || !w.sp.clear(q, c)) continue; sum += this.power(q) * (1 - d / 1.2); if (sum > THICK) return true; } return false;
  }
  /** 그 자리의 연막이 얼마나 짙은가 0..1. */
  fog(w: World, p: V3): number { return this.sum(w, p, true); }
  /** 그 자리의 진하기 0..1.5쯤. */
  at(w: World, p: V3): number { return this.sum(w, p, false); }
  private sum(w: World, p: V3, smoke: boolean): number {
    if (!this.puffs.length) return 0; let s = 0; const room = w.sp.room(p.x, p.y - 0.4, p.z);
    for (const q of this.puffs) { if (!!q.s !== smoke || Math.abs(q.y - p.y) > 1.5) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > REACH || (q.room !== room && !w.sp.clear(v3(q.x, q.y, q.z), p))) continue; s += this.power(q) * (1 - d / REACH); }
    return Math.min(1.5, s * 0.55);
  }
  /** 덩어리 하나의 진하기: 금세 차오르고 천천히 옅어진다. */
  power(q: Puff): number { return clamp(q.t / 0.8) * clamp((q.life - q.t) / (q.life * 0.6)) * q.k; }
  step(w: World): void {
    if (!this.puffs.length || ++this.tick % 3) return; const dt = DT * 3, P = this.puffs;
    for (let i = 0; i < P.length; i++) { const a = P[i]; for (let j = i + 1; j < P.length; j++) { const b = P[j], dx = a.x - b.x, dz = a.z - b.z, d2 = dx * dx + dz * dz; if (d2 > 1.7 || Math.abs(a.y - b.y) > 1.2) continue; const d = Math.sqrt(d2) + 0.02, f = ((1.3 - d) / d) * 0.55 * dt; a.vx += dx * f; a.vz += dz * f; b.vx -= dx * f; b.vz -= dz * f; } }
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i], x0 = q.x, z0 = q.z; q.t += dt; if (q.t > q.life) { P.splice(i, 1); continue; } q.r = Math.min(1.25, q.r + dt * (q.r < 0.8 ? 0.55 : 0.05)); q.vx *= 1 - 1.1 * dt; q.vz *= 1 - 1.1 * dt; const v = Math.hypot(q.vx, q.vz);
      if (v > 0.03) for (const [k, u] of [["x", v3(Math.sign(q.vx), 0, 0)], ["z", v3(0, 0, Math.sign(q.vz))]] as const) { const s = Math.abs(k === "x" ? q.vx : q.vz) * dt; if (s < 1e-5) continue; const h = w.sp.ray(q, u, s + 0.22, true); if (!h) q[k] += (k === "x" ? u.x : u.z) * s; else if (k === "x") q.vx *= -0.3; else q.vz *= -0.3; } // 가로와 세로를 따로 막아 벽을 비스듬히 타고 스며들지 않게 한다
      const g = w.sp.ground(q.x, q.low + 0.3, q.z, 0.1); if (g > -5 && g < q.low + 0.28) q.low = g; q.y += (q.low + 0.95 + (q.seed % 5) * 0.12 - q.y) * Math.min(1, dt * 1.4); /* 가구 위로는 오르지 않고 계단은 따라간다 */ const to = w.sp.room(q.x, q.y - 0.4, q.z); if (to !== q.room && !thru(w, q, x0, z0)) { q.x = x0; q.z = z0; q.vx *= -0.3; q.vz *= -0.3; } else q.room = to; if (q.room < 0) q.t += dt * (q.s ? 0.8 : 3); // 밖에서는 바람에 금세 흩어진다
    }
  }
}
/** 가스를 피할 자리: 맵지 않고, 가깝고, 경찰 코앞이 아닌 곳. */
export function airOut(w: World, a: Actor): V3 | null {
  let best: V3 | null = null, bs = 1e9; for (let i = 0; i < 40; i++) { const n = w.rng.int(0, w.nav.x.length - 1), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(a, p); if (d < 2 || d > 14 || Math.abs(p.y - a.y) > 1.2 || w.nav.door[n] >= 0) continue; const c = w.gas.at(w, v3(p.x, p.y + 1.2, p.z)); if (c > 0.12) continue; let s = d; if (a.side === "sus") for (const q of w.cops()) if (dist3(q, p) < 3) s += 4; if (s < bs) (bs = s), (best = p); } return best;
}
/** 사람마다: 마시면 차오르고 맑은 데서 가라앉는다. 방독면을 쓰면 들이마시지 않는다. */
export function breathe(w: World): void {
  const dt = DT * 6; if (!w.gas.any && !w.actors.some((a) => a.gas > 0)) return;
  for (const a of w.actors) {
    if (!w.mission && a !== w.me) continue; if (a.hp <= 0) { a.gas = 0; continue; } const c = w.gas.at(w, w.eye(a));
    if (a.side === "cop" && !a.man && a.mask && !a.masked && (c > 0.02 || w.gas.puffs.some((q) => !q.s && dist3(q, a) < 4))) { a.masked = true; w.ev.push({ t: "mask", id: a.id, on: true }); }
    a.gas = clamp(a.gas + (a.masked ? 0 : c * 0.75 * dt) - (c < 0.05 || a.masked ? 0.11 * dt : 0), 0, 1.5);
    if (a.side === "sus" && a.masked && c > 0.15 && a.pose === "stand" && w.t - a.talkT > 9 && w.rng.chance(0.08)) w.say(a, "shrug");
    if (a.gas < 0.25 || w.t < a.coughT) continue; a.coughT = w.t + w.rng.range(1.5, 3.2) / (0.6 + a.gas); w.ev.push({ t: "cough", id: a.id, k: a.gas });
    if (a.side !== "cop" && a.pose === "stand" && a.gas > 0.45) w.stun(a, 0.5 + a.gas * 0.7); else if (a.side === "cop") { a.blind = Math.max(a.blind, a.man ? 0 : a.gas * 0.7); a.kickP -= 0.03 * a.gas; }
    if (a.brain) { a.brain.press += 0.08 * a.gas; if (a.pose === "stand" && a.gas > 0.7 && !w.crush && w.rng.chance((0.42 - a.brain.nerve * 0.3) * a.gas)) { a.grab = -1; w.yieldTo(a); a.brain.fakeT = w.rng.range(5, 9); } } else if (a.side === "civ" && w.t - a.talkT > 4) w.say(a, "choke");
  }
}
