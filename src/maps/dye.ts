// 다섯 번째 임무: 새벽의 폐염색공장. 본동(2층과 지하), 창고동, 기숙동이 마당을 둘러싸고, 2층 연결 다리와 지하 배수로로 이어진다. x는 동쪽, z는 남쪽(큰길)으로 커진다.
import { box } from "../sim/math";
import type { DoorDef, Extra, Lamp, MapDef, PropDef, RoomDef, Spot, WindowDef } from "./types";

const B1 = -3, F2 = 3, H = 2.7, W = 64, D = 46;
const extras: Extra[] = [], P: PropDef[] = [], rooms: RoomDef[] = [], doors: DoorDef[] = [], windows: WindowDef[] = [], lamps: Lamp[] = [], sus: Spot[] = [], civ: Spot[] = [];
const put = (m: string, x: number, z: number, turn = 0, y = 0) => P.push({ m, x, z, turn, y });
const lamp = (x: number, z: number, y: number, power = 0.9, m = "tube_lamp", turn = 0, h = H) => { put(m, x, z, turn, y + h); lamps.push({ x, y: y + h - 0.15, z, power, ch: 0 }); };
const bay = (x: number, z: number, y: number, power: number) => { put("bay_lamp", x, z, 0, y); lamps.push({ x, y: y - 0.75, z, power, ch: 0 }); };
const slab = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, mat: string, walk = true, stuff: Extra["stuff"] = "stone") => extras.push({ b: box(x0, y0, z0, x1, y1, z1), mat, stuff, walk });
/** 쇠 난간: 가로대 둘과 기둥. */
const guard = (x0: number, z0: number, x1: number, z1: number, y: number) => {
  const ax = x1 - x0 > z1 - z0, t = 0.025, L = ax ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 1.9)), c = ax ? (z0 + z1) / 2 : (x0 + x1) / 2;
  for (const h of [0.5, 1]) ax ? slab(x0, y + h, c - t, x1, y + h + 0.05, c + t, "steel_y", false, "metal") : slab(c - t, y + h, z0, c + t, y + h + 0.05, z1, "steel_y", false, "metal");
  for (let i = 0; i <= n; i++) { const q = (ax ? x0 : z0) + 0.03 + ((L - 0.06) * i) / n; for (const [a, b] of [[0, 0.5], [0.55, 1]]) ax ? slab(q - 0.02, y + a, c - 0.02, q + 0.02, y + b, c + 0.02, "steel_y", false, "metal") : slab(c - 0.02, y + a, q - 0.02, c + 0.02, y + b, q + 0.02, "steel_y", false, "metal"); }
};

// ---- 방. out에 적은 쪽은 바깥벽이라 30cm, 나머지는 벽의 가운데 줄에서 10cm
type Side = "n" | "s" | "w" | "e";
const room = (id: string, name: string, x0: number, z0: number, x1: number, z1: number, y: number, wall: string, floor: string, o: { ceil?: string; h?: number; out?: string; more?: [number, number, number, number][]; fumes?: boolean } = {}) => { const k = (s: Side) => (o.out?.includes(s) ? 0.3 : 0.1); rooms.push({ id, name, rects: [[x0 + k("w"), z0 + k("n"), x1 - k("e"), z1 - k("s")], ...(o.more ?? [])], y, h: o.h ?? H, wall, floor, ceil: o.ceil ?? "ceil_raw", ...(o.fumes ? { fumes: true } : {}) }); };
// 본동 1층
room("works", "염색 작업장", 17, 8.5, 37, 22, 0, "wall_dye", "floor_dye", { h: 5.7, out: "ws", ceil: "ceil_deck" });
room("boil", "보일러실", 17, 2, 25, 8.5, 0, "wall_raw", "concrete", { out: "nw" }); room("dyes", "염료실", 25, 2, 33, 8.5, 0, "wall_raw", "floor_dye", { out: "n" }); room("machine", "정비실", 38, 2, 49, 8.5, 0, "wall_raw", "concrete", { out: "ne" });
room("hall1", "1층 복도", 37, 8.5, 40, 22, 0, "wall_plant", "floor_vinyl", { out: "s", ceil: "ceil_panel" }); room("guard", "경비실", 40, 8.5, 49, 13, 0, "wall_plant", "floor_vinyl", { out: "e", ceil: "ceil_panel" }); room("change", "탈의실", 40, 13, 49, 17.5, 0, "wall_tile", "floor_tile", { out: "e", ceil: "ceil_panel" });
room("north", "북쪽 계단실", 33, 2, 38, 8.5, B1, "wall_raw", "concrete", { h: 8.7, out: "n" }); room("east", "동쪽 계단실", 40, 17.5, 49, 22, 0, "wall_plant", "concrete", { h: 5.7, out: "es" });
// 본동 2층
room("drawing", "도안실", 17, 2, 25, 8.5, F2, "wall_sage", "floor_oak", { out: "nw", ceil: "ceil_panel" }); room("sample", "견본실", 25, 2, 33, 8.5, F2, "wall_cream", "floor_oak", { out: "n", ceil: "ceil_panel" }); room("boss", "사장실", 38, 2, 49, 8.5, F2, "wall_navy", "carpet", { out: "ne", ceil: "ceil_panel" });
room("hall2", "2층 복도", 37, 8.5, 40, 22, F2, "wall_plant", "floor_vinyl", { out: "s", ceil: "ceil_panel" }); room("acct", "경리실", 40, 8.5, 49, 13, F2, "wall_mustard", "floor_vinyl", { out: "e", ceil: "ceil_panel" }); room("records", "기록실", 40, 13, 49, 17.5, F2, "wall_plant", "floor_vinyl", { out: "e", ceil: "ceil_panel" });
// 연결 다리
rooms.push({ id: "bridge", name: "연결 다리", rects: [[41.1, 22, 43.3, 27]], y: F2, h: 2.5, wall: "wall_ware", floor: "grate", ceil: "ceil_deck" });
// 지하: 제조실, 건조실, 포장실, 환기실, 잠긴 방, 집수실, 배수로
room("deep", "지하 복도", 17, 8.5, 49, 11, B1, "wall_raw", "concrete"); room("lab", "제조실", 19, 11, 31, 21, B1, "wall_lab", "floor_dye", { fumes: true }); room("dry", "건조실", 31, 11, 40, 17, B1, "wall_lab", "floor_vinyl", { fumes: true }); room("pack", "포장실", 31, 17, 40, 22, B1, "wall_raw", "floor_vinyl");
room("fans", "환기실", 40, 11, 49, 16, B1, "wall_raw", "concrete"); room("cell", "잠긴 방", 40, 16, 49, 22, B1, "wall_raw", "concrete"); room("sump", "집수실", 17, 2, 29, 8.5, B1, "wall_drain", "floor_drain");
room("drain", "배수로", 9, 8.5, 17, 11, B1, "wall_drain", "floor_drain", { more: [[3.5, 8.6, 9.1, 10.9], [3.5, 10.9, 5.7, 28]] }); room("shaft", "맨홀 밑", 2, 2, 8, 8.5, B1, "wall_drain", "floor_drain");
// 창고동
room("wstair", "창고 계단실", 2, 28, 7, 34.5, B1, "wall_raw", "concrete", { h: 5.7, out: "nw" }); room("clerk", "창고 사무실", 2, 34.5, 7, 37.5, 0, "wall_plant", "floor_vinyl", { out: "w", ceil: "ceil_panel" });
room("bales", "원단 창고", 7, 28, 20, 37.5, 0, "wall_ware", "floor_ware", { h: 4.4, out: "ne", ceil: "ceil_deck" }); room("wdock", "하역장", 2, 37.5, 20, 42, 0, "wall_ware", "floor_ware", { h: 4.4, out: "wse", ceil: "ceil_deck" });
// 기숙동
room("dcorr", "기숙동 1층 복도", 40, 30.5, 54, 32.5, 0, "wall_dorm", "floor_vinyl", { out: "we", ceil: "ceil" }); room("dining", "식당", 40, 27, 48, 30.5, 0, "wall_dorm", "floor_tile", { out: "nw", ceil: "ceil" }); room("kitchen", "부엌", 48, 27, 54, 30.5, 0, "wall_kitchen", "floor_tile", { out: "ne", ceil: "ceil" }); room("wash", "샤워실", 40, 32.5, 45, 37, 0, "wall_tile", "floor_tile", { out: "ws", ceil: "ceil" });
room("dstair", "기숙동 계단실", 45, 32.5, 54, 37, 0, "wall_dorm", "concrete", { h: 5.7, out: "se", ceil: "ceil" });
room("dcorr2", "기숙동 2층 복도", 40, 30.5, 54, 32.5, F2, "wall_dorm", "floor_oak", { out: "we", ceil: "ceil", more: [[41.1, 27.3, 43.3, 30.6]] }); room("bunk1", "숙소 1", 43.5, 27, 49, 30.5, F2, "wall_dorm", "floor_oak", { out: "n", ceil: "ceil" }); room("bunk2", "숙소 2", 49, 27, 54, 30.5, F2, "wall_sage", "floor_oak", { out: "ne", ceil: "ceil" }); room("bunk3", "숙소 3", 40, 32.5, 45, 37, F2, "wall_dorm", "floor_oak", { out: "ws", ceil: "ceil" });

