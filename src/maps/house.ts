// 첫 임무: 2층 주택. x는 동쪽, z는 남쪽(길 쪽)으로 커진다. 단위는 미터.
import { box } from "../sim/math";
import type { Extra, MapDef, PropDef } from "./types";

const F2 = 3, H = 2.7, W = 18, D = 12;
const extras: Extra[] = [];
// 계단: 남쪽 끝(z 8.2)에서 북쪽으로 오른다. 15단
const N = 15, RUN = 0.28, RISE = F2 / N, Z0 = 8.2;
for (let i = 0; i < N; i++) extras.push({ b: box(6.2, 0, Z0 - (i + 1) * RUN, 7.4, (i + 1) * RISE, Z0 - i * RUN), mat: "stair", stuff: "wood", walk: true });
// 난간: 계단 옆과 2층의 둘레
for (let i = 0; i < N; i++) extras.push({ b: box(7.4, i * RISE + 0.0, Z0 - (i + 1) * RUN, 7.5, (i + 1) * RISE + 0.9, Z0 - i * RUN), mat: "rail", stuff: "wood" });
extras.push({ b: box(7.4, F2, 4, 7.5, F2 + 0.95, 8.2), mat: "rail", stuff: "wood" });
extras.push({ b: box(6.2, F2, 8.2, 7.5, F2 + 0.95, 8.3), mat: "rail", stuff: "wood" });
// 현관과 뒷문의 디딤돌, 지붕
extras.push({ b: box(7.2, -0.02, 12, 9.4, 0.02, 14.6), mat: "path", stuff: "stone", walk: true });
for (let i = 0; i < 6; i++) extras.push({ b: box(-0.5, 6 + i * 0.42, -0.5 + i * 1.08, W + 0.5, 6.42 + i * 0.42, D + 0.5 - i * 1.08), mat: "roof", stuff: "wood" });
extras.push({ b: box(6.8, 2.7, 12, 9.8, 2.9, 13.6), mat: "roof", stuff: "wood" }, { b: box(6.9, 0, 13.35, 7.05, 2.7, 13.5), mat: "trim", stuff: "wood" }, { b: box(9.55, 0, 13.35, 9.7, 2.7, 13.5), mat: "trim", stuff: "wood" });

