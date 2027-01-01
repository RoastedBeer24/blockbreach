// 총과 손에 쥐는 장비를 짓는 도구. 1단위가 1센티미터, 총구는 -Z.
// 둥근 것은 블록을 돌려 겹친 팔각으로, 굽은 것은 짧은 토막을 이어 만든다.
// 칠의 투명도에는 윤기를 담는다 (255 = 무광, 200 = 거울). 셰이더가 읽어 빛을 되비춘다.
import { hash, on, ramp, sculpt, type Paint, type Ramp } from "./kit";
import type { BoneDef, ModelDef, RGBA, Texel, V3 } from "./types";

export const G = {
  alu: ramp("#101113", "#1b1c1f", "#292b2f", "#3a3d42", "#5a5e65"), steel: ramp("#0d0e10", "#17191c", "#24272b", "#383c42", "#656a72"), poly: ramp("#0b0b0c", "#141415", "#1d1e1f", "#292a2c", "#3e4043"),
  bright: ramp("#4a4f55", "#6b7178", "#8d949b", "#b2b8be", "#dfe3e6"), brass: ramp("#5e4418", "#8a6626", "#b48a3a", "#d6ae58", "#f3d994"), copper: ramp("#4e2416", "#7a3c24", "#a45a38", "#c57f58", "#e4ab86"), rubber: ramp("#0a0a0b", "#111112", "#19191a", "#232425", "#303133"),
  orange: ramp("#7a2c06", "#a8420a", "#d25c12", "#ee7c28", "#ffa45e"), yellow: ramp("#8a6608", "#b88a0c", "#e0ae14", "#f2c934", "#fbe27a"), red: ramp("#560f12", "#7d181b", "#a62626", "#c94238", "#e27a68"), glove: ramp("#121314", "#1b1c1e", "#27292b", "#35383b", "#4b4f53"), sleeve: ramp("#0f1624", "#182338", "#22314c", "#304263", "#456088"),
  wood: ramp("#3a1c0e", "#5a2e16", "#7c4422", "#9c5e33", "#bd8150"), walnut: ramp("#2a1710", "#40251a", "#573625", "#714a34", "#8d654a"), white: ramp("#8e9296", "#b2b6ba", "#d2d5d7", "#eceeef", "#ffffff"), tan: ramp("#5b4a34", "#786447", "#94805e", "#b09b78", "#ccb996"),
};
const shade = (r: Ramp, v: number): RGBA => { const q = Math.max(0, Math.min(r.length - 1, v * (r.length - 1))), i = Math.min(r.length - 2, Math.floor(q)), k = q - i; return [0, 1, 2].map((c) => r[i][c] + (r[i + 1][c] - r[i][c]) * k).concat(255) as RGBA; };
export const gloss = (c: RGBA, g: number): RGBA => [c[0], c[1], c[2], 255 - Math.round(g * 55)];
export interface Look { v?: number; g?: number; n?: number; w?: number; px?: number; /** 이어 붙이는 토막: 이음매 쪽 모서리는 닳지 않는다 */ long?: boolean }
type Extra = (t: Texel, p: ReturnType<typeof on>) => number | RGBA | null | undefined;
/** 재질 하나. v 밝기, g 윤기, n 얼룩, w 모서리가 닳은 정도. extra는 밝기를 더하거나 색을 바꾼다. */
export const mat = (r: Ramp, o: Look = {}, extra?: Extra): Paint => Object.assign(((t) => {
  const p = on(t), k = o.px ?? 6, a = hash(Math.floor(t.x * k), Math.floor(t.y * k) + t.nx * 3, Math.floor(t.z * k) + t.ny * 7), b = hash(Math.floor(t.x * 1.1), Math.floor(t.y * 1.1), Math.floor(t.z * 1.1));
  const e = o.long ? (p.n === 1 ? 9 : p.side) : Math.min(p.side, p.top, p.low), small = Math.min(p.w, p.h) < 0.5; let v = (o.v ?? 0.45) + (a - 0.5) * (o.n ?? 0.07) + (b - 0.5) * (o.n ?? 0.07) * 0.8, g = o.g ?? 0.3;
  if (!small && e < 0.17) { const w = (o.w ?? 0.16) * (0.35 + b * 0.9 + a * 0.3); v += w; g += w * 0.6; }
  const x = extra?.(t, p); if (Array.isArray(x)) return x[3] === 255 ? gloss(x, g) : x; if (x) v += x;
  return gloss(shade(r, v), Math.max(0, Math.min(1, g)));
}) as Paint, { fine: (extra as { fine?: number } | undefined)?.fine });
// 3x5 글자. 다섯 줄을 여덟 진수로 적는다
export const FONT: Record<string, string> = { A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553", H: "55755", I: "72227", J: "11152", K: "55655", L: "44447", M: "57755", N: "65555", O: "25552", P: "65644", Q: "25563", R: "65655", S: "34216", T: "72222", U: "55557", V: "55552", W: "55775", X: "55255", Y: "55222", Z: "71247", "0": "75557", "1": "26227", "2": "61247", "3": "61216", "4": "55711", "5": "74616", "6": "34757", "7": "71122", "8": "75757", "9": "75716", ".": "00002", "-": "00700", "&": "25257", "/": "11244" };
/** 옆면에 새긴 글. side -1은 왼쪽 면(총구가 왼쪽), 1은 오른쪽 면. z는 글이 시작하는 자리, y는 윗줄, k는 한 점의 크기. */
export const engrave = (list: { s: string; side: 1 | -1; z: number; y: number; k?: number; c?: RGBA }[], base?: Extra): Extra => Object.assign(((t, p) => {
  for (const l of list) { if (t.nx * l.side < 0.5) continue; const k = l.k ?? 0.17, u = (l.side < 0 ? t.z - l.z : l.z - t.z) / k, v = (l.y - t.y) / k; if (u < 0 || v < 0 || v >= 5) continue; const c = FONT[l.s[Math.floor(u / 4)]]; if (!c || u % 4 >= 3) continue; if ((+c[Math.floor(v)] >> (2 - Math.floor(u % 4))) & 1) return l.c ?? [150, 154, 158, 254]; }
  return base?.(t, p);
}) as Extra, { fine: Math.min(14, 1.7 / Math.min(...list.map((l) => l.k ?? 0.17), 1)) });
export const M = {
  alu: mat(G.alu, { v: 0.46, g: 0.34 }), aluDark: mat(G.alu, { v: 0.3, g: 0.3 }), steel: mat(G.steel, { v: 0.5, g: 0.58, w: 0.24 }), blued: mat(G.steel, { v: 0.42, g: 0.72, w: 0.3, n: 0.04 }), poly: mat(G.poly, { v: 0.5, g: 0.14, w: 0.1, n: 0.12 }), rubber: mat(G.rubber, { v: 0.5, g: 0.06, w: 0.08, n: 0.1 }), bright: mat(G.bright, { v: 0.5, g: 0.9, w: 0.2, n: 0.05 }), bolt: mat(G.bright, { v: 0.3, g: 0.8, w: 0.3 }), brass: mat(G.brass, { v: 0.55, g: 0.8, w: 0.2 }), copper: mat(G.copper, { v: 0.55, g: 0.7 }), hole: (() => [5, 5, 6, 255]) as Paint, lens: (() => [255, 250, 235, 200]) as Paint, glass: mat(G.steel, { v: 0.35, g: 1, n: 0, w: 0 }), red: mat(G.red, { v: 0.5, g: 0.35 }), yellow: mat(G.yellow, { v: 0.55, g: 0.3, w: 0.12 }), white: mat(G.white, { v: 0.7, g: 0.2 }),
  polyLong: mat(G.poly, { v: 0.48, g: 0.16, w: 0.1, n: 0.12, long: true }), grip: mat(G.poly, { v: 0.42, g: 0.1, w: 0.06, long: true }, (_t, p) => ((Math.floor(p.u * 5) + Math.floor(p.v * 5)) & 1 ? 0.14 : -0.1)),
  /** 미끄럼막이 점무늬 */
  stipple: mat(G.poly, { v: 0.42, g: 0.1, w: 0.08 }, (t, p) => ((Math.floor(p.u * 5) + Math.floor(p.v * 5)) & 1 ? 0.14 : -0.1)),
  ribs: mat(G.rubber, { v: 0.5, g: 0.08 }, (_t, p) => (p.v % 0.9 < 0.3 ? -0.4 : 0.06)),
  /** 레일의 이. 윗면에 홈마다 번호가 새겨져 있다 */
  rail: mat(G.alu, { v: 0.5, g: 0.36, w: 0.22 }),
};
/** G33의 경첩: 레일 윗면에서 오른쪽과 위로 (cm). 젖히면 이 축으로 돈다. */
export const FLIP = { x: 2.3, y: 0.95 };
export type Build = ReturnType<typeof builder>;
export function builder() {
  const S = sculpt(), { add } = S, T8 = Math.tan(Math.PI / 8);
  /** 팔각 기둥. axis를 따라 a에서 b까지. (u, v)는 나머지 두 축의 가운데 (z축이면 x,y / x축이면 y,z / y축이면 x,z). */
  const tube = (bone: string, axis: "x" | "y" | "z", u: number, v: number, r: number, a: number, b: number, p: Paint, n = 4) => {
    const w = r * Math.tan(Math.PI / (2 * n));
    for (let i = 0; i < n; i++) { const d = (i * 180) / n; if (axis === "z") add(bone, [u - w, v - r, a], [u + w, v + r, b], p, i ? [0, 0, d] : undefined); else if (axis === "x") add(bone, [a, u - r, v - w], [b, u + r, v + w], p, i ? [d, 0, 0] : undefined); else add(bone, [u - w, a, v - r], [u + w, b, v + r], p, i ? [0, d, 0] : undefined); }
  };
  /** 속이 빈 고리. */
  const ring = (bone: string, axis: "x" | "y" | "z", u: number, v: number, ri: number, ro: number, a: number, b: number, p: Paint, skip: number[] = []) => {
    const w = ro * T8 + 0.01; for (let i = 0; i < 8; i++) { if (skip.includes(i)) continue; const d = i * 45; if (axis === "z") add(bone, [u - w, v + ri, a], [u + w, v + ro, b], p, i ? [0, 0, d] : undefined, [u, v, (a + b) / 2]); else if (axis === "x") add(bone, [a, u + ri, v - w], [b, u + ro, v + w], p, i ? [d, 0, 0] : undefined, [(a + b) / 2, u, v]); else add(bone, [u - w, a, v + ri], [u + w, b, v + ro], p, i ? [0, d, 0] : undefined, [u, (a + b) / 2, v]); }
  };
  /** 옆에서 본 (y, z) 점들을 잇는 토막. hw는 반폭, th는 두께(점마다 줄 수 있다). */
  const strip = (bone: string, pts: [number, number][], th: number | number[], hw: number | number[], p: Paint, x = 0, over = 0.06) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [y0, z0] = pts[i], [y1, z1] = pts[i + 1], dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dy, dz) + over * 2, t = Array.isArray(th) ? (th[i] + th[i + 1]) / 2 : th, w = Array.isArray(hw) ? (hw[i] + hw[i + 1]) / 2 : hw, my = (y0 + y1) / 2, mz = (z0 + z1) / 2, a = (Math.atan2(-dz, -dy) * 180) / Math.PI;
      add(bone, [x - w, my - l / 2, mz - t / 2], [x + w, my + l / 2, mz + t / 2], p, Math.abs(a) > 0.05 ? [a, 0, 0] : undefined);
    }
  };
  /** 옆모습을 따라 z로 저민 덩어리 (개머리판). 줄마다 [z, 윗선, 아랫선, 반폭]. 모서리는 한 겹 덧대어 둥글린다. */
  const loft = (bone: string, pts: [number, number, number, number][], p: Paint, step = 0.75) => {
    for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], C = pts[i + 1], n = Math.max(1, Math.round((C[0] - A[0]) / step)); for (let j = 0; j < n; j++) { const k = (j + 0.5) / n, q = A.map((v, m) => v + (C[m] - v) * k), z0 = A[0] + ((C[0] - A[0]) * j) / n, z1 = A[0] + ((C[0] - A[0]) * (j + 1)) / n; add(bone, [-q[3], q[2] + 0.45, z0], [q[3], q[1] - 0.45, z1], p); add(bone, [-q[3] * 0.72, q[2], z0], [q[3] * 0.72, q[1], z1], p); } }
  };
  /** 피카티니 레일. 받침 한 줄과 1센티미터마다의 이. face는 이가 솟는 쪽. */
  const rail = (bone: string, face: "up" | "down" | "left" | "right", at: number, c: number, z0: number, z1: number, p: Paint = M.rail) => {
    const put = (hw: number, lo: number, hi: number, a: number, b: number) => face === "up" ? add(bone, [c - hw, at + lo, a], [c + hw, at + hi, b], p) : face === "down" ? add(bone, [c - hw, at - hi, a], [c + hw, at - lo, b], p) : face === "right" ? add(bone, [at + lo, c - hw, a], [at + hi, c + hw, b], p) : add(bone, [at - hi, c - hw, a], [at - lo, c + hw, b], p);
    put(0.78, 0, 0.42, z0, z1); for (let z = z0 + 0.2; z < z1 - 0.5; z += 1) put(1.06, 0.36, 0.74, z, z + 0.55);
  };
  /** Aimpoint Micro T-2. y는 조준축, z는 가운데. base는 레일의 윗면. */
  const t2 = (y: number, z: number, base: number, bone = "body") => {
    const a = M.alu, d = M.aluDark; ring(bone, "z", 0, y, 1.27, 1.6, z - 3.1, z + 3.1, a); ring(bone, "z", 0, y, 1.22, 1.72, z - 3.5, z - 2.7, d); ring(bone, "z", 0, y, 1.22, 1.7, z + 2.8, z + 3.4, d);
    add(bone, [-1.35, y - 2.05, z - 2.1], [1.35, y - 1.5, z + 2.1], a); add(bone, [-1.05, base + 0.55, z - 1.9], [1.05, y - 2.0, z + 1.7], mat(G.alu, { v: 0.42, g: 0.3 }, (t, p) => (Math.abs(t.nx) > 0.5 && p.side > 0.7 && p.v > 0.4 && p.top > 0.3 ? -0.5 : 0))); add(bone, [-1.3, base - 0.55, z - 2.3], [1.3, base + 0.6, z + 2.1], a);
    tube(bone, "y", 0, z - 0.4, 0.74, y + 1.55, y + 2.3, d); add(bone, [-0.1, y + 2.28, z - 0.95], [0.1, y + 2.34, z + 0.15], M.hole); tube(bone, "x", y, z + 0.1, 1.02, 1.55, 2.65, d); tube(bone, "x", y, z + 0.1, 0.8, 2.62, 2.85, a); add(bone, [2.83, y - 0.12, z - 0.5], [2.9, y + 0.12, z + 0.7], M.hole);
    tube(bone, "x", base + 0.05, z - 1.3, 0.34, 1.3, 1.95, M.steel); tube(bone, "x", base + 0.05, z + 1.1, 0.34, 1.3, 1.95, M.steel); add(bone, [-1.72, y - 0.5, z - 0.5], [-1.6, y + 0.4, z + 1.8], mat(G.alu, { v: 0.4 }, engrave([{ s: "T-2", side: -1, z: z - 0.2, y: y + 0.3, k: 0.13 }])));
  };
  /** SureFire 웨폰 라이트. (x, y)는 축, z0은 렌즈가 있는 앞. */
  const light = (x: number, y: number, z0: number, long: number, r = 1.12, bone = "body") => {
    ring(bone, "z", x, y, r * 0.98, r + 0.42, z0, z0 + 1.1, M.alu); tube(bone, "z", x, y, r * 0.98, z0 + 0.25, z0 + 0.7, M.lens); tube(bone, "z", x, y, r + 0.3, z0 + 1.1, z0 + 2.9, M.alu); for (let i = 0; i < 4; i++) ring(bone, "z", x, y, r, r + 0.38, z0 + 1.35 + i * 0.42, z0 + 1.55 + i * 0.42, M.aluDark);
    tube(bone, "z", x, y, r, z0 + 2.9, z0 + long - 1.8, mat(G.alu, { v: 0.44, g: 0.34 }, engrave([{ s: "SUREFIRE", side: x < 0 ? -1 : 1, z: x < 0 ? z0 + 3.4 : z0 + 3.4 + 5.2, y: y + 0.32, k: 0.13 }]))); tube(bone, "z", x, y, r + 0.16, z0 + long - 1.8, z0 + long, M.aluDark); tube(bone, "z", x, y, 0.62, z0 + long, z0 + long + 0.35, M.rubber);
  };
  /** 속이 빈 탄창 집: 네 벽과 어두운 안쪽. hole은 안쪽 치수 (x 반폭, z 앞뒤). */
  const well = (x: number, y0: number, y1: number, z0: number, z1: number, hx: number, hz0: number, hz1: number, p: Paint, rot?: [number, number, number], pivot?: [number, number, number]) => {
    const dark = mat(G.steel, { v: 0.12, g: 0.25, w: 0, n: 0.05 }); add("body", [-x, y0, z0], [-hx, y1, z1], p, rot, pivot); add("body", [hx, y0, z0], [x, y1, z1], p, rot, pivot); add("body", [-hx, y0, z0], [hx, y1, hz0], p, rot, pivot); add("body", [-hx, y0, hz1], [hx, y1, z1], p, rot, pivot);
    for (const s of [-1, 1]) add("body", [s > 0 ? hx - 0.03 : -hx, y0 + 0.5, hz0], [s > 0 ? hx : -hx + 0.03, y1, hz1], dark, rot, pivot); add("body", [-hx, y1 - 0.12, hz0], [hx, y1, hz1], M.hole, rot, pivot);
  };
  /** EOTech EXPS3. y는 창의 가운데, z는 가운데, base는 레일의 윗면. */
  const exps = (y: number, z: number, base: number, bone: string) => {
    const a = M.alu, d = M.aluDark; add(bone, [-1.5, base - 0.55, z - 3.4], [1.5, base + 0.5, z + 3.2], a); add(bone, [-2.3, base + 0.45, z - 4], [2.3, y - 1.35, z + 4], mat(G.alu, { v: 0.44, g: 0.32 }, engrave([{ s: "EOTECH", side: -1, z: z - 3, y: base + 1.7, k: 0.17 }, { s: "EXPS3", side: 1, z: z + 2.6, y: base + 1.7, k: 0.15 }]))); add(bone, [-1.9, y - 1.45, z - 3.6], [1.9, y - 1.15, z + 1.4], d);
    for (const x of [-1, 1]) { add(bone, [x > 0 ? 1.75 : -2.15, y - 1.4, z - 2.6], [x > 0 ? 2.15 : -1.75, y + 1.25, z + 1.2], a); add(bone, [x > 0 ? 1.45 : -2.1, y + 0.95, z - 2.6], [x > 0 ? 2.1 : -1.45, y + 1.55, z + 1.2], a, [0, 0, x * -34], [x * 1.85, y + 1.2, z]); } add(bone, [-1.6, y + 1.3, z - 2.6], [1.6, y + 1.7, z + 1.2], a);
    for (const [Y, k] of [[y - 1.9, 0.5], [y - 2.6, 0.5]] as const) tube(bone, "x", Y, z + 2.6, 0.34, -2.55, -2.25, M.rubber), void k; add(bone, [2.2, base - 0.1, z - 1.4], [2.75, base + 0.5, z + 1.8], M.steel); tube(bone, "z", 0, y - 2.4, 0.8, z - 4.25, z - 3.9, d);
  };
  /** L3Harris PEQ-15. 레일 위에 얹는다. base는 레일의 윗면, z0은 앞. */
  const peq = (base: number, z0: number, bone: string) => {
    const t = mat(G.tan, { v: 0.5, g: 0.2, w: 0.12 }, engrave([{ s: "AN/PEQ-15", side: -1, z: z0 + 2.4, y: base + 1.8, k: 0.15, c: [40, 34, 24, 254] }])), k = M.poly; add(bone, [-1.4, base - 0.5, z0 + 3], [1.4, base + 0.6, z0 + 9], M.aluDark); add(bone, [-3.4, base + 0.5, z0 + 1.4], [3.4, base + 2.3, z0 + 11.6], t); add(bone, [-3.1, base + 2.2, z0 + 2], [3.1, base + 2.5, z0 + 11], t);
    tube(bone, "z", 1.9, base + 1.45, 1.05, z0, z0 + 2.2, k); tube(bone, "z", 1.9, base + 1.45, 0.75, z0 - 0.08, z0 + 0.2, mat(G.red, { v: 0.2, g: 1 })); for (const x of [-1.9, -0.4]) { tube(bone, "z", x, base + 1.75, 0.66, z0 + 0.6, z0 + 1.8, k); tube(bone, "z", x, base + 1.75, 0.36, z0 + 0.5, z0 + 0.7, mat(G.steel, { v: 0.2, g: 1 })); }
    tube(bone, "y", 1.6, z0 + 7.6, 0.75, base + 2.4, base + 2.85, k); tube(bone, "y", -1.6, z0 + 5, 0.55, base + 2.4, base + 2.7, k); add(bone, [2.9, base + 0.9, z0 + 9], [3.6, base + 2.1, z0 + 11.4], k);
  };
  /** Steiner OTAL-C: 옆에 붙이는 작은 레이저. (x, y)는 빛이 나오는 축, z0은 앞. */
  const otal = (x: number, y: number, z0: number, bone: string) => { const s = x < 0 ? -1 : 1, lo = Math.min(x - s * 0.9, x + s * 0.9); add(bone, [lo, y - 1.5, z0 + 0.6], [lo + 1.8, y + 0.9, z0 + 7.4], mat(G.alu, { v: 0.46, g: 0.34, w: 0.2 }, engrave([{ s: "OTAL-C", side: s, z: s < 0 ? z0 + 2 : z0 + 6.2, y: y - 0.1, k: 0.17, c: [176, 178, 180, 254] }]))); tube(bone, "z", x, y, 0.62, z0, z0 + 0.8, M.aluDark); tube(bone, "z", x, y, 0.36, z0 - 0.06, z0 + 0.2, mat(G.red, { v: 0.2, g: 1 })); add(bone, [x + s * 0.85 - 0.14, y - 0.8, z0 + 4.6], [x + s * 0.85 + 0.14, y, z0 + 6.4], M.rubber); };
  /** 소음기. (0, y)는 총열축, z1은 총구 쪽 끝(뒤), r은 반지름. */
  const can = (y: number, z1: number, long: number, r: number, name: string, bone: string) => { const c = mat(G.steel, { v: 0.4, g: 0.4, w: 0.2, n: 0.06, long: true }, engrave([{ s: name, side: -1, z: z1 - long + 3, y: y + 0.5, k: 0.14, c: [150, 152, 154, 254] }])); tube(bone, "z", 0, y, r, z1 - long, z1, c); tube(bone, "z", 0, y, r * 0.86, z1 - long - 0.35, z1 - long + 0.1, M.steel); tube(bone, "z", 0, y, 0.42, z1 - long - 0.4, z1 - long, M.hole); for (let i = 0; i < 3; i++) ring(bone, "z", 0, y, r * 0.98, r + 0.12, z1 - 1 - i * 0.7, z1 - 0.7 - i * 0.7, M.steel); };
  /** 탄창 위로 보이는 실탄. */
  const round = (bone: string, x: number, y: number, z: number, r: number, cas: number, bullet: number, rot?: V3) => { void rot; tube(bone, "z", x, y, r, z - cas, z, M.brass); tube(bone, "z", x, y, r * 0.86, z - cas - bullet * 0.55, z - cas, M.copper); tube(bone, "z", x, y, r * 0.5, z - cas - bullet, z - cas - bullet * 0.55, M.copper); };
  /** EOTech G33 배율경. 오른쪽 경첩(FLIP)으로 젖힌다. y는 광축, z는 가운데, base는 레일의 윗면. */
  const g33 = (y: number, z: number, base: number, mount: string, bone: string) => {
    const a = M.alu, d = M.aluDark, hx = FLIP.x, hy = base + FLIP.y; add(mount, [-1.35, base - 0.55, z - 2.2], [1.35, base + 0.45, z + 2], a); add(mount, [1.2, base - 0.3, z - 1.9], [hx + 0.35, base + 0.5, z + 1.7], a); tube(mount, "x", base, z - 1.2, 0.36, -2, -1.3, M.steel); tube(mount, "x", base, z + 1, 0.36, -2, -1.3, M.steel); tube(mount, "z", hx, hy, 0.5, z - 2.1, z - 0.9, M.steel); tube(mount, "z", hx, hy, 0.5, z + 0.7, z + 1.9, M.steel);
    tube(bone, "z", hx, hy, 0.48, z - 0.85, z + 0.65, d); add(bone, [-1.05, base + 0.6, z - 1.8], [hx + 0.2, base + 1.35, z + 1.5], a); add(bone, [-1.05, base + 1.2, z - 1.7], [1.05, y - 1.6, z + 1.4], mat(G.alu, { v: 0.43, g: 0.3 }, (t, p) => (Math.abs(t.nx) > 0.5 && p.side > 0.6 && p.top > 0.2 && p.low > 0.2 ? -0.35 : 0)));
    ring(bone, "z", 0, y, 1.5, 1.86, z - 4.6, z + 4.4, mat(G.alu, { v: 0.45, g: 0.34, long: true }, engrave([{ s: "EOTECH", side: -1, z: z - 2.6, y: y + 0.45, k: 0.16 }]))); ring(bone, "z", 0, y, 1.5, 2.05, z - 1.9, z + 1.6, a); ring(bone, "z", 0, y, 1.5, 2.12, z + 2.9, z + 4.9, M.ribs); ring(bone, "z", 0, y, 1.45, 2.02, z - 4.95, z - 4.1, d); tube(bone, "x", y, z - 2.9, 0.42, 1.8, 2.25, d); tube(bone, "y", 0, z - 2.9, 0.42, y + 1.8, y + 2.2, d); tube(bone, "z", 0, y, 1.46, z - 4.6, z - 4.4, M.glass);
  };
  /** Trijicon ACOG TA31. 위에 누운 붉은 광섬유가 조준점을 밝힌다. */
  const acog = (y: number, z: number, base: number, bone: string) => {
    const a = mat(G.alu, { v: 0.47, g: 0.24, w: 0.2, n: 0.1 }), d = M.aluDark; add(bone, [-1.25, base - 0.55, z - 3.6], [1.25, base + 0.5, z + 3.2], a); for (const q of [z - 2.2, z + 1.8]) { tube(bone, "x", base, q, 0.62, 1.2, 2, M.steel); tube(bone, "x", base, q, 0.34, -1.75, -1.2, M.steel); } add(bone, [-0.95, base + 0.4, z - 3], [0.95, y - 1.5, z + 2.6], mat(G.alu, { v: 0.43, g: 0.24 }, (t, p) => (Math.abs(t.nx) > 0.5 && p.side > 0.9 && p.top > 0.25 && p.low > 0.25 ? -0.4 : 0)));
    const sk = mat(G.alu, { v: 0.47, g: 0.24, w: 0.2, n: 0.1 }, engrave([{ s: "TRIJICON", side: -1, z: z - 2.9, y: y + 0.5, k: 0.15 }, { s: "ACOG 4X32", side: 1, z: z + 2.6, y: y + 0.4, k: 0.12 }])); ring(bone, "z", 0, y, 1.66, 2.15, z - 7, z - 4.2, a); tube(bone, "z", 0, y, 1.64, z - 6.7, z - 6.5, M.glass); add(bone, [-1.75, y - 1.75, z - 4.4], [1.75, y + 1.6, z + 3.2], sk); add(bone, [-1.4, y + 1.5, z - 4.2], [1.4, y + 1.95, z + 3], a); ring(bone, "z", 0, y, 1.16, 1.75, z + 3, z + 7, a); ring(bone, "z", 0, y, 1.16, 1.95, z + 5.6, z + 7.3, M.rubber);
    add(bone, [-0.34, y + 1.9, z - 4.6], [0.34, y + 2.3, z + 1.6], d); tube(bone, "z", 0, y + 2.28, 0.2, z - 4.5, z + 1.5, mat(G.red, { v: 0.85, g: 0.7, n: 0, w: 0 })); tube(bone, "x", y + 0.2, z - 0.6, 0.72, 1.7, 2.45, d); tube(bone, "y", 0, z + 2.35, 0.62, y + 1.9, y + 2.5, d);
  };
  /** Vortex Razor 1-6x24. 한 몸으로 이어진 받침, 배율 고리에는 엄지 지레가 달렸다. ring은 배율 고리의 뼈. */
  const razor = (y: number, z: number, base: number, bone: string, dial: string) => {
    const a = mat(G.tan, { v: 0.2, g: 0.3, w: 0.16 }), k = M.alu, d = M.aluDark, tb = mat(G.tan, { v: 0.2, g: 0.3, w: 0.16, long: true }, engrave([{ s: "VORTEX", side: -1, z: z + 0.1, y: y + 0.45, k: 0.17, c: [150, 146, 134, 254] }])); ring(bone, "z", 0, y, 1.3, 1.72, z - 13, z - 2.6, tb); tube(bone, "z", 0, y, 1.3, z - 12.7, z - 12.5, M.glass); ring(bone, "z", 0, y, 1.3, 1.86, z - 13.3, z - 12.3, a); tube(bone, "z", 0, y, 1.52, z - 2.8, z + 3.4, tb);
    add(bone, [-1.85, y - 1.85, z - 2.6], [1.85, y + 1.85, z + 0.6], mat(G.tan, { v: 0.2, g: 0.3, w: 0.16 }, engrave([{ s: "RAZOR HD", side: 1, z: z + 0.2, y: y + 0.4, k: 0.09, c: [150, 146, 134, 254] }]))); tube(bone, "y", 0, z - 1, 1.35, y + 1.8, y + 2.9, d); tube(bone, "x", y, z - 1, 1.35, 1.8, 2.9, d); tube(bone, "x", y, z - 1, 1.45, -3.1, -1.8, d); tube(bone, "x", y, z - 1, 1.1, -3.3, -3.05, M.steel);
    ring(bone, "z", 0, y, 1.9, 2.4, z + 6.4, z + 11, a); ring(bone, "z", 0, y, 1.9, 2.52, z + 9.2, z + 11.3, M.ribs); tube(bone, "z", 0, y, 1.9, z + 3.2, z + 4.4, a); ring(dial, "z", 0, y, 1.5, 2.34, z + 4.3, z + 6.5, mat(G.rubber, { v: 0.5, g: 0.08 }, (_t, p) => (p.u % 0.5 < 0.2 ? -0.35 : 0.05))); add(dial, [-0.3, y + 2.2, z + 4.9], [0.3, y + 3.5, z + 5.9], k); for (const r of [z - 5.4, z + 2]) { ring(bone, "z", 0, y, 1.5, 2.08, r, r + 1.8, k); add(bone, [-2.15, y - 0.25, r + 0.2], [2.15, y + 0.25, r + 1.6], k); }
    add(bone, [-0.95, base + 0.5, z - 6], [0.95, y - 1.6, z - 3.2], k); add(bone, [-0.95, base + 0.5, z + 1.4], [0.95, y - 1.6, z + 4.2], k); add(bone, [-1.3, base - 0.55, z - 8.4], [1.3, base + 0.75, z + 4.2], mat(G.alu, { v: 0.46, g: 0.34 }, (t, p) => (Math.abs(t.nx) > 0.5 && p.u % 4.2 > 1.4 && p.side > 0.5 && p.top > 0.25 && p.low > 0.25 ? -0.35 : 0))); for (const q of [z - 7, z + 2.4]) tube(bone, "x", base, q, 0.4, -2, -1.25, M.steel);
  };
  /** Aimpoint ACRO P-2: 앞뒤가 유리로 막힌 작은 상자. y는 창의 가운데, z는 가운데, base는 슬라이드의 윗면. */
  const acro = (y: number, z: number, base: number, bone: string) => {
    const a = mat(G.alu, { v: 0.44, g: 0.28, w: 0.2 }, engrave([{ s: "AIMPOINT", side: -1, z: z - 2, y: base + 0.75, k: 0.08 }, { s: "ACRO", side: 1, z: z + 1.5, y: base + 0.75, k: 0.11 }])), d = M.aluDark; add(bone, [-1.5, base - 0.05, z - 2.4], [1.5, y - 0.85, z + 2.4], a); for (const x of [-1, 1]) add(bone, [x > 0 ? 1.05 : -1.5, y - 0.9, z - 2.35], [x > 0 ? 1.5 : -1.05, y + 0.95, z + 2.35], d); add(bone, [-1.5, y + 0.9, z - 2.35], [1.5, y + 1.35, z + 2.35], a); add(bone, [-1.2, y + 1.3, z - 2], [1.2, y + 1.5, z + 2], d); tube(bone, "x", y - 0.1, z + 0.5, 0.72, -1.95, -1.45, d); for (const q of [z - 1.1, z + 0.1]) add(bone, [1.45, y - 0.45, q], [1.7, y + 0.35, q + 0.75], M.rubber);
  };
  return { ...S, otal, g33, acog, razor, acro, tube, ring, strip, loft, rail, t2, light, well, exps, peq, can, round };
}
export const tool = (name: string, extra: BoneDef[], f: (b: Build) => void, density = 5): ModelDef => { const b = builder(); f(b); for (const q of b.boxes) { const d = (q.paint as { fine?: number }).fine; if (d && d > density) q.density = d; } return { name, bones: [{ name: "body", pivot: [0, 0, 0] }, ...extra.map((q) => ({ parent: "body", ...q }))], boxes: b.boxes, anims: [], density }; };
