// 두 번째 임무: 3층 모텔. 가운데 복도를 두고 양쪽에 객실이 있다. x는 동쪽, z는 남쪽(주차장 쪽)으로 커진다.
import { box } from "../sim/math";
import type { DoorDef, Extra, Lamp, MapDef, PropDef, RoomDef, Spot, WindowDef } from "./types";

const H = 2.7, F = [0, 3, 6, 9], W = 22.1, D = 12, TOP = 9.9;
const extras: Extra[] = [], P: PropDef[] = [], rooms: RoomDef[] = [], doors: DoorDef[] = [], windows: WindowDef[] = [], lamps: Lamp[] = [], sus: Spot[] = [], civ: Spot[] = [];
const put = (m: string, x: number, z: number, turn = 0, y = 0) => P.push({ m, x, z, turn, y });
const lamp = (x: number, z: number, y: number, power: number, m = "ceiling_lamp", turn = 0) => { put(m, x, z, turn, y + H); lamps.push({ x, y: y + H - 0.15, z, power, ch: 0 }); };

// ---- 계단실. 여덟 단을 올라 참에서 돌고, 다시 여덟 단. 서쪽은 옥상까지, 동쪽은 3층까지 간다
const RUN = 0.28, RISE = 0.1875, Z0 = 3.46;
function stairs(east: boolean, tops: number): void {
  const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat = "concrete", walk = true) => extras.push({ b: east ? box(W - x1, y0, D - z1, W - x0, y1, D - z0) : box(x0, y0, z0, x1, y1, z1), mat, stuff: "stone", walk });
  for (let f = 0; f < tops; f++) {
    const y = F[f];
    for (let i = 0; i < 7; i++) { const t = y + (i + 1) * RISE; b(0.3, f || i > 1 ? t - 0.32 : y, Z0 - (i + 1) * RUN, 1.5, t, Z0 - i * RUN); b(1.7, t + 1.18, 1.5 + i * RUN, 2.9, t + 1.5, 1.5 + (i + 1) * RUN); }
    b(0.3, y + 1.3, 0.3, 2.9, y + 1.5, 1.5); b(0.3, y + 2.8, Z0, 2.9, y + 3, 4.8);
    b(1.5, y, 1.5, 1.7, y + 3, Z0, "wall_raw", false);
  }
  const y = F[tops]; b(0.3, y, Z0 - 0.1, 1.5, y + 0.95, Z0, "rail", false); b(1.5, y, 1.5, 1.7, y + 0.95, Z0, "wall_raw", false);
}
stairs(false, 3); stairs(true, 2);
rooms.push({ id: "stair_w", name: "서쪽 계단", rects: [[0.3, 0.3, 2.9, 4.8]], y: 0, h: 11.4, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" }, { id: "stair_e", name: "동쪽 계단", rects: [[19.2, 7.2, 21.8, 11.7]], y: 0, h: 8.7, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" });
for (let f = 0; f < 3; f++) {
  const y = F[f], n = f + 1;
  doors.push({ x: 1.6, z: 4.9, y, axis: "x", model: "door_steel", name: `${n}층 서쪽 계단문` }, { x: W - 1.6, z: D - 4.9, y, axis: "x", model: "door_steel", name: `${n}층 동쪽 계단문` });
  rooms.push({ id: `hall${n}`, name: `${n}층 복도`, rects: [[0.3, 5, 21.8, 7]], y, h: H, wall: f ? "wall_motel" : "wall_lobby", floor: f ? "carpet_motel" : "floor_vinyl", ceil: "ceil" });
  for (const x of [3.4, 8, 12.6, 17.2]) lamp(x, 6, y, 0.62);
  put(`floor_${n}`, 0.3, 4.2, 1, y + 1.7); put(`floor_${n}`, W - 0.3, D - 4.2, 3, y + 1.7);
  put("exit_sign", 1.6, 5, 0, y + 2.42); put("exit_sign", W - 1.6, 7, 2, y + 2.42);
  if (f) windows.push({ x: 0.15, z: 6, y, axis: "z", w: 1, h: 1.25, sill: 0.95 }, { x: W - 0.15, z: 6, y, axis: "z", w: 1, h: 1.25, sill: 0.95 });
  // 계단참의 창
  if (f < 3) windows.push({ x: 1.6, z: 0.15, y: y + 1.5, axis: "x", w: 0.9, h: 0.9, sill: 1 }); if (f < 2) windows.push({ x: W - 1.6, z: D - 0.15, y: y + 1.5, axis: "x", w: 0.9, h: 0.9, sill: 1 });
}
put("floor_r", 0.3, 4.2, 1, 9 + 1.7);
for (const y of [0, 3, 6]) { put("tube_lamp", 1.6, 4.3, 0, y + 2.8); lamps.push({ x: 1.6, y: y + 2.62, z: 4.3, power: 0.5, ch: 0 }); put("tube_lamp", W - 1.6, D - 4.3, 0, y === 6 ? 8.7 : y + 2.8); lamps.push({ x: W - 1.6, y: y + 2.6, z: D - 4.3, power: 0.5, ch: 0 }); }
put("tube_lamp", 1.6, 2.6, 0, 11.4); lamps.push({ x: 1.6, y: 11.2, z: 2.6, power: 0.55, ch: 0 });

