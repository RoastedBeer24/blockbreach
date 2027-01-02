// 진입 도구: 방탄 방패, 할리건 바, 자물쇠 따개, 폭약과 기폭기, 문 파괴용 산탄, 정찰 로봇.
import { engrave, FONT, G, M, mat, tool } from "./gunkit";
import type { Texel, ModelDef, RGBA } from "./types";

/** 방패의 크기 (cm, 손잡이가 원점, 바깥이 -Z). 규칙(sim/tools.ts)과 그림이 함께 쓴다. */
export const SHIELD = { half: 25.5, top: 38, low: -48, win: [-14, 16, 14, 34] as const, z: -7.4 };
/** 앞(-Z)이나 뒤(+Z)를 보는 면에 붙이는 글자. */
const write = (add: (b: string, a: [number, number, number], c: [number, number, number], p: ReturnType<typeof mat>) => unknown, s: string, cx: number, top: number, k: number, z: number, p: ReturnType<typeof mat>, back = false) => {
  const w = (s.length * 4 - 1) * k; [...s].forEach((ch, i) => { const f = FONT[ch === "O" ? "0" : ch]; if (!f) return; for (let r = 0; r < 5; r++) { let n = -1; for (let c = 0; c <= 3; c++) { const on = c < 3 && (+f[r] >> (2 - c)) & 1; if (on && n < 0) n = c; if (!on && n >= 0) { const a = -w / 2 + (i * 4 + n) * k, e = -w / 2 + (i * 4 + c) * k, [x0, x1] = back ? [cx + a, cx + e] : [cx - e, cx - a]; add("body", [x0, top - (r + 1) * k, z - 0.12], [x1, top - r * k, z + 0.12], p); n = -1; } } } });
};
const ink: RGBA = [206, 210, 214, 254];
const shield = tool("batshield", [], (b) => {
  const { add, tube, strip } = b, skin = mat(G.poly, { v: 0.62, g: 0.2, w: 0.2, n: 0.12 }), pad = mat(G.poly, { v: 0.36, g: 0.04, n: 0.16 }), edge = M.rubber, S = SHIELD, [x0, y0, x1, y1] = S.win;
  add("body", [x0, S.low + 1, -8.2], [x1, y0, -6.6], skin); add("body", [x0, y1, -8.2], [x1, S.top - 0.6, -6.6], skin);
  for (const s of [-1, 1]) { const p = (a: number, c: number, y: number, q: number, z0: number, z1: number, m: ReturnType<typeof mat>) => add("body", [s > 0 ? a : -c, y, z0], [s > 0 ? c : -a, q, z1], m, [0, -s * 15, 0], [s * 14, 0, -7.4]);
    p(13.7, 25.6, S.low + 1, 13, -8.2, -6.6, skin); p(13.7, 19.4, 13, S.top - 0.6, -8.2, -6.6, skin); p(25.2, 26.2, S.low + 1.4, 13, -8.6, -6.2, edge); p(19, 20, 13.6, S.top - 1, -8.6, -6.2, edge); p(19.4, 26.2, 12.4, 13.4, -8.6, -6.2, edge); p(13.7, 26, S.low, S.low + 1.4, -8.6, -6.2, edge); p(13.7, 19.8, S.top - 1, S.top, -8.6, -6.2, edge); p(15, 24.2, S.low + 4, 9, -6.7, -5.7, pad); }
  add("body", [-14, S.low, -8.6], [14, S.low + 1.4, -6.2], edge); add("body", [-14, S.top - 1, -8.6], [14, S.top, -6.2], edge);
  // 창틀과 볼트
  for (const [a, c] of [[[x0 - 1.4, y0 - 1.6, -9.2], [x1 + 1.4, y0, -5.9]], [[x0 - 1.4, y1, -9.2], [x1 + 1.4, y1 + 1.6, -5.9]], [[x0 - 1.4, y0, -9.2], [x0, y1, -5.9]], [[x1, y0, -9.2], [x1 + 1.4, y1, -5.9]]] as [[number, number, number], [number, number, number]][]) add("body", a, c, M.aluDark);
  for (const x of [-14.7, -7, 0, 7, 14.7]) for (const y of [y0 - 0.8, y1 + 0.8]) tube("body", "z", x, y, 0.5, -9.4, -5.7, M.steel); for (const y of [21, 25, 29]) for (const x of [-14.7, 14.7]) tube("body", "z", x, y, 0.5, -9.4, -5.7, M.steel);
  write(add as never, "POLICE", 0, 8, 1.75, -8.25, mat(G.white, { v: 0.78, g: 0.1, w: 0.05 }));
  // 안쪽: 팔 받침, 손잡이, 끈, 이름표
  add("body", [-13, S.low + 5, -6.7], [13, -6, -5.6], pad); add("body", [-6, -22, -5.8], [6, -8, -3.6], mat(G.poly, { v: 0.44, g: 0.05, n: 0.14 })); for (const y of [-19, -11.6]) { add("body", [-7.6, y - 1.7, -5.8], [-6, y + 1.7, -1.6], pad); add("body", [6, y - 1.7, -5.8], [7.6, y + 1.7, -1.6], pad); }
  add("body", [-9, -1.4, -6.7], [-6.2, 1.4, 1.3], M.aluDark); add("body", [6.2, -1.4, -6.7], [9, 1.4, 1.3], M.aluDark); tube("body", "x", 0, 0, 1.55, -6.6, 6.6, M.ribs); tube("body", "x", 0, 0, 1.2, -8.6, 8.6, M.steel);
  add("body", [5.6, 10.4, -6.7], [11.4, 13, -6.45], M.white); write(add as never, "IIIA", 8.5, 12.5, 0.32, -6.42, M.hole, true); write(add as never, "BATSHIELD", -7, 12.4, 0.26, -6.55, mat(G.white, { v: 0.5, g: 0.1 }), true); strip("body", [[-24, -5.4], [-30, -4.4], [-36, -5.4]], 0.5, 1.6, pad);
}, 2.2);
/** 소총 방패 (Safariland Assault II VP): 한 장으로 누른 두꺼운 판. 크기와 창의 자리는 위의 방패와 같다. */
const bunker = tool("bunker", [], (b) => {
  const { add, tube } = b, skin = mat(G.alu, { v: 0.58, g: 0.12, w: 0.24, n: 0.16 }), pad = mat(G.poly, { v: 0.34, g: 0.04, n: 0.16 }), edge = mat(G.rubber, { v: 0.62, g: 0.08, w: 0.2 }), S = SHIELD, [x0, y0, x1, y1] = S.win;
  add("body", [x0, S.low + 1.2, -9.6], [x1, y0, -5.8], skin); add("body", [x0, y1, -9.6], [x1, S.top - 1, -5.8], skin); for (const s of [-1, 1]) { const p = (a: number, c: number, y: number, q: number, z0: number, z1: number, m: ReturnType<typeof mat>) => add("body", [s > 0 ? a : -c, y, z0], [s > 0 ? c : -a, q, z1], m); const inner = s > 0 ? x1 : -x0; p(inner, 24.4, S.low + 1.2, 13, -9.6, -5.8, skin); p(inner, 19, 13, S.top - 1, -9.6, -5.8, skin); p(24.2, 25.6, S.low, 13.4, -10, -5.4, edge); p(18.8, 20, 13, S.top, -10, -5.4, edge); p(18.8, 25.6, 12.4, 13.8, -10, -5.4, edge); }
  add("body", [-25.4, S.low, -10], [25.4, S.low + 1.5, -5.4], edge); add("body", [-19.8, S.top - 1.2, -10], [19.8, S.top, -5.4], edge);
  for (const [a, c] of [[[x0 - 2.2, y0 - 2.4, -10.8], [x1 + 2.2, y0, -5]], [[x0 - 2.2, y1, -10.8], [x1 + 2.2, y1 + 2, -5]], [[x0 - 2.2, y0, -10.8], [x0, y1, -5]], [[x1, y0, -10.8], [x1 + 2.2, y1, -5]]] as [[number, number, number], [number, number, number]][]) add("body", a, c, M.aluDark); for (const x of [-15, -5, 7, 17]) for (const y of [y0 - 1.2, y1 + 1]) tube("body", "z", x, y, 0.7, -11.1, -10.6, M.steel);
  write(add as never, "POLICE", 0, 7, 1.75, -9.66, mat(G.white, { v: 0.78, g: 0.1, w: 0.05 })); for (const y of [-14, -26, -38]) add("body", [-22, y, -9.9], [22, y + 1.1, -9.5], mat(G.alu, { v: 0.42, g: 0.1 })); add("body", [-5, -23.4, -12.6], [5, -18.6, -9.6], M.poly); tube("body", "z", 0, -21, 1.9, -13.2, -12.4, M.lens);
  add("body", [-15, S.low + 5, -5.9], [15, -6, -4.8], pad); add("body", [-6, -22, -5], [6, -8, -2.8], mat(G.poly, { v: 0.44, g: 0.05, n: 0.14 })); for (const y of [-19, -11.6]) { add("body", [-7.6, y - 1.7, -5], [-6, y + 1.7, -1.4], pad); add("body", [6, y - 1.7, -5], [7.6, y + 1.7, -1.4], pad); }
  add("body", [-9, -1.4, -5.9], [-6.2, 1.4, 1.3], M.aluDark); add("body", [6.2, -1.4, -5.9], [9, 1.4, 1.3], M.aluDark); tube("body", "x", 0, 0, 1.55, -6.6, 6.6, M.ribs); tube("body", "x", 0, 0, 1.2, -8.6, 8.6, M.steel); add("body", [5.6, 9, -5.9], [13, 11.4, -5.65], M.white); write(add as never, "LEVEL III", 9.2, 10.9, 0.2, -5.6, M.hole, true);
}, 2.2);
const halligan = tool("halligan", [], (b) => {
  const { add, tube, strip } = b, st = mat(G.steel, { v: 0.62, g: 0.5, w: 0.5, n: 0.12 }), pol = mat(G.bright, { v: 0.42, g: 0.7, w: 0.3 });
  tube("body", "z", 0, 0, 1.15, -34, 18, mat(G.steel, { v: 0.62, g: 0.5, w: 0.4, n: 0.1, long: true }, engrave([{ s: "PRO-BAR 30", side: -1, z: -20, y: 0.4, k: 0.18, c: ink }]))); for (let i = 0; i < 8; i++) tube("body", "z", 0, 0, 1.32, -8 + i * 1.8, -7 + i * 1.8, M.rubber);
  // 앞: 두 갈래 갈고리, 뒤: 넓은 날과 뾰족한 뿔
  strip("body", [[0, -33], [0.4, -38]], [2.4, 1.8], [1.5, 2.6], st); for (const s of [-1, 1]) { strip("body", [[0.4, -37.4], [0.6, -43], [0, -50]], [1.8, 1.3, 0.35], [0.95, 0.85, 0.7], st, s * 1.75); strip("body", [[0.1, -48], [-0.2, -50.6]], [0.3, 0.12], [0.7, 0.62], pol, s * 1.75); }
  add("body", [-1.9, -1.9, 17.6], [1.9, 1.9, 22], st); strip("body", [[1.4, 20], [7, 20.4], [12, 22], [16.4, 25]], [3, 2, 1.1, 0.3], [1.9, 2.3, 2.6, 2.7], st); strip("body", [[15.4, 24.2], [17, 25.6]], [0.4, 0.12], 2.7, pol);
  for (const [a, r] of [[1.6, 1.5], [5, 1.15], [8.4, 0.8], [11.6, 0.4]]) tube("body", "x", 0, 20, r, a, a + 3.7, a > 11 ? pol : st);
}, 4);
/** 손에 드는 따개와 돌림쇠. 돌림쇠는 가만히 둘 때 따개 아래에 떨어져 있다 (view.ts가 손의 자리로 옮긴다). */
const steel = mat(G.bright, { v: 0.42, g: 0.75, w: 0.12, n: 0.05 }), hold = mat(G.poly, { v: 0.36, g: 0.1, n: 0.08 }, (_t, p) => (p.v % 0.5 < 0.16 ? -0.16 : 0.03));
const picks = tool("picks", [{ name: "pick", pivot: [0, 0, 0] }, { name: "wrench", pivot: [0, 0, 0] }], (b) => {
  const { add, strip } = b, W = -2.6; add("pick", [-0.26, -0.46, 0.3], [0.26, 0.46, 8.2], hold); add("pick", [-0.2, -0.34, -0.1], [0.2, 0.34, 0.3], hold); add("pick", [-0.2, -0.36, 8.2], [0.2, 0.36, 8.6], hold);
  strip("pick", [[0, 0.2], [0, -7.2]], 0.24, 0.08, steel); strip("pick", [[0, -7.1], [0.2, -7.8], [0.34, -8.3], [0.06, -8.8]], [0.2, 0.2, 0.2, 0.1], 0.08, steel);
  add("wrench", [-0.21, W - 0.05, -1], [0.21, W + 0.05, 8], steel); add("wrench", [-0.21, W - 0.05, -1.1], [0.21, W + 1.5, -1], steel);
}, 9);
/** 장비 창에 보이는 한 벌: 지퍼 지갑을 펼쳐 놓은 모습. 왼쪽(-X)에서 본다. */
const pickset = tool("pickset", [], (b) => {
  const { add, strip } = b, hide = mat(G.poly, { v: 0.3, g: 0.12, n: 0.16 }), seam = mat(G.poly, { v: 0.5, g: 0.06 }, (_t, p) => (p.u % 0.5 < 0.2 ? 0.16 : -0.06)), zip = mat(G.steel, { v: 0.6, g: 0.5 }, (_t, p) => ((p.u + p.v) % 0.44 < 0.2 ? 0.14 : -0.2));
  add("body", [0, -6.4, -9.6], [0.7, 6.4, 9.6], hide); for (const s of [-1, 1]) { add("body", [-0.12, s * 6.1 - 0.16, -9.3], [0.1, s * 6.1 + 0.16, 9.3], zip); add("body", [-0.12, -6, s * 9.3 - 0.16], [0.1, 6, s * 9.3 + 0.16], zip); }
  // 아래 주머니와 위의 고무띠: 손잡이는 주머니에, 날은 띠 밑에 꽂힌다
  add("body", [-0.7, -5.7, -8.8], [0.02, -2.4, 8.8], hide); add("body", [-0.76, -2.56, -8.8], [-0.5, -2.3, 8.8], seam); add("body", [-0.42, 1.5, -8.8], [-0.2, 2.1, 8.8], seam);
  const tip: ((z: number) => [number, number][])[] = [(z) => [[z, 4.4], [z + 0.34, 5], [z + 0.3, 5.3]], (z) => [[z, 4.4], [z + 0.2, 4.7], [z - 0.16, 5], [z + 0.2, 5.3]], (z) => [[z, 4.3], [z + 0.3, 4.6], [z, 5.1]], (z) => [[z, 4.4], [z - 0.34, 5], [z - 0.3, 5.3]], (z) => [[z, 4.4], [z + 0.26, 4.8], [z, 5.2]]];
  const up = (z: number, y0: number, y1: number, r: number, m: ReturnType<typeof mat>) => add("body", [-0.36, y0, z - r], [-0.06, y1, z + r], m);
  for (let i = 0; i < 10; i++) { const z = -8 + i * 1.24; add("body", [-0.6, -5, z - 0.38], [-0.16, -0.3, z + 0.38], hold); up(z, -0.55, 4.45, 0.11, steel); const t = tip[i % 5](0); for (let k = 0; k < t.length - 1; k++) { const [a, c] = [t[k], t[k + 1]]; add("body", [-0.3 + k * 0.06, Math.min(a[1], c[1]) - 0.06, z + Math.min(a[0], c[0]) - 0.1], [-0.1 + k * 0.03, Math.max(a[1], c[1]) + 0.06, z + Math.max(a[0], c[0]) + 0.1], steel); } }
  for (let i = 0; i < 4; i++) { const z = 4.9 + i * 1.12; up(z, -4.7, 4 - i * 0.4, 0.17, steel); add("body", [-0.29, 3.74 - i * 0.4, z + 0.1], [-0.12, 3.94 - i * 0.4, z + 0.8], steel); } void strip; for (const q of b.boxes) q.still = true;
}, 9);
/** 문에 붙이는 폭약 띠. z=0이 문짝, +Z가 붙이는 사람 쪽. */
const charge = tool("charge", [{ name: "lamp", pivot: [0, 8, 2] }], (b) => {
  const { add, tube, strip } = b, tape = mat(G.tan, { v: 0.5, g: 0.1, n: 0.12 }), blk = M.poly;
  add("body", [-2.6, -30, 0], [2.6, 30, 1.1], mat(G.orange, { v: 0.36, g: 0.12, n: 0.1 })); for (let i = 0; i < 6; i++) add("body", [-2.9, -28 + i * 10.4, -0.02], [2.9, -24.6 + i * 10.4, 1.3], tape); add("body", [-0.5, -29, 1], [0.5, 29, 1.7], blk);
  add("body", [-3.4, 2, 0.9], [3.4, 11.4, 3.6], blk); add("body", [-2.7, 3, 3.5], [2.7, 7, 3.75], M.aluDark); add("lamp", [-0.7, 8.6, 3.5], [0.7, 9.8, 3.95], M.red); tube("body", "y", 2.4, 2.6, 0.28, 11, 17, M.rubber); strip("body", [[2.4, 2.4], [-3, 3], [-9, 1.6]], 0.45, 0.24, M.yellow, 1.4); write(add as never, "DANGER", 0, 6.2, 0.21, 3.78, M.yellow, true);
}, 4);
const clicker = tool("clicker", [{ name: "lever", pivot: [0, 6, 1.4] }], (b) => {
  const { add, tube } = b; add("body", [-1.6, -6, -1.3], [1.6, 5.2, 1.3], M.stipple); add("body", [-1.8, 4.4, -1.6], [1.8, 6.8, 1.6], M.poly); tube("body", "y", -0.9, -0.4, 0.3, 6.6, 12.5, M.rubber); add("body", [0.3, 6.7, -1], [1.1, 7.2, -0.2], M.red); add("lever", [-1.15, -1.5, -2.5], [1.15, 5.4, -1.9], M.aluDark); add("lever", [-1.15, 5, -2.5], [1.15, 5.6, -1.2], M.aluDark); add("body", [-1.2, 1, 1.25], [1.2, 3.4, 1.42], M.yellow);
}, 6);
/** 문 파괴용 산탄 여섯 발과 꽂이. */
const slugs = tool("slugs", [], (b) => {
  const { add, tube } = b; add("body", [-7.4, -2.6, -0.9], [7.4, 2.4, -0.3], M.poly); for (let i = 0; i < 6; i++) { const x = -6.1 + i * 2.44; tube("body", "y", x, 0, 1.02, -3.4, -1.8, M.brass); tube("body", "y", x, 0, 0.96, -1.8, 3.5, mat(G.steel, { v: 0.9, g: 0.35, w: 0.1 }, engrave([{ s: "2570", side: -1, z: -0.5, y: 2, k: 0.1, c: ink }]))); tube("body", "y", x, 0, 0.7, 3.4, 3.66, M.yellow); } add("body", [-7.4, -0.6, 0.5], [7.4, 1, 1.22], M.poly); write(add as never, "DOOR", 0, 0.72, 0.24, 1.24, M.yellow, true);
}, 6);
/** ReconRobotics Throwbot 2. 바퀴의 가운데가 원점, 앞이 -Z, 꼬리가 뒤. */
const robot = tool("robot", [{ name: "wheelR", pivot: [0, 0, 0] }, { name: "wheelL", pivot: [0, 0, 0] }], (b) => {
  const { add, tube, ring, strip } = b, sh = mat(G.steel, { v: 0.5, g: 0.35, w: 0.3 }), tire = mat(G.rubber, { v: 0.62, g: 0.06, w: 0.2 });
  tube("body", "x", 0, 0, 2.7, -6.6, 6.6, sh); for (const x of [-6, 5.2]) tube("body", "x", 0, 0, 2.95, x, x + 0.8, M.aluDark); add("body", [-2.1, -1.3, -3.4], [2.1, 1.5, -2.2], M.poly); tube("body", "z", 0, 0.2, 0.95, -3.75, -3.3, M.glass); tube("body", "z", 0, 0.2, 0.5, -3.85, -3.7, M.hole); for (const x of [-1.6, 1.6]) tube("body", "z", x, 0.2, 0.32, -3.65, -3.35, mat(G.red, { v: 0.25, g: 0.9 }));
  strip("body", [[-0.4, 2.2], [-1.6, 7], [-3.6, 13], [-5.2, 17]], [1.5, 1.1, 0.8, 0.6], [1.1, 0.9, 0.7, 0.6], M.rubber); tube("body", "y", 3.2, 1.2, 0.18, 2.2, 13, M.rubber); add("body", [-4.4, 2.3, -0.9], [-1.6, 2.95, 0.9], M.yellow);
  for (const [n, s] of [["wheelR", 1], ["wheelL", -1]] as const) { const a = s > 0 ? 6.9 : -9.9; tube(n, "x", 0, 0, 3.4, a, a + 3, M.poly); ring(n, "x", 0, 0, 3.3, 5.1, a, a + 3, tire); for (let i = 0; i < 8; i++) add(n, [a - 0.2, 4.7, -0.7], [a + 3.2, 5.7, 0.7], tire, [i * 45 + 22.5, 0, 0], [0, 0, 0]); tube(n, "x", 0, 0, 1, s > 0 ? a + 2.9 : a - 0.3, s > 0 ? a + 3.3 : a + 0.1, M.yellow); }
}, 5);
/** 문짝의 손잡이 쪽에 붙인 경보기(body), 문틀까지의 낚싯줄(wire), 문틀의 걸쇠(hook). 문이 열리면 줄이 걸쇠에서 빠져 늘어진다. */
const trip = tool("tripwire", [{ name: "lamp", pivot: [0, 0, 0] }, { name: "wire", pivot: [2.6, -0.6, 1.2] }, { name: "hook", pivot: [0, 0, 0] }], (b) => {
  const { add, tube } = b; add("body", [-2.6, -4.2, 0], [2.6, 4.2, 2.2], M.white); add("body", [-2.9, -4.5, 0], [2.9, -3.7, 2.4], mat(G.white, { v: 0.5, g: 0.1 })); add("body", [-1.7, -2.8, 2.2], [1.7, 0.4, 2.35], M.hole); for (let i = 0; i < 5; i++) add("body", [-1.7, -2.5 + i * 0.6, 2.3], [1.7, -2.3 + i * 0.6, 2.5], M.white);
  add("body", [-3.4, 3, 0.4], [3.4, 3.7, 1.6], M.yellow); for (const x of [-3, 2.5]) add("body", [x, -1.1, 0.8], [x + 0.5, -0.1, 1.7], M.steel); tube("lamp", "z", 0, 2, 0.75, 2.1, 2.9, mat(G.red, { v: 0.75, g: 0.8 }));
  tube("wire", "x", -0.6, 1.2, 0.09, 2.8, 16, mat(G.white, { v: 0.95, g: 0.6 })); add("wire", [15.6, -1, 0.8], [16.2, -0.2, 1.6], M.steel); add("hook", [-1.1, -1.8, 0], [1.1, 1.8, 0.4], M.yellow); add("hook", [-0.35, -0.35, 0.4], [0.35, 0.35, 1.6], M.steel);
}, 4);
/** 구급 가방: 위로 열리는 뚜껑, 안에는 붕대와 거즈와 지혈대. 바닥 가운데가 원점이고 앞은 +Z. */
const medkit = tool("medkit", [{ name: "lid", pivot: [0, 17, -6.4] }], (b) => {
  const { add, tube } = b, cl = mat(G.tan, { v: 0.4, g: 0.04, w: 0.14, n: 0.16 }), dk = mat(G.tan, { v: 0.26, g: 0.05, n: 0.12 }), web = mat(G.tan, { v: 0.3, g: 0.04 }, (_t, p) => (p.u % 2.6 < 0.3 ? -0.14 : 0.03)), wh = mat(G.white, { v: 0.75, g: 0.06, n: 0.08 });
  add("body", [-13.5, 0, -7], [13.5, 1.4, 7], dk); add("body", [-13.5, 1, -7], [13.5, 17, -5.9], cl); add("body", [-13.5, 1, 5.9], [13.5, 15.4, 7], cl); add("body", [-13.5, 1, -7], [-12.4, 16.4, 7], cl); add("body", [12.4, 1, -7], [13.5, 16.4, 7], cl); add("body", [-12.4, 1.3, -5.9], [12.4, 9, 5.9], M.hole);
  for (let i = 0; i < 4; i++) add("body", [-12.6, 2.6 + i * 2.9, 6.9], [12.6, 4.4 + i * 2.9, 7.3], web); add("body", [-7, 5.2, 7.1], [7, 11.2, 7.9], mat(G.red, { v: 0.34, g: 0.06 }, Object.assign(((t: Texel, p: { side: number }) => { const c = FONT["MEDIC"[Math.floor((t.x + 5) / 2.1)]], u = ((t.x + 5) % 2.1) / 0.55, v = (10 - t.y) / 0.72; return t.nz > 0.5 && c && t.x >= -5 && u < 3 && v >= 0 && v < 5 && (+c[Math.floor(v)] >> (2 - Math.floor(u))) & 1 ? [232, 232, 228, 254] : p.side < 0.3 ? 0.2 : 0; }) as never, { fine: 10 })));
  for (const s of [-1, 1]) { add("body", [s > 0 ? 13.4 : -15.6, 2, -4.6], [s > 0 ? 15.6 : -13.4, 11, 4.6], cl); add("body", [s > 0 ? 13.3 : -15.9, 10.4, -4.8], [s > 0 ? 15.9 : -13.3, 12, 4.8], dk); }
  for (const [x, z, r] of [[-9, -2, 2.5], [-4, -2.4, 2.3], [-8.4, 3, 2.2]] as const) tube("body", "y", x, z, r, 8.6, 13.4, wh); add("body", [0.6, 8.8, -5], [6.4, 14.6, -3.4], wh); add("body", [0.9, 8.8, -3], [6, 14, -1.6], mat(G.sleeve, { v: 0.9, g: 0.4 })); add("body", [0.4, 8.8, 0.2], [6.4, 13, 2], mat(G.orange, { v: 0.5, g: 0.2 })); add("body", [7.6, 8.8, -4.6], [11.6, 13.6, 4.4], mat(G.poly, { v: 0.4, g: 0.1 })); tube("body", "z", 9.6, 14, 0.5, -4, 4, M.bright); add("body", [-3.6, 8.8, 2.4], [6.2, 12, 5.2], wh);
  add("lid", [-13.6, 16.3, -7], [13.6, 17.7, 7], cl); add("lid", [-13.6, 13.4, 6.9], [13.6, 17.6, 8.1], cl); add("lid", [-13.2, 16.5, 6.6], [13.2, 17.9, 7.6], dk); for (const x of [-3.4, 2.4]) add("lid", [x, 17.6, -0.6], [x + 1, 19.4, 0.6], dk); add("lid", [-3.4, 18.9, -0.6], [3.4, 20, 0.6], dk); add("lid", [-11.6, 15.8, -5.4], [11.6, 16.4, 5.2], mat(G.tan, { v: 0.5, g: 0.03 }, (_t, p) => (p.u % 7.6 < 0.3 ? -0.2 : 0)));
}, 4);
/** 접이식 사다리. 편 것은 다리 끝이 원점이고 +Y로 380cm, 오르는 사람이 +Z 쪽. 접은 것은 마디를 모두 밀어 넣은 모습이다. */
const alu = mat(G.steel, { v: 0.78, g: 0.45, w: 0.16, n: 0.08 }), collar = mat(G.poly, { v: 0.3, g: 0.12, w: 0.1 }), thumb = mat(G.orange, { v: 0.62, g: 0.18 });
const ladder = tool("climb_ladder", [], (b) => {
  const { add, tube } = b; for (const s of [-1, 1]) { tube("body", "y", s * 20, 0, 3.1, 0, 4, M.rubber); for (let i = 0; i < 13; i++) { const r = 2.75 - i * 0.085, y = i * 29.4; tube("body", "y", s * 20, 0, r, y + 2, Math.min(380, y + 30), alu); } tube("body", "y", s * 20, 0, 2.3, 377, 380, M.rubber); }
  for (let i = 1; i <= 12; i++) { const y = i * 29.8 - 1.5; add("body", [-18.6, y - 1.5, -1.9], [18.6, y + 1.5, 1.9], alu); for (let k = 0; k < 3; k++) add("body", [-16, y + 1.45, -1.3 + k], [16, y + 1.7, -0.9 + k], M.aluDark); for (const s of [-1, 1]) { add("body", [s > 0 ? 16.4 : -23.4, y - 2.4, -3.3], [s > 0 ? 23.4 : -16.4, y + 2.4, 3.3], collar); add("body", [s > 0 ? 13.4 : -16.2, y - 2.6, 0.6], [s > 0 ? 16.2 : -13.4, y - 1.4, 2.4], thumb); } }
  add("body", [22.2, 60, -1.2], [23.2, 82, 1.2], M.yellow); write(add as never, "785P", 20, 130, 0.42, 2.72, M.hole, true);
}, 1.6);
const ladderFold = tool("climb_fold", [], (b) => {
  const { add, tube } = b; for (const s of [-1, 1]) { tube("body", "y", s * 20, 0, 3.1, -40, -37, M.rubber); tube("body", "y", s * 20, 0, 2.75, -37, 34, alu); tube("body", "y", s * 20, 0, 2.3, 34, 40, M.rubber); }
  for (let i = 0; i < 12; i++) { const y = -32 + i * 5.7; add("body", [-18.6, y - 1.5, -1.9], [18.6, y + 1.5, 1.9], alu); for (const s of [-1, 1]) { add("body", [s > 0 ? 16.4 : -23.4, y - 2.5, -3.3], [s > 0 ? 23.4 : -16.4, y + 2.5, 3.3], collar); add("body", [s > 0 ? 13.4 : -16.2, y - 1, 1.6], [s > 0 ? 16.2 : -13.4, y + 0.6, 3], thumb); } }
  for (const x of [-9, 6]) { add("body", [x, -33, 1.9], [x + 3, 33, 2.5], M.stipple); add("body", [x, -33, -2.5], [x + 3, 33, -1.9], M.stipple); } add("body", [-3, 31.6, -1], [3, 36, 1], M.stipple);
}, 3);
export const entry: ModelDef[] = [ladder, ladderFold, shield, bunker, halligan, picks, pickset, charge, clicker, slugs, robot, trip, medkit];