// ---- 문
const door = (x: number, z: number, axis: "x" | "z", model: string, name: string, y = 0, locked = false) => doors.push({ x, z, y, axis, model, name, ...(locked ? { locked } : {}) });
door(23.4, 21.85, "x", "door_steel", "작업장 정문"); door(33.4, 21.85, "x", "door_steel", "작업장 동쪽 문", 0, true); door(17.15, 15, "z", "door_steel", "작업장 서쪽 문"); door(17.15, 5.2, "z", "door_steel", "보일러실 바깥문", 0, true); door(48.85, 5.4, "z", "door_steel", "정비실 바깥문"); door(42.2, 21.85, "x", "door_steel", "동쪽 계단 바깥문", 0, true);
door(21, 8.5, "x", "door_steel", "보일러실 문"); door(29, 8.5, "x", "door_steel", "염료실 문"); door(35.5, 8.5, "x", "door_steel", "1층 북쪽 계단문"); door(37, 12, "z", "door_steel", "작업장과 복도 사이 문"); door(37, 18.4, "z", "door_steel", "작업장과 복도 남쪽 문"); door(39.1, 8.5, "x", "door_steel", "정비실 문"); door(40, 10.7, "z", "door_white", "경비실 문"); door(44.5, 13, "x", "door_white", "경비실과 탈의실 사이 문"); door(40, 15.2, "z", "door_white", "탈의실 문"); door(40, 19.6, "z", "door_steel", "1층 동쪽 계단문");
door(21, 8.5, "x", "door_wood", "도안실 문", F2); door(29, 8.5, "x", "door_wood", "견본실 문", F2); door(25, 5, "z", "door_wood", "도안실과 견본실 사이 문", F2); door(35.5, 8.5, "x", "door_steel", "2층 북쪽 계단문", F2); door(37, 9.55, "z", "door_steel", "북쪽 통로 문", F2); door(37, 20.8, "z", "door_steel", "남쪽 통로 문", F2); door(39.1, 8.5, "x", "door_wood", "사장실 문", F2, true); door(40, 10.7, "z", "door_wood", "경리실 문", F2); door(40, 15.2, "z", "door_wood", "기록실 문", F2); door(40, 19.6, "z", "door_steel", "2층 동쪽 계단문", F2);
door(42.2, 21.85, "x", "door_steel", "다리 북쪽 문", F2); door(42.2, 27.15, "x", "door_steel", "다리 남쪽 문", F2);
door(35.5, 8.5, "x", "door_steel", "지하 북쪽 계단문", B1); door(25, 11, "x", "door_steel", "제조실 문", B1); door(31, 14, "z", "door_steel", "제조실과 건조실 사이 문", B1); door(37.6, 11, "x", "door_steel", "건조실 문", B1); door(31, 19.4, "z", "door_steel", "제조실과 포장실 사이 문", B1); door(35.5, 17, "x", "door_steel", "건조실과 포장실 사이 문", B1); door(44, 11, "x", "door_steel", "환기실 문", B1); door(40, 19.4, "z", "door_steel", "잠긴 방 문", B1, true); door(23, 8.5, "x", "door_steel", "집수실 문", B1);
door(17, 9.75, "z", "door_steel", "배수로 문", B1, true); door(5.6, 8.5, "x", "door_steel", "맨홀 밑 문", B1); door(4.6, 28.15, "x", "door_steel", "배수로와 창고 사이 문", B1);
door(7, 29.5, "z", "door_steel", "창고 계단문"); door(13.4, 28.15, "x", "door_steel", "창고 북문"); door(19.85, 33, "z", "door_steel", "창고 동문", 0, true); door(7, 36, "z", "door_white", "창고 사무실 옆문"); door(4.6, 37.5, "x", "door_white", "창고 사무실 문"); door(17.8, 37.5, "x", "door_steel", "창고와 하역장 사이 문"); door(16, 41.85, "x", "door_steel", "하역장 쪽문");
door(40.15, 31.5, "z", "door_back", "기숙동 앞문"); door(53.85, 31.5, "z", "door_back", "기숙동 뒷문", 0, true); door(44.4, 30.5, "x", "door_wood", "식당 문"); door(51, 30.5, "x", "door_wood", "부엌 문"); door(48, 28.8, "z", "door_white", "식당과 부엌 사이 문"); door(42.5, 32.5, "x", "door_white", "샤워실 문"); door(47, 32.5, "x", "door_wood", "기숙동 1층 계단문");
door(47, 32.5, "x", "door_wood", "기숙동 2층 계단문", F2); door(46.3, 30.5, "x", "door_wood", "숙소 1 문", F2); door(51.5, 30.5, "x", "door_wood", "숙소 2 문", F2); door(42.5, 32.5, "x", "door_wood", "숙소 3 문", F2);