// ---- 객실. 복도에서 창 쪽으로 v, 벽을 따라 u. flip이면 침대가 서쪽 벽에 붙는다
export interface Guest { no: string; room: number; bath: number; y: number; x: number; /** 창의 자리와 밖을 보는 쪽 */ out: 1 | -1; door: number; joint?: string; twin: boolean; /** 방 안의 자리를 맵의 자리로 */ at: (u: number, v: number) => [number, number] }
export const GUESTS: Guest[] = [];
const SLOTS = { S1: [0.3, 1, false], S2: [6.6, 1, true], S3: [12.9, 1, false], N1: [3.1, -1, false], N2: [9.4, -1, true] } as const;
type Kind = "double" | "twin" | "desk";
function guest(no: string, slot: keyof typeof SLOTS, f: number, kind: Kind, joint?: string): void {
  const [x0, s, flip] = SLOTS[slot], y = F[f], seed = +no * 7919, rnd = (i: number) => { const q = Math.sin(seed + i * 127.1) * 43758.5; return q - Math.floor(q); };
  const X = (u: number) => +(x0 + (flip ? 6.1 - u : u)).toFixed(3), Z = (v: number) => +(s > 0 ? 7.2 + v : 4.8 - v).toFixed(3), T = (t: number) => { if (flip && t % 2) t = 4 - t; if (s < 0 && t % 2 === 0) t = 2 - t; return t; };
  const rect = (u0: number, v0: number, u1: number, v1: number): [number, number, number, number] => [Math.min(X(u0), X(u1)), Math.min(Z(v0), Z(v1)), Math.max(X(u0), X(u1)), Math.max(Z(v0), Z(v1))], p = (m: string, u: number, v: number, t = 0, h = 0) => put(m, X(u), Z(v), T(t), y + h);
  rooms.push({ id: `r${no}`, name: `${no}호`, rects: [rect(2.3, 0, 6.1, 2.1), rect(0, 2.1, 6.1, 4.5)], y, h: H, wall: ["wall_mustard", "wall_motel", "wall_sage"][f], floor: "carpet_motel", ceil: "ceil" }, { id: `b${no}`, name: `${no}호 욕실`, rects: [rect(0, 0, 2.1, 1.9)], y, h: H, wall: "wall_tile", floor: "floor_tile", ceil: "ceil" });
  GUESTS.push({ no, room: rooms.length - 2, bath: rooms.length - 1, y, x: X(3.05), out: s, door: doors.length, joint, twin: kind === "twin", at: (u, v) => [X(u), Z(v)] });
  doors.push({ x: X(3), z: Z(-0.1), y, axis: "x", model: "door_motel", name: `${no}호 문` }, { x: X(2.2), z: Z(1.4), y, axis: "z", model: "door_white", name: `${no}호 욕실문` });
  windows.push({ x: X(3.05), z: Z(4.65), y, axis: "x", w: 1.4, h: 1.42, sill: 0.72 });
  p(`no_${no}`, 3.75, -0.2, 2, 1.62);
  // 욕실
  p("bathtub", 0.86, 0.44, 1); p("toilet", 0.36, 1.48, 2); p("paper_roll", 0, 1.05, 1, 0.75); p("towel", 1.5, 0, 0, 1.45); put("ceiling_lamp", X(1.15), Z(1.0), 0, y + H); lamps.push({ x: X(1.15), y: y + 2.5, z: Z(1.0), power: 0.32, ch: 0 });
  // 방
  if (rnd(6) > 0.35) p("curtain", 3.05, 4.44, 2, 0.72);
  p("vanity", 0.62, 2.38); p("wardrobe", 4.5, 0.35); p("picture_c", 6.06, 1.75, 3, 1.65); p("aircon", 3.05, 4.5, 2, 2.42); p("smoke_alarm", 2.9, 2.6, 0, H); p("outlet", 6.1, 3.2, 3, 0.32); p("switch", 3.62, 0, 0, 1.2);
  const lx = 3.4, lz = 2.7; lamp(X(lx), Z(lz), y, 0.8);
  if (kind === "twin") { p("bed_single", 5.04, 1.46, 3); p("nightstand", 5.85, 2.26, 3); p("bed_single", 5.04, 3.06, 3); p("suitcase", 4.35, 4.2, 2); p("coats", 6.06, 0.6, 3, 1.77); }
  else { p("bed_double", 5.04, 1.76, 3); p("nightstand", 5.85, 2.9, 3); lamps.push({ x: X(5.7), y: y + 1.0, z: Z(2.9), power: 0.28, ch: 0 }); if (!joint) p("armchair", 5.55, 3.98, 2); }
  if (kind === "desk") { p("desk", 0.33, 3.7, 1); p("office_chair", 0.96, 3.7, 3); }
  else p("tv", 0.23, 3.58, 1);
  const bits = ["duffel", "suitcase", "laundry", "pizza", "bottles", "shoes", "papers"]; if (rnd(1) > 0.4) p(bits[Math.floor(rnd(2) * 7)], 1.75, 4.14, Math.floor(rnd(3) * 2) * 2); if (rnd(4) > 0.5) p("papers", 2.6, 2.6, 0, 0); p("trash_can", 1.42, 2.36);
  sus.push({ x: X(2.0), z: Z(3.4), y, room: `r${no}` }, { x: X(3.7), z: Z(2.2), y, room: `r${no}` }, { x: X(3.4), z: Z(3.6), y, room: `r${no}` }); civ.push({ x: X(3.6), z: Z(1.6), y, room: `r${no}` }, { x: X(2.4), z: Z(3.6), y, room: `r${no}` }, { x: X(1.2), z: Z(1.35), y, room: `b${no}` });
}
guest("101", "S1", 0, "twin"); guest("102", "N1", 0, "desk");
guest("201", "S1", 1, "double", "202"); guest("202", "S2", 1, "desk", "201"); guest("203", "S3", 1, "twin"); guest("204", "N1", 1, "double"); guest("205", "N2", 1, "desk");
guest("301", "S1", 2, "desk"); guest("302", "S2", 2, "double"); guest("303", "S3", 2, "twin"); guest("304", "N1", 2, "double", "305"); guest("305", "N2", 2, "double", "304");
doors.push({ x: 6.5, z: 7.2 + 3.85, y: 3, axis: "z", model: "door_white", name: "201호와 202호 사잇문" }, { x: 9.3, z: 4.8 - 3.85, y: 6, axis: "z", model: "door_white", name: "304호와 305호 사잇문" });

