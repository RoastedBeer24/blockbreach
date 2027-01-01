// 경찰 본부. 상황실, 장비실, 사격장, 차고가 복도 하나로 이어진다.
import { box } from "../sim/math";
import { DEEP, drill } from "./drill";
import type { MapDef, PropDef } from "./types";

const H = 3;
const P: PropDef[] = [];
const put = (m: string, x: number, z: number, turn = 0, y = 0) => P.push({ m, x, z, turn, y });
// 상황실 (0.3..8.8, 0.3..7.8)
put("brief_screen", 4.5, 0.4, 0, 1.75); put("big_table", 4.5, 3.6); for (const x of [3.4, 4.5, 5.6]) { put("office_chair", x, 5.0, 2); } put("board", 0.38, 3.2, 1, 1.6); put("desk_pc", 0.95, 6.4, 1); put("office_chair", 1.9, 6.4, 3); put("coffee_corner", 8.2, 1.3, 3); put("plant", 0.75, 0.75); put("plant", 8.35, 7.35);
// 장비실 (9..17.4, 0.3..7.8)
put("gun_rack", 11, 0.6); put("gun_rack", 13.3, 0.6); put("locker", 16.4, 0.6); put("locker", 17.1, 2.1, 3); put("locker", 17.1, 3.35, 3); put("big_table", 12.7, 4); put("ammo_crate", 9.5, 1.4, 1); put("ammo_crate", 9.5, 2.5, 1); put("bench", 16.2, 6.6, 1); put("ammo_crate", 9.5, 7.2);
// 복도 (0.3..17.4, 8..10.4)
put("bench", 2.7, 8.3); put("board", 8.2, 8.08, 0, 1.6); put("picture_a", 15, 8.05, 0, 1.6); put("trash_can", 0.7, 10.05); put("plant", 17, 10.0); put("sofa_dark", 11.2, 9.85, 2);
// 사격장 (17.6..24.7, -14..10.4)
for (const x of [18.8, 21.1, 23.4]) put("range_booth", x, 6.3); put("ammo_crate", 18.95, 9.9); put("bench", 23.2, 9.8); put("gun_rack", 20.9, 10.08, 2); put("trash_can", 24.35, 5.0); put("picture_c", 24.66, 8.6, 3, 1.6);
// 차고 (0.3..17.4, 10.6..20.7)
put("van", 9.6, 16.2, 3); put("workbench", 3.4, 10.98); put("shelf_metal", 0.55, 14, 1); put("shelf_metal", 0.55, 15.3, 1); put("boxes", 0.95, 17.6); put("pallet", 1.1, 19.4); put("cone", 5.4, 19.6); put("cone", 13.6, 19.6); put("trash_can", 16.9, 11.1); put("garage_door", 9.5, 20.85, 0, 0.02); put("garage_door", 6.5, 20.85, 0, 0.02);
// 벽과 바닥의 살림
for (const [x, z, t] of [[8.8, 5.6, 3], [0.3, 4.4, 1], [9, 5.6, 1], [17.4, 5.4, 3], [6, 8, 0], [0.3, 9.6, 1], [24.7, 9.6, 3], [0.3, 12.6, 1]] as const) put("outlet", x, z, t, 0.32);
for (const [x, z, t] of [[5.4, 7.8, 2], [13.8, 7.8, 2], [17.4, 8.4, 3], [7.4, 10.6, 0]] as const) put("switch", x, z, t, 1.2);
put("sign_brief", 5.65, 8, 0, 1.75); put("sign_armory", 14.05, 8, 0, 1.75); put("sign_range", 17.4, 10, 3, 1.75); put("sign_garage", 9.3, 10.4, 2, 1.75); put("exit_sign", 0.3, 9.2, 1, 2.6); put("light_switch", 17.6, 7.9, 1, 1.25); put("exit_sign", 14, 20.7, 2, 2.8); put("wall_clock", 7.4, 0.3, 0, 2.4); put("wall_clock", 10.4, 8, 0, 2.3);
put("extinguisher", 11.6, 8.0, 0, 1.0); put("extinguisher", 17.4, 12.4, 3, 1.0); put("extinguisher", 24.7, 7.6, 3, 1.0); put("poster_safety", 17.6, 8.0, 1, 1.6); put("poster_team", 6.9, 8, 0, 1.65); put("poster_map", 8.78, 3.4, 3, 1.6); put("poster_team", 9.02, 4.4, 1, 1.65); put("poster_safety", 16.0, 7.8, 2, 1.65); put("whiteboard", 7.6, 7.78, 2, 1.6);
put("vent", 2.4, 0.3, 0, 2.7); put("vent", 15.4, 0.3, 0, 2.7); put("vent", 13, 10.4, 2, 2.6); for (const z of [-9.5, -6.5, -3.5, -0.5]) put("pipes", 18.1, z, 0, H); for (const x of [3, 6, 9, 12, 15]) put("pipes", x, 11.2, 1, H);
put("filing", 8.5, 5.2, 3); put("filing", 8.5, 4.65, 3); put("water_cooler", 9.7, 8.25); put("vending", 5.0, 9.95, 2); put("trash_can", 6.05, 10.05); put("gear_stand", 9.45, 5.6, 1); put("gear_stand", 9.45, 6.4, 1); put("shield", 15.4, 0.36, 0, 0.02); put("mugs", 4.7, 3.95, 0, 0.8226); put("files", 4.25, 3.3, 0, 0.8226); put("laptop", 3.5, 3.3, 0, 0.8226); put("files", 1.05, 5.95, 1, 0.752);
put("tool_chest", 5.5, 11.0); put("tires", 0.8, 12.25); put("tires", 0.8, 13.02); put("toolbox", 6.9, 11.0); put("ladder", 17.36, 15.2, 3); put("bike", 16.9, 18.4);
/** 앉는 자리: [이름, x, z, 높이, 바라보는 쪽] */
const seats: MapDef["uses"] = ([["의자", 3.4, 4.98, 0.5, 0], ["의자", 4.5, 4.98, 0.5, 0], ["의자", 5.6, 4.98, 0.5, 0], ["의자", 1.9, 6.4, 0.5, Math.PI / 2], ["벤치", 16.2, 6.1, 0.46, Math.PI / 2], ["벤치", 16.2, 7.1, 0.46, Math.PI / 2], ["벤치", 2.2, 8.32, 0.46, Math.PI], ["벤치", 3.2, 8.32, 0.46, Math.PI], ["소파", 10.75, 9.76, 0.48, 0], ["소파", 11.65, 9.76, 0.48, 0], ["벤치", 22.75, 9.8, 0.46, 0], ["벤치", 23.65, 9.8, 0.46, 0]] as const).map(([n, x, z, y, yaw]) => ({ k: "sit", label: `${n}에 앉기`, x, y, z, r: 0.3, yaw }));
const lamps: MapDef["lamps"] = [];
for (const [x, z, p, t] of [[2.6, 2.6, 0.75, 0], [6.4, 2.6, 0.75, 0], [4.5, 6, 0.75, 0], [11, 2.6, 0.8, 0], [15, 2.6, 0.8, 0], [13, 6, 0.7, 0], [3, 9.2, 0.7, 0], [8.8, 9.2, 0.7, 0], [14.6, 9.2, 0.7, 0], [21.1, 8.4, 0.85, 0], [21.1, 3, 0.75, 1], [21.1, -3, 0.8, 1], [21.1, -8.4, 1.0, 1], [21.1, -12.2, 1.1, 1], [4, 14.4, 1.0, 0], [13.4, 13, 1.0, 0], [13.4, 18.4, 0.9, 0], [5, 18.6, 0.9, 0]] as const) { put("tube_lamp", x, z, t, H); lamps.push({ x, y: H - 0.16, z, power: p, ch: 1 }); }

