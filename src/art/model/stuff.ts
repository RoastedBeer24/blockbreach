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
/** 모서리의 밝고 어두운 정도 (-1..1). d는 1픽셀의 폭(단위). */
export function rim(t: Parameters<Paint>[0], d = 0.34): number {
  const p = on(t);
  if (Math.min(p.w, p.h) < d * 4) return 0;
  return p.n === 1 ? (Math.min(p.side, p.top, p.low) < d ? 0.8 : 0) : p.top < d ? 1 : p.low < d ? -1 : p.side < d ? -0.35 : 0;
}
/** 고른 재질: 옅은 얼룩과 모서리. */
export const flat = (r: Ramp, v = 0.5, o: { grain?: number; edge?: number; px?: number } = {}): Paint => (t) => {
  const px = o.px ?? 3, h = hash(Math.floor(t.x * px + 0.01) + t.nx * 9, Math.floor(t.y * px + 0.01) + t.ny * 5, Math.floor(t.z * px + 0.01) + t.nz * 9);
  return sel(r, v + rim(t, 1.02 / px) * (o.edge ?? 0.2) + (h - 0.5) * (o.grain ?? 0.12));
};
/** 나뭇결: 긴 쪽으로 흐른다. */
export const wood = (r: Ramp, v = 0.5, o: { edge?: number; plank?: number } = {}): Paint => (t) => {
  const p = on(t), along = p.w > p.h, u = along ? p.u : p.v, w = along ? p.v : p.u;
  const lane = Math.floor(w * 3 + Math.sin(u * 0.35 + w * 0.4) * 0.9), g = hash(lane, Math.floor(u / 9 + hash(lane, 3) * 7), t.nx * 3 + t.nz * 7 + t.ny);
  const seam = o.plank && Math.abs((w % o.plank) - o.plank) < 0.34 ? -0.35 : 0;
  return sel(r, v + rim(t) * (o.edge ?? 0.22) + (g - 0.5) * 0.3 + seam);
};
/** 천: 올이 보이는 짜임. */
export const cloth = (r: Ramp, v = 0.5, o: { fold?: number; stripe?: [number, Ramp] } = {}): Paint => (t) => {
  const p = on(t), a = Math.floor(p.u * 3), b = Math.floor(p.v * 3);
  const rr = o.stripe && Math.floor(p.u / o.stripe[0]) % 2 ? o.stripe[1] : r;
  return sel(rr, v + ((a + b) & 1 ? 0.025 : -0.025) + (hash(a >> 1, b >> 1, t.nx + t.nz * 2) - 0.5) * 0.1 + Math.sin(p.u * 1.3 + p.v * 0.25) * (o.fold ?? 0.05) + rim(t) * 0.14);
};
/** 판금: 매끈하고 모서리만 빛난다. */
export const sheet = (r: Ramp, v = 0.5, o: { edge?: number; seam?: number } = {}): Paint => (t) => {
  const p = on(t);
  const s = o.seam && p.n !== 1 && p.v % o.seam < 0.34 ? -0.3 : 0;
  return sel(r, v + rim(t) * (o.edge ?? 0.28) + (p.n === 1 ? 0.08 : 0.12 * (p.v / p.h - 0.5)) + s + (hash(Math.floor(p.u * 1.5), Math.floor(p.v * 1.5), 3) - 0.5) * 0.06);
};
/** 앞면(+Z)에만 다른 그림을 붙인다. front는 왼쪽 위에서 잰 단위 좌표를 받는다. */
export const front = (base: Paint, f: (u: number, v: number, w: number, h: number) => RGBA | null, side: "front" | "back" | "top" | "right" | "left" = "front"): Paint => (t) => {
  const hit = side === "front" ? t.nz > 0.5 : side === "back" ? t.nz < -0.5 : side === "top" ? t.ny > 0.5 : side === "right" ? t.nx > 0.5 : t.nx < -0.5;
  if (!hit) return base(t);
  const p = on(t);
  const u = side === "back" || side === "right" ? p.w - p.u : p.u;
  return f(u, side === "top" ? p.v : p.h - p.v, p.w, p.h) ?? base(t);
};
export type Build = { b: (from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) => void; two: (from: V3, to: V3, paint: Paint) => void; four: (from: V3, to: V3, paint: Paint) => void };
/** 뼈가 없는 소품. 단위는 1/16미터, 앞면은 +Z, 바닥이 0이다. */
export function prop(name: string, f: (o: Build) => void, density = 3): ModelDef {
  const S = sculpt();
  const b: Build["b"] = (from, to, paint, rot, pivot) => S.add("root", from, to, paint, rot, pivot);
  const two: Build["two"] = (a, c, p) => { b(a, c, p); b([-c[0], a[1], a[2]], [-a[0], c[1], c[2]], p); };
  const four: Build["four"] = (a, c, p) => { two(a, c, p); two([a[0], a[1], -c[2]], [c[0], c[1], -a[2]], p); };
  f({ b, two, four });
  return { name, bones: [{ name: "root", pivot: [0, 0, 0] }], boxes: S.boxes, anims: [], density };
}