// ---- 창
const win = (x: number, z: number, axis: "x" | "z", w: number, h: number, sill: number, y = 0) => windows.push({ x, z, axis, w, h, sill, y });
for (const x of [20, 27, 30]) win(x, 21.85, "x", 1.8, 1.1, 1.2); for (const x of [20, 23.4, 26.8, 30.2, 33.6]) win(x, 21.85, "x", 2.2, 1.5, 0.9, F2); for (const z of [11.6, 18.4]) win(17.15, z, "z", 1.8, 1.1, 1.2), win(17.15, z, "z", 2.2, 1.5, 0.9, F2);
win(38.5, 21.85, "x", 1.2, 1.2, 1); win(38.5, 21.85, "x", 1.2, 1.4, 0.8, F2); win(29, 2.15, "x", 1.4, 0.8, 1.7); win(41.5, 2.15, "x", 1.6, 1, 1.3); win(46, 2.15, "x", 1.6, 1, 1.3); win(48.85, 10.7, "z", 1.8, 1.2, 1); win(48.85, 15.2, "z", 1.4, 0.6, 1.9);
for (const x of [21, 29]) win(x, 2.15, "x", 1.4, 1.42, 0.72, F2); win(44, 2.15, "x", 1.4, 1.42, 0.72, F2); win(48.85, 5.4, "z", 1.8, 1.3, 0.9, F2); win(17.15, 5.2, "z", 1.8, 1.3, 0.9, F2); win(48.85, 10.7, "z", 1.4, 1.42, 0.72, F2); win(48.85, 15.2, "z", 1.6, 1.2, 1, F2); win(45.4, 21.85, "x", 1.4, 1.2, 1, F2);
for (const x of [41, 43.4]) win(x, 24.5, "z", 2.6, 1.2, 0.9, F2);
win(10, 28.15, "x", 1.6, 0.8, 2.6); win(17, 28.15, "x", 1.6, 0.8, 2.6); win(2.15, 36, "z", 1.2, 1, 1.1); win(19.85, 39.8, "z", 1.6, 0.8, 2.4); win(2.15, 39.8, "z", 1.6, 0.8, 2.4);
win(41.8, 27.15, "x", 1.4, 1.1, 1); win(46, 27.15, "x", 1.4, 1.1, 1); win(51, 27.15, "x", 1.4, 1, 1.15); win(40.15, 28.8, "z", 1.4, 1.1, 1); win(40.15, 35, "z", 1, 0.5, 1.8); win(53.85, 28.8, "z", 1.2, 1, 1.15);
win(46.3, 27.15, "x", 1.4, 1.42, 0.72, F2); win(51.5, 27.15, "x", 1.4, 1.42, 0.72, F2); win(42.5, 36.85, "x", 1.4, 1.42, 0.72, F2); win(40.15, 31.5, "z", 1, 1.3, 0.9, F2); win(53.85, 31.5, "z", 1, 1.3, 0.9, F2); win(40.15, 35, "z", 1.4, 1.2, 1, F2);

// ---- 계단실: 여덟 단을 올라 참에서 돌고, 다시 여덟 단
const RUN = 0.28, RISE = 0.1875, V0 = 3.46;
const stairs = (at: (u0: number, v0: number, u1: number, v1: number) => [number, number, number, number], wide: number, deep: number, from: number[], mat: string) => {
  const b = (u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, m = mat, walk = true) => { const [x0, z0, x1, z1] = at(u0, v0, u1, v1); slab(x0, y0, z0, x1, y1, z1, m, walk); }, mid = wide / 2;
  from.forEach((y, f) => {
    for (let i = 0; i < 7; i++) { const t = y + (i + 1) * RISE; b(0, f || i > 1 ? t - 0.32 : y, V0 - (i + 1) * RUN, mid - 0.1, t, V0 - i * RUN); b(mid + 0.1, t + 1.18, 1.5 + i * RUN, wide, t + 1.5, 1.5 + (i + 1) * RUN); }
    b(0, y + 1.3, 0, wide, y + 1.5, 1.5); b(0, y + 2.8, V0, wide, y + 3, deep); b(mid - 0.1, y, 1.5, mid + 0.1, y + 3, V0, "wall_raw", false);
  });
  const y = from[from.length - 1] + 3; b(0, y, V0 - 0.1, mid - 0.1, y + 0.95, V0, "rail", false); b(mid - 0.1, y, 1.5, mid + 0.1, y + 0.95, V0, "wall_raw", false);
};
stairs((u0, v0, u1, v1) => [33.1 + u0, 2.3 + v0, 33.1 + u1, 2.3 + v1], 4.8, 6.1, [B1, 0], "concrete"); stairs((u0, v0, u1, v1) => [48.7 - v1, 17.6 + u0, 48.7 - v0, 17.6 + u1], 4.1, 8.6, [0], "concrete");
stairs((u0, v0, u1, v1) => [2.3 + u0, 34.4 - v1, 2.3 + u1, 34.4 - v0], 4.6, 6.1, [B1], "concrete"); stairs((u0, v0, u1, v1) => [53.7 - v1, 32.6 + u0, 53.7 - v0, 32.6 + u1], 4.1, 8.6, [0], "concrete");

