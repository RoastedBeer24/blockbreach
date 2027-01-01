// 본부 지하의 전술 훈련장. 복도 서쪽 끝의 계단으로 내려가면 준비실이고, 그 너머가 합판으로 지은 훈련용 건물이다.
import { box } from "../sim/math";
import type { DoorDef, Extra, Lamp, MapDef, PropDef, RoomDef, WindowDef } from "./types";

/** 훈련장의 바닥과 천장 높이 */
export const DEEP = -3; const H = 2.7;
const P: PropDef[] = [], rooms: RoomDef[] = [], doors: DoorDef[] = [], windows: WindowDef[] = [], extras: Extra[] = [], lamps: Lamp[] = [];
const put = (m: string, x: number, z: number, turn = 0, y = 0) => P.push({ m, x, z, turn, y: DEEP + y });
/** 훈련장의 등은 0번 갈래라 준비실의 스위치를 따른다(world.lamp). 본부의 나머지는 1번 갈래라 늘 켜져 있다. */
const lamp = (x: number, z: number, power: number, turn = 0, ch: 0 | 1 = 0) => { put("tube_lamp", x, z, turn, H); lamps.push({ x, y: DEEP + H - 0.16, z, power, ch }); };
const room = (id: string, name: string, r: [number, number, number, number], wall = "wall_ply", floor = "concrete") => rooms.push({ id, name, rects: [r], y: DEEP, h: H, wall, floor, ceil: "ceil_raw" });
const door = (x: number, z: number, axis: "x" | "z", model: string, name: string, locked = false) => doors.push({ x, z, y: DEEP, axis, model, name, ...(locked ? { locked } : {}) });

