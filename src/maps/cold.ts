// 세 번째 임무: 냉동 물류창고. 서쪽은 천장이 높은 선반 창고와 하역장, 동쪽은 냉동실과 2층 사무실이다. x는 동쪽, z는 남쪽(트럭이 대는 쪽)으로 커진다.
import { box } from "../sim/math";
import type { DoorDef, Extra, Lamp, MapDef, PropDef, RoomDef, Spot, WindowDef } from "./types";

const F2 = 3, H = 2.7, W = 32, D = 20, E = 20, HALL = 7.2, DOCK = 5;
const extras: Extra[] = [], P: PropDef[] = [], rooms: RoomDef[] = [], doors: DoorDef[] = [], windows: WindowDef[] = [], lamps: Lamp[] = [], sus: Spot[] = [], civ: Spot[] = [];
const put = (m: string, x: number, z: number, turn = 0, y = 0) => P.push({ m, x, z, turn, y });
const lamp = (x: number, z: number, y: number, power: number, m = "tube_lamp", turn = 0) => { put(m, x, z, turn, y + H); lamps.push({ x, y: y + H - 0.15, z, power, ch: 0 }); };
const bay = (x: number, z: number, y: number, power: number) => { put("bay_lamp", x, z, 0, y); lamps.push({ x, y: y - 0.75, z, power, ch: 0 }); };
const steel = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat = "steel_y", walk = false) => extras.push({ b: box(x0, y0, z0, x1, y1, z1), mat, stuff: "metal", walk });

// ---- 방
const room = (id: string, name: string, r: [number, number, number, number], y: number, h: number, wall: string, floor: string, ceil = "ceil_panel", fog?: number) => rooms.push({ id, name, rects: [r], y, h, wall, floor, ceil, ...(fog ? { fog } : {}) });
room("hall", "선반 창고", [0.3, 0.3, E, 13.8], 0, HALL, "wall_ware", "floor_ware", "ceil_deck"); room("dock", "하역장", [0.3, 14, E, 19.7], 0, DOCK, "wall_ware", "floor_ware", "ceil_deck");
room("freeze", "냉동실", [20.2, 0.3, 26, 8], 0, H, "wall_panel", "floor_frost", "wall_panel", 0.19); room("chill", "냉장실", [26.2, 0.3, 31.7, 8], 0, H, "wall_panel", "floor_frost", "wall_panel", 0.085);
room("pass1", "1층 복도", [20.2, 8.2, 31.7, 10.2], 0, H, "wall_office", "floor_vinyl"); room("rest", "휴게실", [20.2, 10.4, 24.8, 14.9], 0, H, "wall_cream", "floor_vinyl"); room("locker", "탈의실", [25, 10.4, 28.9, 14.9], 0, H, "wall_tile", "floor_tile");
room("ship", "출하 사무소", [20.2, 15.1, 25.8, 19.7], 0, H, "wall_office", "floor_vinyl"); room("plant", "기계실", [26, 15.1, 31.7, 19.7], 0, H, "wall_raw", "concrete", "ceil_raw");
room("stair", "계단실", [29.1, 10.4, 31.7, 14.9], 0, 8.4, "wall_raw", "concrete", "ceil_raw");
room("pass2", "2층 복도", [20.2, 8.2, 31.7, 10.2], F2, H, "wall_office", "carpet_blue"); room("records", "자료실", [20.2, 0.3, 31.7, 8], F2, H, "wall_office", "floor_vinyl"); room("control", "관제실", [20.2, 10.4, 28.9, 14.9], F2, H, "wall_office", "carpet_blue");
room("boss", "소장실", [20.2, 15.1, 25.8, 19.7], F2, H, "wall_sage", "carpet"); room("books", "경리실", [26, 15.1, 31.7, 19.7], F2, H, "wall_mustard", "floor_vinyl");