// ---- 작업장: 둘레의 철제 통로와 가운데를 건너는 다리, 올라가는 쇠계단
const G = (x0: number, z0: number, x1: number, z1: number) => slab(x0, 2.86, z0, x1, F2, z1, "grate", true, "metal");
G(17.3, 8.6, 36.9, 10.4); G(17.3, 19.9, 36.9, 21.7); G(17.3, 10.4, 19.1, 19.9); G(26, 10.4, 27.6, 19.9); G(27.6, 17.4, 28.8, 18.9);
guard(19.1, 10.34, 26, 10.4, F2); guard(27.6, 10.34, 36.9, 10.4, F2); guard(19.1, 19.9, 26, 19.96, F2); guard(27.6, 19.9, 36.9, 19.96, F2); guard(19.04, 10.4, 19.1, 19.9, F2); guard(26, 10.4, 26.06, 19.9, F2); guard(27.54, 10.4, 27.6, 17.4, F2); guard(27.54, 18.9, 27.6, 19.9, F2); guard(27.6, 17.4, 28.8, 17.46, F2); guard(27.6, 18.84, 28.8, 18.9, F2);
for (let i = 0; i < 15; i++) { const y = F2 - (i + 1) * RISE, x = 28.8 + i * 0.28; slab(x, y - 0.08, 17.5, x + 0.28, y, 18.8, "grate", true, "metal"); for (const z of [17.4, 18.84]) slab(x, Math.max(0, y - 0.3), z, x + 0.28, y + 0.02, z + 0.06, "steel_y", false, "metal"); }
for (const [x, z] of [[19.1, 10.4], [19.1, 19.9], [26.8, 10.3], [26.8, 20], [33, 10.3], [33, 20]]) slab(x - 0.09, 0, z - 0.09, x + 0.09, 2.86, z + 0.09, "steel_y", false, "metal");
for (const [x, z] of [[22.5, 13], [22.5, 17.4], [31.5, 13], [34.6, 17.4]]) bay(x, z, 5.7, 1.5); for (const [x, z] of [[21, 9.5], [31, 9.5], [21, 20.8], [31, 20.8]]) lamp(x, z, 0.16, 0.5);
put("vat_red", 21.6, 12.6); put("vat_blue", 24.2, 12.6); put("vat_gold", 21.6, 16.2); put("vat_red", 24.2, 16.2); put("jet_dyer", 31.8, 12.4); put("jet_dyer", 31.8, 15.2, 2); put("dye_press", 30.2, 9.9); put("cloth_red", 23.2, 18.6); put("cloth_gold", 29.4, 20.8); put("cloth_blue", 20.2, 14.4); put("drums", 18.2, 20.8); put("drum_blue", 19.4, 21.2); put("drum_rust", 36.4, 14.6); put("drum_blue", 36.4, 15.3); put("bale_wide", 26.9, 9.1); put("bale", 24.4, 9.05); put("cart", 33.4, 19.2, 1); put("trash_can", 36.5, 10.6); put("sign_ware", 29, 21.68, 2, 3.9); put("extinguisher", 36.88, 13.4, 3, 1); put("exit_sign", 23.4, 21.68, 2, 2.35); put("pipes", 24.3, 15, 0, 2.8); put("duct", 29.6, 14.8, 0, 5.7); put("duct", 23.6, 14.8, 0, 5.7); put("workbench", 18, 11.6, 1); put("toolbox", 18, 13.2);
put("bale_high", 18.2, 17.4, 1, F2); put("bench", 31.4, 21.4, 2, F2); put("drum_rust", 19.6, 8.95, 0, F2); put("toolbox", 33.8, 8.85, 0, F2); put("extinguisher", 32, 8.62, 0, F2 + 1);
// ---- 본동 1층의 방들
put("boiler", 18.4, 3.2); put("boiler", 19.9, 3.2); put("water_tank", 22, 3.3); put("breaker", 24.8, 6.2, 3, 1.4); put("pipes", 21, 5.5, 1, 2.62); put("workbench", 24.5, 3.9, 3); put("toolbox", 23.9, 7.9); put("drum_rust", 17.9, 8); put("drum_rust", 18.6, 7.9); lamp(21, 5.8, 0, 0.8);
for (const x of [26, 27.6, 29.9, 31.5]) put("drums", x, 3.2); for (const z of [5, 6.6]) put("shelf_metal", 32.6, z, 3); put("shelf_metal", 25.4, 5.2, 1); put("shelf_metal", 25.4, 6.5, 1); put("jugs", 27.4, 7.7); put("jugs", 30.9, 7.8); put("drum_blue", 32.4, 8); lamp(29, 5.6, 0, 0.8); put("sign_fumes", 29, 8.62, 0, 2.5);
put("workbench", 44, 2.75); put("workbench", 41.6, 2.75); put("tool_chest", 46.4, 2.7); put("tires", 48.2, 2.9); put("tires", 48.2, 3.7); put("forklift", 45.2, 6.4, 1); put("shelf_metal", 38.4, 3.6, 1); put("shelf_metal", 38.4, 5, 1); put("drum_rust", 48.3, 7.9); put("scrap", 41.6, 5.6, 0, 0.05); put("ladder", 38.14, 7, 1); lamp(43, 5.4, 0, 0.9); lamp(46.8, 5.4, 0, 0.7);
for (const z of [10.5, 15.5, 20]) lamp(38.5, z, 0, 0.6, "tube_lamp", 1); put("bench", 37.45, 15.2, 1); put("poster_safety", 37.12, 16.6, 1, 1.5); put("extinguisher", 39.88, 12.9, 3, 1); put("trash_can", 39.6, 21.2); put("coats", 39.88, 17, 3, 1.77); put("wall_clock", 38.2, 8.62, 0, 2.3);
put("desk_pc", 48.25, 10.7, 3); put("office_chair", 47.4, 10.7, 1); put("desk_pc", 46, 9); put("office_chair", 46, 9.9, 2); put("locker", 41, 8.88); put("key_rack", 43.4, 8.62, 0, 1.6); put("sofa", 41.6, 12.4, 2); put("filing", 48.4, 8.95); put("water_cooler", 45.9, 12.65, 2); put("tv", 47.6, 12.6, 2); lamp(44.5, 10.7, 0, 0.9, "ceiling_lamp");
for (let i = 0; i < 5; i++) put("locker", 41.2 + i * 1.14, 17.1, 2); for (const x of [43, 46.4]) put("bench", x, 15.1); put("vanity", 48.4, 14, 3); put("shoes", 47.6, 16.7); put("towel", 41.2, 13.12, 0, 1.5); put("laundry", 46.9, 13.5); lamp(44.5, 15.2, 0, 0.8, "ceiling_lamp");
// ---- 계단실의 등
for (const y of [B1, 0, F2]) lamp(35.5, 7.2, y, 0.55); for (const y of [0, F2]) lamp(42, 19.6, y, 0.6, "ceiling_lamp"); for (const y of [0, F2]) lamp(47, 34.6, y, 0.6, "ceiling_lamp"); for (const y of [B1, 0]) lamp(4.6, 29.4, y, 0.55);
// ---- 본동 2층
put("big_table", 21, 5.4, 0, F2); put("papers", 20.5, 7.8, 0, F2); put("desk", 18.6, 2.75, 0, F2); put("office_chair", 18.6, 3.5, 2, F2); put("bookshelf", 24.68, 2.9, 3, F2); put("bookshelf", 24.68, 6.9, 3, F2); put("chartboard", 23.4, 8.38, 2, F2 + 1.3); put("office_chair", 21, 4.3, 0, F2); put("office_chair", 20.2, 6.5, 2, F2); put("plant", 17.8, 7.9, 0, F2); lamp(21, 5.2, F2, 0.9, "ceiling_lamp");
put("cloth_rolls", 27.2, 2.8, 0, F2); put("cloth_rolls", 31.2, 2.8, 0, F2); put("dining_table", 29, 5.6, 0, F2); put("bale", 32.3, 7.8, 0, F2); put("bale", 32.3, 6.6, 0, F2); put("low_shelf", 26.6, 8.15, 2, F2); put("office_chair", 29, 4.7, 0, F2); put("picture_b", 32.88, 5, 3, F2 + 1.6); lamp(29, 5.2, F2, 0.9, "ceiling_lamp");
put("rug", 45, 5.4, 0, F2); put("desk", 46.6, 5.4, 3, F2); put("office_chair", 47.6, 5.4, 3, F2); put("chair", 45.1, 4.8, 1, F2); put("chair", 45.1, 6, 1, F2); put("safe", 48.2, 2.8, 3, F2); put("bookshelf", 40, 2.55, 0, F2); put("bookshelf", 41.1, 2.55, 0, F2); put("sofa_dark", 42.4, 7.9, 2, F2); put("coffee_table", 42.4, 6.6, 0, F2); put("picture_c", 42.4, 8.38, 2, F2 + 1.65); put("plant", 48.3, 8, 0, F2); put("filing", 46.4, 2.68, 0, F2); lamp(43.5, 5.4, F2, 1, "ceiling_lamp");
for (const z of [10.5, 15.5, 20]) lamp(38.5, z, F2, 0.6, "tube_lamp", 1); put("bench", 37.45, 15, 1, F2); put("filing", 39.6, 12.6, 3, F2); put("filing", 39.6, 13.2, 3, F2); put("picture_a", 37.12, 13, 1, F2 + 1.6); put("plant", 39.5, 21.2, 0, F2); put("extinguisher", 39.88, 17.4, 3, F2 + 1);
put("desk_pc", 45.6, 9, 0, F2); put("office_chair", 45.6, 9.9, 2, F2); put("desk_pc", 43, 9, 0, F2); put("office_chair", 43, 9.9, 2, F2); put("safe", 48.2, 12.5, 2, F2); put("filing", 47, 12.58, 2, F2); put("filing", 46.4, 12.58, 2, F2); put("low_shelf", 43.6, 12.7, 2, F2); put("papers", 44.4, 11.4, 0, F2); lamp(44.5, 10.7, F2, 0.9, "ceiling_lamp");
for (let i = 0; i < 3; i++) for (const z of [14.2, 16.4]) put("shelf_metal", 42.2 + i * 2.2, z, 0, F2); put("boxes", 48, 13.6, 0, F2); put("desk", 48.3, 16.6, 3, F2); put("boxes", 40.9, 17, 0, F2); lamp(44.5, 15.3, F2, 0.8);
lamp(42.2, 24.5, F2 - 0.2, 0.5, "tube_lamp", 1);
// ---- 지하
for (const x of [20, 27, 33, 40, 46]) lamp(x, 9.8, B1, 0.6); put("pipes", 30, 9, 1, B1 + 2.65); put("pipes", 41.6, 9, 1, B1 + 2.65); put("drums", 20.6, 9.25, 0, B1); put("cart", 47.8, 9.2, 0, B1); put("sign_fumes", 25, 10.88, 2, B1 + 2.4); put("sign_fumes", 37.6, 10.88, 2, B1 + 2.4); put("extinguisher", 33.4, 8.62, 0, B1 + 1); put("trash_can", 48.5, 10.6, 0, B1); put("exit_sign", 35.5, 8.62, 0, B1 + 2.35);
put("lab_bench", 21.6, 13.6, 0, B1); put("lab_bench", 21.6, 16, 0, B1); put("lab_bench", 21.6, 18.4, 0, B1); put("reactor", 25, 15, 0, B1); put("reactor", 25, 17.2, 0, B1); put("reactor", 28.6, 20.2, 0, B1); put("lab_bench", 28.4, 13.4, 1, B1); put("lab_bench", 28.4, 16.4, 1, B1); put("jugs", 19.8, 20.4, 0, B1); put("jugs", 23.4, 20.5, 0, B1); put("drum_blue", 19.6, 11.6, 0, B1); put("drum_blue", 20.3, 11.6, 0, B1); put("drums", 29.9, 11.9, 0, B1); put("shelf_metal", 25.6, 20.7, 2, B1); put("duct", 23.4, 16, 0, B1 + H); put("duct", 27, 16, 0, B1 + H); for (const [x, z] of [[21.6, 14.8], [25, 12.6], [21.6, 17.3], [25.4, 19]]) lamp(x, z, B1, 0.75);
for (let i = 0; i < 4; i++) { put("dry_rack", 32.6 + i * 1.3, 12.6, 0, B1); put("dry_rack", 32.6 + i * 1.3, 15.6, 0, B1); } put("jugs", 39.3, 15.6, 0, B1); put("duct", 35.5, 14.1, 1, B1 + H); lamp(33.2, 14.1, B1, 0.7); lamp(38, 14.1, B1, 0.7);
put("count_table", 35.6, 20, 0, B1); put("office_chair", 34.9, 21, 2, B1); put("office_chair", 36.3, 18.9, 0, B1); put("load_card", 32, 21.2, 0, B1); put("load_card", 33.4, 21.2, 0, B1); put("boxes", 39.3, 17.6, 0, B1); put("shelf_metal", 39.6, 21, 3, B1); put("cash_cart", 32.2, 17.6, 0, B1); lamp(35.6, 19.4, B1, 0.9);
put("fan_unit", 45.4, 15.42, 2, B1); put("fan_unit", 47.4, 15.42, 2, B1); put("switchgear", 41, 15.6, 2, B1); put("fan_box", 48.88, 13, 3, B1 + 1.4); put("duct", 43.4, 13.5, 0, B1 + H); put("toolbox", 41, 11.5, 0, B1); put("drum_rust", 48.4, 11.6, 0, B1); lamp(45.6, 12.8, B1, 0.8);
put("bunk", 41.6, 17.3, 0, B1); put("bunk", 43.4, 17.3, 0, B1); put("bunk", 47.9, 17.3, 0, B1); put("dining_table", 45.4, 20.6, 0, B1); put("chair", 44.9, 19.8, 0, B1); put("chair", 46, 21.4, 2, B1); put("toilet", 48.5, 21.3, 2, B1); put("trash_can", 41, 21.4, 0, B1); lamp(44.6, 19.4, B1, 0.6);
slab(18.4, B1, 3.4, 27.6, B1 + 0.5, 3.6, "stone", false); slab(18.4, B1, 5.8, 21.8, B1 + 0.5, 6, "stone", false); slab(24.2, B1, 5.8, 27.6, B1 + 0.5, 6, "stone", false); put("boiler", 28.2, 7.6, 3, B1); put("drums", 18.2, 7.5, 0, B1); put("pipes", 20, 7, 1, B1 + 2.6); put("sluice", 23, 2.3, 0, B1); lamp(23, 7.2, B1, 0.6);
for (const [x, z, t] of [[13, 9.75, 0], [6.4, 9.75, 0], [4.6, 15, 1], [4.6, 21, 1], [4.6, 26.4, 1]] as const) lamp(x, z, B1, 0.45, "tube_lamp", t); put("drum_rust", 9.4, 10.5, 0, B1); put("sluice", 14.6, 8.72, 0, B1); put("boxes", 11.4, 10.5, 0, B1); put("drum_rust", 5.3, 18, 0, B1);
put("ladder", 5, 2.14, 0, B1); put("drum_rust", 2.6, 7.9, 0, B1); lamp(5, 5.6, B1, 0.5);
// ---- 창고동: 원단 더미의 미로
for (const [m, x, z, t] of [["bale_high", 9, 31.6, 0], ["bale_wide", 9, 33.2, 0], ["bale_high", 8.2, 34.4, 1], ["bale_wide", 12.6, 31.2, 1], ["bale_high", 12.6, 33.2, 1], ["bale_high", 12.6, 34.4, 1], ["bale_wide", 15.5, 30.2, 0], ["bale_high", 17.4, 30.2, 0], ["bale_high", 15.6, 33.6, 1], ["bale_wide", 15.6, 35.4, 1], ["bale", 18.9, 29, 0], ["bale_high", 18.8, 35.8, 1], ["bale", 10.6, 36.8, 0]] as const) put(m, x, z, t);
put("load_wrap", 9.6, 29.2); put("pallet", 18.6, 31.6); put("cloth_rolls", 10, 35.2); for (const [x, z] of [[10.6, 32], [14.2, 32.6], [17.4, 32.4], [13.8, 36]]) bay(x, z, 4.4, 1.1);
put("desk_pc", 2.8, 36, 1); put("office_chair", 3.7, 36, 3); put("filing", 6.5, 34.95); put("filing", 5.9, 34.95); put("key_rack", 4.6, 34.62, 0, 1.6); put("trash_can", 6.4, 37.1); lamp(4.6, 36, 0, 0.8, "ceiling_lamp");
put("dock_door", 6, 41.85, 0, 0.02); put("dock_door", 11, 41.85, 0, 0.02); put("forklift", 8.6, 39.6, 1); put("load_card", 3, 40.9); put("load_wrap", 3, 38.4); put("load_card", 13.4, 41.1); put("pallet", 13.4, 38.3); put("bale_wide", 18.4, 40); put("cart", 11.6, 38.1); put("drum_blue", 19.3, 38); bay(6, 39.6, 4.4, 1.1); bay(14, 39.6, 4.4, 1.1); put("sign_ware", 11, 37.38, 2, 3.4); put("extinguisher", 19.68, 41, 3, 1);
// ---- 기숙동
put("dining_table", 42, 28.9); put("dining_table", 45.4, 28.5); for (const [x, t] of [[41.5, 0], [42.5, 0], [44.9, 0], [45.9, 0]] as const) put("chair", x, t ? 29.6 : (x < 44 ? 28.1 : 27.7), t); put("chair", 42, 29.7, 2); put("chair", 45.9, 29.3, 2); put("vending", 47.35, 30, 2); put("trash_can", 40.6, 30.1); put("tv", 43.5, 27.6); lamp(42, 28.9, 0, 0.8, "ceiling_lamp"); lamp(46, 28.9, 0, 0.8, "ceiling_lamp");
put("stove", 48.6, 27.66); put("counter_sink", 49.5, 27.65); put("counter", 52.3, 27.65); put("fridge", 53.3, 27.65); put("counter", 53.35, 29.9, 3); put("boxes", 48.7, 30); lamp(51, 28.9, 0, 0.9, "ceiling_lamp");
for (const x of [42, 47, 51.6]) lamp(x, 31.5, 0, 0.55); put("coats", 49, 32.38, 2, 1.77); put("shoes", 49, 32.1); put("extinguisher", 45.6, 32.38, 2, 1); put("suitcase", 48.4, 30.78);
for (let i = 0; i < 3; i++) put("shower", 40.85, 33.2 + i * 1.02, 1); put("vanity", 44.62, 34, 3); put("vanity", 44.62, 35, 3); put("toilet", 44.3, 36.3, 3); put("towel", 43.6, 36.68, 2, 1.5); put("bench", 42.6, 36.4); lamp(42.8, 34.6, 0, 0.8);
for (const x of [45, 51.6]) lamp(x, 31.5, F2, 0.55); lamp(42.2, 28.9, F2, 0.5); put("bench", 49, 30.85, 0, F2); put("plant", 53.2, 30.95, 0, F2); put("picture_a", 50, 32.38, 2, F2 + 1.6); put("coats", 45, 32.38, 2, F2 + 1.77);
put("bunk", 44.2, 28.4, 0, F2); put("bunk", 48.4, 28.4, 0, F2); put("locker", 47.9, 30.1, 2, F2); put("rug_small", 46.3, 29, 0, F2); lamp(46.3, 28.9, F2, 0.7, "ceiling_lamp");
put("bunk", 49.7, 28.4, 0, F2); put("bunk", 53.1, 28.4, 0, F2); put("locker", 53, 30.1, 2, F2); put("chair", 51.5, 29, 0, F2); lamp(51.5, 28.9, F2, 0.7, "ceiling_lamp");
put("bunk", 44.3, 35.6, 0, F2); put("bunk", 44.3, 33.7, 0, F2); put("dresser", 40.7, 33.8, 1, F2); put("nightstand", 40.6, 36.4, 1, F2); put("suitcase", 41.3, 36.4, 0, F2); lamp(42.5, 34.7, F2, 0.7, "ceiling_lamp");

