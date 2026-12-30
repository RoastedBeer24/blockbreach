import { box, type Box } from "../sim/math";
import raw from "./prop-solids.json";
import { houseMap } from "./house";
import { hqMap } from "./hq";
import { buildShell, type Shell, type Solid } from "./solid";
import type { MapDef, PropDef, Stuff } from "./types";

export const MAPS: Record<string, MapDef> = { house: houseMap, hq: hqMap };
const SOLIDS = raw as unknown as Record<string, number[][]>;
/** 총알과 소리가 만나는 재질. 적지 않은 것은 나무다. */
const STUFF: Record<string, Stuff> = Object.fromEntries((["metal:stove fridge washer car van shelf_metal locker gun_rack ammo_crate range_booth street_lamp garage_door breaker hood trash_can", "cloth:sofa sofa_dark armchair bed_double bed_single rug rug_small curtain", "ceramic:toilet bathtub vanity counter_sink", "soil:hedge plant tree"] as const).flatMap((l) => { const [s, n] = l.split(":"); return n.split(" ").map((m) => [m, s as Stuff]); }));
/** 걸을 때 걸리지 않는 것 (바닥에 깔리거나 벽 위에 걸린 것). */
const LOW = new Set(["rug", "rug_small", "ceiling_lamp", "tube_lamp", "picture_a", "picture_b", "picture_c", "lamp_wall"]);

/** 90도씩 돌린다. 1은 왼쪽으로 한 번 (+Z가 +X로). */
export function place(b: number[] | Box, p: PropDef): Box {
  const [x0, y0, z0, x1, y1, z1] = Array.isArray(b) ? b : [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1], t = p.turn ?? 0, y = p.y ?? 0;
  const q = t === 0 ? [x0, z0, x1, z1] : t === 1 ? [z0, -x1, z1, -x0] : t === 2 ? [-x1, -z1, -x0, -z0] : [-z1, x0, -z0, x1];
  return box(p.x + q[0], y + y0, p.z + q[1], p.x + q[2], y + y1, p.z + q[3]);
}
export interface Built { def: MapDef; shell: Shell; solids: Solid[]; glass: Box[] }
const cache = new Map<string, Built>();
export function builtMap(id: string): Built {
  const had = cache.get(id); if (had) return had;
  const def = MAPS[id], shell = buildShell(def), solids: Solid[] = shell.solids.slice();
  def.props.forEach((p, i) => { if (!SOLIDS[p.m]) throw new Error(`모델이 없다: ${p.m}`); if (!LOW.has(p.m)) for (const s of SOLIDS[p.m]) solids.push({ ...place(s, p), stuff: STUFF[p.m] ?? "wood", walk: false, prop: i }); });
  const glass = def.windows.map((w) => (w.axis === "x" ? box(w.x - w.w / 2, w.y + w.sill, w.z - 0.02, w.x + w.w / 2, w.y + w.sill + w.h, w.z + 0.02) : box(w.x - 0.02, w.y + w.sill, w.z - w.w / 2, w.x + 0.02, w.y + w.sill + w.h, w.z + w.w / 2)));
  const m = { def, shell, solids, glass };
  cache.set(id, m);
  return m;
}
export const propBox = (p: PropDef): Box => SOLIDS[p.m].map((s) => place(s, p)).reduce((a, b) => box(Math.min(a.x0, b.x0), Math.min(a.y0, b.y0), Math.min(a.z0, b.z0), Math.max(a.x1, b.x1), Math.max(a.y1, b.y1), Math.max(a.z1, b.z1)));
export const propSolids = (p: PropDef): Box[] => SOLIDS[p.m].map((s) => place(s, p));