// ---- 문
const door = (x: number, z: number, axis: "x" | "z", model: string, name: string, y = 0, locked = false) => doors.push({ x, z, y, axis, model, name, ...(locked ? { locked } : {}) });
door(1.7, 19.85, "x", "door_steel", "하역장 옆문"); door(9.9, 0.15, "x", "door_steel", "북쪽 비상문", 0, true); door(31.85, 9.2, "z", "door_steel", "동쪽 옆문", 0, true); door(31.85, 16.3, "z", "door_steel", "기계실 뒷문", 0, true);
door(20.1, 9.2, "z", "door_steel", "1층 복도 문"); door(20.1, 2.2, "z", "door_steel", "냉동실 옆문"); door(20.1, 17.9, "z", "door_back", "출하 사무소 문"); door(23.1, 8.1, "x", "door_steel", "냉동실 문"); door(29, 8.1, "x", "door_steel", "냉장실 문"); door(26.1, 5.2, "z", "door_steel", "냉동실과 냉장실 사이 문");
door(22.3, 10.3, "x", "door_white", "휴게실 문"); door(27.4, 10.3, "x", "door_white", "탈의실 문"); door(30.4, 10.3, "x", "door_steel", "1층 계단문"); door(23.9, 15, "x", "door_white", "휴게실과 사무소 사이 문"); door(27.2, 15, "x", "door_steel", "기계실 문");
door(20.1, 9.2, "z", "door_steel", "철제 통로 문", F2); door(23.1, 8.1, "x", "door_white", "자료실 문", F2); door(24, 10.3, "x", "door_white", "관제실 문", F2); door(30.4, 10.3, "x", "door_steel", "2층 계단문", F2); door(22.2, 15, "x", "door_wood", "소장실 문", F2, true); door(27.4, 15, "x", "door_white", "경리실 문", F2); door(25.9, 17.6, "z", "door_wood", "소장실과 경리실 사이 문", F2);
door(30.4, 10.3, "x", "door_steel", "옥상 문", 6);
// ---- 창: 옥상 고리 밑의 넷과, 안쪽을 내다보는 셋
for (const x of [23, 28.8]) windows.push({ x, z: 19.85, y: F2, axis: "x", w: 1.4, h: 1.42, sill: 0.72 }); for (const x of [23, 28.6]) windows.push({ x, z: 0.15, y: F2, axis: "x", w: 1.4, h: 1.42, sill: 0.72 });
windows.push({ x: 23, z: 19.85, y: 0, axis: "x", w: 1.4, h: 1.1, sill: 1.05 }, { x: 20.1, z: 15.9, y: 0, axis: "z", w: 1.3, h: 1.1, sill: 1 }, { x: 20.1, z: 12.2, y: F2, axis: "z", w: 2.2, h: 1.2, sill: 0.95 });

// ---- 계단실: 여덟 단을 올라 참에서 돌고, 다시 여덟 단. 문은 북쪽에 있다
{ const RUN = 0.28, RISE = 0.1875, X = 28.8, Z = 15.2, Z0 = 3.46, b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat = "concrete", walk = true) => extras.push({ b: box(X + x0, y0, Z - z1, X + x1, y1, Z - z0), mat, stuff: "stone", walk });
  for (const [f, y] of [[0, 0], [1, 3]]) { for (let i = 0; i < 7; i++) { const t = y + (i + 1) * RISE; b(0.3, f || i > 1 ? t - 0.32 : y, Z0 - (i + 1) * RUN, 1.5, t, Z0 - i * RUN); b(1.7, t + 1.18, 1.5 + i * RUN, 2.9, t + 1.5, 1.5 + (i + 1) * RUN); } b(0.3, y + 1.3, 0.3, 2.9, y + 1.5, 1.5); b(0.3, y + 2.8, Z0, 2.9, y + 3, 4.8); b(1.5, y, 1.5, 1.7, y + 3, Z0, "wall_raw", false); }
  b(0.3, 6, Z0 - 0.1, 1.5, 6.95, Z0, "rail", false); b(1.5, 6, 1.5, 1.7, 6.95, Z0, "wall_raw", false); }
for (const y of [0, F2]) { put("tube_lamp", 30.4, 11, 0, y + 2.8); lamps.push({ x: 30.4, y: y + 2.62, z: 11, power: 0.5, ch: 0 }); } put("tube_lamp", 30.4, 12.6, 0, 8.4); lamps.push({ x: 30.4, y: 8.2, z: 12.6, power: 0.55, ch: 0 });
put("floor_1", 29.1, 11, 1, 1.7); put("floor_2", 29.1, 11, 1, 4.7); put("floor_r", 29.1, 11, 1, 7.7);

