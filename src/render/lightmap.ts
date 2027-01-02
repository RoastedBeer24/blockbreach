// 미리 구운 빛의 자리표. 굽는 도구(tools/bake.ts)와 그리는 쪽이 같은 셈을 쓴다.
import type { Quad } from "../maps/solid";

export const PEAK = 2.2;
/** 세기를 0..255에 담는다. 어두운 쪽을 촘촘히. */
export const pack = (v: number) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v) / PEAK) * 255)));
export interface Chart { x: number; y: number; w: number; h: number }
export function charts(quads: Quad[]): { size: [number, number]; list: Chart[] } {
  const dims = quads.map((q, i) => { const d = q.room >= 0 ? 7 : q.mat === "grass" || q.mat === "asphalt" ? 1.6 : 4; return { i, w: Math.min(250, Math.max(2, Math.ceil((q.a1 - q.a0) * d) + 1)), h: Math.min(250, Math.max(2, Math.ceil((q.b1 - q.b0) * d) + 1)) }; });
  dims.sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
  const list: Chart[] = []; const W = 512; let x = 0, y = 0, s = 0;
  for (const q of dims) { if (x + q.w + 2 > W) (x = 0), (y += s), (s = 0); list[q.i] = { x: x + 1, y: y + 1, w: q.w, h: q.h }; x += q.w + 2; s = Math.max(s, q.h + 2); }
  let H = 64; while (H < y + s) H *= 2;
  return { size: [W, H], list };
}
export interface VolDef { x: number; y: number; z: number; nx: number; ny: number; nz: number; s: number }
export const VOLS: Record<string, VolDef> = {
  house: { x: -8, y: 0.05, z: -7, nx: 118, ny: 19, nz: 99, s: 0.33 },
  motel: { x: -6, y: 0.05, z: -5, nx: 133, ny: 36, nz: 88, s: 0.33 },
  cold: { x: -7.5, y: 0.05, z: -6.5, nx: 150, ny: 24, nz: 117, s: 0.36 },
  bank: { x: -8.5, y: -2.93, z: -6.5, nx: 150, ny: 29, nz: 120, s: 0.4 },
  dye: { x: -0.8, y: -2.93, z: -0.4, nx: 148, ny: 21, nz: 126, s: 0.445 },
  hq: { x: -2.8, y: -2.93, z: -14.2, nx: 84, ny: 19, nz: 106, s: 0.33 },
};
