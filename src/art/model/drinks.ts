// 본부의 마실 것: 캔과 병, 종이컵, 출입 카드. 1단위가 1센티미터, 바닥이 y 0. 상표는 모두 지어낸 패러디다.
import { FONT, G, gloss, M, mat, tool, type Build } from "./gunkit";
import type { Paint } from "./kit";
import type { ModelDef, RGBA } from "./types";

type C3 = [number, number, number];
const rgba = (c: C3, g = 0.7): RGBA => gloss([c[0], c[1], c[2], 255], g), tin = mat(G.bright, { v: 0.62, g: 0.95, w: 0.1, n: 0.04 });
export interface Drink { id: string; name: string; kind: "can" | "slim" | "tall" | "bottle"; liquid: C3 }
interface Skin extends Drink { lines: string[]; ink: C3; /** 옆으로 u(-1..1), 위로 v(0..1), 면의 번호 */ art: (u: number, v: number, f: number) => C3 }
const W: C3 = [240, 240, 236], K: C3 = [18, 18, 20], mix = (a: C3, b: C3, k: number): C3 => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as C3;
const SKINS: Skin[] = [
  { id: "cola", name: "Cola-Coola", kind: "can", liquid: [52, 22, 12], lines: ["COLA", "COOLA"], ink: W, art: (u, v, f) => (Math.abs(v - 0.3 - Math.sin((u + f) * 1.7) * 0.05) < 0.035 ? W : v > 0.93 || v < 0.04 ? [150, 14, 18] : [204, 22, 28]) },
  { id: "pepzi", name: "Pepzi", kind: "can", liquid: [50, 22, 14], lines: ["PEPZI"], ink: W, art: (u, v, f) => { const r = Math.hypot(u * 1.1, (v - 0.3) * 4.4); return f % 4 === 0 && r < 0.95 ? (v - 0.3 > 0.05 + u * 0.05 ? [214, 32, 44] : v - 0.3 < -0.05 + u * 0.05 ? [26, 70, 190] : W) : mix([16, 40, 130], [30, 92, 214], v); } },
  { id: "spright", name: "Spright", kind: "can", liquid: [220, 236, 226], lines: ["SPRIGHT"], ink: W, art: (u, v, f) => (Math.hypot(u - 0.35, (v - 0.8) * 4) < 0.5 && f % 2 === 0 ? [250, 222, 40] : v + u * 0.08 < 0.3 ? [16, 84, 180] : mix([10, 122, 58], [44, 176, 76], v)) },
  { id: "fantom", name: "Fantom", kind: "can", liquid: [240, 130, 20], lines: ["FAN", "TOM"], ink: [20, 34, 96], art: (u, v, f) => { const x = u, y = (v - 0.27) * 5; if (f % 4 === 0 && Math.abs(x) < 0.62 && y > -0.7 && y < 0.75 && Math.hypot(x, Math.max(0, y)) < 0.72 && !(y < -0.5 && Math.floor((x + 3) * 4) % 2)) return Math.hypot(Math.abs(x) - 0.25, y - 0.12) < 0.14 ? K : W; return Math.hypot(u, (v - 0.6) * 3) < 0.9 ? [255, 164, 32] : [244, 118, 16]; } },
  { id: "deadbull", name: "Dead Bull", kind: "slim", liquid: [230, 170, 50], lines: ["DEAD", "BULL"], ink: [206, 24, 36], art: (u, v, f) => { const y = (v - 0.26) * 6, a = Math.abs(u); if (f % 4 === 0 && ((a < 0.3 && y > -0.7 && y < 0.35 && a < 0.34 + y * 0.12) || (a > 0.24 && a < 0.8 && Math.abs(y - 0.3 - (a - 0.24) * 0.9) < 0.16))) return a > 0.07 && a < 0.22 && Math.abs(y) < 0.13 ? K : [224, 172, 40]; return ((u > 0 ? 1 : 0) + (v > 0.5 ? 1 : 0) + (f % 4 ? f : 0)) % 2 ? [22, 44, 128] : [196, 202, 212]; } },
  { id: "peppard", name: "Mr. Peppard", kind: "can", liquid: [70, 24, 16], lines: ["MR.", "PEPPARD"], ink: W, art: (u, v, f) => { const y = (v - 0.24) * 6; if (f % 4 === 0 && y > -0.55 && y < 0.5) { const m = Math.abs(u); if (y < 0.1 && y > -0.12 + m * 0.1 - 0.1 && m < 0.6 && m > 0.04) return K; } return v > 0.88 || (v < 0.12 && v > 0.07) ? [226, 206, 170] : [116, 18, 34]; } },
  { id: "gatorace", name: "Gatorace", kind: "bottle", liquid: [250, 120, 20], lines: ["GATO", "RACE"], ink: W, art: (u, v, f) => (f % 4 === 0 && Math.abs(u - (v > 0.5 ? 0.12 : -0.12) - (0.5 - v) * 0.7) < 0.24 && v < 0.42 ? [250, 214, 40] : v < 0.08 || v > 0.92 ? [18, 92, 48] : [28, 128, 66]) },
  { id: "mobster", name: "Mobster", kind: "tall", liquid: [190, 230, 60], lines: ["MOBSTER"], ink: W, art: (u, v, f) => { const x = Math.abs(u), y = (v - 0.36) * 5; if (f % 4 === 0 && y > -0.9 && y < 0.9) { const wob = Math.sin(y * 9) * 0.05; if (Math.abs(x - 0.62 + wob) < 0.11 || Math.abs(x - 0.1 - Math.max(0, y) * 0.5 + wob) < 0.1) return [120, 226, 40]; if (y > 0.62 && x < 0.86) return [40, 42, 46]; } return (Math.floor(v * 60) + f) % 9 === 0 ? [34, 36, 38] : [16, 17, 18]; } },
];
export const DRINKS: Drink[] = SKINS;
export const SIZE: Record<Drink["kind"], { r: number; h: number }> = { can: { r: 3.3, h: 12.2 }, slim: { r: 2.65, h: 13.4 }, tall: { r: 3.3, h: 15.8 }, bottle: { r: 3.5, h: 19.6 } };
/** 옆면이 여덟인 원통. 면마다 그림을 다르게 칠한다. */
function wrap(b: Build, r: number, y0: number, y1: number, s: Skin, t0: number, t1: number): void {
  const w = r * Math.tan(Math.PI / 8), chars = Math.max(...s.lines.map((l) => l.length)), k = Math.min(0.17, (w * 2 - 0.16) / (chars * 4 - 1)), tall = s.lines.length * 6.4 * k * 1.5;
  for (let i = 0; i < 4; i++) {
    const paint: Paint = Object.assign(((t) => {
      const f = !i && t.nz < 0 ? 2 : i + (t.nz < 0 ? 4 : 0), side = t.nz < 0 ? -1 : 1, x = t.x * side, v = (t.y - y0) / (y1 - y0); if (Math.abs(t.nz) < 0.5) return rgba(s.art(0, v, f));
      if (i === 0 && t.nz > 0) { const top = t0 + (t1 - t0) * 0.74 + tall / 2; for (let l = 0; l < s.lines.length; l++) { const q = s.lines[l], u = (x + ((q.length * 4 - 1) * k) / 2) / k, g = (top - t.y) / (k * 1.5) - l * 6.4; if (u < 0 || g < 0 || g >= 5) continue; const c = FONT[q[Math.floor(u / 4)]]; if (c && u % 4 < 3 && (+c[Math.floor(g)] >> (2 - Math.floor(u % 4))) & 1) return rgba(s.ink, 0.5); } }
      return rgba(s.art(x / w, v, f));
    }) as Paint, { fine: Math.min(14, 1.5 / k) });
    b.add("body", [-w, y0, -r], [w, y1, r], paint, i ? [0, i * 45, 0] : undefined);
  }
}
const make = (s: Skin): ModelDef => tool(`drink_${s.id}`, [{ name: "cap", pivot: [0, 0, 0] }, { name: "open", pivot: [0, 0, 0] }], (b) => {
  const { r, h } = SIZE[s.kind], { tube, ring, add } = b;
  if (s.kind === "bottle") {
    const cap = mat([[150, 60, 10], [200, 84, 14], [236, 108, 20], [246, 134, 48], [255, 170, 90]] as never, { v: 0.55, g: 0.3 }, (_t, p) => (p.u % 0.5 < 0.2 ? -0.14 : 0));
    // 병과 음료는 비치는 것이라 게임이 따로 그린다 (render/bottle.ts). 여기에는 상표 띠와 뚜껑만 있다
    wrap(b, r * 1.012, 5.4, 12.6, s, 5.4, 12.6); tube("cap", "y", 0, 0, r * 0.6, 16.7, 18.7, cap); tube("cap", "y", 0, 0, r * 0.52, 18.6, 18.9, cap); ring("body", "y", 0, 0, 1.64, 1.82, 16.15, 16.4, cap); return;
  }
  tube("body", "y", 0, 0, r * 0.76, 0, 0.35, tin); tube("body", "y", 0, 0, r * 0.9, 0.3, 0.9, tin); wrap(b, r, 0.85, h - 1.3, s, 0.85, h - 1.3); tube("body", "y", 0, 0, r * 0.92, h - 1.35, h - 0.75, tin); tube("body", "y", 0, 0, r * 0.82, h - 0.8, h - 0.25, tin); ring("body", "y", 0, 0, r * 0.74, r * 0.84, h - 0.3, h, tin);
  // 따개: 손잡이는 뒤(-z)로, 마시는 구멍은 앞(+z, 입 쪽). 따기 전에는 눌러 둔 금만 보인다
  const line = mat(G.bright, { v: 0.4, g: 0.6, n: 0.03 }), tab = mat(G.bright, { v: 0.74, g: 0.95, n: 0.03 }); for (const x of [-1, 1]) add("body", [x > 0 ? 0.78 : -0.86, h - 0.26, 0.55], [x > 0 ? 0.86 : -0.78, h - 0.225, 1.95], line); add("body", [-0.8, h - 0.26, 1.9], [0.8, h - 0.225, 1.98], line);
  tube("body", "y", 0, 0, 0.26, h - 0.25, h - 0.06, M.bright); add("cap", [-0.72, h - 0.2, -1.75], [-0.4, h - 0.09, 0.55], tab); add("cap", [0.4, h - 0.2, -1.75], [0.72, h - 0.09, 0.55], tab); add("cap", [-0.72, h - 0.2, -1.95], [0.72, h - 0.09, -1.6], tab); add("cap", [-0.45, h - 0.2, -0.55], [0.45, h - 0.09, 0.7], tab); add("open", [-0.78, h - 0.25, 0.6], [0.78, h - 0.2, 1.9], M.hole); add("open", [-0.6, h - 0.25, 0.45], [0.6, h - 0.2, 2.05], M.hole);
}, 7);
/** 종이컵: 위로 갈수록 벌어지는 속 빈 고리들. */
const cup = tool("cup", [], (b) => {
  const N = 7, H = 7.6, p = mat([[196, 194, 188], [216, 214, 208], [232, 230, 224], [244, 243, 238], [255, 255, 252]] as never, { v: 0.62, g: 0.06, n: 0.05, w: 0.06 }, (t) => { const y = t.y / H; return y > 0.36 && y < 0.62 ? (Math.sin(t.x * 3 + t.z * 3) * 0.05 + 0.5 > y ? rgba([40, 96, 170], 0.1) : rgba([92, 156, 214], 0.1)) : null; });
  for (let i = 0; i < N; i++) { const r = 2.35 + (1.15 * (i + 0.5)) / N; b.ring("body", "y", 0, 0, r - 0.12, r, (H * i) / N, (H * (i + 1)) / N + 0.02, p); } b.tube("body", "y", 0, 0, 2.4, 0.25, 0.45, p); b.ring("body", "y", 0, 0, 3.38, 3.68, H - 0.28, H, p);
}, 6);
const card = tool("card", [], (b) => {
  const f: Paint = (t) => { const u = t.x, v = t.y; if (Math.abs(t.nz) < 0.5) return rgba([200, 204, 210], 0.3); if (t.nz < 0) return v > 3.4 && v < 4.5 ? rgba([16, 16, 18], 0.5) : rgba([226, 228, 232], 0.4); if (u > -3.4 && u < -2 && v > 2.4 && v < 3.6) return rgba(Math.abs(v - 3) < 0.08 || Math.abs(u + 2.7) < 0.08 ? [150, 116, 40] : [226, 186, 84], 0.9); if (v > 4.3) return rgba([24, 44, 88], 0.6); if (v < 1.5 && v > 1.1 && u > -3.4 && u < 2.6 && Math.floor(u * 3 + 30) % 5) return rgba([190, 204, 226], 0.4); return rgba(mix([30, 60, 120], [54, 104, 176], (u + 4) / 8), 0.6); };
  b.add("body", [-4.28, 0, -0.06], [4.28, 5.4, 0.06], f);
}, 8);
export const drinks: ModelDef[] = [...SKINS.map(make), cup, card];