// ---- 철제 통로: 북쪽 벽과 동쪽 벽을 따라 돌고, 서쪽에서 계단으로 내려온다
const T = 2.9; steel(17.7, T, 0.3, E, F2, 13.8, "grate", true); steel(0.3, T, 0.3, 17.7, F2, 1.6, "grate", true); steel(0.3, T, 1.6, 1.7, F2, 8, "grate", true);
for (let i = 0; i < 15; i++) { const t = F2 - (i + 1) * 0.1875, z = 8 + i * 0.28; steel(0.3, t - 0.06, z, 1.7, t, z + 0.28, "grate", true); steel(1.7, t + 0.9, z, 1.76, t + 0.96, z + 0.28); if (i % 4 === 2) steel(1.7, t - 0.06, z + 0.1, 1.76, t + 0.9, z + 0.16); }
for (let i = 0; i < 6; i++) put("railing", 17.72, 2.7 + i * 2, 1, F2); for (let i = 0; i < 8; i++) put("railing", 2.7 + i * 2, 1.58, 0, F2); for (let i = 0; i < 3; i++) put("railing", 1.68, 2.7 + i * 2, 1, F2);
for (const z of [3, 8.6, 13.5]) steel(17.74, 0, z - 0.07, 17.88, T, z + 0.07); for (const x of [6.2, 12]) steel(x - 0.07, 0, 1.44, x + 0.07, T, 1.58); steel(1.54, 0, 7.8, 1.68, T, 7.94); steel(1.54, 0, 1.44, 1.68, T, 1.58);

