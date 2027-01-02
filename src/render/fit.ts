// 부품을 단 총의 자리들: 조준축, 총구, 빛, 레이저. 모델의 자리표(points.ts)에 부품(sim/parts.ts)을 얹는다.
import { POINTS, type Points } from "../art/model/points";
import { BLOWS, type GunId } from "../sim/arms";
import { fit, type Fit, type Parts } from "../sim/parts";
/** 탄창과 함께 움직이는 뼈들. 드럼과 긴 탄창도 든다. */
export const BOX = /^(mag\w?|drum|s\d|r\d)$/;
/** 지금 단 탄창의 뼈. */
export const boxOf = (id: string, p?: Parts): string => { const k = fit(id as GunId, p).box; return k ? ({ d60: "drum", l33: "magL", m20: "magS", t20: "magS", w8: "magS", b200: "magL", m13: "magS", m20d: "drum" } as Record<string, string>)[k] ?? "mag" : "mag"; };
/** 배율 조준경의 지금 배율. 처음에는 가장 낮다. */
export const powerOf = (g: { id: string; parts?: Parts; pw?: number } | null): number => { const s = g ? fit(g.id as GunId, g.parts).scope : undefined; return s ? Math.max(s.min, Math.min(s.max, g!.pw ?? s.min)) : 1; };
export type Seat = Points & Omit<Fit, "sight" | "long">;
const memo = new Map<Fit, Map<string, Seat>>();
export function seatOf(id: string, p?: Parts): Seat {
  const f = fit(id as GunId, p); let m = memo.get(f); if (!m) memo.set(f, (m = new Map())); let s = m.get(id); if (s) return s; const P = POINTS[id] ?? ({ muzzle: [0, 0, 0], sight: [0, 0, 0] } as unknown as (typeof POINTS)[string]);
  s = { ...P, ...f, muzzle: [P.muzzle[0], P.muzzle[1], P.muzzle[2] - f.long], sight: f.sight ?? P.sight, light: f.lamp }; m.set(id, s); return s;
}
/** 개머리판 치기: k는 뒤로 당긴 정도, y는 총이 돌아간 정도. 점점 빨라져 닿는 순간이 가장 빠르고, 잠깐 버틴 뒤 돌아온다. 1인칭과 3인칭이 함께 쓴다. */
export function buttArc(q: number): { k: number; y: number } {
  const B = BLOWS.butt; if (q < 0) return { k: 0, y: 0 }; if (q < B.at) { const u = q / B.at; return { k: Math.sin(u * Math.PI) * (1 - u * 0.4), y: u ** 1.9 }; }
  const u = Math.max(0, Math.min(1, (q - B.at - 0.08) / (B.len - B.at - 0.08))); return { k: 0, y: 1 - u * u * (3 - 2 * u) };
}