// ---- 계단실 (복도 서쪽 벽 밖). 여덟 단을 내려가 참에서 돌고, 다시 여덟 단
rooms.push({ id: "down", name: "지하 계단", rects: [[-2.6, 8, 0, 12.5]], y: DEEP, h: 6, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" });
{ const RUN = 0.28, RISE = 0.1875, b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat = "concrete", walk = true) => extras.push({ b: box(x0, y0, z0, x1, y1, z1), mat, stuff: "stone", walk });
  b(-2.6, -0.2, 8, 0, 0, 9.34); b(-2.6, -1.7, 11.3, 0, -1.5, 12.5); b(-1.4, DEEP, 9.34, -1.2, 0.95, 11.3, "wall_raw", false); b(-1.2, 0, 9.24, 0, 0.95, 9.34, "wall_raw", false);
  for (let i = 0; i < 7; i++) { const t = -(i + 1) * RISE, z = 9.34 + i * RUN; b(-2.6, DEEP, z, -1.4, t, z + RUN); const u = -1.5 - (i + 1) * RISE, v = 11.3 - (i + 1) * RUN; b(-1.2, DEEP, v, 0, u, v + RUN); } b(-2.6, DEEP, 11.3, 0, -1.7, 12.5, "wall_raw", false); }
P.push({ m: "tube_lamp", x: -1.3, z: 8.7, y: 3, turn: 1 }, { m: "tube_lamp", x: -1.3, z: 11.9, y: 3, turn: 1 }, { m: "sign_train", x: 0.3, z: 9.75, y: 1.75, turn: 1 }, { m: "tube_lamp", x: -1.3, z: 8.6, y: -0.2, turn: 1 });
lamps.push({ x: -1.3, y: 2.84, z: 8.7, power: 0.6, ch: 1 }, { x: -1.3, y: 2.84, z: 11.9, power: 0.7, ch: 1 }, { x: -1.3, y: -0.36, z: 8.6, power: 0.45, ch: 1 });
doors.push({ x: 0.15, z: 8.67, y: 0, axis: "z", model: "door_steel", name: "지하 훈련장" }); door(0.1, 8.67, "z", "door_steel", "준비실");

// ---- 방. 준비실에서는 쏠 수도 맞을 수도 없다
room("ready", "준비실", [0.2, 6.6, 4.4, 11.4], "wall_raw"); room("t_office", "사무실", [0.2, 0.3, 5.4, 6.4]); room("t_bed", "침실", [5.6, 0.3, 10.6, 5]); room("t_kitchen", "부엌", [10.8, 0.3, 16, 5]); room("t_wash", "세탁실", [16.2, 0.3, 19.8, 5]);
room("t_hall", "북쪽 복도", [5.6, 5.2, 19.8, 6.9]); room("t_big", "큰 방", [4.6, 7.1, 12.4, 13.3]); room("t_lounge", "거실", [12.6, 7.1, 19.8, 11]); room("t_store", "창고", [12.6, 11.2, 19.8, 16.6]);
room("t_gate", "남쪽 입구", [0.2, 11.6, 4.4, 13.3]); room("t_south", "남쪽 복도", [0.2, 13.5, 12.4, 15.2]); room("t_work", "작업실", [0.2, 15.4, 6, 20.4]); room("t_meet", "회의실", [6.2, 15.4, 12.4, 20.4]);
door(2.3, 6.5, "x", "door_steel", "북쪽 입구 문"); door(2.3, 11.5, "x", "door_steel", "남쪽 입구 문");
door(5.5, 2.4, "z", "door_white", "사무실과 침실 사이 문"); door(5.5, 5.8, "z", "door_wood", "사무실과 복도 사이 문"); door(8.1, 5.1, "x", "door_white", "침실 문"); door(13.4, 5.1, "x", "door_white", "부엌 문"); door(10.7, 2.4, "z", "door_wood", "침실과 부엌 사이 문", true); door(18, 5.1, "x", "door_back", "세탁실 문", true);
door(8.5, 7, "x", "door_wood", "큰 방 북쪽 문"); door(16.2, 7, "x", "door_white", "거실 문"); door(4.5, 12.45, "z", "door_back", "큰 방 서쪽 문"); door(9, 13.4, "x", "door_wood", "큰 방 남쪽 문"); door(12.5, 9, "z", "door_white", "큰 방과 거실 사이 문", true);
door(16.2, 11.1, "x", "door_wood", "창고 북쪽 문"); door(12.5, 14.35, "z", "door_steel", "창고 서쪽 문", true); door(2.3, 13.4, "x", "door_white", "남쪽 복도 문"); door(3.1, 15.3, "x", "door_wood", "작업실 문", true); door(9.3, 15.3, "x", "door_white", "회의실 문"); door(6.1, 18, "z", "door_white", "작업실과 회의실 사이 문");
windows.push({ x: 12.5, z: 12.2, y: DEEP, axis: "z", w: 1.4, h: 1.2, sill: 0.9, bare: true });

// ---- 준비실: 장비를 바꾸고 채우는 곳
put("gun_rack", 4.13, 8.6, 3); put("ammo_crate", 4.1, 10.6, 3); put("locker", 0.5, 10.6, 1); put("gear_stand", 0.5, 7.2, 1); put("poster_safety", 4.38, 10.9, 3, 1.6); put("extinguisher", 0.22, 9.5, 1, 1); put("exit_sign", 0.22, 8.67, 1, 2.35); put("light_switch", 2.95, 6.6, 0, 1.25); put("light_switch", 2.95, 11.4, 2, 1.25); lamp(2.3, 9, 0.9, 0, 1);
// ---- 사무실
put("desk", 1.1, 1.9, 1); put("office_chair", 1.75, 1.9, 3); put("desk", 3.6, 3.5); put("office_chair", 3.6, 2.85); put("filing", 0.55, 4.2, 1); put("filing", 0.55, 4.72, 1); put("bookshelf", 3.2, 0.52); put("load_card", 4.6, 1.05); put("plant", 0.6, 0.7); lamp(2.7, 2.6, 0.9);
// ---- 침실, 부엌, 세탁실
put("bed_single", 8.8, 1.4); put("nightstand", 7.95, 0.6); put("wardrobe", 10.2, 4.2, 3); put("low_shelf", 6.5, 0.52); put("boxes", 6.1, 4.5); lamp(8.1, 2.7, 0.85);
put("counter", 12.3, 0.65); put("counter", 13.3, 0.65); put("stove", 14.2, 0.65); put("fridge", 15.5, 0.65); put("dining_table", 14.3, 3); put("chair", 14.3, 2.3); put("chair", 14.3, 3.7, 2); put("load_crate", 11.5, 4.35); lamp(13.4, 2.7, 0.85);
put("washer", 17, 0.65); put("washer", 17.7, 0.65); put("shelf_metal", 19.5, 2.2, 3); put("load_wrap", 19, 4.3, 1); lamp(18, 2.7, 0.7);
// ---- 복도 둘
put("load_card", 12, 5.9, 1); put("trash_can", 19.5, 5.5); put("bench", 6.7, 6.6, 2); for (const x of [8, 13, 17.8]) lamp(x, 6.05, 0.6, 1); put("load_crate", 5.9, 14.55); put("trash_can", 0.5, 14.9); for (const x of [2.4, 6.9, 11]) lamp(x, 14.35, 0.6, 1);
// ---- 큰 방: 몸을 숨길 것을 어긋나게 둔다
put("big_table", 8.3, 10.3, 1); put("load_crate", 6.1, 8.6); put("load_wrap", 10.9, 8.7, 1); put("load_card", 6, 11.2, 1); put("load_crate", 10.9, 11.7); put("pallet", 11.6, 12.8); put("tires", 5.05, 7.55); put("locker", 11.7, 7.42); lamp(6.7, 10.2, 0.85); lamp(10.5, 10.2, 0.85);
// ---- 거실, 창고
put("sofa_dark", 18.1, 10.48, 2); put("coffee_table", 18, 9.5); put("tv", 18.4, 7.4); put("armchair", 19.3, 8.7, 3); put("bookshelf", 13.4, 10.75, 2); put("plant", 13, 7.5); lamp(14.6, 9, 0.8); lamp(18, 9, 0.8);
put("shelf_metal", 14.6, 13.3, 1); put("shelf_metal", 14.6, 14.9, 1); put("shelf_metal", 17.6, 13.7, 1); put("shelf_metal", 17.6, 15.3, 1); put("load_wrap", 19.1, 12); put("load_crate", 19.1, 16); put("ammo_crate", 13.4, 16.2); put("boxes", 15.9, 16.2); lamp(16.1, 14, 1);
// ---- 작업실, 회의실
put("workbench", 0.6, 17.6, 1); put("tool_chest", 0.65, 19.6, 1); put("load_crate", 3.9, 17.9); put("tires", 5.5, 19.9); put("tires", 5.5, 19.1); put("shelf_metal", 2.8, 20.15, 2); lamp(3.1, 18, 0.9);
put("big_table", 9.4, 18.1); for (const x of [8.6, 10.2]) { put("office_chair", x, 17.1); put("office_chair", x, 19.1, 2); } put("whiteboard", 9.3, 20.38, 2, 1.3); put("filing", 12.1, 16.1, 3); put("plant", 6.7, 20); lamp(9.3, 18, 0.95);
put("plant", 0.6, 12); lamp(2.3, 12.45, 0.6);

/** 세워 둔 표적: [x, z, turn]. 0은 남쪽, 1은 동쪽, 2는 북쪽, 3은 서쪽을 본다. 맞으면 넘어갔다가 다시 선다 */
export const TARGETS: [number, number, number][] = [[4.5, 5, 0], [9.9, 0.9, 0], [15.3, 4.3, 3], [17.5, 3.4, 0], [19.3, 6.2, 3], [5.2, 9.9, 1], [11.9, 10.3, 3], [14.7, 10.2, 2], [13.3, 12.6, 1], [18.8, 14.6, 3], [0.7, 14.2, 1], [1.4, 16.1, 1], [11.9, 19.6, 3], [7.1, 16.1, 1]];
/** 준비실에서 다시 일어서는 자리들 */
export const BACK: MapDef["spawn"] = [[1.3, 9.6], [2.3, 9.9], [3.2, 9.9], [1.7, 8.1], [2.8, 8]].map(([x, z], i) => ({ x, z, y: DEEP, yaw: i < 3 ? 0 : Math.PI }));
export const drill = {
  rooms, doors, windows, extras, lamps, props: P,
  mass: [{ b: box(-2.9, 0, 7.7, 0, 3.4, 12.8), mat: "brick", stuff: "brick" as const }, { b: box(-2.9, DEEP - 0.4, 0, 20.1, -0.4, 20.7), mat: "stone", stuff: "stone" as const }, { b: box(-2.9, -0.4, 7.7, 0, 0, 12.8), mat: "stone", stuff: "stone" as const }],
  uses: [{ k: "lamp", label: "훈련장 불", x: 2.95, y: DEEP + 1.25, z: 6.64, r: 0.5 }, { k: "lamp", label: "훈련장 불", x: 2.95, y: DEEP + 1.25, z: 11.36, r: 0.5 }, { k: "gear", label: "장비 고르기", x: 4.13, y: DEEP + 1.2, z: 8.6, r: 1.1 }, { k: "ammo", label: "탄약 채우기", x: 4.1, y: DEEP + 0.5, z: 10.6, r: 0.5 }],
};