// ---- 선반 창고: 세 줄의 높은 선반, 어긋난 틈
([["rack_a", 4.5, 3.9], ["rack_b", 7.34, 3.9], ["rack_c", 11.3, 3.9], ["rack_d", 14.14, 3.9], ["rack_c", 5.7, 7.4], ["rack_d", 8.54, 7.4], ["rack_b", 12.5, 7.4], ["rack_a", 15.34, 7.4], ["rack_d", 4.5, 10.9], ["rack_a", 7.34, 10.9], ["rack_b", 11.3, 10.9], ["rack_c", 14.14, 10.9]] as const).forEach(([m, x, z], i) => put(m, x, z, i % 2 ? 2 : 0));
put("forklift", 9.3, 5.92, 3); put("load_wrap", 16.9, 4.4, 1); put("load_crate", 9.5, 12.9, 1); put("load_card", 2.6, 5.9); put("load_crate", 19.2, 5.9, 1); put("load_wrap", 19.2, 11.9, 1); put("load_card", 18.9, 1.1); put("ladder", 2.9, 0.36); put("pallet", 16.8, 12.8, 0); put("trash_can", 19.6, 7.6); put("extinguisher", 19.98, 8.2, 3, 1); put("exit_sign", 19.98, 9.2, 3, 2.3); put("exit_sign", 9.9, 0.32, 0, 2.3); put("sign_freeze", 19.97, 3.6, 3, 1.9); put("cone", 17.1, 9.3); put("cone", 2.4, 13.1); put("breaker", 0.4, 6.6, 1, 1.4);
for (const [x, z, k] of [[4.4, 5.6, 3], [11, 5.6, 2.7], [16.7, 5.8, 2.2], [4.4, 9.2, 2.4], [11, 9.2, 2.9], [16.7, 11.2, 2.6], [9, 2.6, 1.5], [7.4, 12.7, 1.8]]) bay(x, z, HALL, k);
// ---- 하역장: 문 셋. 가운데만 열려 있다
const GATE = [5, 10.5, 16]; GATE.forEach((x, i) => { if (i !== 1) put("dock_door", x, 19.86); put(`dock_${i + 1}`, x + 2.05, 19.68, 2, 2.4); for (const s of [-1, 1]) put("bollard", x + s * 1.78, 20.5); });
put("conveyor", 8.1, 16.8, 1); put("load_wrap", 12.9, 15.1); put("load_crate", 14.5, 18.4, 1); put("load_card", 13.2, 18.3); put("load_wrap", 2.2, 15.2, 1); put("load_crate", 3.5, 15.1, 1); put("load_card", 18.9, 15.1); put("load_wrap", 18.6, 18.9, 1); put("pallet", 6.6, 15.1, 1); put("cart", 0.95, 17.6, 1); put("whiteboard", 0.33, 15.9, 1, 1.3); put("switch", 2.5, 19.68, 2, 1.2); put("extinguisher", 19.98, 14.7, 3, 1); put("wall_clock", 9, 14.02, 0, 3.2); put("cone", 11.9, 19.2);
for (const [x, k] of [[3.8, 1.5], [10.5, 1.9], [16.8, 1.5]]) bay(x, 16.9, DOCK, k);
// ---- 냉동실과 냉장실: 얼어붙은 짐과 냉각기
for (const [m, x, z, t] of [["load_wrap", 21.1, 4.6, 1], ["load_crate", 21.1, 5.95, 1], ["load_crate", 23.5, 0.95, 0], ["load_wrap", 24.9, 0.95, 0], ["load_crate", 23.3, 4.1, 0], ["load_card", 24.6, 4.1, 0], ["load_wrap", 25.3, 7.3, 0]] as const) put(m, x, z, t); put("evap", 23.1, 0.8, 0, H); put("sign_freeze", 24.5, 8.22, 0, 1.9); lamp(22.2, 2.9, 0, 0.62); lamp(24.2, 6, 0, 0.55);
for (const [m, x, z, t] of [["load_card", 27.1, 0.95, 0], ["load_crate", 28.5, 0.95, 0], ["load_wrap", 31.1, 2.6, 1], ["load_card", 31.1, 4, 1], ["load_crate", 28.6, 4.3, 0], ["load_card", 27.1, 7.3, 0]] as const) put(m, x, z, t); put("shelf_metal", 31.35, 6.3, 3); put("evap", 29.9, 0.8, 0, H); put("sign_chill", 30.3, 8.22, 0, 1.9); lamp(28, 2.6, 0, 0.8); lamp(30, 5.8, 0, 0.75);
// ---- 1층: 복도, 휴게실, 탈의실, 사무소, 기계실
for (const x of [21.8, 25.9, 29.4]) lamp(x, 9.2, 0, 0.6, "ceiling_lamp"); put("bench", 25.6, 10.0, 2); put("poster_safety", 24.9, 10.18, 2, 1.5); put("water_cooler", 24.9, 8.5, 0); put("smoke_alarm", 24, 9.2, 0, H); put("vent", 28, 8.22, 0, 2.45);
put("vending", 24.38, 11.2, 3); put("coffee_corner", 21.1, 14.5, 2); put("dining_table", 22.0, 12.3, 1); put("chair", 21.0, 12.0, 1); put("chair", 21.0, 12.8, 1); put("chair", 23.0, 12.5, 3); put("sofa_dark", 24.2, 12.95, 3); put("tv", 20.5, 11.38, 1); put("papers", 23.3, 14.4); put("switch", 23.1, 10.42, 0, 1.2); lamp(22.6, 12.7, 0, 0.95, "ceiling_lamp");
for (let i = 0; i < 3; i++) put("locker", 25.34, 11.15 + i * 1.14, 1); for (let i = 0; i < 2; i++) put("locker", 28.56, 12.32 + i * 1.14, 3); put("bench", 26.9, 12.9, 1); put("coats", 28.86, 11.2, 3, 1.77); put("shoes", 26.3, 11.2); put("towel", 25.7, 14.88, 2, 1.45); lamp(27, 12.7, 0, 0.8, "ceiling_lamp");
put("desk", 22.9, 19.2, 2); put("office_chair", 22.9, 18.5); put("desk_pc", 21, 15.5); put("office_chair", 21, 16.2, 2); put("filing", 25.5, 15.5); put("filing", 24.98, 15.5); put("desk", 25.42, 17.6, 3); put("office_chair", 24.7, 17.6, 1); put("papers", 23.4, 16.6); put("poster_map", 20.22, 18.9, 1, 1.5); put("trash_can", 24.2, 19.4); put("wall_clock", 25.78, 16.6, 3, 2.05); lamp(23, 17.3, 0, 1, "ceiling_lamp");
put("switchgear", 31.45, 18.7, 3); put("breaker", 31.6, 17.55, 3, 1.45); put("boiler", 26.6, 19.1); put("boiler", 27.8, 19.1); put("boiler", 29, 19.1); put("workbench", 26.38, 17, 1); put("toolbox", 29.6, 15.4, 0); put("pipes", 28.8, 15.25, 1, 2.45); put("shelf_metal", 30.9, 15.42); lamp(28.9, 17.3, 0, 0.8);
// ---- 2층: 복도, 자료실, 관제실, 소장실, 경리실
for (const x of [21.8, 25.9, 29.4]) lamp(x, 9.2, F2, 0.6, "ceiling_lamp"); put("plant", 31.3, 8.6, 0, F2); put("bench", 27.4, 8.45, 0, F2); put("smoke_alarm", 24, 9.2, 0, F2 + H); put("picture_b", 25.6, 8.22, 0, F2 + 1.6);
for (const [x, z, t] of [[21.2, 2.9, 1], [21.2, 4.1, 1], [25, 2.9, 1], [25, 4.1, 1], [25, 5.3, 1], [27.6, 2.9, 1], [27.6, 4.1, 1], [27.6, 5.3, 1], [30.2, 3.5, 1], [30.2, 4.7, 1]] as const) put("shelf_metal", x, z, t, F2); put("filing", 31.4, 7.2, 3, F2); put("filing", 31.4, 6.68, 3, F2); put("boxes", 20.9, 7.3, 0, F2); put("boxes", 25.8, 0.8, 0, F2); put("desk", 29.2, 7.55, 2, F2); put("office_chair", 29.2, 6.85, 0, F2); put("ladder", 26.4, 7.98, 2, F2); lamp(23.1, 4.2, F2, 0.9); lamp(28.9, 4.2, F2, 0.8);
put("desk_pc", 21.9, 11.05, 0, F2); put("big_table", 25.4, 12.9, 0, F2); put("office_chair", 21.9, 11.75, 2, F2); put("desk", 20.72, 13.7, 1, F2); put("office_chair", 21.35, 13.7, 3, F2); put("chair", 25.4, 11.75, 0, F2); put("chair", 25.4, 14.1, 2, F2); put("locker", 28.56, 11, 3, F2); put("whiteboard", 28.87, 13, 3, F2 + 1.3); put("trash_can", 28.5, 14.5, 0, F2); put("water_cooler", 26.2, 10.75, 0, F2); lamp(22.3, 12.7, F2, 0.75, "ceiling_lamp"); lamp(26.6, 12.7, F2, 0.8, "ceiling_lamp");
put("desk", 23, 17.3, 2, F2); put("office_chair", 23, 18.1, 2, F2); put("safe", 25.35, 15.6, 3, F2); put("bookshelf", 20.5, 16.1, 1, F2); put("bookshelf", 20.5, 17.15, 1, F2); put("armchair", 21.1, 19.0, 1, F2); put("rug", 23, 17, 0, F2); put("plant", 25.35, 19.25, 0, F2); put("picture_c", 23.9, 15.12, 0, F2 + 1.65); lamp(23, 17.3, F2, 0.9, "ceiling_lamp");
put("desk", 28.9, 17.2, 0, F2); put("office_chair", 28.9, 17.95, 2, F2); put("filing", 31.4, 15.5, 3, F2); put("filing", 31.4, 16.02, 3, F2); put("desk", 31.3, 18.3, 3, F2); put("office_chair", 30.55, 18.3, 1, F2); put("papers", 29.9, 16.1, 0, F2); put("low_shelf", 29.3, 15.35, 0, F2); put("plant", 26.45, 19.25, 0, F2); lamp(28.9, 17.3, F2, 0.95, "ceiling_lamp");
// ---- 옥상
for (const [x, s] of [[23.3, 1], [29.1, 1], [23.3, -1], [28.9, -1]] as const) put("anchor", x, s > 0 ? 19.1 : 0.9, s > 0 ? 0 : 2, 6); put("roof_ac", 25.6, 6.2, 0, 6); put("roof_ac", 22.4, 12.6, 1, 6); put("water_tank", 27, 13, 0, 6); put("roof_ac", 26.2, 16.6, 0, 6); for (const [x, z] of [[21.4, 4], [30.6, 4.4], [24.9, 10.6], [21.3, 17], [30.9, 17.2]]) put("roof_vent", x, z, 0, 6); put("lamp_wall", 30.4, 10.12, 2, 8.3); lamps.push({ x: 30.4, y: 8.2, z: 9.85, power: 0.9, ch: 1 });
// ---- 바깥: 앞은 트럭이 돌아 나가는 마당, 뒤는 좁은 길
put("reefer", 16, 24.1, 2); put("reefer", 5, 24.1, 2); put("van", 40.4, 31, 0); put("patrol", 27.6, 33.4, 1); put("ambulance", 19, 33.6, 3); put("patrol", -5.6, 24.6, 0); for (const z of [21, 23, 25, 27]) put("tape", -7.4, z, 1); put("street_lamp", 38.4, 34.6, 2); put("tree", 43.4, 22, 0, -0.02); put("tree", 42.4, 14, 1, -0.02); put("car", 30.8, 25.4, 0); put("car", 34.6, 25.2, 2); put("sign_cold", 9.9, 20.04, 0, 4.6);
const line = (x0: number, z0: number, x1: number, z1: number) => extras.push({ b: box(x0, -0.02, z0, x1, 0.012, z1), mat: "stripe", stuff: "stone", walk: true }); for (const x of GATE) for (const s of [-1, 1]) line(x + s * 2.1 - 0.06, 21, x + s * 2.1 + 0.06, 28);
for (const [x, z, t] of [[-2, 22, 1], [13, 32.6, 2], [34, 20.6, 3], [-2, 4, 1], [34.4, 6, 3]]) put("street_lamp", x, z, t); lamps.push({ x: -0.9, y: 4.7, z: 22, power: 3, ch: 1 }, { x: 13, y: 4.7, z: 31.4, power: 3.2, ch: 1 }, { x: 38.4, y: 4.7, z: 33.4, power: 2.6, ch: 1 }, { x: 32.8, y: 4.7, z: 20.6, power: 2.8, ch: 1 }, { x: -0.9, y: 4.7, z: 4, power: 2.6, ch: 1 }, { x: 33.2, y: 4.7, z: 6, power: 2.6, ch: 1 });
for (const [x, z, t] of [[1.7, 20.08, 0], [13.2, 20.08, 0], [23, 20.08, 0], [9.9, -0.08, 2], [26, -0.08, 2]]) { put("lamp_wall", x, z, t, t ? 2.6 : x === 23 ? 2.55 : 3.4); lamps.push({ x, y: t ? 2.5 : 3.2, z: z + (t ? -0.35 : 0.35), power: 0.9, ch: 1 }); } put("lamp_wall", 32.08, 9.2, 1, 2.5); lamps.push({ x: 32.4, y: 2.4, z: 9.2, power: 0.7, ch: 1 });
put("dumpster", 20, -1.5, 0); put("pallet", 5.4, -1.2, 1); put("pallet", 5.4, -1.2, 1, 0.15); put("load_card", 13.4, -1.3); put("load_wrap", 28.4, 22, 1); put("pallet", 21.2, 21, 0); put("dumpster", 35, 13, 3); for (const [x, z] of [[-4.6, 12], [-4.4, 30], [36.2, 31.6]]) put("tree", x, z, 1, -0.02); put("hedge", 26, 20.45, 0);
for (let x = -7; x <= 39; x += 2) put("fence", x, -5.95); for (let z = -5; z <= 19; z += 2) { put("fence", -7.95, z, 1); put("fence", 39.95, z, 3); }