// ---- 1층 로비와 사무실
const GF = { y: 0, h: H, ceil: "ceil" };
rooms.push({ id: "lobby", name: "로비", rects: [[6.6, 7.2, 13.2, 11.7]], ...GF, wall: "wall_lobby", floor: "floor_tile" }, { id: "office", name: "사무실", rects: [[13.4, 7.2, 19, 11.7]], ...GF, wall: "wall_mustard", floor: "floor_vinyl" }, { id: "laundry", name: "세탁실", rects: [[9.4, 0.3, 15.5, 4.8]], ...GF, wall: "wall_tile", floor: "floor_vinyl" }, { id: "plant", name: "기계실", rects: [[15.7, 0.3, 21.8, 4.8]], ...GF, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" });
rooms.push({ id: "linen", name: "린넨실", rects: [[15.7, 0.3, 21.8, 4.8]], y: 3, h: H, wall: "wall_cream", floor: "floor_vinyl", ceil: "ceil" }, { id: "store", name: "창고", rects: [[15.7, 0.3, 21.8, 4.8]], y: 6, h: H, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" });
doors.push({ x: 9.65, z: 11.85, y: 0, axis: "x", model: "door_back", name: "정문" }, { x: 0.15, z: 6, y: 0, axis: "z", model: "door_steel", locked: true, name: "서쪽 옆문" }, { x: 21.95, z: 6, y: 0, axis: "z", model: "door_steel", locked: true, name: "동쪽 옆문" }, { x: 20.6, z: 0.15, y: 0, axis: "x", model: "door_steel", locked: true, name: "기계실 뒷문" }, { x: 13.3, z: 8.15, y: 0, axis: "z", model: "door_wood", name: "사무실 문" }, { x: 12.4, z: 4.9, y: 0, axis: "x", model: "door_white", name: "세탁실 문" }, { x: 18.6, z: 4.9, y: 0, axis: "x", model: "door_steel", name: "기계실 문" }, { x: 18.6, z: 4.9, y: 3, axis: "x", model: "door_white", name: "린넨실 문" }, { x: 18.6, z: 4.9, y: 6, axis: "x", model: "door_white", name: "창고 문" }, { x: 1.6, z: 4.9, y: 9, axis: "x", model: "door_steel", name: "옥상 문" });
windows.push({ x: 7.75, z: 11.85, y: 0, axis: "x", w: 1.7, h: 1.5, sill: 0.7 }, { x: 11.7, z: 11.85, y: 0, axis: "x", w: 1.9, h: 1.5, sill: 0.7 }, { x: 16.2, z: 11.85, y: 0, axis: "x", w: 1.4, h: 1.1, sill: 1.05 }, { x: 12.4, z: 0.15, y: 0, axis: "x", w: 1.4, h: 0.7, sill: 1.5 });
for (const [x, z, k] of [[8.3, 9.4, 0.95], [11.4, 9.4, 0.95], [16.2, 9.4, 1], [12.4, 2.5, 0.95]]) lamp(x, z, 0, k); for (const y of [0, 3, 6]) lamp(18.7, 2.5, y, 0.95);
// 로비
put("sofa", 7.06, 9.4, 1); put("coffee_table", 8.25, 9.4, 1); put("vending", 7.2, 7.61); put("plant", 6.92, 11.36); put("reception", 11.35, 9.75, 3); put("office_chair", 12.35, 9.9, 3); put("key_rack", 13.2, 9.75, 3, 1.6); put("plant", 12.86, 11.36); put("doormat", 9.65, 12.6, 0, 0.031); put("rug", 9.65, 10.6); put("wall_clock", 13.18, 11, 3, 2.05); put("picture_b", 6.63, 8.6, 1, 1.65); put("picture_c", 6.63, 10.2, 1, 1.65); put("poster_map", 7.95, 7.2, 0, 1.5); put("papers", 8.25, 9.1, 0, 0.43); put("switch", 10.45, 11.7, 2, 1.2); put("smoke_alarm", 9.8, 8.2, 0, H); put("trash_can", 12.0, 7.45); put("extinguisher", 8.62, 11.7, 2, 1.0);
// 사무실
put("desk", 16.2, 11.36, 2); put("office_chair", 16.2, 10.62); put("register", 16.45, 11.3, 2, 0.8); put("filing", 18.7, 7.5, 0); put("filing", 18.18, 7.5, 0); put("sofa_dark", 18.52, 10.1, 3); put("desk_pc", 15.9, 7.6); put("chair", 15.9, 8.3, 2); put("low_shelf", 14.3, 11.5, 2); put("water_cooler", 14.75, 7.45); put("wall_clock", 16.2, 7.22, 0, 2.05); put("poster_safety", 13.4, 10.4, 1, 1.5); put("coffee_table", 17.2, 9.9, 1); put("mugs", 17.2, 9.47, 0, 0.43); put("rug", 15.6, 9.6); put("switch", 13.4, 7.45, 1, 1.2); put("trash_can", 15.2, 11.45);
// 세탁실
for (let i = 0; i < 5; i++) put("washer", 10.0 + i * 0.68, 0.64); for (let i = 0; i < 3; i++) put("washer", 9.74, 2.2 + i * 0.68, 1); put("dining_table", 13.2, 2.4); put("laundry", 12.8, 2.4, 0, 0.83); put("laundry", 13.9, 2.35, 1, 0.83); put("linen_rack", 15.22, 1.9, 3); put("cart", 14.3, 4.3, 2); put("laundry", 14.2, 0.7); put("ladder", 10.5, 4.8, 2); put("smoke_alarm", 11, 3.4, 0, H); put("vent", 9.4, 4.3, 1, 2.4);
// 기계실
put("breaker", 21.7, 3.3, 3, 1.45); put("switchgear", 21.52, 1.75 + 0.0, 3); put("boiler", 16.5, 1.0); put("boiler", 17.7, 1.0); put("workbench", 16.05, 3.4, 1); put("shelf_metal", 19.2, 0.52); put("toolbox", 21.5, 4.45, 3); put("pipes", 18.7, 0.45, 1, 2.45); put("bench", 20.5, 4.6, 2);
// 린넨실과 창고
put("linen_rack", 17.0, 0.58, 0, 3); put("linen_rack", 19.2, 0.58, 0, 3); put("linen_rack", 15.98, 2.9, 1, 3); put("cart", 20.9, 3.9, 0, 3); put("laundry", 21.3, 1.0, 0, 3); put("laundry", 20.7, 0.8, 1, 3); put("ice_machine", 21.38, 2.3, 3, 3);
put("shelf_metal", 16.4, 0.52, 0, 6); put("shelf_metal", 17.6, 0.52, 0, 6); put("boxes", 19, 0.65, 0, 6); put("boxes", 20.3, 0.65, 0, 6); put("bed_single", 21.24, 2.2, 0, 6); put("armchair", 16.3, 3.9, 1, 6); put("tires", 16.15, 2.6, 0, 6); put("ladder", 19.9, 4.8, 2, 6); put("tool_chest", 21.1, 4.5, 2, 6);
// 복도: 몸을 숨길 만한 것은 드물다
put("cart", 14.6, 5.34, 0, 3); put("plant", 0.62, 6.7, 0, 3); put("plant", 21.46, 5.3, 0, 3); put("plant", 0.62, 6.7, 0, 6); put("plant", 21.46, 5.3, 0, 6); put("ice_machine", 7.3, 5.4, 0, 6); put("cart", 11.3, 6.66, 2, 6); put("laundry", 13.9, 5.24, 0, 6); put("bench", 5.1, 6.78, 2);
for (const y of F.slice(0, 3)) { put("extinguisher", 10.6, 5, 0, y + 1); for (const x of [6, 15]) put("smoke_alarm", x, 6, 0, y + H); put("vent", 14, 7, 2, y + 2.45); }

// ---- 옥상
for (const [x, s] of [[3.35, 1], [9.65, 1], [15.95, 1], [6.15, -1], [12.45, -1]] as const) put("anchor", x, s > 0 ? 11.1 : 0.9, s > 0 ? 0 : 2, 9);
put("roof_ac", 7.6, 6.2, 0, 9); put("roof_ac", 12.4, 5.4, 1, 9); put("water_tank", 19.3, 3.2, 0, 9); put("roof_ac", 17.6, 8, 0, 9); for (const [x, z] of [[5, 3], [10, 3.2], [14.8, 3], [5.6, 9.2], [12.6, 9.4], [20.4, 10]]) put("roof_vent", x, z, 0, 9); put("dish", 20.9, 6.4, 1, 9); put("pallet", 1.4, 9.4, 1, 9); put("lamp_wall", 1.6, 5.08, 0, 11.3); lamps.push({ x: 1.6, y: 11.2, z: 5.35, power: 0.9, ch: 1 }); put("pipes", 9.4, 7.6, 1, 9.14);

// ---- 바깥: 앞은 주차장과 길, 뒤는 골목
const line = (x0: number, z0: number, x1: number, z1: number) => extras.push({ b: box(x0, -0.02, z0, x1, 0.012, z1), mat: "stripe", stuff: "stone", walk: true });
for (let x = 1.2; x < 22; x += 3) if (Math.abs(x - 10.2) > 1) line(x, 14.6, x + 0.12, 19.2);
extras.push({ b: box(-0.4, -0.02, 12, W + 0.4, 0.03, 13.5), mat: "path", stuff: "stone", walk: true });
put("car", 2.75, 16.9, 0); put("car", 17.8, 16.7, 2); put("car", 20.8, 17, 0); put("van", 33, 19.9, 0); put("patrol", 26.6, 23.3, 1); put("ambulance", 6.4, 23.3, 3); put("patrol", -4.9, 22, 0); for (const z of [19, 21, 23]) put("tape", -6.4, z, 1); put("street_lamp", 31, 24.2, 2); put("tree", 34.4, 9, 0, -0.02); put("tree", 37.4, 12.6, 1, -0.02); put("motel_sign", 25, 18.4, 0); put("office_sign", 9.65, 12, 0, 2.62);
put("street_lamp", -2, 13, 1); put("street_lamp", 14, 23.4, 2); put("street_lamp", 24, 13.2, 3); put("lamp_wall", -0.08, 7.4, 3, 2.5); put("lamp_wall", W + 0.08, 7.4, 1, 2.5); put("lamp_wall", 19.6, -0.08, 2, 2.5); put("lamp_wall", 8, -0.08, 2, 2.5); put("lamp_wall", 8.95, 12.08, 0, 2.3); put("lamp_wall", 10.35, 12.08, 0, 2.3);
put("dumpster", 15.4, -1.4, 0); put("pallet", 3.0, -1.1, 1); put("boxes", 17.6, -0.7); put("trash_can", 11.2, 12.4, 0, 0.03); put("trash_can", 12, 12.4, 0, 0.03); put("bench", 6.6, 12.3, 0, 0.03); put("ice_machine", 13.4, 12.42, 0, 0.03); for (const x of [-1.6, 23.7]) put("hedge", x, 9.4, 1); for (const x of [1.0, 18.6]) put("hedge", x, 12.42, 0, 0.03); put("cone", 13.8, 15); put("cone", 13.8, 19); put("tree", -4.4, 2, 1, -0.02); put("tree", 27, 3.4, 0, -0.02); put("tree", -4.4, 17.4, 2, -0.02);
for (let x = -6; x <= 38; x += 2) put("fence", x, -5.95); for (let z = -5; z <= 11; z += 2) { put("fence", -6.95, z, 1); put("fence", 29.95, z, 3); }
lamps.push({ x: -0.9, y: 4.7, z: 13, power: 3, ch: 1 }, { x: 14, y: 4.7, z: 22.2, power: 3.2, ch: 1 }, { x: 31, y: 4.7, z: 23, power: 2.6, ch: 1 }, { x: 22.8, y: 4.7, z: 13.2, power: 3, ch: 1 }, { x: 25, y: 3.6, z: 18.7, power: 2.2, ch: 1 }, { x: 25, y: 3.6, z: 18.1, power: 1.6, ch: 1 }, { x: 9.65, y: 2.5, z: 12.5, power: 0.9, ch: 1 }, { x: -0.4, y: 2.4, z: 7.4, power: 0.7, ch: 1 }, { x: W + 0.4, y: 2.4, z: 7.4, power: 0.7, ch: 1 }, { x: 19.6, y: 2.4, z: -0.4, power: 0.8, ch: 1 }, { x: 8, y: 2.4, z: -0.4, power: 0.8, ch: 1 });
// 복도와 로비를 어슬렁거리는 자리
sus.push({ x: 8, z: 6, y: 3, room: "hall2" }, { x: 14, z: 6.2, y: 6, room: "hall3" }, { x: 9.8, z: 8.4, y: 0, room: "lobby" }, { x: 14.6, z: 9.4, y: 0, room: "office" }, { x: 20, z: 2.6, y: 0, room: "plant" }); civ.push({ x: 12.3, z: 9.2, y: 0, room: "lobby" }, { x: 17.2, z: 8.6, y: 0, room: "office" }, { x: 13.6, z: 3.6, y: 0, room: "laundry" });

/** 증거물을 놓을 자리: 방 안의 바닥 (상자), 탁자나 침대 옆 (장부). */
export const motelMap: MapDef = {
  id: "motel", floors: F, name: "모텔 총기 거래",
  ground: [{ b: box(-7, -0.4, -7, 39, 0, 25), mat: "asphalt" }, { b: box(30, -0.4, -7, 39, 0, 15), mat: "grass" }, { b: box(-7, -0.4, -7, -1.2, 0, 11.5), mat: "grass" }, { b: box(23.3, -0.4, -7, 30, 0, 11.5), mat: "grass" }, { b: box(-7, -0.4, 18, -2.6, 0, 25), mat: "grass" }, { b: box(23, -0.4, 16.4, 27, 0, 20.4), mat: "grass" }],
  mass: [{ b: box(0, 0, 0, W, 3, D), mat: "stucco_low", stuff: "stone" }, { b: box(0, 3, 0, W, TOP, D), mat: "stucco", stuff: "stone" }, { b: box(0, -0.4, 0, W, 0, D), mat: "stone", stuff: "stone" }, { b: box(0, TOP, 0, 3.1, 11.7, 5), mat: "stucco", stuff: "stone" }],
  rooms, extras, doors, windows, props: P, lamps,
  carve: [{ b: box(8.4, 0, 7, 11.4, 2.35, 7.2), mat: "trim" }, { b: box(3.1, 9, 0.25, W - 0.25, TOP, D - 0.25), mat: "stucco", sill: "gravel" }, { b: box(0.25, 9, 5, 3.1, TOP, D - 0.25), mat: "stucco", sill: "gravel" }],
  bounds: box(-7, -0.4, -7, 39, 14, 25),
  spawn: [{ x: 35.9, y: 0, z: 20.7, yaw: 0.5 }, { x: 37.1, y: 0, z: 21.4, yaw: 0.5 }, { x: 35.6, y: 0, z: 22.1, yaw: 0.5 }, { x: 37.5, y: 0, z: 20, yaw: 0.5 }, { x: 36.9, y: 0, z: 22.7, yaw: 0.5 }],
  roof: [{ x: 4.6, y: 9, z: 6.2, yaw: Math.PI }, { x: 3.9, y: 9, z: 7.4, yaw: Math.PI }, { x: 5.2, y: 9, z: 7.2, yaw: Math.PI }, { x: 3.7, y: 9, z: 5.6, yaw: Math.PI }, { x: 4.4, y: 9, z: 8.2, yaw: Math.PI }],
  sus, civ, sky: 0.3,
  tune: { sus: [6, 8], heavy: 1, vest: 0.8, hostage: 0.4, ease: 0.35 },
  uses: [{ k: "book", label: "숙박부 보기", x: 16.45, y: 0.85, z: 11.3, r: 0.6 }, { k: "power", label: "차단기", x: 21.7, y: 1.5, z: 3.3, r: 0.55 }, { k: "van", label: "본부로 복귀", x: 33, y: 1.2, z: 19.9, r: 2.9 }],
};