// ---- 마당: 트럭, 물탱크 탑, 콘크리트 막이, 고철
put("dye_truck", 28.4, 35, 0); put("tower", 10, 16.4);
for (const [x, z, t] of [[22.4, 25.2, 0], [26.6, 26.8, 0], [32.8, 26, 0], [37.2, 28, 1], [22.8, 31, 1], [33.4, 32.6, 0], [36.2, 36, 1], [24, 37.4, 0], [31.4, 41.2, 0], [37.4, 41.4, 0], [22.6, 42.6, 0], [55.6, 24, 0], [57.6, 14, 1], [13.4, 24, 0], [9, 22.4, 1]] as const) put("jersey", x, z, t);
for (const [x, z] of [[23.2, 28.4], [34.8, 29.6], [14.4, 9.4], [52.6, 20], [57, 30]]) put("drums", x, z); for (const [x, z] of [[24.6, 28.8], [35.8, 24.4], [12, 21.6], [51.2, 10.4]]) put("drum_rust", x, z); put("scrap", 13, 5.2, 0, 0.05); put("scrap", 57.6, 7.2, 1, 0.05); put("scrap", 8.6, 26.2, 0, 0.05); put("dumpster", 51, 24.8); put("dumpster", 35, 23); put("pallet", 21.6, 34.6); put("pallet", 21.6, 36); put("load_card", 21.8, 39.2); put("bale_wide", 31.2, 29.2, 0);
put("car", 58.6, 36, 0); put("car", 61.6, 36.4, 2); put("car", 60.4, 26.6, 1); put("bike", 39.4, 29.6); put("tires", 38.9, 34); put("tires", 38.9, 35);
for (const [x, z, t] of [[21.4, 23.6, 0], [38.6, 24, 0], [30.6, 38.6, 2], [56, 19, 1], [8, 13, 1]] as const) { put("street_lamp", x, z, t); const q = t === 0 ? [0, 1.1] : t === 1 ? [1.1, 0] : [0, -1.1]; lamps.push({ x: x + q[0], y: 4.7, z: z + q[1], power: 2.2, ch: 1, r: 12 }); }
// 지붕 위의 낡은 간판
slab(22.6, 6.3, 21.7, 43.6, 8.8, 21.9, "brick_old", false); put("sign_dye", 33.1, 21.92, 0, 7.55);
// 담과 정문
const wall = (x0: number, z0: number, x1: number, z1: number) => slab(x0, 0, z0, x1, 2.5, z1, "brick", false); wall(0, 46, 24.6, 46.3); wall(31.4, 46, W, 46.3); wall(-0.3, -0.6, 0, 46.3); wall(W, -0.6, W + 0.3, 46.3); wall(0, -0.6, W, -0.3); for (const x of [24.3, 31.4]) slab(x, 2.5, 45.9, x + 0.3, 2.9, 46.4, "stone", false);
// 큰길
put("patrol", 21, 51.6, 1); put("patrol", 36.4, 51.2, 3); put("ambulance", 43.4, 52, 3); put("van", 14.4, 51.8, 1); for (let i = 0; i < 4; i++) { put("tape", 0.4, 47.6 + i * 2.1, 1); put("tape", 63.6, 47.6 + i * 2.1, 1); } for (let x = 2; x <= 62; x += 2) put("tape", x, 55.3); for (const x of [8, 28, 50]) put("street_lamp", x, 54.2, 2);