// ---- 사람이 있을 자리
const S = (l: Spot[], r: string, ...p: [number, number][]) => { const y = rooms.find((q) => q.id === r)!.y; for (const [x, z] of p) l.push({ x, z, y, room: r }); };
S(sus, "hall", [6.1, 5.6], [14, 9.2], [2.9, 9.2], [16.9, 10], [12.9, 12.6], [18.9, 7.2]); S(sus, "dock", [11, 16.6], [5.2, 17.4], [17.2, 16.6]); S(sus, "freeze", [22.3, 2.6], [24.6, 5.8]); S(sus, "chill", [28.1, 6.1], [29.9, 2.9]); S(sus, "pass1", [27.9, 9.2]); S(sus, "rest", [23.3, 11.4]); S(sus, "ship", [22.7, 16.3]); S(sus, "plant", [29.2, 17.2]);
S(sus, "records", [23.2, 5.4], [29, 2.0]); S(sus, "control", [23.3, 13.4], [27.2, 11.5]); S(sus, "boss", [21.9, 18.9], [24.4, 16.4]); S(sus, "books", [27.3, 18.2], [29.9, 19]); S(sus, "pass2", [25.4, 9.3]); sus.push({ x: 18.9, z: 5.2, y: F2, room: "hall" }, { x: 9, z: 0.95, y: F2, room: "hall" }, { x: 18.8, z: 12.4, y: F2, room: "hall" });
S(civ, "hall", [7.6, 12.6], [15.9, 2.6]); S(civ, "dock", [1.4, 18.7], [19.2, 17]); S(civ, "freeze", [21.2, 7.2], [22.1, 1.2]); S(civ, "chill", [30.2, 7.2], [30, 1.3]); S(civ, "rest", [23.3, 13.9]); S(civ, "locker", [26.2, 14.2], [27.8, 11.6]); S(civ, "ship", [24.4, 18.7]); S(civ, "plant", [30.2, 16.6]); S(civ, "records", [22.9, 7.2], [31.1, 1.2]); S(civ, "control", [27.6, 14.2]); S(civ, "boss", [24.4, 18.9]); S(civ, "books", [30, 15.9]);

