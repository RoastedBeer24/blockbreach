// 더 넣은 장비: 다발 섬광탄, 연막탄, 전자 귀마개, 실내 드론. 1단위가 1센티미터, 앞은 -Z.
import { engrave, G, M, mat, tool, type Build } from "./gunkit";
import type { BoneDef, ModelDef, RGBA } from "./types";

const pale: RGBA = [226, 228, 230, 254], ink: RGBA = [26, 28, 30, 254];
/** 투척물의 신관과 손잡이. y는 몸통의 윗면. */
const fuze = (b: Build, y: number, back: number, low: number): void => { b.tube("body", "y", 0, 0, 0.95, y, y + 1.3, M.bright); b.add("body", [-0.75, y + 1.2, -1.1], [0.75, y + 2.2, 0.9], M.bright); b.add("lever", [-0.62, y + 2.1, -1.2], [0.62, y + 2.35, 1.6], M.bright); b.strip("lever", [[y + 2.2, 1.4], [y + 0.8, back - 0.3], [y - 3.6, back], [low, back + 0.05]], 0.2, 0.62, M.bright); b.tube("pin", "x", y + 0.9, -0.5, 0.12, -1.3, 1.5, M.bright); b.ring("pin", "x", y - 0.2, -0.5, 1, 1.2, 1.4, 1.62, M.bright); };
const PINS = (y: number): BoneDef[] => [{ name: "pin", pivot: [0, y + 0.8, 0] }, { name: "lever", pivot: [0, y + 2, 0] }];
/** CTS 7290-9: 굵은 강철 통. 위아래로 분출구가 줄지어 있다. */
const ninebang = tool("ninebang", PINS(6.2), (b) => {
  const { add, tube, ring } = b, c = mat(G.steel, { v: 0.4, g: 0.5, w: 0.26 }), cap = mat(G.steel, { v: 0.62, g: 0.55, w: 0.3 });
  tube("body", "y", 0, 0, 2.15, -5.2, 5.2, c); ring("body", "y", 0, 0, 1.6, 2.62, 4.6, 6.1, cap); tube("body", "y", 0, 0, 2, 5.7, 6.2, cap); ring("body", "y", 0, 0, 1.6, 2.62, -6.2, -4.7, cap); tube("body", "y", 0, 0, 2.1, -6.1, -5.7, M.steel);
  add("body", [-2.36, -1.3, -1.5], [2.36, 1.5, 1.5], mat(G.white, { v: 0.55, g: 0.2 }, engrave([{ s: "7290-9", side: -1, z: -1.3, y: 1, k: 0.11, c: ink }, { s: "7290-9", side: 1, z: 1.3, y: 1, k: 0.11, c: ink }]))); ring("body", "y", 0, 0, 2, 2.28, 1.9, 2.3, M.red); ring("body", "y", 0, 0, 2, 2.28, -2.1, -1.7, M.red);
  for (let i = 0; i < 9; i++) for (const y of [3.3, -3.4]) add("body", [-0.3, y - 0.5, 2.06], [0.3, y + 0.5, 2.24], M.hole, [0, i * 40, 0], [0, y, 0]); fuze(b, 6.2, 2.9, -3);
}, 7);
/** Defense Technology Maximum Smoke: 회색 깡통에 흰 띠. 뿜는 구멍은 위에 있다. */
const smoker = tool("smoker", PINS(7.4), (b) => {
  const { add, tube, ring } = b, c = mat(G.alu, { v: 0.72, g: 0.24, w: 0.26, n: 0.1 }); tube("body", "y", 0, 0, 3.1, -7.2, 7, c); ring("body", "y", 0, 0, 2.5, 3.28, -7.3, -6.8, M.steel); ring("body", "y", 0, 0, 2.5, 3.28, 6.6, 7.1, M.steel); tube("body", "y", 0, 0, 2.6, 7, 7.5, M.steel);
  add("body", [-3.38, -3.6, -2.2], [3.38, 3.4, 2.2], mat(G.alu, { v: 0.72, g: 0.24 }, engrave([{ s: "SMOKE", side: -1, z: -1.95, y: 2.6, k: 0.2, c: pale }, { s: "WHITE", side: -1, z: -1.95, y: 0.9, k: 0.2, c: pale }, { s: "SMOKE", side: 1, z: 1.95, y: 2.6, k: 0.2, c: pale }, { s: "WHITE", side: 1, z: 1.95, y: 0.9, k: 0.2, c: pale }]))); ring("body", "y", 0, 0, 2.7, 3.2, 4.2, 5.4, M.white);
  for (let i = 0; i < 4; i++) add("body", [-0.35, 7.3, 1.2], [0.35, 7.62, 1.9], M.hole, [0, i * 90 + 45, 0], [0, 7.4, 0]); fuze(b, 7.4, 3.5, -3);
}, 7);
/** 3M Peltor ComTac VI: 납작한 귀덮개 둘, 가는 머리띠, 앞으로 난 마이크. */
const comtac = tool("comtac", [], (b) => {
  const { add, tube, ring } = b, k = mat(G.tan, { v: 0.5, g: 0.1, w: 0.14 }), dk = mat(G.tan, { v: 0.32, g: 0.08 });
  for (const s of [-1, 1]) { const x = (a: number) => s * a, lo = (a: number, c: number) => Math.min(x(a), x(c)), hi = (a: number, c: number) => Math.max(x(a), x(c)); add("body", [lo(6.2, 7.8), -4.2, -3.1], [hi(6.2, 7.8), 4.2, 3.1], M.rubber); add("body", [lo(7.7, 9.9), -4.5, -2.7], [hi(7.7, 9.9), 4.3, 2.7], k); add("body", [lo(7.7, 9.5), -3.6, -3.4], [hi(7.7, 9.5), 3.4, 3.4], k); add("body", [lo(9.8, 10.3), -2.6, -1.7], [hi(9.8, 10.3), 2.4, 1.7], dk); tube("body", "z", x(9), 3.1, 0.75, -3.7, -3.2, M.hole); ring("body", "x", 0, 0, 0.6, 1, lo(10.2, 10.45), hi(10.2, 10.45), M.poly); for (const z of [-1, 0.5]) add("body", [lo(9.9, 10.5), -3.9, z], [hi(9.9, 10.5), -3.1, z + 0.7], M.rubber); for (const z of [-1.4, 1]) add("body", [lo(8.3, 8.7), 3.8, z], [hi(8.3, 8.7), 9.4, z + 0.4], M.steel); add("body", [lo(7.9, 9), 8.2, -1.7], [hi(7.9, 9), 10.2, 1.7], M.poly); }
  const arc = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 8.5, 10 + Math.sin(a) * 5.4]; }); for (let i = 0; i < 8; i++) { const [x0, y0] = arc[i], [x1, y1] = arc[i + 1], l = Math.hypot(x1 - x0, y1 - y0) + 0.3, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; add("body", [mx - l / 2, my - 0.45, -1.8], [mx + l / 2, my + 0.45, 1.8], dk, [0, 0, (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI], [mx, my, 0]); }
  add("body", [-9.8, -3.6, -4.4], [-9, -2.8, -3.2], M.poly); add("body", [-9.3, -4.4, -9.4], [-8.9, -4, -4], M.rubber, [-8, 0, 0], [-9.1, -3.6, -4]); add("body", [-9.2, -5.8, -12], [-8, -4.4, -9.2], M.rubber);
}, 7);
/** BRINC Lemur 2. 가운데가 원점. 날개 넷은 그물 틀 안에서 돈다. 앞의 눈 밑에 유리 깨는 뿔이 있다. */
const ROT: [string, number, number][] = [["r0", -12.4, -8.6], ["r1", 12.4, -8.6], ["r2", -12.4, 8.6], ["r3", 12.4, 8.6]];
const lemur = tool("lemur", ROT.map(([name, x, z]) => ({ name, pivot: [x, 1.6, z] as [number, number, number] })), (b) => {
  const { add, tube, ring } = b, sh = mat(G.poly, { v: 0.62, g: 0.2, w: 0.2 }), cage = mat(G.rubber, { v: 0.7, g: 0.1, w: 0.2 }), led = (() => [255, 240, 215, 200]) as never;
  add("body", [-4.6, -2.6, -12], [4.6, 3.2, 12], mat(G.poly, { v: 0.62, g: 0.2, w: 0.2 }, engrave([{ s: "LEMUR 2", side: -1, z: -6, y: 1.6, k: 0.42, c: pale }, { s: "LEMUR 2", side: 1, z: 6, y: 1.6, k: 0.42, c: pale }]))); add("body", [-3.8, 3.1, -9], [3.8, 4.4, 9], sh); add("body", [-3.2, 4.3, 0], [3.2, 5, 7.4], M.aluDark); tube("body", "y", 0, -4, 1.9, 4.3, 6.2, M.aluDark); tube("body", "y", 0, -4, 1.6, 6.1, 6.7, M.glass);
  add("body", [-3.4, -1.8, -13.4], [3.4, 2.2, -11.8], M.poly); tube("body", "z", 0, 0.6, 1.5, -14.2, -13.2, M.aluDark); tube("body", "z", 0, 0.6, 1, -14.4, -14, M.lens); for (const x of [-2.5, 2.5]) tube("body", "z", x, 0.4, 0.62, -13.8, -13.2, led); add("body", [-0.7, -2.6, -18.4], [0.7, -1.5, -12], M.steel); add("body", [-0.3, -2.3, -19.6], [0.3, -1.8, -18.2], M.bright);
  add("body", [-2.6, -3.6, -4], [2.6, -2.5, 7], M.aluDark); for (let i = 0; i < 5; i++) add("body", [-2, -3.75, -2.6 + i * 1.7], [2, -3.5, -1.8 + i * 1.7], M.hole); for (const [x, c] of [[-3.6, M.red], [3.6, M.yellow]] as const) add("body", [x - 0.6, 0.4, 11.9], [x + 0.6, 1.4, 12.5], c);
  for (const [n, x, z] of ROT) { const s = Math.sign(x); add("body", [Math.min(s * 4, x), -0.6, z - 0.9], [Math.max(s * 4, x), 0.6, z + 0.9], sh); tube("body", "y", x, z, 1.5, -1, 1.5, M.aluDark); for (const y of [-1, 2.8]) ring("body", "y", x, z, 7.3, 7.9, y, y + 0.55, cage); for (let i = 0; i < 8; i++) add("body", [x - 0.25, -1, z + 7.35], [x + 0.25, 3.3, z + 7.85], cage, [0, i * 45 + 22.5, 0], [x, 1, z]); for (const a of [0, 45, 90, 135]) add("body", [x - 7.5, 2.95, z - 0.14], [x + 7.5, 3.2, z + 0.14], cage, [0, a, 0], [x, 3, z]); tube(n, "y", x, z, 0.9, 1.5, 2.3, M.bright); add(n, [x - 6.6, 1.75, z - 0.75], [x + 6.6, 1.95, z + 0.75], M.poly); add(n, [x - 6.6, 1.76, z - 0.75], [x - 5.2, 1.97, z + 0.75], M.yellow); add(n, [x + 5.2, 1.76, z - 0.75], [x + 6.6, 1.97, z + 0.75], M.yellow); }
}, 4);
// ---- 적의 총
/** IMI Micro Uzi: 손잡이에 꽂은 32발 탄창, 접어 붙인 개머리판, 위의 장전 손잡이. */
const uzi = tool("uzi", [{ name: "mag", pivot: [0, -8, 1.6] }, { name: "bolt", pivot: [0, 6.6, -6] }, { name: "trigger", pivot: [0, 0.4, -3.6] }], (b) => {
  const { add, tube, ring, strip } = b, st = mat(G.steel, { v: 0.5, g: 0.42, w: 0.42, n: 0.12 }), ink2: RGBA = [150, 154, 158, 254];
  add("body", [-1.75, 1.5, -15.6], [1.75, 6.2, 9.6], mat(G.steel, { v: 0.5, g: 0.42, w: 0.42, n: 0.12 }, engrave([{ s: "MICRO UZI 9MM", side: -1, z: -13.4, y: 4.6, k: 0.13, c: ink2 }]))); add("body", [-1.35, 6.1, -15.4], [1.35, 6.8, 9.4], st); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) add("body", [s * 1.75 - 0.12, 2.1, -13.6 + i * 2.1], [s * 1.75 + 0.12, 3.1, -12.6 + i * 2.1], M.blued); add("body", [1.7, 3.9, -8.6], [1.86, 5.6, -3], M.hole);
  tube("body", "z", 0, 4.2, 1.5, -17, -15.4, M.steel); tube("body", "z", 0, 4.2, 0.8, -19.6, -16.8, M.blued); tube("body", "z", 0, 4.2, 0.45, -19.7, -19.4, M.hole); tube("bolt", "y", 0, -6, 0.5, 6.7, 7.5, M.steel); tube("bolt", "y", 0, -6, 0.85, 7.4, 8.2, M.steel);
  for (const z of [-14.4, 7.6]) { add("body", [-1, 6.7, z - 0.7], [1, 7.2, z + 0.7], st); for (const x of [-0.85, 0.85]) add("body", [x - 0.16, 7.1, z - 0.6], [x + 0.16, 8.9, z + 0.6], st); } add("body", [-0.14, 7.1, -14.5], [0.14, 8.6, -14.1], M.steel);
  add("body", [-1.7, -9.2, -1.6], [1.7, 1.7, 3.6], M.stipple); add("body", [-1.5, -8.8, 3.5], [1.5, 1.2, 4.4], M.poly); add("body", [-1.85, 0.2, -12.4], [1.85, 1.9, 4], M.poly); strip("body", [[0.4, -8.6], [-1.9, -8.2], [-2.4, -6.8], [-2, -3.2], [-0.6, -1.5]], 0.36, 0.6, M.poly); strip("trigger", [[0.5, -4], [-0.7, -4.3], [-1.6, -5]], [0.55, 0.42, 0.34], 0.32, M.steel);
  add("mag", [-0.95, -20.4, -0.9], [0.95, -1, 2.7], M.blued); for (const y of [-12, -15, -18]) add("mag", [-1, y, -0.6], [1, y + 0.35, 2.4], st); add("mag", [-1.15, -21.2, -1.3], [1.15, -20.2, 3.1], M.steel);
  for (const y of [2, 4.9]) add("body", [1.8, y, -9], [2.3, y + 0.7, 9.4], M.steel); add("body", [1.8, 1.4, -10.2], [2.6, 6.2, -9], M.steel); add("body", [1.7, 1.8, 9], [2.4, 5.8, 10.2], M.steel);
}, 5);
/** 총열과 개머리판을 자른 쌍열 산탄총 (Stevens 311). */
const sawn = tool("sawn", [{ name: "barrel", pivot: [0, 2.2, -14] }, { name: "trigger", pivot: [0, 0, -5] }], (b) => {
  const { add, tube, ring, strip } = b, wd = mat(G.walnut, { v: 0.56, g: 0.26, w: 0.3, n: 0.16, long: true }), cut = mat(G.wood, { v: 0.72, g: 0.04, n: 0.2 }), st = mat(G.steel, { v: 0.62, g: 0.5, w: 0.36, n: 0.14 }), bar = mat(G.steel, { v: 0.4, g: 0.6, w: 0.4, n: 0.1 });
  add("body", [-1.9, 0.6, -14.6], [1.9, 5.2, -1], mat(G.steel, { v: 0.62, g: 0.5, w: 0.36, n: 0.14 }, engrave([{ s: "STEVENS 311", side: -1, z: -12.6, y: 3.8, k: 0.16, c: ink }]))); add("body", [-1.5, 5.1, -13.4], [1.5, 5.8, -1.4], st); add("body", [-0.4, 5.7, -3.6], [0.4, 6.3, -0.4], M.steel); strip("body", [[4.8, -1.2], [2.6, 1]], [1.6, 2.2], 1.5, st);
  for (const x of [-1.15, 1.15]) { tube("barrel", "z", x, 4.2, 1.12, -39.6, -13.8, bar); tube("barrel", "z", x, 4.2, 0.9, -39.72, -39.4, M.hole); tube("barrel", "z", x, 4.2, 1.16, -39.62, -39.1, M.bright); } add("barrel", [-0.3, 4.7, -39], [0.3, 5.5, -13.8], bar); tube("barrel", "y", 0, -38.2, 0.22, 5.4, 6.1, M.brass);
  add("barrel", [-2.1, 1, -32], [2.1, 3.9, -14.8], wd); add("barrel", [-1.6, 0.4, -31], [1.6, 1.2, -15.6], wd); for (let i = 0; i < 5; i++) add("barrel", [-2.16, 1.5, -30 + i * 2.6], [2.16, 2, -28.8 + i * 2.6], mat(G.walnut, { v: 0.36, g: 0.1 }));
  b.loft("body", [[-0.6, 5, 0.6, 1.5], [3, 3.9, -0.8, 1.45], [7, 1.9, -3.4, 1.45], [13.4, -1.4, -7.6, 1.55]], wd); add("body", [-1.5, -7.6, 12.9], [1.5, -1.4, 13.6], cut, [-18, 0, 0]); for (const z of [9, 11]) add("body", [-1.66, -6 + (11 - z) * 0.9, z], [1.66, -1 + (11 - z) * 0.9, z + 1.2], mat(G.rubber, { v: 0.6, g: 0.2 }));
  strip("body", [[0.8, -9.4], [-1.9, -8.6], [-2.4, -7], [-2.1, -3.4], [-0.2, -1.6]], 0.4, 0.6, st); for (const z of [-4.2, -6.2]) strip("trigger", [[0.8, z], [-0.5, z - 0.3], [-1.5, z - 0.9]], [0.5, 0.42, 0.34], 0.3, M.steel); void ring;
}, 4);
export const extra: ModelDef[] = [ninebang, smoker, comtac, lemur, uzi, sawn];
