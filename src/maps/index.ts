import { box, type Box } from "../sim/math";
import raw from "./prop-solids.json";
import { bankMap } from "./bank";
import { coldMap } from "./cold";
import { dyeMap } from "./dye";
import { houseMap } from "./house";
import { motelMap } from "./motel";
import { hqMap } from "./hq";
import { unlit } from "./unlit";
import { buildShell, type Shell, type Solid } from "./solid";
import type { MapDef, PropDef, Stuff, WindowDef } from "./types";

export const MAPS: Record<string, MapDef> = {
  house: unlit(houseMap, { lamp: 0.4, bounce: 0.36 }, ["garage", "bed2", "bath", "closet"]),
  motel: unlit(motelMap, { lamp: 0.4, bounce: 0.36 }, ["r102", "r202", "r204", "r301", "r305", "b101", "b202", "b204", "b301", "b303", "b305", "laundry", "store"]),
  cold: unlit(coldMap, { lamp: 0.4, bounce: 0.36 }, ["records", "locker", "plant", "boss"]),
  bank: unlit(bankMap, { lamp: 0.42, bounce: 0.5 }, ["locker", "plant", "files"]),
  dye: unlit(dyeMap, { lamp: 0.44, bounce: 0.42 }, ["records", "sample", "boil", "clerk", "wash", "bunk2", "sump"]),
  hq: unlit(hqMap, { lamp: 0.6, bounce: 0.46 }),
};
const SOLIDS = raw as unknown as Record<string, number[][]>;
/** 총알과 소리가 만나는 재질. 적지 않은 것은 나무다. */
const STUFF: Record<string, Stuff> = Object.fromEntries((["metal:stove fridge washer car van patrol ambulance shelf_metal locker gun_rack tool_chest filing vending toolbox grill bike ammo_crate range_booth street_lamp garage_door breaker hood trash_can switchgear boiler roof_ac water_tank roof_vent dish anchor dumpster ice_machine motel_sign linen_rack cart key_rack rack_a rack_b rack_c rack_d forklift reefer dye_truck conveyor evap dock_door railing rail_bank vault_door deposit_a deposit_b cash_cart atm server_rack count_table seats queue_post cash_truck stair_rail safe bollard bay_lamp vat_red vat_blue vat_gold jet_dyer dye_press drum_blue drum_rust drums reactor dry_rack lab_bench fan_unit fan_box duct tower scrap sluice bunk", "cloth:sofa sofa_dark armchair bed_double bed_single rug rug_small curtain cloth_red cloth_blue cloth_gold bale bale_high bale_wide cloth_rolls", "stone:jersey", "ceramic:toilet bathtub vanity counter_sink shower", "soil:hedge plant tree planter"] as const).flatMap((l) => { const [s, n] = l.split(":"); return n.split(" ").map((m) => [m, s as Stuff]); }));
/** 걸을 때 걸리지 않는 것 (바닥에 깔리거나 벽 위에 걸린 것). */
const LOW = new Set(["rug", "rug_small", "ceiling_lamp", "tube_lamp", "picture_a", "picture_b", "picture_c", "lamp_wall", "curtain", "outlet", "switch", "vent", "smoke_alarm", "wall_clock", "towel", "paper_roll", "coats", "extinguisher", "exit_sign", "sign_brief", "sign_armory", "sign_range", "sign_garage", "sign_train", "poster_safety", "poster_team", "poster_map", "whiteboard", "chartboard", "pipes", "kettle", "toaster", "pizza", "bottles", "papers", "shoes", "doormat", "laptop", "gamepad", "teddy", "blocks", "mugs", "files", "ladder", "board", "brief_screen", "register", "key_rack", "aircon", "office_sign", "floor_1", "floor_2", "floor_3", "floor_r", "bay_lamp", "dock_1", "dock_2", "dock_3", "sign_freeze", "sign_chill", "sign_cold", "sign_bank", "sign_vault", "sign_teller", "sign_loans", "sign_atm", "sign_staff", "pendant_lamp", "sign_dye", "sign_fumes", "sign_ware", "sign_dorm", "fan_box", "duct", "powder", ...["101", "102", "201", "202", "203", "204", "205", "301", "302", "303", "304", "305"].map((n) => `no_${n}`)]);
/** 창 하나의 유리판. 넓은 창은 가운데 살을 두고 둘로 나눈다. */
export const FRAME = 0.045;
export function panes(w: WindowDef): Box[] {
  const n = w.w >= 1.5 ? 2 : 1, a0 = -w.w / 2 + FRAME, L = (w.w - FRAME * (n + 1)) / n, y0 = w.y + w.sill + FRAME, y1 = w.y + w.sill + w.h - FRAME;
  return Array.from({ length: n }, (_, i) => { const a = a0 + i * (L + FRAME), b = a + L; return w.axis === "x" ? box(w.x + a, y0, w.z - 0.006, w.x + b, y1, w.z + 0.006) : box(w.x - 0.006, y0, w.z + a, w.x + 0.006, y1, w.z + b); });
}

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
  const glass = def.windows.flatMap(panes);
  const m = { def, shell, solids, glass };
  cache.set(id, m);
  return m;
}
export const propBox = (p: PropDef): Box => SOLIDS[p.m].map((s) => place(s, p)).reduce((a, b) => box(Math.min(a.x0, b.x0), Math.min(a.y0, b.y0), Math.min(a.z0, b.z0), Math.max(a.x1, b.x1), Math.max(a.y1, b.y1), Math.max(a.z1, b.z1)));
export const propSolids = (p: PropDef): Box[] => SOLIDS[p.m].map((s) => place(s, p));