// ---- 사람이 있을 자리
const S = (l: Spot[], r: string, ...p: [number, number, number?][]) => { const y = rooms.find((q) => q.id === r)!.y; for (const [x, z, u] of p) l.push({ x, z, y: u ?? y, room: r }); };
S(sus, "works", [25.4, 14.4], [29.6, 17], [34.6, 13.6], [20, 18.6], [33.4, 11], [34.4, 18.6]); S(sus, "works", [22.6, 9.6, F2], [30.6, 20.8, F2], [26.8, 15, F2], [18.2, 13, F2]); S(sus, "boil", [20.4, 6.6]); S(sus, "dyes", [28.8, 5.6]); S(sus, "machine", [43, 7.2], [47.4, 4.4]); S(sus, "hall1", [38.6, 11], [38.5, 20.2]); S(sus, "guard", [45, 11.4], [42, 10]); S(sus, "change", [44.8, 14.2]);
S(sus, "drawing", [22.6, 3.6], [18.6, 5.4]); S(sus, "sample", [27, 6.6]); S(sus, "boss", [43.6, 4], [47.4, 7]); S(sus, "hall2", [38.6, 17]); S(sus, "acct", [45, 11.2]); S(sus, "records", [47.6, 15.2]); S(sus, "bridge", [42.2, 24.4]);
S(sus, "deep", [30, 9.8], [42, 9.8], [22.2, 10.2]); S(sus, "lab", [23.4, 14.8], [26.6, 18.8], [26.4, 12.6], [20, 17.2]); S(sus, "dry", [34.4, 14.1]); S(sus, "pack", [34, 19.2], [37.6, 20.6]); S(sus, "fans", [44, 13.6]); S(sus, "sump", [20.6, 7.2], [25.6, 4.8]);
S(sus, "bales", [14, 30], [10.6, 33.9], [17.4, 34.2], [14, 35.2]); S(sus, "wdock", [5, 39.6], [16, 39.6], [11.4, 40.4]); S(sus, "clerk", [5.4, 35.9]);
S(sus, "dining", [43.6, 29.2], [43.2, 30]); S(sus, "kitchen", [51, 29.4]); S(sus, "dcorr", [49.6, 31.5]); S(sus, "wash", [43, 34]); S(sus, "dcorr2", [43.6, 31.5], [49, 31.6]); S(sus, "bunk1", [46.4, 28.6]); S(sus, "bunk2", [51.6, 30]); S(sus, "bunk3", [42.6, 34.4]);
S(civ, "lab", [20, 14.8], [23.4, 17.4], [26.9, 15]); S(civ, "dry", [36.9, 14]); S(civ, "pack", [36.4, 21.2], [33.4, 19.6]); S(civ, "cell", [42.5, 19.2], [45.4, 18.4], [47.2, 20], [43.4, 20.8], [42.5, 18.2]); S(civ, "dyes", [26.6, 6.8]); S(civ, "change", [41.4, 14.2]); S(civ, "sample", [31, 7.6]); S(civ, "bales", [8, 32.4], [17.2, 36.6]); S(civ, "dining", [47.2, 27.9]); S(civ, "kitchen", [52.2, 29.2]); S(civ, "wash", [42.2, 35.4]); S(civ, "bunk1", [45.3, 28.2], [47.3, 28.8]); S(civ, "bunk2", [51, 27.9]); S(civ, "bunk3", [42, 35.6]);

