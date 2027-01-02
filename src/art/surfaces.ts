// 벽과 바닥의 무늬. 한 장이 4미터 x 4미터, 1미터에 64픽셀. pixelfx의 잡음으로 결을 낸다.
// 벽은 아래에서 위로 한 번만 놓이므로 걸레받이와 몰딩까지 한 장에 그린다.
import { rand, tileFbm } from "pixelfx";
type C3 = [number, number, number];
const N = 256, K = 64;
const h = (s: string): C3 => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const mul = (c: C3, k: number): C3 => [c[0] * k, c[1] * k, c[2] * k];
/** x, y는 픽셀. y는 아래에서 위로 센다. */
type Tex = (x: number, y: number) => C3;
const grain = (x: number, y: number, s: number, seed: number) => tileFbm(x / s, y / s, N / s, N / s, seed, 3) - 0.5;
const stripe = (v: number, n: number) => ((v % n) + n) % n;

const wall = (base: string, o: { trim?: string; pattern?: (x: number, y: number) => number; low?: [number, string]; seed?: number } = {}): Tex => {
  const c = h(base), t = h(o.trim ?? "#e9e6dc"), lo = o.low && h(o.low[1]);
  return (x, y) => {
    // 걸레받이 9픽셀, 천장 몰딩은 2.7미터 바로 아래
    if (y < 9) return mul(t, y === 8 ? 1.06 : y === 7 ? 0.8 : 0.96 + grain(x, y, 32, 3) * 0.05);
    if (y >= 167 && y < 173) return mul(t, y === 167 ? 0.78 : y === 172 ? 1.05 : 0.97);
    if (o.low && y < o.low[0]) { if (y >= o.low[0] - 4) return mul(t, y === o.low[0] - 4 ? 0.76 : y === o.low[0] - 1 ? 1.05 : 0.97); const p = stripe(x, 32), e = Math.min(p, 31 - p, y - 9, o.low[0] - 5 - y); return mul(lo!, e === 3 ? 0.82 : e === 4 ? 1.07 : 1 + grain(x, y, 16, 5) * 0.04); }
    return mul(c, 1 + grain(x, y, 64, o.seed ?? 1) * 0.1 + (rand(x, y, 4) - 0.5) * 0.025 + (o.pattern?.(x, y) ?? 0));
  };
};
const tiles = (base: string, line: string, w: number, hh: number, o: { vary?: number; bond?: boolean; alt?: string } = {}): Tex => {
  const c = h(base), l = h(line), a = o.alt ? h(o.alt) : c;
  return (x, y) => { const r = Math.floor(y / hh), X = o.bond && r % 2 ? x + w / 2 : x, i = Math.floor(X / w), u = stripe(X, w), v = stripe(y, hh); if (u === 0 || v === 0) return mul(l, 1 + (rand(x, y, 2) - 0.5) * 0.06); const k = 1 + (rand(i % (N / w), r, 9) - 0.5) * (o.vary ?? 0.08) + (u === 1 || v === hh - 1 ? 0.06 : u === w - 1 || v === 1 ? -0.07 : 0) + grain(x, y, 32, 6) * 0.05; return mul((i + r) & 1 ? a : c, k); };
};
const planks = (pal: string[], w: number, len: number): Tex => {
  const P = pal.map(h);
  return (x, y) => { const i = Math.floor(x / w), off = Math.floor(rand(i, 3) * len), j = Math.floor(stripe(y + off, N) / len), u = stripe(x, w), v = stripe(y + off, len), c = P[Math.floor(rand(i, j, 7) * P.length)]; if (u === 0 || v === 0) return mul(c, 0.62); const g = Math.sin((u + grain(x, y, 64, 11 + i) * 14) * 1.5) * 0.035 + grain(x * 4, y, 32, 12) * 0.12; return mul(c, 1 + g + (u === 1 ? 0.06 : 0)); };
};
const speck = (base: string, g: number, s: number, dot = 0.06, seed = 1): Tex => { const c = h(base); return (x, y) => mul(c, 1 + grain(x, y, s, seed) * g + (rand(x, y, seed) - 0.5) * dot); };