const show: NonNullable<MapDef["show"]> = [];
/** 총기대에 세워 건다. 개머리판이 아래, 왼쪽 면이 앞을 본다. */
const hang = (m: string, x: number, butt: number) => show.push({ m, x, y: 0.37 + butt, z: 0.68, rot: [90, 90, 0] });
["m4a1", "m4a1", "m4a1", "r870", "r870", "r870"].forEach((m, i) => hang(m, 11 - 0.78 + i * 0.32, m === "m4a1" ? 0.285 : 0.34)); ["mp5a5", "mp5a5", "mp5a5", "mp5a5", "r870", "r870"].forEach((m, i) => hang(m, 13.3 - 0.78 + i * 0.32, m === "mp5a5" ? 0.275 : 0.34));
["m4a1", "m4a1", "mp5a5", "mp5a5", "r870", "r870"].forEach((m, i) => show.push({ m, x: 20.9 + 0.78 - i * 0.32, y: 0.37 + (m === "m4a1" ? 0.285 : m === "mp5a5" ? 0.275 : 0.34), z: 10.0, rot: [90, -90, 0] }));
/** 탁자에 눕힌다. */
const lay = (m: string, x: number, z: number, yaw: number, h = 0.02) => show.push({ m, x, y: 0.822 + h, z, rot: [0, yaw, 90] });
lay("glock17", 13.75, 4.25, 20); lay("glock17", 13.75, 3.85, 14); lay("taser7", 13.8, 3.45, 24); lay("udcam", 11.75, 4.3, 70, 0.03); lay("cuffs", 12.3, 4.5, 40, 0.01); show.push({ m: "cat", x: 12.75, y: 0.85, z: 4.5, rot: [90, 20, 0] }); for (let i = 0; i < 4; i++) show.push({ m: "flashbang", x: 11.55 + i * 0.13, y: 0.822 + 0.057, z: 3.5, rot: [0, i * 40, 0] }); show.push({ m: "ram", x: 15.2, y: 0.16, z: 0.72, rot: [0, 90, 0] });

