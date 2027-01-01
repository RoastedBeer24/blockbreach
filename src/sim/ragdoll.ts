// 쓰러진 몸. 관절 열네 개를 막대로 잇고 중력과 벽과 바닥에 맡긴다. 규칙 쪽에 있으므로 누가 보아도 같은 자리에 눕는다.
import { clamp, type V3 } from "./math";
import type { Space } from "./space";

/** 관절: 어깨, 엉덩이, 머리, 팔꿈치, 손, 무릎, 발 (R, L 차례). */
export const P = { shR: 0, shL: 1, hiR: 2, hiL: 3, head: 4, elR: 5, elL: 6, haR: 7, haL: 8, knR: 9, knL: 10, ftR: 11, ftL: 12 } as const;
export const COUNT = 13;
const RAD = [0.115, 0.115, 0.11, 0.11, 0.165, 0.065, 0.065, 0.06, 0.06, 0.08, 0.08, 0.08, 0.08];
/** 선 자세 (블록 단위 1/16미터): 오른쪽, 위, 뒤. */
const REST: V3[] = ([[3.9, 22.6, 0.2], [-3.9, 22.6, 0.2], [1.75, 14, 0], [-1.75, 14, 0], [0, 27.2, 0], [4.2, 18, 0.2], [-4.2, 18, 0.2], [4.2, 13.6, -0.6], [-4.2, 13.6, -0.6], [1.8, 7.6, -0.5], [-1.8, 7.6, -0.5], [1.8, 1.4, 0.3], [-1.8, 1.4, 0.3]] as const).map(([x, y, z]) => ({ x: x / 16, y: y / 16, z: z / 16 }));
const gap = (a: number, b: number) => Math.hypot(REST[a].x - REST[b].x, REST[a].y - REST[b].y, REST[a].z - REST[b].z);
/** 막대: [두 끝, 길이, 종류] 0은 꼭 맞춤, 1은 이보다 가까워지지 않음, 2는 이보다 멀어지지 않음. */
const S: [number, number, number, 0 | 1 | 2][] = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [4, 0], [4, 1], [0, 5], [1, 6], [5, 7], [6, 8], [2, 9], [3, 10], [9, 11], [10, 12]].map(([a, b]) => [a, b, gap(a, b), 0]);
S.push([4, 2, gap(4, 2) * 0.9, 1], [4, 3, gap(4, 3) * 0.9, 1], [0, 7, 0.24, 1], [1, 8, 0.24, 1], [2, 11, 0.3, 1], [3, 12, 0.3, 1], [9, 10, 0.15, 1], [11, 12, 0.13, 1], [9, 0, 0.36, 1], [10, 1, 0.36, 1], [9, 10, 0.72, 2], [7, 2, 0.13, 1], [8, 3, 0.13, 1]);
/** 막대의 가운데도 벽을 뚫지 않게 본다. */
const MID: [number, number, number][] = [[0, 3, 0.1], [1, 2, 0.1], [2, 9, 0.07], [3, 10, 0.07], [9, 11, 0.055], [10, 12, 0.055], [0, 5, 0.05], [1, 6, 0.05], [5, 7, 0.045], [6, 8, 0.045]];
export interface Rag { p: Float64Array; q: Float64Array; size: number; still: number; t: number; asleep: boolean; /** 넘어가는 쪽 */ dx: number; dz: number; /** 손이 등 뒤로 묶였다 */ tied?: boolean; /** 붙들린 관절과 그 자리 */ pin?: { i: number; x: number; y: number; z: number }[] }