export const coldMap: MapDef = {
  id: "cold", floors: [0, F2, 6], name: "냉동 창고 점거",
  ground: [{ b: box(-8, -0.4, -7, 47, 0, 36), mat: "asphalt" }, { b: box(40, -0.4, -7, 47, 0, 25), mat: "grass" }, { b: box(-8, -0.4, -7, -2.6, 0, 19), mat: "grass" }, { b: box(35.6, -0.4, -7, 40, 0, 19), mat: "grass" }, { b: box(-8, -0.4, 27, -2.8, 0, 36), mat: "grass" }, { b: box(34.4, -0.4, 30, 38, 0, 33.4), mat: "grass" }],
  mass: [{ b: box(E, 0, 0, W, 6.9, D), mat: "siding_ware", stuff: "metal" }, { b: box(0, 0, 0, 20.2, 7.8, D), mat: "siding_ware", stuff: "metal" }, { b: box(0, -0.4, 0, W, 0, D), mat: "stone", stuff: "stone" }, { b: box(28.8, 6.9, 10.2, W, 8.7, 15.2), mat: "stucco", stuff: "stone" }],
  rooms, extras, doors, windows, props: P, lamps,
  carve: [{ b: box(4, 0, 13.8, 7, 3.4, 14), mat: "steel_y", sill: "floor_ware" }, { b: box(13, 0, 13.8, 16, 3.4, 14), mat: "steel_y", sill: "floor_ware" }, ...GATE.map((x) => ({ b: box(x - 1.5, 0, 19.7, x + 1.5, 3, D), mat: "steel_y", sill: "floor_ware" })), { b: box(20.45, 6, 0.25, 31.75, 6.9, 10.2), mat: "stucco", sill: "gravel" }, { b: box(20.45, 6, 10.1, 28.8, 6.9, 15.2), mat: "stucco", sill: "gravel" }, { b: box(20.45, 6, 15.2, 31.75, 6.9, 19.75), mat: "stucco", sill: "gravel" }],
  bounds: box(-8, -0.4, -7, 47, 12, 36),
  spawn: [{ x: 42.7, y: 0, z: 31.4, yaw: 0.5 }, { x: 43.9, y: 0, z: 31.9, yaw: 0.5 }, { x: 42.6, y: 0, z: 32.8, yaw: 0.5 }, { x: 44.4, y: 0, z: 30.6, yaw: 0.5 }, { x: 43.9, y: 0, z: 33.3, yaw: 0.5 }],
  roof: [{ x: 24, y: 6, z: 9.2, yaw: Math.PI }, { x: 23, y: 6, z: 9.8, yaw: Math.PI }, { x: 24.6, y: 6, z: 8.4, yaw: Math.PI }, { x: 22.6, y: 6, z: 8.4, yaw: Math.PI }, { x: 23.6, y: 6, z: 7.6, yaw: Math.PI }],
  sus, civ, sky: 0.3,
  tune: { sus: [6, 8], heavy: 1, vest: 0.65, hostage: 0.65, ease: 0.5 },
  uses: [{ k: "power", label: "차단기", x: 31.68, y: 1.5, z: 17.55, r: 0.55 }, { k: "van", label: "본부로 복귀", x: 40.4, y: 1.2, z: 31, r: 2.9 }],
};