export const RANGE = { lanes: [18.8, 21.1, 23.4], far: [-2, -6, -11] };
export const hqMap: MapDef = {
  id: "hq", floors: [DEEP, 0],
  ground: [{ b: box(-4, -0.4, -18, 29, 0, 25), mat: "asphalt" }],
  mass: [{ b: box(0, -0.4, 0, 17.6, 0, 21), mat: "stone", stuff: "stone" }, { b: box(17.4, -0.4, -14.3, 25, 0, 10.7), mat: "stone", stuff: "stone" }, { b: box(0, 0, 0, 17.6, 3.4, 21), mat: "brick", stuff: "brick" }, { b: box(17.4, 0, -14.3, 25, 3.4, 10.7), mat: "brick", stuff: "brick" }, ...drill.mass],
  rooms: [
    { id: "brief", name: "상황실", rects: [[0.3, 0.3, 8.8, 7.8]], y: 0, h: H, wall: "wall_office", floor: "carpet_blue", ceil: "ceil_panel" },
    { id: "armory", name: "장비실", rects: [[9, 0.3, 17.4, 7.8]], y: 0, h: H, wall: "wall_office", floor: "concrete", ceil: "ceil_panel" },
    { id: "corridor", name: "복도", rects: [[0.3, 8, 17.4, 10.4]], y: 0, h: H, wall: "wall_office", floor: "floor_vinyl", ceil: "ceil_panel" },
    { id: "range", name: "사격장", rects: [[17.6, -14, 24.7, 10.4]], y: 0, h: H, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" },
    { id: "garage", name: "차고", rects: [[0.3, 10.6, 17.4, 20.7]], y: 0, h: H, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" },
    ...drill.rooms,
  ],
  carve: [{ b: box(5, 0, 20.7, 11, 2.21, 21), mat: "trim" }],
  extras: [{ b: box(17.6, 0.0, -14, 24.7, 2.2, -13.4), mat: "sand", stuff: "soil" }, { b: box(17.6, 0, 5.74, 24.7, 0.02, 5.84), mat: "stripe", stuff: "stone", walk: true }, ...drill.extras],
  doors: [
    { x: 4.6, z: 7.9, y: 0, axis: "x", model: "door_steel", name: "상황실", w: 0.96 }, { x: 13, z: 7.9, y: 0, axis: "x", model: "door_steel", name: "장비실" }, { x: 17.5, z: 9.2, y: 0, axis: "z", model: "door_steel", name: "사격장" }, { x: 8.2, z: 10.5, y: 0, axis: "x", model: "door_steel", name: "차고" },
    ...drill.doors,
  ],
  windows: [{ x: 0.15, z: 5, y: 0, axis: "z", w: 1.6, h: 1.2, sill: 1 }, { x: 0.15, z: 1.4, y: 0, axis: "z", w: 1.2, h: 1.2, sill: 1, bare: true }, ...drill.windows],
  props: [...P, ...drill.props], lamps: [...lamps, ...drill.lamps], show,
  bounds: box(-4, DEEP - 0.4, -18, 29, 7, 25),
  spawn: [{ x: 4.5, y: 0, z: 6.6, yaw: 0 }, { x: 2.7, y: 0, z: 2.2, yaw: -1.2 }, { x: 14.6, y: 0, z: 5.8, yaw: 1.2 }, { x: 6, y: 0, z: 12.6, yaw: 2.6 }, { x: 10.8, y: 0, z: 8.7, yaw: 2.9 }],
  sus: [], civ: [], sky: 0.4,
  uses: [{ k: "light", label: "사격장 불", x: 17.62, y: 1.25, z: 7.9, r: 0.55 }, { k: "brief", label: "작전 브리핑", x: 4.5, y: 0.9, z: 3.6, r: 1.5 }, { k: "gear", label: "장비 고르기", x: 11, y: 1.2, z: 0.6, r: 1.1 }, { k: "gear", label: "장비 고르기", x: 13.3, y: 1.2, z: 0.6, r: 1.1 }, { k: "gear", label: "장비 고르기", x: 12.7, y: 0.9, z: 4, r: 1.4 }, { k: "van", label: "출동", x: 9.6, y: 1.2, z: 16.2, r: 2.9 }, { k: "cold", label: "찬물 받기", x: 9.62, y: 0.9, z: 8.38, r: 0.45 }, { k: "hot", label: "뜨거운 물 받기", x: 9.78, y: 0.9, z: 8.38, r: 0.45 }, { k: "vend", label: "음료 뽑기", x: 5, y: 1.25, z: 9.5, r: 0.9 }, { k: "gear", label: "장비 고르기", x: 20.9, y: 1.2, z: 10.0, r: 1.0 }, ...([[18.95, 9.9], [9.5, 1.4], [9.5, 2.5], [9.5, 7.2]] as const).map(([x, z]) => ({ k: "ammo", label: "탄약 채우기", x, y: 0.5, z, r: 0.5 })), ...([[0.7, 10.05], [16.9, 11.1], [6.05, 10.05], [24.35, 5.0]] as const).map(([x, z]) => ({ k: "bin", label: "쓰레기통에 버리기", x, y: 0.7, z, r: 0.6 })), ...seats, ...drill.uses],
};
