// 소품과 총과 사람이 함께 쓰는 색띠와 재질. 빛은 셰이더가 비추므로 여기서는 재질의 결과 모서리만 칠한다.
import { hash, on, ramp, sculpt, type Paint, type Ramp } from "./kit";
import type { ModelDef, RGBA, V3 } from "./types";

export const C = {
  oak: ramp("#6b4526", "#855a33", "#9c6f42", "#b08353", "#c69a68"),
  walnut: ramp("#2e1c14", "#3f281b", "#523624", "#66452f", "#7d583d"),
  pine: ramp("#a27b4b", "#b98f5b", "#cba36e", "#dbb884", "#ead0a2"),
  white: ramp("#a8aaae", "#c2c4c6", "#d6d7d7", "#e6e6e3", "#f6f5f0"),
  cream: ramp("#9b8d76", "#b7a98f", "#cfc2a7", "#e2d7be", "#f1e9d6"),
  grey: ramp("#4a4d54", "#5e626a", "#747982", "#8c919a", "#a8adb4"),
  dark: ramp("#15161a", "#1f2126", "#2a2d33", "#383c44", "#4b5059"),
  black: ramp("#0c0d0f", "#131417", "#1b1d21", "#26292e", "#363a41"),
  steel: ramp("#5b636d", "#76808b", "#929ca7", "#b1bac3", "#d3dae0"),
  brass: ramp("#5c421c", "#80602a", "#a5803a", "#c8a251", "#e6c878"),
  navy: ramp("#131b2b", "#1b263b", "#25334d", "#324463", "#46597b"),
  blue: ramp("#1f3a5c", "#2b4f79", "#396695", "#4f80b0", "#73a0c9"),
  teal: ramp("#1d4244", "#285a5a", "#367372", "#4c8d89", "#6fadA6"),
  green: ramp("#203322", "#2d482d", "#3d5f3a", "#52794a", "#6e9660"),
  olive: ramp("#2b2e1f", "#3b3f2a", "#4e5338", "#646a4a", "#7f8562"),
  red: ramp("#4d1619", "#6b1f20", "#8a2c2a", "#a94039", "#c65f50"),
  rust: ramp("#4d2616", "#6d3820", "#8f4e2d", "#ac673e", "#c78858"),
  tan: ramp("#6d5a40", "#857152", "#9d8866", "#b5a07c", "#cdba97"),
  pink: ramp("#93596a", "#ae7083", "#c68a9b", "#dba7b4", "#eec7d0"),
  yellow: ramp("#8a6414", "#b08320", "#d1a231", "#e8bf4e", "#f7da82"),
  orange: ramp("#8a3f0c", "#b25714", "#d57222", "#ec9240", "#f8b773"),
  purple: ramp("#33284a", "#443664", "#584880", "#70609b", "#8f80b6"),
  leaf: ramp("#1c3219", "#2a4a22", "#3b652d", "#51823a", "#74a350"),
  screen: ramp("#07090d", "#0c1118", "#121a24", "#1a2532", "#2a3a4c"),
};
/** 색띠에서 고른다. 단계 사이를 넷으로 나누어, 옅은 얼룩이 거친 점으로 튀지 않게 한다. */
export const sel = (r: Ramp, v: number): RGBA => {
  const q = Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1) * 4) / 4)), i = Math.min(r.length - 2, Math.floor(q)), k = q - i;
  return [0, 1, 2].map((c) => r[i][c] + (r[i + 1][c] - r[i][c]) * k).concat(255) as RGBA;
};
export const tone = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, 255];
/** 모서리의 밝고 어두운 정도 (-1..1). d는 모서리의 폭(단위). */
export function rim(t: Parameters<Paint>[0], d = 0.17): number {
  const p = on(t);
  if (Math.min(p.w, p.h) < d * 4) return 0;
  return p.n === 1 ? (Math.min(p.side, p.top, p.low) < d ? 0.8 : 0) : p.top < d ? 1 : p.low < d ? -1 : p.side < d ? -0.3 : 0;
}
/** 윤기를 얹는다. g 0 무광, 1 거울. 셰이더가 투명도에서 읽는다. */
export const shiny = (p: Paint, g: number): Paint => (t) => { const c = p(t); return c[3] === 255 ? [c[0], c[1], c[2], 255 - Math.round(g * 55)] : c; };
const nz = (t: Parameters<Paint>[0], k: number) => hash(Math.floor(t.x * k + 0.01) + t.nx * 9, Math.floor(t.y * k + 0.01) + t.ny * 5, Math.floor(t.z * k + 0.01) + t.nz * 9);
/** 고른 재질: 옅은 얼룩과 닳은 모서리. */
export const flat = (r: Ramp, v = 0.5, o: { grain?: number; edge?: number; px?: number } = {}): Paint => (t) => {
  const px = o.px ?? 6, g = o.grain ?? 0.09; return sel(r, v + rim(t) * (o.edge ?? 0.17) * (0.6 + nz(t, 2) * 0.8) + (nz(t, px) - 0.5) * g + (nz(t, 1.3) - 0.5) * g * 0.7);
};
/** 나뭇결: 긴 쪽으로 흐르고, 나이테가 휘고, 드문드문 옹이가 있다. */
export const wood = (r: Ramp, v = 0.5, o: { edge?: number; plank?: number; g?: number } = {}): Paint => (t) => {
  const p = on(t), along = p.w > p.h, u = along ? p.u : p.v, w = along ? p.v : p.u, id = o.plank ? Math.floor(w / o.plank) : 0, s = id * 3.7 + t.box.from[0] * 0.31 + t.box.from[1] * 0.17;
  let bend = Math.sin(u * 0.19 + s) * 0.55 + Math.sin(u * 0.53 + s * 2) * 0.16; const ku = 6 + hash(id, Math.floor(s)) * 9, kw = (o.plank ? (id + 0.3 + hash(id, 2) * 0.4) * o.plank : (0.2 + 0.6 * hash(Math.floor(s * 9), 1)) * (along ? p.h : p.w)), kd = Math.hypot((((u + s * 5) % 23) + 23) % 23 - ku, (w - kw) * 2.6), knot = kd < 1.1 && Math.min(p.w, p.h) > 2.4; if (kd < 3.4) bend += (3.4 - kd) * 0.16 * Math.sign(w - kw);
  const ring = Math.sin((w + bend) * 5.2 + s), fine = hash(Math.floor((w + bend * 0.6) * 9), Math.floor(u / 5 + hash(Math.floor(w * 9), 3) * 5), 4), seam = o.plank && w % o.plank < 0.17 ? -0.42 : 0, k = p.n === 1 || Math.abs(t.nz) > 0.5 || p.w * p.h > 6 ? 1 : 0.7;
  const c = sel(r, v + rim(t) * (o.edge ?? 0.2) * (0.5 + nz(t, 2) * 0.8) + (ring > 0.6 ? -0.1 : ring < -0.75 ? 0.05 : 0) * k + (fine - 0.5) * 0.2 * k + (knot ? (kd < 0.45 ? -0.5 : -0.25) : 0) + (o.plank ? (hash(id, 8) - 0.5) * 0.16 : 0) + seam); return [c[0], c[1], c[2], 255 - Math.round((o.g ?? 0.1) * 55 * (seam ? 0 : 1))];
};
/** 천: 올이 보이는 짜임과 눌린 자국, 옅은 주름. */
export const cloth = (r: Ramp, v = 0.5, o: { fold?: number; stripe?: [number, Ramp]; seam?: boolean; wear?: number } = {}): Paint => (t) => {
  const p = on(t), a = Math.floor(p.u * 6), b = Math.floor(p.v * 6), rr = o.stripe && Math.floor(p.u / o.stripe[0]) % 2 ? o.stripe[1] : r, f = o.fold ?? 0.05, e = Math.min(p.side, p.top, p.low), stitch = o.seam && e > 0.5 && e < 0.68 && Math.min(p.w, p.h) > 3 ? ((a + b) % 3 ? -0.2 : 0.08) : 0;
  return sel(rr, v + ((a + b) & 1 ? 0.03 : -0.03) + ((a & 1) - 0.5) * 0.03 + (nz(t, 1.6) - 0.5) * 0.09 + (Math.sin(p.u * 1.3 + p.v * 0.25 + Math.sin(p.v * 0.7) * 0.8) + Math.sin(p.u * 2.9 - p.v * 0.4) * 0.4) * f + rim(t) * 0.1 + stitch + (o.wear && p.n === 1 ? o.wear * 0.12 : 0));
};
/** 판금: 매끈하고 모서리가 빛나며, 잔흠집과 손때가 있다. */
export const sheet = (r: Ramp, v = 0.5, o: { edge?: number; seam?: number; g?: number } = {}): Paint => (t) => {
  const p = on(t), s = o.seam && p.n !== 1 && p.v % o.seam < 0.17 ? -0.32 : o.seam && p.n !== 1 && p.v % o.seam < 0.34 ? 0.12 : 0, scr = hash(Math.floor(p.u * 0.7 + p.v * 1.9), Math.floor((p.u - p.v * 0.3) * 6), 9) > 0.988 ? 0.2 : 0;
  const c = sel(r, v + rim(t) * (o.edge ?? 0.24) + (p.n === 1 ? 0.08 : 0.1 * (p.v / p.h - 0.5)) + s + scr + (nz(t, 0.8) - 0.5) * 0.05 + (nz(t, 6) - 0.5) * 0.03); return [c[0], c[1], c[2], 255 - Math.round((o.g ?? 0.32) * 55)];
};
/** 거울 같은 도금과 유리, 켜지지 않은 화면. */
export const chrome: Paint = shiny(flat(C.steel, 0.72, { grain: 0.03 }), 0.95);
export const pane = (r: Ramp, v = 0.4): Paint => shiny(flat(r, v, { grain: 0.02, edge: 0.05 }), 0.92);
/** 앞면(+Z)에만 다른 그림을 붙인다. front는 왼쪽 위에서 잰 단위 좌표를 받는다. */
export const front = (base: Paint, f: (u: number, v: number, w: number, h: number) => RGBA | null, side: "front" | "back" | "top" | "right" | "left" = "front"): Paint => (t) => {
  const hit = side === "front" ? t.nz > 0.5 : side === "back" ? t.nz < -0.5 : side === "top" ? t.ny > 0.5 : side === "right" ? t.nx > 0.5 : t.nx < -0.5;
  if (!hit) return base(t);
  const p = on(t);
  const u = side === "back" || side === "right" ? p.w - p.u : p.u;
  return f(u, side === "top" ? p.v : p.h - p.v, p.w, p.h) ?? base(t);
};
export type Build = { /** 모서리를 접은 덩이: 셋을 겹쳐 둥글린다 */ soft: (from: V3, to: V3, paint: Paint, c?: number) => void; b: (from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) => void; two: (from: V3, to: V3, paint: Paint) => void; four: (from: V3, to: V3, paint: Paint) => void };
/** 뼈가 없는 소품. 단위는 1/16미터, 앞면은 +Z, 바닥이 0이다. */
export function prop(name: string, f: (o: Build) => void, density = 6): ModelDef {
  const S = sculpt();
  const b: Build["b"] = (from, to, paint, rot, pivot) => S.add("root", from, to, paint, rot, pivot);
  const two: Build["two"] = (a, c, p) => { b(a, c, p); b([-c[0], a[1], a[2]], [-a[0], c[1], c[2]], p); };
  const four: Build["four"] = (a, c, p) => { two(a, c, p); two([a[0], a[1], -c[2]], [c[0], c[1], -a[2]], p); };
  const soft: Build["soft"] = (a, e, p, c = 0.5) => { b([a[0] + c, a[1] + c, a[2]], [e[0] - c, e[1] - c, e[2]], p); b([a[0], a[1] + c, a[2] + c], [e[0], e[1] - c, e[2] - c], p); b([a[0] + c, a[1], a[2] + c], [e[0] - c, e[1], e[2] - c], p); };
  f({ b, two, four, soft });
  return { name, bones: [{ name: "root", pivot: [0, 0, 0] }], boxes: S.boxes, anims: [], density };
}