export function makeRag(sp: Space, a: { x: number; y: number; z: number; yaw: number; vx: number; vz: number; size: number; crouch: number; pose: string }, low: number): Rag {
  const c = Math.cos(a.yaw), s = Math.sin(a.yaw), p = new Float64Array(COUNT * 3), q = new Float64Array(COUNT * 3), kneel = low > 0.5, mx = a.x, my = a.y + (kneel ? 0.6 : 1) * a.size, mz = a.z;
  REST.forEach((r, i) => {
    let { x, y, z } = r; // 무릎 꿇거나 앉은 몸은 낮은 데서 시작한다
    if (kneel) { if (i < 9) y -= 0.42; else if (i < 11) (y = 0.1), (z = -0.05); else (y = 0.08), (z = 0.34); } else if (a.crouch > 0.3) { if (i < 9) (y -= 0.3 * a.crouch), (z -= i < 2 || i === 4 ? 0.12 * a.crouch : 0); else if (i < 11) z -= 0.24 * a.crouch; }
    const X = x * a.size, Z = z * a.size, w = { x: a.x + X * c + Z * s, y: a.y + y * a.size, z: a.z - X * s + Z * c };
    // 팔이 이미 벽 속에 있으면 몸 쪽으로 당겨 놓는다
    const dx = w.x - mx, dy = w.y - my, dz = w.z - mz, l = Math.hypot(dx, dy, dz) || 1, h = sp.ray({ x: mx, y: my, z: mz }, { x: dx / l, y: dy / l, z: dz / l }, l + RAD[i]); if (h && h.t < l + RAD[i]) { const k = Math.max(0.02, h.t - RAD[i]) / l; w.x = mx + dx * k; w.y = my + dy * k; w.z = mz + dz * k; }
    p[i * 3] = w.x; p[i * 3 + 1] = w.y; p[i * 3 + 2] = w.z; const dt = 1 / 120, fold = i === 9 || i === 10 ? 0.9 : i === 2 || i === 3 ? -0.25 : 0, jit = Math.sin(i * 12.9 + a.x * 7) * 0.12; // 무릎이 먼저 꺾인다
    q[i * 3] = w.x - (a.vx - s * fold + jit) * dt; q[i * 3 + 1] = w.y; q[i * 3 + 2] = w.z - (a.vz - c * fold - jit) * dt;
  });
  return { p, q, size: a.size, still: 0, t: 0, asleep: false, dx: s * 0.8, dz: c * 0.8 };
}
/** 맞은 자리에 힘을 준다. k는 초속 미터. */
export function shoveRag(r: Rag, at: V3, d: V3, k: number): void {
  const dt = 1 / 120, h = Math.hypot(d.x, d.z); if (h > 0.2 && k > 1.2) (r.dx = d.x / h), (r.dz = d.z / h); r.asleep = false; r.still = 0; r.t = Math.min(r.t, 3);
  for (let i = 0; i < COUNT; i++) { const L = Math.hypot(r.p[i * 3] - at.x, r.p[i * 3 + 1] - at.y, r.p[i * 3 + 2] - at.z), f = (k * Math.exp(-((L / 0.32) ** 2)) + k * 0.28) * dt; r.q[i * 3] -= d.x * f; r.q[i * 3 + 1] -= (d.y * 0.6 + 0.12) * f; r.q[i * 3 + 2] -= d.z * f; }
}
/** 공을 상자와 문짝 밖으로 민다. 닿았으면 참. */
function push(sp: Space, o: V3, rad: number, was: V3 | null): boolean {
  let hit = false;
  sp.around(o.x - rad, o.z - rad, o.x + rad, o.z + rad, (b) => {
    if (o.y + rad <= b.y0 || o.y - rad >= b.y1 || o.x + rad <= b.x0 || o.x - rad >= b.x1 || o.z + rad <= b.z0 || o.z - rad >= b.z1) return;
    const inX = o.x > b.x0 && o.x < b.x1, inY = o.y > b.y0 && o.y < b.y1, inZ = o.z > b.z0 && o.z < b.z1;
    if (inX && inY && inZ) { // 속에 들어갔다: 들어오기 전 자리의 쪽으로, 모르면 가장 얕은 쪽으로
      const e = [[o.x - b.x0 + rad, 0], [b.x1 - o.x + rad, 1], [o.z - b.z0 + rad, 2], [b.z1 - o.z + rad, 3], [b.y1 - o.y + rad, 4], [o.y - b.y0 + rad + 0.3, 5]]; if (was) { if (was.x <= b.x0) e[0][0] -= 9; if (was.x >= b.x1) e[1][0] -= 9; if (was.z <= b.z0) e[2][0] -= 9; if (was.z >= b.z1) e[3][0] -= 9; if (was.y >= b.y1) e[4][0] -= 9; }
      const best = e.reduce((x, y) => (y[0] < x[0] ? y : x)), m = best[1]; if (was && best[0] + (best[0] < 0 ? 9 : 0) > 0.45) { o.x = was.x; o.y = was.y; o.z = was.z; hit = true; return; } /* 깊이 들어갔으면 반대편으로 내보내지 않고 앞 자리로 되돌린다 */ if (m === 0) o.x = b.x0 - rad; else if (m === 1) o.x = b.x1 + rad; else if (m === 2) o.z = b.z0 - rad; else if (m === 3) o.z = b.z1 + rad; else if (m === 4) o.y = b.y1 + rad; else o.y = b.y0 - rad; hit = true; return;
    }
    const x = clamp(o.x, b.x0, b.x1), y = clamp(o.y, b.y0, b.y1), z = clamp(o.z, b.z0, b.z1), dx = o.x - x, dy = o.y - y, dz = o.z - z, l = Math.hypot(dx, dy, dz); if (l >= rad || l < 1e-6) return; const k = (rad - l) / l; o.x += dx * k; o.y += dy * k; o.z += dz * k; hit = true;
  });
  for (const d of sp.doors) { if (d.broken || Math.abs(d.def.x - o.x) > 1.3 || Math.abs(d.def.z - o.z) > 1.3 || o.y < d.def.y || o.y > d.def.y + d.h) continue; const q = sp.toLeaf(d, o.x, o.z), R = rad + 0.04; if (q.l >= R) continue; const e = sp.leaf(d), nx = -(e.z - d.hz) / d.w, nz = (e.x - d.hx) / d.w, sd = was ? Math.sign((was.x - q.x) * nx + (was.z - q.z) * nz) || 1 : Math.sign((o.x - q.x) * nx + (o.z - q.z) * nz) || 1; if (q.k > 0.99 || q.k < 0.01) { const l = q.l || 0.01; o.x += ((o.x - q.x) / l) * (R - q.l); o.z += ((o.z - q.z) / l) * (R - q.l); } else { const t = (o.x - q.x) * nx + (o.z - q.z) * nz; o.x += nx * (sd * R - t); o.z += nz * (sd * R - t); } hit = true; }
  return hit;
}
const A: V3 = { x: 0, y: 0, z: 0 }, B: V3 = { x: 0, y: 0, z: 0 };
export function stepRag(sp: Space, r: Rag, DT: number): void {
  if (r.asleep) return; const { p, q, size } = r, H = 2, dt = DT / H; let moved = 0; r.t += DT;
  // 힘이 빠진 윗몸은 버티지 못하고 맞은 쪽으로 넘어간다
  const up = (p[1] + p[4] - p[7] - p[10]) / 2 / (0.53 * size), lean = r.t < 3 && up > 0.3 ? 17 * dt * dt : 0;
  for (let h = 0; h < H; h++) {
    if (lean) for (const i of [0, 1, 4]) { p[i * 3] += r.dx * lean; p[i * 3 + 2] += r.dz * lean; }
    for (let i = 0; i < COUNT; i++) {
      const j = i * 3; let vx = (p[j] - q[j]) * 0.997, vy = (p[j + 1] - q[j + 1]) * 0.997 - 9.81 * dt * dt, vz = (p[j + 2] - q[j + 2]) * 0.997; const v = Math.hypot(vx, vy, vz), M = 0.075; if (v > M) (vx *= M / v), (vy *= M / v), (vz *= M / v);
      q[j] = p[j]; q[j + 1] = p[j + 1]; q[j + 2] = p[j + 2]; p[j] += vx; p[j + 1] += vy; p[j + 2] += vz;
    }
    for (let n = 0; n < 7; n++) {
      for (const [a, b, L0, kind] of S) { const i = a * 3, j = b * 3, x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = Math.hypot(x, y, z) || 1e-4, L = L0 * size; if (kind === 1 && l >= L) continue; if (kind === 2 && l <= L) continue; const f = ((l - L) / l) * 0.5; p[i] += x * f; p[i + 1] += y * f; p[i + 2] += z * f; p[j] -= x * f; p[j + 1] -= y * f; p[j + 2] -= z * f; }
      if (r.tied) tie(p, size); bend(p, 2, 9, 11, 1); bend(p, 3, 10, 12, 1); bend(p, 0, 5, 7, -1); bend(p, 1, 6, 8, -1);
      for (const [a, b, R] of MID) { const i = a * 3, j = b * 3; A.x = (p[i] + p[j]) / 2; A.y = (p[i + 1] + p[j + 1]) / 2; A.z = (p[i + 2] + p[j + 2]) / 2; const x = A.x, y = A.y, z = A.z; B.x = (q[i] + q[j]) / 2; B.y = (q[i + 1] + q[j + 1]) / 2; B.z = (q[i + 2] + q[j + 2]) / 2; if (push(sp, A, R * size, B)) { p[i] += A.x - x; p[i + 1] += A.y - y; p[i + 2] += A.z - z; p[j] += A.x - x; p[j + 1] += A.y - y; p[j + 2] += A.z - z; } }
      for (let i = 0; i < COUNT; i++) {
        const j = i * 3; A.x = p[j]; A.y = p[j + 1]; A.z = p[j + 2]; B.x = q[j]; B.y = q[j + 1]; B.z = q[j + 2]; if (!push(sp, A, RAD[i] * size, B)) continue;
        // 닿은 자리는 미끄러짐을 잡는다
        p[j] = A.x; p[j + 1] = A.y; p[j + 2] = A.z; if (n === 6) { const f = 0.45; q[j] += (p[j] - q[j]) * f; q[j + 1] += (p[j + 1] - q[j + 1]) * 0.6; q[j + 2] += (p[j + 2] - q[j + 2]) * f; }
      }
      if (r.pin) for (const { i, x, y, z } of r.pin) { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; }
    }
    for (let j = 0; j < COUNT * 3; j++) moved = Math.max(moved, Math.abs(p[j] - q[j]));
  }
  // 몸통에서 벽이나 문 너머로 나간 팔다리는 도로 당긴다
  const c = middle(r); for (let i = 4; i < COUNT; i++) { const j = i * 3, x = p[j] - c.x, y = p[j + 1] - c.y, z = p[j + 2] - c.z, l = Math.hypot(x, y, z); if (l < 0.1) continue; const h = sp.ray(c, { x: x / l, y: y / l, z: z / l }, l); if (!h || Math.abs(h.n.y) > 0.5) continue; const k = Math.max(0.05, h.t - RAD[i] * size) / l; p[j] = q[j] = c.x + x * k; p[j + 1] = q[j + 1] = c.y + y * k; p[j + 2] = q[j + 2] = c.z + z * k; }
  r.still = moved < 0.0006 && !lean ? r.still + DT : 0; if (r.still > 0.35 || r.t > 5) { r.asleep = true; q.set(p); }
}
/** 묶인 두 손목은 엉덩이 뒤에 모인다. */
function tie(p: Float64Array, size: number): void {
  const rx = p[0] - p[3] + p[6] - p[9], ry = p[1] - p[4] + p[7] - p[10], rz = p[2] - p[5] + p[8] - p[11], ux = p[0] + p[3] - p[6] - p[9], uy = p[1] + p[4] - p[7] - p[10], uz = p[2] + p[5] - p[8] - p[11]; let bx = ry * uz - rz * uy, by = rz * ux - rx * uz, bz = rx * uy - ry * ux; const l = Math.hypot(bx, by, bz) || 1, R = Math.hypot(rx, ry, rz) || 1, U = Math.hypot(ux, uy, uz) || 1; bx /= l; by /= l; bz /= l; // 뒤쪽 = 오른쪽 × 위
  for (const [i, sd] of [[7, 0.055], [8, -0.055]] as const) { const j = i * 3, k = 0.5; p[j] += ((p[6] + p[9]) / 2 + bx * 0.2 * size + (rx / R) * sd + (ux / U) * 0.1 * size - p[j]) * k; p[j + 1] += ((p[7] + p[10]) / 2 + by * 0.2 * size + (ry / R) * sd + (uy / U) * 0.1 * size - p[j + 1]) * k; p[j + 2] += ((p[8] + p[11]) / 2 + bz * 0.2 * size + (rz / R) * sd + (uz / U) * 0.1 * size - p[j + 2]) * k; }
}
/** 무릎은 앞으로, 팔꿈치는 뒤로만 굽는다. */
function bend(p: Float64Array, a: number, m: number, b: number, dir: 1 | -1): void {
  const rx = p[0] - p[3] + p[6] - p[9], ry = p[1] - p[4] + p[7] - p[10], rz = p[2] - p[5] + p[8] - p[11], ux = p[0] + p[3] - p[6] - p[9], uy = p[1] + p[4] - p[7] - p[10], uz = p[2] + p[5] - p[8] - p[11];
  let fx = uy * rz - uz * ry, fy = uz * rx - ux * rz, fz = ux * ry - uy * rx; const l = Math.hypot(fx, fy, fz) || 1; fx *= dir / l; fy *= dir / l; fz *= dir / l; // 앞쪽 = 위 × 오른쪽
  const i = a * 3, j = m * 3, k = b * 3, t = (p[j] - (p[i] + p[k]) / 2) * fx + (p[j + 1] - (p[i + 1] + p[k + 1]) / 2) * fy + (p[j + 2] - (p[i + 2] + p[k + 2]) / 2) * fz; if (t > -0.01) return; const f = (-0.01 - t) * 0.3;
  p[j] += fx * f; p[j + 1] += fy * f; p[j + 2] += fz * f; p[i] -= fx * f * 0.5; p[i + 1] -= fy * f * 0.5; p[i + 2] -= fz * f * 0.5; p[k] -= fx * f * 0.5; p[k + 1] -= fy * f * 0.5; p[k + 2] -= fz * f * 0.5;
}
/** 누운 몸의 가운데. */
export const middle = (r: Rag): V3 => ({ x: (r.p[0] + r.p[3] + r.p[6] + r.p[9]) / 4, y: (r.p[1] + r.p[4] + r.p[7] + r.p[10]) / 4, z: (r.p[2] + r.p[5] + r.p[8] + r.p[11]) / 4 });
const ZONES: [number, number, number, "head" | "chest" | "belly" | "arm" | "leg"][] = [[4, 4, 0.15, "head"], [0, 1, 0.13, "chest"], [0, 3, 0.15, "chest"], [2, 3, 0.14, "belly"], [0, 5, 0.07, "arm"], [1, 6, 0.07, "arm"], [5, 7, 0.06, "arm"], [6, 8, 0.06, "arm"], [2, 9, 0.09, "leg"], [3, 10, 0.09, "leg"], [9, 11, 0.075, "leg"], [10, 12, 0.075, "leg"]];
/** 빛살이 누운 몸에 닿는가. */
export function hitRag(r: Rag, o: V3, d: V3, max: number): { t: number; zone: "head" | "chest" | "belly" | "arm" | "leg" } | null {
  let best: { t: number; zone: "head" | "chest" | "belly" | "arm" | "leg" } | null = null, lim = max;
  for (const [a, b, R, zone] of ZONES) for (const k of a === b ? [0] : [0, 0.33, 0.67, 1]) { const x = r.p[a * 3] + (r.p[b * 3] - r.p[a * 3]) * k - o.x, y = r.p[a * 3 + 1] + (r.p[b * 3 + 1] - r.p[a * 3 + 1]) * k - o.y, z = r.p[a * 3 + 2] + (r.p[b * 3 + 2] - r.p[a * 3 + 2]) * k - o.z, t = x * d.x + y * d.y + z * d.z, q = x * x + y * y + z * z - t * t, rr = (R * r.size) ** 2; if (t <= 0 || q > rr) continue; const T = t - Math.sqrt(rr - q); if (T < lim) (lim = T), (best = { t: T, zone }); }
  return best;
}