/** 증거가 놓이는 자리: 장부는 2층의 책상에, 가루 상자는 지하와 창고에. */
export const STASH: { k: "ledger" | "powder"; x: number; z: number; y: number; room: string }[] = [
  { k: "ledger", x: 46.6, z: 5, y: F2, room: "boss" }, { k: "ledger", x: 43.6, z: 12.7, y: F2, room: "acct" }, { k: "ledger", x: 21.6, z: 5.4, y: F2, room: "drawing" }, { k: "ledger", x: 48.3, z: 16.9, y: F2, room: "records" },
  { k: "powder", x: 34.5, z: 17.45, y: B1, room: "pack" }, { k: "powder", x: 37.4, z: 17.45, y: B1, room: "pack" }, { k: "powder", x: 44.88, z: 20.6, y: B1, room: "cell" }, { k: "powder", x: 28.48, z: 5.6, y: F2, room: "sample" }, { k: "powder", x: 18.9, z: 29, y: 0, room: "bales" }, { k: "powder", x: 44.88, z: 28.5, y: 0, room: "dining" },
];
/** 건물마다의 방. 소란이 나면 다른 건물에서 몇이 건너오고, 본부는 남은 사람이 어느 건물에 있는지 알려 준다. */
export const WINGS: { id: string; name: string; at: [number, number, number]; rooms: string[] }[] = [
  { id: "main", name: "본동", at: [23.4, 0, 20.9], rooms: ["works", "boil", "dyes", "machine", "hall1", "guard", "change", "north", "east", "drawing", "sample", "boss", "hall2", "acct", "records", "bridge"] },
  { id: "under", name: "지하", at: [35.5, B1, 9.8], rooms: ["deep", "lab", "dry", "pack", "fans", "cell", "sump", "drain", "shaft"] },
  { id: "store", name: "창고동", at: [13.4, 0, 29.1], rooms: ["wstair", "clerk", "bales", "wdock"] },
  { id: "dorm", name: "기숙동", at: [41.2, 0, 31.5], rooms: ["dcorr", "dining", "kitchen", "wash", "dstair", "dcorr2", "bunk1", "bunk2", "bunk3"] },
];
export const dyeMap: MapDef = {
  id: "dye", floors: [B1, 0, F2], name: "염색공장 제조 현장", dawn: true,
  ground: [{ b: box(-1, -0.4, -1, W + 1, 0, 46), mat: "yard" }, { b: box(-1, -0.4, 46, W + 1, 0, 56), mat: "asphalt" }],
  mass: [{ b: box(17, -0.3, 2, 49, 6.3, 22), mat: "brick_old", stuff: "stone" }, { b: box(2, -0.3, 28, 20, 4.9, 42), mat: "siding_ware", stuff: "stone" }, { b: box(40, -0.3, 27, 54, 6.3, 37), mat: "brick_old", stuff: "stone" }, { b: box(40.9, 2.7, 22, 43.5, 5.8, 27), mat: "siding_ware", stuff: "metal" }, { b: box(0, B1 - 0.4, 0, 50, -0.3, 36), mat: "stone", stuff: "stone" }],
  rooms, extras, doors, windows, props: P, lamps,
  carve: [{ b: box(4.5, 0, 41.7, 7.5, 3, 42), mat: "trim" }, { b: box(9.5, 0, 41.7, 12.5, 3, 42), mat: "trim" }, { b: box(10, 0, 37.4, 13, 2.8, 37.6), mat: "trim", sill: "floor_ware" }],
  bounds: box(-1, B1 - 0.4, -1, W + 1, 12, 56),
  spawn: [{ x: 34, y: 0, z: 47.6, yaw: 1.3 }, { x: 35.2, y: 0, z: 48.2, yaw: 1.3 }, { x: 36.2, y: 0, z: 47.4, yaw: 1.3 }, { x: 37.2, y: 0, z: 48.4, yaw: 1.3 }, { x: 38.2, y: 0, z: 47.5, yaw: 1.3 }],
  starts: {
    dock: [{ x: 4, y: 0, z: 43.8, yaw: -1.5 }, { x: 3, y: 0, z: 44.6, yaw: -1.5 }, { x: 2.2, y: 0, z: 43.6, yaw: -1.5 }, { x: 1.4, y: 0, z: 44.8, yaw: -1.5 }, { x: 0.9, y: 0, z: 43.5, yaw: -1.5 }],
    drain: [{ x: 5.6, y: B1, z: 6.2, yaw: Math.PI }, { x: 4.6, y: B1, z: 5.2, yaw: Math.PI }, { x: 6.6, y: B1, z: 5, yaw: Math.PI }, { x: 5.6, y: B1, z: 3.8, yaw: Math.PI }, { x: 4.2, y: B1, z: 3.6, yaw: Math.PI }],
  },
  sus, civ, sky: 0.34,
  tune: { sus: [11, 13], heavy: 1, vest: 0.5, hostage: 0.45, ease: 0.72 },
  uses: [{ k: "power", label: "차단기", x: 24.75, y: 1.5, z: 6.2, r: 0.55 }, { k: "vent", label: "환풍기", x: 48.75, y: B1 + 1.5, z: 13, r: 0.55 }, { k: "van", label: "본부로 복귀", x: 14.4, y: 1.2, z: 51.8, r: 2.9 }],
};
