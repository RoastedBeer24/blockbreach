// 금융 센터의 소품: 창구, 금고문, 대여 금고, 현금 인출기, 줄 세우는 기둥, 칸막이, 전산실의 장비, 현금 수송차. 단위는 1/16미터, 앞면은 +Z.
import { hash, type Paint, type Ramp } from "./kit";
import { mid, write } from "./small";
import { C, chrome, cloth, flat, front, pane, prop, sel, sheet, shiny, wood, type Build } from "./stuff";
import type { ModelDef, RGBA } from "./types";

const dk = flat(C.black, 0.4), metal = shiny(flat(C.steel, 0.6, { grain: 0.04 }), 0.75), plastic = shiny(flat(C.dark, 0.5, { grain: 0.04 }), 0.3), white = shiny(flat(C.white, 0.8, { grain: 0.03 }), 0.25), walnut = wood(C.walnut, 0.5, { g: 0.35 }), marble = shiny(flat(C.cream, 0.72, { grain: 0.16, edge: 0.1 }), 0.6), LIT: RGBA = [255, 250, 238, 255];
type B = Build["b"];
/** 화면: 줄글과 표가 비친다. */
const monitor = (b: B, x: number, y: number, z: number, side: "front" | "back" = "back"): void => { b([x - 1, y, z - 0.6], [x + 1, y + 2.2, z], dk); b([x - 4.6, y + 1.8, z - 0.4], [x + 4.6, y + 7.4, z + 0.2], front(plastic, (u, v, w, h) => (Math.min(u, v, w - u, h - v) < 0.35 ? null : v < 1.2 ? sel(C.blue, 0.7) : v % 0.8 < 0.3 && u > 0.8 && u < w - 1 - hash(Math.floor(v / 0.8), 3) * 3 ? sel(C.blue, 0.95) : sel(C.screen, 0.75)), side)); };
/** 지폐 더미: 단을 쌓은 결이 옆에 보인다. */
const pile = (b: B, x0: number, x1: number, y: number, z0: number, z1: number, h: number, seed: number): void => { const p: Paint = (t) => { const v = (t.y - y) % 0.62; return t.ny > 0.5 ? bill(t) : v < 0.1 ? sel(C.green, 0.25) : bill(t); }; for (let x = x0, i = 0; x + 3.2 <= x1 + 0.1; x += 3.4, i++) for (let z = z0, k = 0; z + 3 <= z1 + 0.1; z += 3.2, k++) b([x, y, z], [x + 3.2, y + h - Math.floor(hash(seed + i, k) * 4) * 0.62, z + 3], p); };
/** 묶은 지폐 한 단. */
const bill: Paint = front(front(flat(C.green, 0.62, { grain: 0.14 }), (u, v) => (u > 0.9 && u < 1.5 ? sel(C.white, 0.85) : v % 0.3 < 0.1 ? sel(C.green, 0.35) : null)), (u, v, w, h) => (u > 0.9 && u < 1.5 ? sel(C.white, 0.9) : Math.hypot(u - w / 2 - 0.5, v - h / 2) < 0.4 ? sel(C.green, 0.9) : null), "top");
const cash = (b: B, x0: number, x1: number, y: number, z0: number, z1: number, rows: number, seed: number): void => { const W = 2.5, D = 1.3, H = 0.55; for (let r = 0; r < rows; r++) for (let x = x0, i = 0; x + W <= x1 + 0.01; x += W + 0.12, i++) for (let z = z0, k = 0; z + D <= z1 + 0.01; z += D + 0.12, k++) { if (r === rows - 1 && hash(seed + i, k + 3, r) > 0.6) continue; b([x, y + r * H, z], [x + W, y + (r + 1) * H - 0.03, z + D], bill); } };
const plate = (name: string, s: string, r: Ramp, k = 1): ModelDef => prop(name, ({ b }) => { const w = (s.length * 4 + 2) * k * 0.5; b([-w, -3.7 * k, 0], [w, 3.7 * k, 0.3], front(shiny(flat(r, 0.45), 0.35), (u, v, W, h) => (Math.min(u, v, W - u, h - v) < 0.3 ? sel(C.brass, 0.6) : write(s, u, v, mid(s, W, k), (h - 5 * k) / 2, k) ? sel(C.white, 0.95) : null))); }, 7);