const P: PropDef[] = [];
const put = (m: string, x: number, z: number, turn = 0, y = 0) => P.push({ m, x, z, turn, y });
const lamp = (x: number, z: number, y = 0) => put("ceiling_lamp", x, z, 0, y + H);
// ---- 거실 (9.4..17.7, 6.2..11.7)
put("tv", 17.42, 9, 3); put("sofa", 13.6, 9, 1); put("coffee_table", 15.35, 9, 1); put("rug", 15.3, 9, 1); put("armchair", 15.4, 7, 0); put("bookshelf", 12.4, 6.42, 0); put("bookshelf", 11.35, 6.42, 0); put("plant", 17.3, 11.3); put("floor_lamp", 17.25, 6.65); put("curtain", 13.5, 11.64, 2, 0.75); put("picture_c", 9.44, 7.3, 1, 1.6); put("low_shelf", 11, 11.45, 2);
// 방 가운데의 가구: 비어 보이지 않게, 그리고 몸을 숨길 자리가 되게
put("low_shelf", 12.56, 9, 3); put("armchair", 15.4, 11, 2); put("coffee_table", 13.6, 8.72, 0, F2); put("laundry", 15.9, 9.9, 1, F2); put("toys", 2.6, 6.9, 0, F2);
// ---- 부엌과 식당 (9.4..17.7, 0.3..6)
put("counter", 13.9, 0.62); put("counter_sink", 14.92, 0.62); put("counter", 15.94, 0.62); put("stove", 16.85, 0.62); put("fridge", 17.3, 1.9, 3); put("upper_cabinet", 13.9, 0.5, 0, 1.55); put("upper_cabinet", 15.94, 0.5, 0, 1.55); put("hood", 16.86, 0.5, 0, 1.7);
put("dining_table", 14.4, 3.9); put("chair", 13.7, 2.95); put("chair", 15.1, 2.95); put("chair", 13.7, 4.85, 2); put("chair", 15.1, 4.85, 2); put("rug_small", 11.9, 1.3); put("plant", 9.7, 0.65); put("picture_b", 17.66, 4, 3, 1.6); put("trash_can", 13.05, 0.62);
// ---- 현관과 복도
put("rug_small", 8.4, 10.7, 1); put("dresser", 6.52, 9.0, 1); put("picture_c", 9.16, 5.1, 3, 1.6); put("plant", 8.85, 0.75);
// ---- 화장실 (6.2..7.5, 0.3..1.9)
put("toilet", 6.5, 0.74, 0);
// ---- 서재 (0.3..6, 0.3..5.4)
put("desk", 2.6, 1.9, 2); put("office_chair", 2.4, 0.95); put("bookshelf", 0.52, 3.2, 1); put("bookshelf", 0.52, 4.26, 1); put("armchair", 4.6, 4.7, 2); put("rug", 3, 3.4); put("plant", 0.65, 0.65); put("picture_b", 5.96, 1.4, 3, 1.6); put("floor_lamp", 5.6, 4.95);
// ---- 차고 (0.3..6, 5.6..11.7)
put("car", 2.7, 8.55, 2); put("workbench", 1.8, 5.94); put("shelf_metal", 5.72, 7.6, 3); put("washer", 4.6, 5.92); put("washer", 3.7, 5.92); put("boxes", 5.44, 6.0, 0); put("breaker", 5.9, 8.9, 3, 1.5); put("garage_door", 2.9, 11.85, 0, 0.02);
// ---- 안방 (9.4..17.7, 6.2..11.7), 2층
put("bed_double", 13.6, 10.6, 2, F2); put("nightstand", 12.45, 11.42, 2, F2); put("nightstand", 14.75, 11.42, 2, F2); put("wardrobe", 10.2, 11.38, 2, F2); put("dresser", 17.42, 8.6, 3, F2); put("rug", 13.6, 8.6, 0, F2); put("armchair", 17.1, 11.1, 3, F2); put("picture_c", 12.8, 6.24, 0, F2 + 1.6); put("low_shelf", 11.2, 6.4, 0, F2);
// ---- 침실 (9.4..14, 0.3..6), 2층
put("bed_single", 13.45, 1.35, 0, F2); put("nightstand", 12.6, 0.55, 0, F2); put("desk", 10.6, 0.65, 0, F2); put("office_chair", 10.7, 1.6, 2, F2); put("wardrobe", 13.66, 5.3, 3, F2); put("rug_small", 11.8, 3.3, 0, F2); put("picture_a", 9.44, 5, 1, F2 + 1.6);
// ---- 욕실 (14.2..17.7, 0.3..6), 2층
put("bathtub", 17.25, 1.9, 0, F2); put("vanity", 14.5, 4.75, 1, F2); put("toilet", 17.25, 4.5, 3, F2); put("rug_small", 15.8, 2.6, 1, F2); put("trash_can", 14.5, 5.5, 0, F2);
// ---- 아이 방 (0.3..6, 0.3..5.4), 2층
put("bed_single", 0.85, 1.4, 0, F2); put("nightstand", 1.7, 0.55, 0, F2); put("low_shelf", 3.4, 0.5, 0, F2); put("toys", 3.6, 2.6, 0, F2); put("rug_small", 3.4, 3.2, 1, F2); put("wardrobe", 1.3, 5.08, 2, F2); put("chair", 5.2, 1.3, 3, F2); put("picture_b", 3.2, 5.36, 2, F2 + 1.6);
// ---- 놀이방 (0.3..6, 5.6..11.7), 2층
put("sofa_dark", 0.8, 8.4, 1, F2); put("tv", 5.72, 7.0, 3, F2); put("coffee_table", 2.3, 8.4, 1, F2); put("bookshelf", 1.2, 5.82, 0, F2); put("boxes", 0.9, 11.2, 0, F2); put("dining_table", 3.5, 10.6, 0, F2); put("plant", 5.6, 11.3, 0, F2); put("picture_c", 3.2, 5.64, 0, F2 + 1.6);
// ---- 옷방 (6.2..9.2, 9.8..11.7), 2층
put("shelf_metal", 6.42, 10.8, 1, F2); put("wardrobe", 8.0, 11.38, 2, F2);
// ---- 생활의 흔적. 벽에 거는 것은 벽의 안쪽 면에 맞춘다
const wall = (m: string, x: number, z: number, turn: number, y: number, up = 0) => put(m, x, z, turn, up + y);
for (const [x, z, t, u] of [[12.6, 6.2, 0, 0], [17.7, 10.6, 3, 0], [9.4, 11.3, 1, 0], [17.7, 5.4, 3, 0], [9.2, 6.4, 3, 0], [0.3, 1.2, 1, 0], [6, 4.4, 3, 0], [6, 11.4, 3, 0], [17.7, 7.9, 3, F2], [9.4, 9.8, 1, F2], [14, 4, 3, F2], [0.3, 2.9, 1, F2], [0.3, 7.2, 1, F2], [9.2, 5.6, 3, F2]] as const) wall("outlet", x, z, t, 0.32, u);
for (const [x, z, t, u] of [[9.4, 8.7, 1, 0], [11.25, 6, 2, 0], [9.2, 2.5, 3, 0], [6, 2.2, 3, 0], [6, 10.1, 3, 0], [9.4, 6.65, 1, F2], [9.4, 2.65, 1, F2], [6, 2.55, 3, F2], [6, 8.2, 3, F2], [14.2, 2.6, 1, F2]] as const) wall("switch", x, z, t, 1.2, u);
wall("vent", 16.6, 6.2, 0, 2.4); wall("vent", 1.4, 0.3, 0, 2.4); wall("vent", 11, 6.2, 0, 2.45, F2); wall("vent", 4.6, 5.6, 0, 2.45, F2); for (const [x, z, y] of [[8.4, 7, H], [11.2, 9.8, H], [8.4, 7.4, F2 + H], [3.2, 6.9, F2 + H]]) put("smoke_alarm", x, z, 0, y);
put("coats", 9.16, 7.9, 3, 1.75); put("shoes", 8.75, 8.35, 3); put("doormat", 8.3, 12.6, 0, 0.021); put("doormat", 11.9, -0.75, 2); put("wall_clock", 12.2, 5.98, 2, 1.95); put("kettle", 13.84, 0.62, 1, 0.9126);
put("pizza", 16.5, 5.0, 1, 0.02); put("bottles", 16.75, 5.62, 0, 0); put("bottles", 15.22, 8.5, 1, 0.43); put("papers", 3.6, 3.5, 0, 0.02); put("papers", 11.2, 10, 1); put("duffel", 12.1, 9.4, 1); put("teddy", 0.75, 2.05, 0, F2 + 0.552); put("blocks", 4.4, 3.9, 0, F2); put("gamepad", 3.4, 8.4, 1, F2); put("bottles", 1.75, 9.6, 1, F2); put("papers", 11.5, 8.0, 1, F2); put("laundry", 8.9, 11.35, 0, F2); put("laundry", 15.1, 0.7, 0, F2); put("laundry", 4.15, 6.0, 0, 0.88);
put("towel", 14.24, 1.7, 1, F2 + 1.35); put("paper_roll", 17.66, 5.25, 3, F2 + 0.7); put("paper_roll", 6.24, 0.75, 1, 0.7); put("towel", 7.1, 1.86, 2, 1.3); put("toolbox", 5.55, 9.6, 3); put("tires", 0.72, 6.95); put("ladder", 0.34, 9.2, 1); put("bike", 19.2, 6, 0); put("grill", 17.2, -3.6, 2); put("poster_map", 5.96, 4.6, 3, F2 + 1.5); put("wall_clock", 0.34, 7.9, 1, F2 + 1.9);
// ---- 등
for (const [x, z] of [[13.5, 9], [13.5, 3.4], [11, 3.4], [8.4, 10.2], [8.4, 3.3], [3, 2.8], [3, 8.6]]) lamp(x, z);
put("ceiling_lamp", 6.85, 1.1, 0, H);
for (const [x, z] of [[13.5, 9], [11.6, 3.2], [16, 3.2], [8.4, 5.4], [3.2, 2.8], [3.2, 8.8], [7.8, 10.7]]) lamp(x, z, F2);
// ---- 바깥
for (let x = -7; x <= 25; x += 2) { put("fence", x, -6.95); }
for (let z = -6; z <= 14; z += 2) { put("fence", -7.95, z, 1); put("fence", 25.95, z, 3); }
put("hedge", 11.4, 12.7); put("hedge", 15.6, 12.7); put("tree", 21.8, 9, 1, -0.02); put("tree", -4.6, 1, 0, -0.02); put("tree", 21.6, -3.6, 2, -0.02); put("mailbox", 13.2, 15.8); put("street_lamp", 12.4, 20.4, 2); put("street_lamp", 0.4, 20.4, 2); put("street_lamp", 25.4, 20.2, 2); put("van", 26.2, 22.8, 1); put("ambulance", 16.5, 26, 3); put("patrol", 7.4, 25.8, 1); put("patrol", -10, 20.4, 0); for (const z of [17.6, 19.6, 21.6, 23.6, 25.6]) put("tape", -12.6, z, 1); put("trash_can", -0.6, 9.2); put("trash_can", -0.6, 8.5); put("lamp_wall", 6.7, 12.08, 0, 2.1); put("lamp_wall", 11.2, -0.08, 2, 2.2); put("pallet", -1.6, 3.2, 1); put("dining_table", 15.5, -2.8); put("chair", 14.8, -3.75); put("chair", 16.2, -1.85, 2); put("cone", 4, 16.8); put("cone", 9.4, 16.9);