export const SURFACES: Record<string, Tex> = {
  wall_cream: wall("#cdbd9d", { low: [62, "#e4decd"] }), wall_sage: wall("#93a488", { seed: 2 }), wall_kitchen: wall("#d8c48f", { seed: 3 }),
  wall_navy: wall("#48607c", { low: [62, "#8a6644"], trim: "#7a5838", seed: 4 }), wall_rose: wall("#b88f86", { seed: 5, pattern: (x, y) => (stripe(x, 32) < 2 ? 0.07 : 0) + (stripe(x + 16, 32) < 1 ? -0.06 : 0) + (void y, 0) }),
  wall_sky: wall("#7ea3b8", { seed: 6, pattern: (x, y) => { const a = stripe(x, 64) - 32, b = stripe(y + (Math.floor(x / 64) % 2) * 32, 64) - 32; return Math.abs(a) + Math.abs(b) < 5 ? 0.2 : 0; } }),
  wall_tile: (() => { const a = tiles("#a9c4c4", "#7f9696", 16, 16), b = wall("#d6dcd8"); return (x, y) => (y < 90 ? a(x, y) : y < 94 ? h("#5d8288") : b(x, y)); })(),
  wall_raw: (() => { const a = tiles("#9a9a96", "#7d7d79", 32, 16, { bond: true, vary: 0.1 }); return a; })(),
  wall_office: (() => { const a = wall("#b9bec4", { trim: "#33404f", seed: 7 }); return (x, y) => (y >= 74 && y < 86 ? h(y === 74 || y === 85 ? "#1b2a40" : "#2b4468") : y >= 167 && y < 173 ? a(x, 100) : a(x, y)); })(),
  brick: tiles("#8a4c3c", "#5b4a44", 16, 8, { bond: true, vary: 0.3 }),
  siding: (x, y) => { const v = stripe(y, 13), c = h("#b7bdb9"); return mul(c, (v === 0 ? 0.62 : v === 12 ? 1.06 : 0.92 + v * 0.008) + grain(x, y, 64, 3) * 0.08); },
  stone: tiles("#84827c", "#5f5d58", 32, 16, { bond: true, vary: 0.2 }),
  floor_oak: planks(["#9a7046", "#a67b4f", "#8d653e", "#a07549", "#94693f"], 10, 88), deck: planks(["#6e5a45", "#776250", "#66523f"], 9, 128),
  floor_tile: tiles("#c9c5bb", "#8f8b82", 32, 32, { alt: "#b5b0a4", vary: 0.05 }), floor_vinyl: tiles("#8e979c", "#7c8589", 64, 64, { alt: "#868f94", vary: 0.03 }),
  carpet: (x, y) => mul(h("#8a7a68"), 1 + (rand(x, y, 8) - 0.5) * 0.2 + ((x + y) & 1 ? 0.03 : -0.03) + grain(x, y, 64, 9) * 0.1), carpet_blue: (x, y) => mul(h("#48566a"), 1 + (rand(x, y, 8) - 0.5) * 0.2 + (stripe(x, 32) === 0 || stripe(y, 32) === 0 ? -0.12 : 0)),
  concrete: (x, y) => mul(h("#8b8a86"), 1 + grain(x, y, 64, 10) * 0.28 + (rand(x, y, 3) - 0.5) * 0.06 + (stripe(x, 128) === 0 || stripe(y, 128) === 0 ? -0.3 : 0)),
  asphalt: speck("#4b4d52", 0.25, 64, 0.24, 11), path: tiles("#a19d93", "#75716a", 64, 64, { vary: 0.08 }),
  grass: (x, y) => { const g = grain(x, y, 32, 12) * 0.5 + (rand(x, y, 5) - 0.5) * 0.3; return mul(h("#4c6b38"), 1 + g + (rand(x, y >> 1, 6) > 0.93 ? 0.25 : 0)); },
  sand: speck("#a08a63", 0.3, 32, 0.18, 13), stripe: () => h("#d8b13a"),
  ceil: (x, y) => mul(h("#dedbd2"), 1 + grain(x, y, 64, 14) * 0.05 + (rand(x, y, 7) - 0.5) * 0.05), ceil_raw: speck("#77777a", 0.12, 64, 0.05, 15),
  ceil_panel: (x, y) => { const u = stripe(x, 64), v = stripe(y, 64); return u < 2 || v < 2 ? h("#a9adaf") : mul(h("#d5d6d2"), 1 + (rand(x, y, 6) > 0.94 ? -0.14 : 0) + (u === 2 || v === 2 ? -0.08 : 0)); },
  trim: (x, y) => mul(h("#e2ddd0"), 0.97 + grain(x, y, 32, 16) * 0.05), stair: planks(["#8a623b", "#7f5934"], 256, 256), rail: (x, y) => mul(h("#e0dacb"), 0.95 + (stripe(x, 16) < 2 ? -0.12 : 0) + (void y, 0)),
  wall_motel: wall("#a88f6a", { low: [58, "#6d4a34"], trim: "#5b3c2a", seed: 21, pattern: (x, y) => { const a = stripe(x, 32) - 16, b = stripe(y + (Math.floor(x / 32) % 2) * 16, 32) - 16, d = Math.abs(a) + Math.abs(b); return d < 3 ? 0.16 : d > 6 && d < 8 ? -0.09 : 0; } }),
  wall_mustard: wall("#b59a58", { trim: "#6b4c33", seed: 22, pattern: (x) => (stripe(x, 16) < 3 ? -0.08 : 0) }), wall_lobby: wall("#8fa79b", { low: [58, "#cfc6b0"], trim: "#7a5c40", seed: 23 }),
  carpet_motel: (x, y) => { const a = stripe(x, 64) - 32, b = stripe(y, 64) - 32, d = Math.abs(a) + Math.abs(b), k = 1 + (rand(x, y, 8) - 0.5) * 0.16 + grain(x, y, 64, 24) * 0.12; return mul(h(d < 7 ? "#a5793c" : d > 26 && d < 31 ? "#8a5a34" : "#5e2f2c"), k); },
  stucco: (x, y) => mul(h("#b9a585"), 1 + grain(x, y, 32, 25) * 0.16 + (rand(x, y, 26) - 0.5) * 0.1 + (stripe(y, 192) < 6 ? -0.28 : stripe(y, 192) < 8 ? 0.08 : 0)), stucco_low: (() => { const a = tiles("#86523e", "#5b463e", 16, 8, { bond: true, vary: 0.26 }); return (x: number, y: number) => (y > 184 ? mul(h("#cfc3a8"), y === 185 ? 0.7 : 1) : a(x, y)); })(), gravel: speck("#77746d", 0.3, 32, 0.34, 27),
  // 냉동 창고: 골판 벽, 단열 판, 통로의 쇠살, 광 낸 바닥
  wall_ware: (x, y) => { const u = stripe(x, 16); return mul(h("#8d969b"), (u < 2 ? 0.74 : u < 4 ? 0.88 : u > 13 ? 1.08 : 1) + grain(x, y, 64, 31) * 0.14 + (stripe(y, 128) < 2 ? -0.14 : 0) + (rand(x, y, 32) - 0.5) * 0.03); },
  wall_panel: (x, y) => { const u = stripe(x, 64); return mul(h("#dfe6e9"), (u === 0 ? 0.66 : u === 1 ? 0.86 : u === 63 ? 1.05 : 1) + grain(x, y, 64, 33) * 0.07 + (y < 22 ? grain(x, y, 16, 34) * 0.2 - 0.05 : 0)); },
  ceil_deck: (x, y) => { const v = stripe(y, 16); return mul(h("#5f666d"), (v < 3 ? 0.66 : v < 5 ? 0.86 : 1) + (stripe(x, 128) < 6 ? -0.24 : 0) + grain(x, y, 64, 35) * 0.1); },
  floor_ware: (x, y) => mul(h("#7c8480"), 1 + grain(x, y, 64, 36) * 0.24 + (rand(x, y, 37) - 0.5) * 0.05 + (stripe(x, 256) < 1 || stripe(y, 256) < 1 ? -0.3 : 0) + (rand(x >> 3, y >> 1, 38) > 0.985 ? -0.13 : 0)),
  floor_frost: (x, y) => mul(h("#aebac0"), 1 + grain(x, y, 32, 39) * 0.34 + grain(x, y, 8, 40) * 0.1 + (rand(x, y, 41) > 0.95 ? 0.16 : 0)),
  grate: (x, y) => { const u = stripe(x, 8), v = stripe(y, 4); return mul(h("#6a7076"), u < 2 ? 1.1 : v < 2 ? 0.9 : 0.3); }, steel_y: speck("#c99a2a", 0.14, 32, 0.08, 42),
  siding_ware: (x, y) => { const u = stripe(x, 20), y4 = stripe(y, 256); return mul(h(y4 > 200 && y4 < 236 ? "#2f6b70" : "#a9b2b6"), (u < 2 ? 0.7 : u < 4 ? 0.88 : 1) + grain(x, y, 64, 43) * 0.1); },
  // 훈련용 건물: 합판을 나사로 박은 벽. 2.44미터마다 이음매
  wall_ply: (x, y) => { const u = stripe(x, 78), v = stripe(y, 156), e = Math.min(u, 77 - u), q = h(rand(Math.floor(x / 78), 5) > 0.5 ? "#a8946f" : "#a08c68"); if (u === 0 || v === 0) return mul(q, 0.55); if ((e === 3 || u === 39) && stripe(y, 26) === 13) return h("#5a5148"); return mul(q, 1 + Math.sin((y * 0.22 + grain(x, y, 64, 51) * 9 + grain(x, y, 16, 52) * 2)) * 0.04 + grain(x, y * 2, 32, 53) * 0.07 + (rand(x, y, 54) - 0.5) * 0.04 + (y < 6 ? -0.1 : 0)); },
  // 금융 센터: 대리석 바닥, 나무 징두리 벽, 금고의 철판, 바깥의 석회암, 회색 카펫
  floor_marble: (() => { const a = tiles("#cdc6b8", "#a59d8d", 64, 64, { alt: "#c2bbac", vary: 0.03 }); return (x: number, y: number) => { const v = Math.abs(grain(x, y, 64, 51) + grain(x, y, 32, 52) * 0.5); return mul(a(x, y), v < 0.018 ? 0.84 : 1 + grain(x, y, 32, 53) * 0.07); }; })(),
  wall_bank: wall("#c9c0ab", { low: [66, "#6a4630"], trim: "#54361f", seed: 54 }),
  wall_vault: (x, y) => { const u = stripe(x, 64), v = stripe(y, 64), e = Math.min(u, v); return mul(h("#7e868d"), (e === 0 ? 0.55 : e === 1 ? 1.12 : 1) + grain(x, y, 64, 55) * 0.12 + ((u === 6 || u === 58) && (v === 6 || v === 58) ? -0.35 : 0)); },
  limestone: tiles("#bdb4a0", "#8f8775", 64, 32, { bond: true, vary: 0.07 }),
  carpet_grey: (x, y) => mul(h("#5f6468"), 1 + (rand(x, y, 8) - 0.5) * 0.18 + (stripe(x, 32) === 0 || stripe(y, 32) === 0 ? -0.1 : 0) + ((Math.floor(x / 32) + Math.floor(y / 32)) & 1 ? 0.05 : 0)),
  // 염색공장: 물든 바닥, 칠이 벗겨진 벽, 이끼 낀 배수로, 그을린 벽돌, 젖은 마당
  floor_dye: (x, y) => { const a = grain(x, y, 64, 61), b = grain(x, y, 64, 62), c = h("#77736c"), k = 1 + grain(x, y, 32, 63) * 0.3 + (rand(x, y, 64) - 0.5) * 0.06; const t: C3 = a > 0.13 ? h("#7c3a34") : b > 0.14 ? h("#35506f") : a < -0.16 ? h("#8a7430") : c, m = a > 0.13 ? Math.min(0.6, (a - 0.13) * 6) : b > 0.14 ? Math.min(0.6, (b - 0.14) * 6) : a < -0.16 ? Math.min(0.5, (-0.16 - a) * 6) : 0; return [0, 1, 2].map((i) => (c[i] * (1 - m) + t[i] * m) * k) as C3; },
  wall_dye: (() => { const a = tiles("#a9aca4", "#83867f", 32, 16, { bond: true, vary: 0.08 }); return (x: number, y: number) => { const p = grain(x, y, 64, 65); return y < 84 ? (p > 0.1 ? a(x, y) : mul(h("#4f6f66"), 1 + grain(x, y, 32, 66) * 0.16 + (y > 80 ? -0.2 : 0))) : mul(a(x, y), 1 + p * 0.25); }; })(),
  wall_plant: wall("#b8b6a4", { low: [70, "#5d7a6e"], trim: "#3f5149", seed: 67 }), wall_dorm: wall("#c2b795", { low: [58, "#8b9a86"], trim: "#6a5a42", seed: 68 }),
  wall_lab: (x, y) => { const u = stripe(x, 96), f = Math.sin(x * 0.19 + grain(x, y, 64, 69) * 9); return mul(h("#c8cfca"), (u < 2 ? 0.7 : 1) + f * 0.05 + grain(x, y, 32, 70) * 0.16 + (y < 20 ? -0.12 : 0)); },
  wall_drain: (() => { const a = tiles("#6f736c", "#4d514b", 32, 16, { bond: true, vary: 0.16 }); return (x: number, y: number) => { const p = grain(x, y, 32, 71) + (y < 50 ? (50 - y) * 0.008 : 0); return p > 0.16 ? mul(h("#3f5137"), 1 + grain(x, y, 16, 72) * 0.5) : a(x, y); }; })(),
  floor_drain: (x, y) => { const p = grain(x, y, 64, 73); return mul(h(p > 0.06 ? "#3c4541" : "#61645e"), 1 + grain(x, y, 32, 74) * 0.3); },
  brick_old: (() => { const a = tiles("#7a4536", "#564640", 16, 8, { bond: true, vary: 0.34 }); return (x: number, y: number) => mul(a(x, y), 1 + grain(x, y, 64, 75) * 0.5 + (stripe(x + 90, 256) < 20 ? -0.1 : 0)); })(),
  yard: (x, y) => { const p = grain(x, y, 64, 76); return mul(h(p > 0.14 ? "#3b4147" : p < -0.2 ? "#5d5a45" : "#5c5c58"), 1 + grain(x, y, 32, 77) * 0.3 + (rand(x, y, 78) - 0.5) * 0.14 + (stripe(x, 256) < 2 || stripe(y, 256) < 2 ? -0.3 : 0)); },
  roof: (x, y) => { const r = Math.floor(y / 12), u = stripe(x + (r % 2) * 8, 16), v = stripe(y, 12); return mul(h("#4a4550"), (u === 0 || v === 0 ? 0.6 : 1) + (rand(Math.floor((x + (r % 2) * 8) / 16), r, 3) - 0.5) * 0.25); },
};
/** 벽과 바닥의 윤기 (0 무광, 1 거울). */
const GLOSSY: Record<string, number> = { floor_marble: 0.66, wall_vault: 0.5, limestone: 0.08, floor_oak: 0.42, floor_ware: 0.36, wall_panel: 0.3, floor_frost: 0.5, floor_tile: 0.55, floor_vinyl: 0.5, stair: 0.35, wall_tile: 0.5, trim: 0.25, rail: 0.25, concrete: 0.12, deck: 0.08, stone: 0.1, floor_dye: 0.5, floor_drain: 0.8, yard: 0.42, wall_lab: 0.6, wall_dye: 0.2 };
export const LAYER: Record<string, number> = Object.fromEntries(Object.keys(SURFACES).map((k, i) => [k, i]));
/** 모든 무늬를 한 줄로 이은 RGBA. */
export function paintSurfaces(used: Set<string>): { size: number; depth: number; data: Uint8Array } {
  const names = Object.keys(SURFACES), data = new Uint8Array(N * N * 4 * names.length);
  names.forEach((n, l) => { if (!used.has(n)) return; const f = SURFACES[n]; let o = l * N * N * 4; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = f(x, y); data[o++] = Math.min(255, c[0]); data[o++] = Math.min(255, c[1]); data[o++] = Math.min(255, c[2]); data[o++] = 255 - Math.round((GLOSSY[n] ?? 0) * (0.75 + 0.5 * rand(x >> 1, y >> 1, 21)) * 55); } });
  return { size: N, depth: names.length, data };
}
void K;