export const bank: ModelDef[] = [
  // 알루미늄 틀에 젖빛 유리를 끼운 문
  prop("door_bank", ({ b }) => {
    const face = (u: number, v: number, w: number, h: number): RGBA | null => { const e = Math.min(u - 1.5, w - 1.5 - u, v - 1.5, h - 4 - v); if (e < 0) return null; if (e < 0.25) return sel(C.black, 0.3); return v > 13.4 && v < 14.6 ? sel(C.white, 0.95) : Math.abs((u * 0.7 + v) % 17 - 4) < 1.4 ? sel(C.blue, 0.98) : sel(C.blue, 0.84 + 0.06 * hash(Math.floor(u * 2), Math.floor(v * 2), 2)); };
    b([0.02, 0.05, -0.36], [15.34, 33.27, 0.36], front(front(shiny(flat(C.grey, 0.5, { grain: 0.04 }), 0.6), face), face, "back"));
    for (const s of [1, -1]) { const z = (a: number, c: number): [number, number] => (s > 0 ? [a, c] : [-c, -a]), [p, q] = z(0.36, 1.3), [r, t] = z(0.9, 1.5); for (const y of [12.6, 20.4]) b([12.9, y, p], [13.5, y + 0.6, q], metal); b([12.9, 11.8, r], [13.5, 21.8, t], metal); }
  }),
  // 창구 안쪽 책상: 손님은 -Z(유리 너머)에 선다
  prop("teller_desk", ({ b, two }) => {
    b([-15.6, 0, -4.6], [15.6, 15.4, -3.8], walnut); b([-16, 15.4, -5], [16, 16.2, 4.6], marble); two([14.6, 0, -4], [15.6, 15.4, 4], walnut); b([-1, 0, -4], [1, 15.4, 4], walnut);
    for (let i = 0; i < 3; i++) for (const x of [-14.4, 7.6]) { b([x, 2 + i * 4.3, 3.6], [x + 6.8, 5.9 + i * 4.3, 4.2], wood(C.walnut, 0.42, { g: 0.3 })); b([x + 2.4, 3.8 + i * 4.3, 4.2], [x + 4.4, 4.2 + i * 4.3, 4.6], metal); }
    monitor(b, -6, 16.2, -1.4, "front"); monitor(b, 9.6, 16.2, -1.4, "front"); b([-9.6, 16.2, 1], [-3, 16.6, 3.2], plastic); b([6, 16.2, 1], [12.6, 16.6, 3.2], plastic); b([-14.6, 16.2, -2], [-11.4, 18.6, 1.4], plastic); b([-14.2, 18.6, -1.4], [-11.8, 19.1, 0.6], bill); b([0.4, 16.2, -3.4], [3.4, 17.1, -0.6], metal); b([0.8, 16.3, 1.2], [3.6, 16.6, 3], flat(C.white, 0.9)); cash(b, 13, 15.6, 16.2, 0.4, 3.2, 2, 4);
  }, 5),
  // 손님 쪽의 안내대
  prop("info_desk", ({ b, two }) => {
    b([-20, 0, 1], [20, 1.4, 5], dk); b([-20.6, 1.4, 0.6], [20.6, 16, 5.4], front(marble, (u, v, w, h) => (v > 3 && v < 3.5 ? sel(C.brass, 0.7) : write("INFORMATION", u, v, mid("INFORMATION", w, 0.62), h - 7.6, 0.62) ? sel(C.navy, 0.3) : null))); b([-21, 16, -0.6], [21, 16.9, 6], shiny(flat(C.navy, 0.3), 0.5)); two([19.6, 0, -6], [20.6, 12, 1], walnut); b([-20, 11.4, -6], [20, 12.2, 1], walnut); two([7, 0, -5.4], [7.8, 11.4, 1], walnut);
    monitor(b, -8, 12.2, -1.2); monitor(b, 8, 12.2, -1.2); b([-11.4, 12.2, -4.2], [-4.8, 12.6, -2.2], plastic); b([4.6, 12.2, -4.2], [11.2, 12.6, -2.2], plastic); b([-1.6, 16.9, 1.6], [1.6, 17.4, 4], dk); for (let i = 0; i < 3; i++) b([13 + i * 2, 16.9, 1.8], [14.6 + i * 2, 19.6, 2.4], front(white, (u, v) => (v < 0.9 ? sel([C.blue, C.green, C.red][i], 0.6) : v % 0.5 < 0.18 && u > 0.2 ? sel(C.grey, 0.4) : null)), [-12, 0, 0]);
  }, 5),
  prop("atm", ({ b, two }) => {
    const s = shiny(flat(C.navy, 0.5, { grain: 0.03 }), 0.45); b([-6.4, 0, -5], [6.4, 27, 4], s); b([-6.8, 27, -5], [6.8, 31, 5], front(s, (u, v, w) => (write("CASH", u, v, mid("CASH", w, 0.62), 0.5, 0.62) ? LIT : null))); two([5.6, 11, 4], [6.6, 27, 5.4], s); b([-5.6, 9.6, 4], [5.6, 11.2, 7.6], metal, [10, 0, 0], [0, 10, 4]);
    b([-4, 17, 3.9], [4, 23.4, 4.3], front(plastic, (u, v, w, h) => (Math.min(u, v, w - u, h - v) < 0.3 ? null : v < 1.3 ? sel(C.blue, 0.8) : v > 2 && v < h - 0.9 && v % 1.3 < 0.8 && (u < 3 || u > w - 3) ? sel(C.blue, 0.95) : sel(C.blue, 0.35)))); b([-3.4, 14.6, 4], [3.4, 15.5, 4.5], metal); b([3.8, 14.2, 4], [5.2, 15.8, 4.6], flat(C.green, 0.8)); for (let i = 0; i < 12; i++) b([-2.6 + (i % 3) * 1.5, 11.5, 4.8 + Math.floor(i / 3) * 0.62], [-1.5 + (i % 3) * 1.5, 11.75, 5.3 + Math.floor(i / 3) * 0.62], white); b([-3, 6, 4], [3, 7.2, 4.4], dk); b([-5.8, 1, 4], [5.8, 5, 4.2], front(s, (_u, v) => (v % 0.9 < 0.3 ? sel(C.black, 0.3) : null)));
  }),
  // 줄 세우는 기둥과 띠 (2미터)
  prop("queue_post", ({ b, two }) => { two([14.9, 0.5, -0.5], [15.9, 15.4, 0.5], chrome); for (const d of [0, 45]) for (const s of [-1, 1]) b([s * 15.4 - 2, 0, -2], [s * 15.4 + 2, 0.6, 2], dk, [0, d, 0], [s * 15.4, 0, 0]); two([14.6, 14.2, -0.8], [16.2, 16, 0.8], dk); b([-15, 14.4, -0.1], [15, 15.5, 0.1], cloth(C.navy, 0.55)); }),
  // 회랑의 난간 (2미터)
  prop("rail_bank", ({ b }) => { for (const x of [-16, -0.4, 15.2]) b([x, 0, -0.4], [x + 0.8, 16, 0.4], metal); b([-16, 16, -0.9], [16, 17.2, 0.9], walnut); for (const y of [2.4, 5.4, 8.4, 11.4]) b([-16, y, -0.15], [16, y + 0.4, 0.15], metal); }, 4),
  // 높은 천장에 늘어뜨린 등
  prop("pendant_lamp", ({ b }) => { b([-0.2, 0, -0.2], [0.2, 14, 0.2], dk); for (const d of [0, 45]) { b([-7, -1.6, -7], [7, -0.2, 7], shiny(flat(C.brass, 0.5), 0.6), [0, d, 0], [0, 0, 0]); b([-6.4, -1.9, -6.4], [6.4, -1.6, 6.4], () => LIT, [0, d, 0], [0, 0, 0]); } }, 4),
  // 셋이 앉는 대기 의자
  prop("seats", ({ b, two }) => { const s = shiny(flat(C.blue, 0.4, { grain: 0.05 }), 0.3); b([-14, 4.6, -0.6], [14, 5.4, 0.6], metal); two([10, 0, -3.4], [10.8, 4.8, -2.6], metal); two([10, 0, 3], [10.8, 4.8, 3.8], metal); two([10, 0, -3.4], [10.8, 0.6, 3.8], metal); for (const x of [-9.6, 0, 9.6]) { b([x - 4.4, 5.4, -3.4], [x + 4.4, 6.3, 4.2], s); b([x - 4.4, 6.6, -4.6], [x + 4.4, 13.4, -3.8], s, [-9, 0, 0], [x, 6.6, -4]); } for (const x of [-14.6, -4.9, 4.7, 14.2]) b([x, 5.4, -3.2], [x + 0.6, 8.6, 2.6], metal); }, 5),
  // 큰 화분
  prop("planter", ({ b }) => { b([-11, 0, -3.6], [11, 7, 3.6], marble); b([-10.4, 6.6, -3], [10.4, 7.2, 3], flat(C.walnut, 0.2, { grain: 0.3 })); for (let i = 0; i < 11; i++) { const x = -9 + i * 1.8, h = 6 + hash(i, 5) * 7, r = hash(i, 9) * 60 - 30; for (const q of [-1, 1]) b([x - 0.7, 7, -0.15], [x + 0.7, 7 + h, 0.15], flat(C.leaf, 0.5 + hash(i, q) * 0.3, { grain: 0.18 }), [q * 9, r + q * 30, (hash(i, 2) - 0.5) * 24], [x, 7, 0]); } }, 5),
  // 사무실의 칸막이
  prop("partition", ({ b, two }) => { b([-15.4, 1, -0.5], [15.4, 22, 0.5], cloth(C.blue, 0.42, { fold: 0 })); b([-16, 22, -0.7], [16, 22.8, 0.7], metal); two([15.2, 0, -0.7], [16, 22, 0.7], metal); b([-15.4, 0.4, -0.6], [15.4, 1.4, 0.6], metal); b([-9, 13, 0.5], [-6, 17, 0.62], flat(C.white, 0.9)); b([-5, 14.4, 0.5], [-2.6, 17, 0.62], flat(C.yellow, 0.9)); }, 5),
  prop("server_rack", ({ b }) => { b([-5, 0, -7.6], [5, 33, 7], sheet(C.black, 0.5)); b([-4.5, 0.8, 7], [4.5, 32.2, 7.3], front(plastic, (u, v, w) => { const r = Math.floor(v / 1.5), q = v % 1.5; return q < 0.16 ? sel(C.black, 0.2) : u > w - 2.6 && q > 0.5 && q < 0.9 && hash(r, Math.floor(u * 2.2)) > 0.4 ? sel(hash(r, Math.floor(u * 2.2), 5) > 0.75 ? C.orange : C.green, 1) : u < 5.4 && q > 0.4 && q < 1.2 && u % 0.7 < 0.3 ? sel(C.black, 0.2) : sel(C.dark, 0.5); })); }),
  // 지폐를 세는 탁자
  prop("count_table", ({ b, four }) => { b([-15, 12, -7], [15, 13, 7], metal); four([13.6, 0, 5.6], [14.6, 12, 6.6], metal); b([-14, 3, -6], [14, 3.6, 6], metal); for (const x of [-9, 6]) { b([x - 2.6, 13, -3.6], [x + 2.6, 16.4, 1.4], plastic); b([x - 2, 16.2, -3], [x + 2, 17.6, -1], plastic); b([x - 1.8, 14.6, 1.4], [x + 1.8, 15.6, 1.55], front(dk, (u, v) => (v > 0.2 && v < 0.7 && u % 0.6 < 0.4 ? sel(C.red, 1) : null))); b([x - 1.5, 13.2, 1.4], [x + 1.5, 13.9, 3.4], bill); } cash(b, -4.6, 2.6, 13, -5.6, 4.4, 3, 1); cash(b, 10, 14.8, 13, -5.4, 2, 4, 8); b([-13, 3.6, -4], [-5, 8, 4], cloth(C.tan, 0.5, { fold: 0.14 })); b([-3, 3.6, -4], [5, 7.4, 4], cloth(C.tan, 0.42, { fold: 0.14 })); }, 5),
  prop("cash_cart", ({ b, four, two }) => { four([10, 2, 4.6], [10.8, 15, 5.4], metal); for (const y of [2.4, 8]) { b([-10.8, y, -5.4], [10.8, y + 0.6, 5.4], metal); pile(b, -10, 10, y + 0.6, -4.8, 4.8, 3.7, y); } two([10.6, 14.4, -5], [11.4, 15.2, 5], dk); for (const s of [-1, 1]) for (const z of [-4.6, 4.6]) b([s * 10 - 0.4, 0.05, z - 0.95], [s * 10 + 0.4, 2, z + 0.95], dk); }, 5),
  // 바닥에 던져 둔 돈 가방
  prop("loot_bags", ({ b }) => { const c = cloth(C.black, 0.55, { fold: 0.18, seam: true }), d = cloth(C.olive, 0.4, { fold: 0.18, seam: true }); b([-10, 0, -4], [1, 5.6, 3], c, [0, 8, 0], [-4, 0, 0]); b([-9.4, 5.6, -2.6], [0.4, 6.4, 1.6], c, [0, 8, 0], [-4, 0, 0]); cash(b, -8, -0.6, 5.8, -2, 1, 2, 3); b([2, 0, -2], [11.4, 5, 5], d, [0, -14, 0], [6, 0, 1]); b([3, 5, 0], [10.4, 5.8, 3], d, [0, -14, 0], [6, 0, 1]); b([0, 0, 4.4], [2.5, 0.5, 5.7], bill, [0, 25, 0], [1, 0, 5]); b([-5, 0, 4.2], [-2.5, 0.5, 5.5], bill, [0, -38, 0], [-4, 0, 5]); }, 5),
  // 대여 금고: 작은 문이 벽을 채운다. 몇 개는 뜯겨 열려 있다
  ...[["deposit_a", 1], ["deposit_b", 7]].map(([n, seed]) => prop(n as string, ({ b }) => {
    const s = shiny(flat(C.brass, 0.5, { grain: 0.05 }), 0.6); b([-16, 0, -4], [16, 35, 3.4], sheet(C.grey, 0.5)); b([-15.6, 1.4, 3.4], [15.6, 34.4, 3.8], front(s, (u, v) => { const i = Math.floor(u / 3.9), j = Math.floor(v / 2.75), x = u % 3.9, y = v % 2.75, open = hash(i, j, seed as number) > 0.86; if (Math.min(x, y, 3.9 - x, 2.75 - y) < 0.13) return sel(C.black, 0.2); if (open) return sel(C.black, 0.12 + 0.1 * (y / 2.75)); return Math.hypot(x - 3, y - 1.4) < 0.26 ? sel(C.black, 0.3) : Math.hypot(x - 2.2, y - 1.4) < 0.26 ? sel(C.black, 0.3) : x > 0.5 && x < 1.5 && y > 0.5 && y < 1 ? sel(C.cream, 0.8) : null; }));
    for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) if (hash(i, j, seed as number) > 0.86) { const x = -15.6 + i * 3.9, y = 34.4 - (j + 1) * 2.75; b([x + 0.1, y + 0.15, 3.8], [x + 0.3, y + 2.6, 7.2], s, [0, -24, 0], [x + 0.2, 0, 3.8]); }
  }, 6)),
  // 열어젖힌 금고문. 경첩이 -X 쪽에 있고 문짝은 그 앞으로 펼쳐져 있다
  prop("vault_door", ({ b, two }) => {
    const s = shiny(flat(C.steel, 0.55, { grain: 0.05 }), 0.85), d = shiny(flat(C.steel, 0.34, { grain: 0.05 }), 0.7); b([-17, 0.4, -3], [17, 36, 3], s); b([-15, 2.4, 3], [15, 34, 4.6], d); b([-13, 4.4, 4.6], [13, 32, 5.6], s);
    for (const g of [0, 45]) b([-5.4, 12.8, 5.6], [5.4, 23.6, 6.2], d, [0, 0, g], [0, 18.2, 6]); for (let i = 0; i < 4; i++) b([-7, 17.7, 7.2], [7, 18.7, 8], chrome, [0, 0, i * 45], [0, 18.2, 7.6]); b([-1.2, 17, 6], [1.2, 19.4, 8.4], chrome); b([-9, 26, 5.6], [-6, 29, 6.4], dk); b([6, 26, 5.6], [9, 29, 6.4], dk);
    for (let i = 0; i < 5; i++) b([17, 5 + i * 6, -1], [19, 7 + i * 6, 1], chrome); two([6, 36, -1], [8, 37.6, 1], chrome); for (const y of [4, 27]) b([-20, y, -2.4], [-16.6, y + 5, 2.4], d);
  }, 5),
  // 현금 수송차: 앞이 -Z
  prop("cash_truck", ({ b, two }) => {
    const c = shiny(flat(C.grey, 0.62, { grain: 0.03, edge: 0.1 }), 0.5), tr = shiny(flat(C.dark, 0.45), 0.25), g = pane(C.screen, 0.5), t = flat(C.black, 0.42), side = (f: "left" | "right"): Paint => front(c, (u, v, w) => (v > 12 && v < 14 ? sel(C.navy, 0.5) : write("VANTREY", u, v, mid("VANTREY", w, 1.5), 3, 1.5) ? sel(C.navy, 0.4) : null), f);
    b([-16, 6, -14], [16, 36, 42], (q) => (q.nx > 0.5 ? side("right")(q) : side("left")(q))); b([-15, 36, -12], [15, 37.2, 40], c); b([-15.4, 6, -30], [15.4, 33, -14], c); b([-14.6, 6, -42], [14.6, 20, -30], c); b([-13.4, 21, -31.6], [13.4, 31, -30], g); two([15.3, 21, -28], [15.7, 30, -18], g); for (const x of [-8, 0, 8]) b([x - 0.3, 21, -32], [x + 0.3, 31, -31.5], tr); b([-16.4, 5, -45], [16.4, 9.6, -41.6], tr); two([9, 12, -42.6], [14, 16, -41.8], shiny(flat(C.white, 0.92, { grain: 0 }), 0.95)); b([-7, 11, -42.5], [7, 17, -41.8], front(tr, (_u, v) => (v % 1 < 0.4 ? sel(C.steel, 0.6) : null), "back"));
    for (const z of [-32, 27]) for (const s of [-1, 1]) { const x0 = s > 0 ? 12.4 : -16.6, x1 = s > 0 ? 16.6 : -12.4; for (const d of [0, 45, 90, 135]) b([x0, 0.05, z - 2.45], [x1, 11.95, z + 2.45], t, [d, 0, 0], [0, 6, z]); for (const d of [0, 45]) b([s > 0 ? 16.5 : -16.9, 3.4, z - 2.6], [s > 0 ? 16.9 : -16.5, 8.6, z + 2.6], shiny(flat(C.steel, 0.5), 0.7), [d, 0, 0], [0, 6, z]); }
    two([0.2, 8, 42], [14.8, 34, 42.7], front(c, (u, v, w) => (v > 5 && v < 9 && u > 5 && u < w - 5 ? sel(C.screen, 0.6) : null))); two([1, 18, 42.6], [1.8, 24, 43.4], chrome); b([-16.4, 5, 41.8], [16.4, 8, 44.6], tr); two([13, 9, 42.5], [15, 13, 43], shiny(flat(C.red, 0.7), 0.8));
  }, 5),
  // 사무실의 칠판: 달마다의 막대와 오르내린 선
  prop("chartboard", ({ b }) => {
    b([-14, -8, 0], [14, 8, 0.5], front(metal, (u, v, w, h) => {
      if (Math.min(u, v, w - u, h - v) < 0.5) return null; if (write("SCHEDULE", u, v, 2, 1.4, 0.24)) return sel(C.navy, 0.4);
      if ((v > 12.9 && v < 13.15 && u > 2 && u < 14) || (u > 2 && u < 2.25 && v > 5 && v < 13)) return sel(C.black, 0.4); const i = Math.floor((u - 3) / 1.5), x = (u - 3) % 1.5; if (i >= 0 && i < 7 && x < 0.9 && v < 12.9 && v > 11.4 - hash(i, 3) * 5) return sel(i % 3 === 1 ? C.green : C.blue, 0.6);
      if (u > 16 && u < 26 && v > 5 && v < 13.2) { const c = (u - 16) % 2, r = (v - 5) % 1.64; if (c < 0.14 || r < 0.14) return sel(C.black, 0.45); if (hash(Math.floor((u - 16) / 2), Math.floor((v - 5) / 1.64) + 20) > 0.62 && Math.hypot(c - 1.07, r - 0.9) < 0.42) return sel(C.red, 0.6); }
      const c = sel(C.white, 0.95); return [c[0], c[1], c[2], 226];
    })); b([-10, -8.4, 0.4], [10, -8, 1.8], metal); for (const [i, r] of [C.red, C.blue, C.black].entries()) b([-6 + i * 2, -8, 0.8], [-4.4 + i * 2, -7.7, 1.1], flat(r, 0.6)); b([2, -8, 0.7], [4, -7.4, 1.6], flat(C.grey, 0.4));
  }, 6),
  // 정면의 간판
  prop("sign_bank", ({ b }) => { const s = "VANTREY FINANCIAL CENTER", k = 1.5; [...s].forEach((ch, i) => { if (ch === " ") return; for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (write(ch, c + 0.5, r + 0.5, 0, 0, 1)) { const x = (-(s.length * 4 - 1) / 2 + i * 4 + c) * k; b([x, (4 - r) * k, 0], [x + k, (5 - r) * k, 1.2], shiny(flat(C.brass, 0.7, { grain: 0.03 }), 0.7)); } }); }, 3),
  plate("sign_vault", "VAULT", C.dark), plate("sign_teller", "TELLERS", C.navy), plate("sign_loans", "LOANS", C.navy), plate("sign_atm", "CASH", C.navy), plate("sign_staff", "STAFF ONLY", C.red, 0.7),
];