const win = (x: number, z: number, axis: "x" | "z", w: number, y = 0, h = 1.25, sill = 0.95) => ({ x, z, y, axis, w, h, sill });
export const houseMap: MapDef = {
  id: "house",
  ground: [
    { b: box(-14, -0.4, -12, 32, 0, 28), mat: "grass" }, { b: box(-14, -0.4, 15.4, 32, 0.0, 16.4), mat: "path" }, { b: box(-14, -0.4, 16.4, 32, 0, 28), mat: "asphalt" }, { b: box(0.2, -0.4, 12, 5.8, 0, 15.4), mat: "path" }, { b: box(9.4, -0.4, -5, 18, 0, 0), mat: "deck" },
  ],
  mass: [{ b: box(0, 0, 0, W, 6, D), mat: "siding", stuff: "plaster" }, { b: box(0, -0.4, 0, W, 0, D), mat: "stone", stuff: "stone" }],
  rooms: [
    { id: "hall", name: "현관 복도", rects: [[6.2, 8.2, 9.2, 11.7], [7.5, 2.1, 9.2, 8.2], [6.2, 2.1, 7.5, 4], [7.7, 0.3, 9.2, 2.1]], y: 0, h: H, wall: "wall_cream", floor: "floor_oak", ceil: "ceil" },
    { id: "living", name: "거실", rects: [[9.4, 6.2, 17.7, 11.7]], y: 0, h: H, wall: "wall_sage", floor: "floor_oak", ceil: "ceil" },
    { id: "kitchen", name: "부엌", rects: [[9.4, 0.3, 17.7, 6]], y: 0, h: H, wall: "wall_kitchen", floor: "floor_tile", ceil: "ceil" },
    { id: "study", name: "서재", rects: [[0.3, 0.3, 6, 5.4]], y: 0, h: H, wall: "wall_navy", floor: "floor_oak", ceil: "ceil" },
    { id: "wc", name: "화장실", rects: [[6.2, 0.3, 7.5, 1.9]], y: 0, h: H, wall: "wall_tile", floor: "floor_tile", ceil: "ceil" },
    { id: "garage", name: "차고", rects: [[0.3, 5.6, 6, 11.7]], y: 0, h: H, wall: "wall_raw", floor: "concrete", ceil: "ceil_raw" },
    { id: "stairs", name: "계단", rects: [[6.2, 4, 7.5, 8.2]], y: 0, h: 5.7, wall: "wall_cream", floor: "floor_oak", ceil: "ceil" },
    { id: "hall2", name: "2층 복도", rects: [[7.5, 0.3, 9.2, 9.6], [6.2, 2.6, 7.5, 4], [6.2, 8.2, 7.5, 9.6]], y: F2, h: H, wall: "wall_cream", floor: "carpet", ceil: "ceil" },
    { id: "master", name: "안방", rects: [[9.4, 6.2, 17.7, 11.7]], y: F2, h: H, wall: "wall_rose", floor: "carpet", ceil: "ceil" },
    { id: "bed2", name: "침실", rects: [[9.4, 0.3, 14, 6]], y: F2, h: H, wall: "wall_sage", floor: "floor_oak", ceil: "ceil" },
    { id: "bath", name: "욕실", rects: [[14.2, 0.3, 17.7, 6]], y: F2, h: H, wall: "wall_tile", floor: "floor_tile", ceil: "ceil" },
    { id: "kid", name: "아이 방", rects: [[0.3, 0.3, 6, 5.4]], y: F2, h: H, wall: "wall_sky", floor: "carpet", ceil: "ceil" },
    { id: "play", name: "놀이방", rects: [[0.3, 5.6, 6, 11.7]], y: F2, h: H, wall: "wall_cream", floor: "floor_oak", ceil: "ceil" },
    { id: "closet", name: "옷방", rects: [[6.2, 9.8, 9.2, 11.7]], y: F2, h: H, wall: "wall_cream", floor: "carpet", ceil: "ceil" },
  ],
  carve: [{ b: box(9.2, 0, 9.0, 9.4, 2.3, 10.6), mat: "trim" }, { b: box(10, 0, 6, 11, 2.3, 6.2), mat: "trim" }, { b: box(1.4, 0, 11.7, 4.4, 2.21, 12), mat: "trim" }],
  extras,
  doors: [
    { x: 8.3, z: 11.85, y: 0, axis: "x", model: "door_front", locked: true, name: "현관문" },
    { x: 11.9, z: 0.15, y: 0, axis: "x", model: "door_back", locked: true, name: "뒷문" },
    { x: 0.15, z: 10.6, y: 0, axis: "z", model: "door_steel", locked: false, name: "차고 옆문" },
    { x: 6.1, z: 10.9, y: 0, axis: "z", model: "door_wood", name: "차고 안문" },
    { x: 9.3, z: 3.2, y: 0, axis: "z", model: "door_wood", name: "부엌문" },
    { x: 6.1, z: 3.0, y: 0, axis: "z", model: "door_wood", name: "서재문" },
    { x: 7.6, z: 1.1, y: 0, axis: "z", model: "door_white", name: "화장실문" },
    { x: 9.3, z: 7.4, y: F2, axis: "z", model: "door_wood", name: "안방문" },
    { x: 9.3, z: 3.4, y: F2, axis: "z", model: "door_wood", name: "침실문" },
    { x: 14.1, z: 3.35, y: F2, axis: "z", model: "door_white", name: "욕실문" },
    { x: 15.6, z: 6.1, y: F2, axis: "x", model: "door_white", name: "안방 욕실문" },
    { x: 6.1, z: 3.3, y: F2, axis: "z", model: "door_wood", name: "아이 방문" },
    { x: 6.1, z: 8.95, y: F2, axis: "z", model: "door_wood", name: "놀이방문" },
    { x: 8.4, z: 9.7, y: F2, axis: "x", model: "door_white", name: "옷방문" },
  ],
  windows: [
    win(13.5, 11.85, "x", 2.4), win(17.85, 11, "z", 1.0), win(17.85, 3.2, "z", 1.4), win(14.9, 0.15, "x", 1.4, 0, 0.62, 0.92), win(3, 0.15, "x", 1.6), win(0.15, 2.0, "z", 1.2), win(0.15, 7.4, "z", 1.0, 0, 0.7, 1.5),
    win(13.6, 11.85, "x", 1.2, F2, 1.0, 1.3), win(16.4, 11.85, "x", 1.0, F2), win(17.85, 7.2, "z", 1.0, F2, 1.25, 0.95), win(11.7, 0.15, "x", 1.0, F2), win(16, 0.15, "x", 0.9, F2, 0.7, 1.5), win(2.5, 0.15, "x", 1.2, F2, 1.25, 1.05), win(0.15, 3.6, "z", 1.0, F2), win(3.2, 11.85, "x", 1.8, F2), win(0.15, 10.0, "z", 1.0, F2), win(8.35, 0.15, "x", 0.9, F2),
  ],
  props: P,
  lamps: [
    { x: 13.5, y: 2.55, z: 9, power: 1.25, ch: 0 }, { x: 17.25, y: 1.5, z: 6.65, power: 0.4, ch: 0 }, { x: 13.5, y: 2.55, z: 3.4, power: 0.95, ch: 0 }, { x: 11, y: 2.55, z: 3.4, power: 0.7, ch: 0 }, { x: 8.4, y: 2.55, z: 10.2, power: 0.8, ch: 0 }, { x: 8.4, y: 2.55, z: 3.3, power: 0.7, ch: 0 }, { x: 3, y: 2.55, z: 2.8, power: 0.9, ch: 0 }, { x: 3, y: 2.55, z: 8.6, power: 0.75, ch: 0 }, { x: 6.85, y: 2.55, z: 1.1, power: 0.35, ch: 0 },
    { x: 13.5, y: 5.55, z: 9, power: 1.0, ch: 0 }, { x: 11.6, y: 5.55, z: 3.2, power: 0.85, ch: 0 }, { x: 16, y: 5.55, z: 3.2, power: 0.8, ch: 0 }, { x: 8.4, y: 5.55, z: 5.4, power: 0.8, ch: 0 }, { x: 3.2, y: 5.55, z: 2.8, power: 0.85, ch: 0 }, { x: 3.2, y: 5.55, z: 8.8, power: 0.9, ch: 0 }, { x: 7.8, y: 5.55, z: 10.7, power: 0.35, ch: 0 },
    { x: 12.4, y: 4.7, z: 19.3, power: 3.2, ch: 1 }, { x: 0.4, y: 4.7, z: 19.3, power: 3.2, ch: 1 }, { x: 6.7, y: 2.0, z: 12.35, power: 0.7, ch: 1 }, { x: 11.2, y: 2.1, z: -0.4, power: 0.7, ch: 1 }, { x: 25.4, y: 4.7, z: 19, power: 2.6, ch: 1 },
  ],
  bounds: box(-14, -0.4, -12, 32, 12, 28),
  spawn: [{ x: 28.9, y: 0, z: 25.1, yaw: 1.35 }, { x: 27.8, y: 0, z: 25.5, yaw: 1.35 }, { x: 30.2, y: 0, z: 24.8, yaw: 1.35 }, { x: 28.4, y: 0, z: 26.6, yaw: 1.35 }, { x: 29.8, y: 0, z: 26.4, yaw: 1.35 }],
  sus: [
    { x: 11.6, z: 8.2, y: 0, room: "living" }, { x: 16.6, z: 10.3, y: 0, room: "living" }, { x: 11.2, z: 4.6, y: 0, room: "kitchen" }, { x: 16.6, z: 3.0, y: 0, room: "kitchen" }, { x: 8.4, z: 6, y: 0, room: "hall" }, { x: 3.4, z: 4.2, y: 0, room: "study" }, { x: 4.9, z: 9.6, y: 0, room: "garage" },
    { x: 8.3, z: 6, y: F2, room: "hall2" }, { x: 11, z: 9.2, y: F2, room: "master" }, { x: 16.45, z: 9.5, y: F2, room: "master" }, { x: 11.2, z: 4.4, y: F2, room: "bed2" }, { x: 3.8, z: 4.2, y: F2, room: "kid" }, { x: 3.4, z: 7.4, y: F2, room: "play" }, { x: 4.8, z: 9.6, y: F2, room: "play" },
  ],
  civ: [
    { x: 16.4, z: 7.4, y: 0, room: "living" }, { x: 17.1, z: 5.3, y: 0, room: "kitchen" }, { x: 5.4, z: 2.2, y: 0, room: "study" }, { x: 16.3, z: 7.0, y: F2, room: "master" }, { x: 12.2, z: 5.4, y: F2, room: "bed2" }, { x: 15.7, z: 1.0, y: F2, room: "bath" }, { x: 2.6, z: 2.2, y: F2, room: "kid" }, { x: 7.4, z: 10.4, y: F2, room: "closet" }, { x: 2.2, z: 10.1, y: F2, room: "play" },
  ],
  sky: 0.32,
  // 첫 임무이자 튜토리얼이다. 적이 적고 굼뜨다
  tune: { sus: [3, 5], heavy: 0.4, vest: 0.5, hostage: 0.35, ease: 1 },
  uses: [{ k: "power", label: "차단기", x: 5.9, y: 1.5, z: 8.9, r: 0.55 }, { k: "van", label: "본부로 복귀", x: 26.2, y: 1.2, z: 22.8, r: 2.9 }],
};
