// 부품을 단 총의 자리들: 조준축, 총구, 빛, 레이저. 모델의 자리표(points.ts)에 부품(sim/parts.ts)을 얹는다.
import { POINTS, type Points } from "../art/model/points";
import type { GunId } from "../sim/arms";
import { fit, type Fit, type Parts } from "../sim/parts";
export type Seat = Points & Omit<Fit, "sight" | "long">;
const memo = new Map<Fit, Map<string, Seat>>();
export function seatOf(id: string, p?: Parts): Seat {
  const f = fit(id as GunId, p); let m = memo.get(f); if (!m) memo.set(f, (m = new Map())); let s = m.get(id); if (s) return s; const P = POINTS[id];
  s = { ...P, ...f, muzzle: [P.muzzle[0], P.muzzle[1], P.muzzle[2] - f.long], sight: f.sight ?? P.sight, light: f.lamp }; m.set(id, s); return s;
}
