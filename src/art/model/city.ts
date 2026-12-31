// 문, 바깥의 것, 경찰 본부의 가구와 장비대.
import { hash, type Paint } from "./kit";
import { C, cloth, flat, front, prop, sel, sheet, wood } from "./stuff";
import type { ModelDef, RGBA } from "./types";

const dk = flat(C.black, 0.4), handle = flat(C.steel, 0.7);
/** 문짝. 경첩이 x 0이고 +X로 뻗는다. 앞뒤가 같다. */
const door = (name: string, r: typeof C.oak, o: { steel?: boolean; glass?: boolean } = {}) => prop(name, ({ b }) => {
  const base = o.steel ? sheet(r, 0.5) : wood(r, 0.55);
  const face = (u: number, v: number, w: number, h: number): RGBA | null => {
    if (o.glass && u > 3 && u < w - 3 && v > 3 && v < 14) return v % 5.5 < 0.4 || Math.abs(u - w / 2) < 0.25 ? sel(r, 0.35) : sel(C.screen, 0.8);
    if (o.steel) return v > h - 4 && v < h - 0.6 && u > 0.8 && u < w - 0.8 ? sel(C.steel, 0.5) : null;
    for (const [y0, y1] of [[2.4, 15], [18, h - 2.6]]) for (const [x0, x1] of [[2, w / 2 - 0.8], [w / 2 + 0.8, w - 2]]) {
      const e = Math.min(u - x0, x1 - u, v - y0, y1 - v);
      if (e > 0 && e < 0.36) return sel(r, 0.08); if (e >= 0.36 && e < 0.8) return sel(r, 0.85);
    }
    return null;
  };
  b([0.2, 0.2, -0.36], [15.1, 33.1, 0.36], front(front(base, face), face, "back"), undefined);
  for (const s of [1, -1]) { b([12.6, 15.4, Math.min(s * 0.36, s * 0.7)], [14, 18.4, Math.max(s * 0.36, s * 0.7)], handle); b([11, 16.6, Math.min(s * 0.7, s * 1.5)], [13.6, 17.3, Math.max(s * 0.7, s * 1.5)], handle); }
});
const text = (rows: string[], u: number, v: number, x: number, y: number, k: number) => rows[Math.floor((v - y) / k)]?.[Math.floor((u - x) / k)] === "#";
/** POLICE, 5x3 글자 */
export const POLICE = ["###.###.#...###.###.###", "#.#.#.#.#....#..#...#..", "###.#.#.#....#..#...##.", "#...#.#.#....#..#...#..", "#...###.###.###.###.###"];
const vehicle: Paint = (t) => { const s = sheet(C.navy, 0.5); return t.y > 13 && t.y < 15.4 ? sel(C.white, 0.7) : s(t); };

export const city: ModelDef[] = [
  door("door_wood", C.oak), door("door_white", C.white), door("door_front", C.red, { glass: false }), door("door_back", C.white, { glass: true }), door("door_steel", C.grey, { steel: true }),
  prop("garage_door", ({ b }) => { for (let i = 0; i < 5; i++) b([-24, i * 7, -0.6], [24, i * 7 + 6.8, 0.6], sheet(C.white, 0.55, { seam: 3.4 })); b([-3, 3, 0.6], [3, 4, 1.4], handle); }, 2),
  prop("hedge", ({ b }) => { const l = (v: number) => flat(C.leaf, v, { grain: 0.55 }); b([-16, 0, -5], [16, 15, 5], l(0.35)); b([-15, 12, -4], [-3, 18, 4.4], l(0.5)); b([-4, 13, -4.4], [8, 17, 4], l(0.45)); b([7, 11, -3.6], [15, 18.6, 4.2], l(0.55)); }, 2),
  prop("tree", ({ b }) => { const w = wood(C.walnut, 0.55), l = (v: number) => flat(C.leaf, v, { grain: 0.5 }); b([-3, 0, -3], [3, 44, 3], w); b([-4, 0, -4], [4, 5, 4], w); b([-22, 40, -18], [14, 60, 20], l(0.35)); b([-12, 50, -22], [24, 70, 12], l(0.45)); b([-18, 62, -12], [10, 82, 18], l(0.55)); b([-26, 48, -6], [-10, 62, 10], l(0.4)); b([10, 44, 4], [26, 58, 20], l(0.4)); }, 1),
  prop("fence", ({ b }) => { const w = wood(C.tan, 0.45); for (let i = 0; i < 8; i++) b([-16 + i * 4 + 0.15, 0, -0.5], [-12 + i * 4 - 0.15, 27 + hash(i, 2) * 0.8, 0.3], w); b([-16, 5, 0.3], [16, 7, 1.1], w); b([-16, 21, 0.3], [16, 23, 1.1], w); }, 2),
  prop("street_lamp", ({ b }) => { b([-2, 0, -2], [2, 4, 2], flat(C.dark, 0.5)); b([-1, 4, -1], [1, 80, 1], flat(C.dark, 0.6)); b([-1, 78, 1], [1, 80, 22], flat(C.dark, 0.6)); b([-2.4, 76.8, 14], [2.4, 78, 23], flat(C.yellow, 1, { grain: 0 })); }, 2),
  prop("mailbox", ({ b }) => { b([-0.8, 0, -0.8], [0.8, 16, 0.8], wood(C.walnut)); b([-3, 16, -5], [3, 21, 5], sheet(C.navy, 0.6)); b([3, 17, 1], [3.4, 21.6, 2], flat(C.red)); }),
  prop("van", ({ b, two }) => {
    const g = flat(C.screen, 0.7, { grain: 0.04 }), t = flat(C.black, 0.4);
    b([-16, 5, -26], [16, 40, 44], front(front(vehicle, (u, v, w) => (text(POLICE, u, v, w / 2 - 17, 10, 1.5) ? sel(C.white, 1) : null), "right"), (u, v, w) => (text(POLICE, u, v, w / 2 - 17, 10, 1.5) ? sel(C.white, 1) : null), "left"));
    b([-15.6, 5, -44], [15.6, 20, -26], vehicle); b([-14.6, 20, -38], [14.6, 36, -26], (q) => (q.y > 34.6 || Math.abs(q.x) > 13.4 && Math.abs(q.nz) > 0.5 || (Math.abs(q.nx) > 0.5 && q.z > -27.4) ? vehicle(q) : g(q)));
    for (const z of [-32, 28]) { two([12.8, 0, z - 6], [16.6, 12, z + 6], t); two([16.6, 3.4, z - 2.6], [16.9, 8.6, z + 2.6], flat(C.steel, 0.4)); }
    two([10, 12, -44.6], [14.6, 16, -44], flat(C.white, 0.9)); b([-7, 10, -44.5], [7, 16, -44], flat(C.dark, 0.3)); b([-16, 5, -45.6], [16, 8, -44], flat(C.dark, 0.5)); b([-16, 5, 44], [16, 8, 45.6], flat(C.dark, 0.5));
    two([0.2, 9, 44], [15.4, 39, 44.5], front(sheet(C.navy, 0.55), (u, v, w) => (v > 4 && v < 11 && u > 3 && u < w - 3 ? sel(C.screen, 0.7) : null))); two([13, 10, 44.5], [15, 13, 45], flat(C.red, 0.8)); two([1, 22, 44.5], [1.8, 28, 45.2], handle);
    b([1, 40, -16], [13, 43, -11], flat(C.blue, 0.8)); b([-13, 40, -16], [-1, 43, -11], flat(C.red, 0.8)); b([-1, 40, -16], [1, 42.6, -11], dk);
  }, 1.5),
  prop("locker", ({ b, two }) => { b([-9, 0, -4], [9, 32, 3.6], sheet(C.navy, 0.5)); for (const x of [-9, -3, 3]) { b([x + 0.2, 0.8, 3.6], [x + 5.8, 31.6, 4.1], front(sheet(C.navy, 0.65), (u, v, w) => (v > 3 && v < 7 && v % 1.2 < 0.4 && u > 1.2 && u < w - 1.2 ? sel(C.navy, 0) : null))); b([x + 4.6, 15, 4.1], [x + 5.1, 18, 4.6], handle); } two([0, 0, 0], [0.1, 0.1, 0.1], dk); }),
  prop("gun_rack", ({ b, two }) => {
    b([-17, 0, -4], [17, 5.4, 4], front(sheet(C.dark, 0.5), (u, v, w) => { const q = u % (w / 4); return q < 0.3 || q > w / 4 - 0.3 || v < 0.5 || v > 4.6 ? sel(C.dark, 0.15) : Math.abs(q - w / 8) < 1.1 && v > 1.6 && v < 2.1 ? sel(C.steel, 0.6) : null; })); b([-17, 5.4, -4], [17, 5.8, 4], flat(C.black, 0.45)); b([-17, 5.8, -4], [17, 34, -3.3], front(sheet(C.grey, 0.62), (u, v) => ((Math.floor(u / 1.4) + Math.floor(v / 1.4)) % 2 === 0 && u % 1.4 > 0.4 && u % 1.4 < 1 && v % 1.4 > 0.4 && v % 1.4 < 1 ? sel(C.grey, 0.1) : null))); two([16.3, 5.8, -3.3], [17, 34, 3.4], sheet(C.dark, 0.55)); b([-16.3, 33.2, -3.3], [16.3, 34, 3.4], sheet(C.dark, 0.6));
    b([-16.3, 15.6, -3.3], [16.3, 16.6, -2.3], sheet(C.grey, 0.4)); for (let i = 0; i < 7; i++) { const x = -15.4 + i * 5.13; b([x - 0.3, 15.4, -2.3], [x + 0.3, 16.8, 0.6], flat(C.black, 0.5)); b([x - 0.3, 5.8, -3.3], [x + 0.3, 7.4, 3.2], flat(C.black, 0.5)); }
    b([-16.3, 32.6, 1.6], [16.3, 33.2, 2.8], flat([[255, 246, 220, 255], [255, 250, 235, 255]], 0.5, { grain: 0 }));
  }),
  prop("ammo_crate", ({ b, two }) => { b([-7, 0, -4], [7, 6, 4], sheet(C.olive, 0.5)); b([-7.3, 6, -4.3], [7.3, 7.4, 4.3], sheet(C.olive, 0.65)); two([7, 3, -1.4], [7.6, 4, 1.4], dk); b([-3, 2, 4], [3, 4, 4.1], flat(C.yellow, 0.6)); }),
  prop("big_table", ({ b, four }) => { b([-22, 11.6, -10], [22, 13, 10], sheet(C.grey, 0.55)); four([18, 0, 7], [20, 11.6, 9], flat(C.dark, 0.5)); b([-20, 9.6, -8.6], [20, 11.6, 8.6], flat(C.dark, 0.4)); b([-15, 13, -7], [9, 13.15, 7], front(flat(C.white, 0.8), (u, v, w, h) => { const e = Math.min(u, v, w - u, h - v); if (e < 0.5) return null; const wall = (Math.abs(u - 8) < 0.35 && v > 2) || (Math.abs(v - 7) < 0.35 && u < 16) || (Math.abs(u - 16) < 0.35) || e < 1.1; return wall ? sel(C.navy, 0.6) : sel(C.white, 0.9); }, "top")); b([12, 13, -4], [17, 13.8, 2], flat(C.dark, 0.5)); b([13, 13, 4], [14.8, 15, 5.8], flat(C.white, 0.8)); }, 2),
  prop("brief_screen", ({ b }) => { b([-26, -13, -1], [26, 13, 0.4], front(flat(C.black, 0.4), (u, v, w, h) => { const e = Math.min(u, v, w - u, h - v); if (e < 0.8) return null; if (v < 4) return text(POLICE, u, v, 2, 1.4, 0.4) ? sel(C.white, 1) : sel(C.blue, 0.15); const X = u - 5, Y = v - 6; if (X > 0 && X < 24 && Y > 0 && Y < 17) { const line = Math.min(X, 24 - X, Y, 17 - Y) < 0.4 || Math.abs(X - 9) < 0.25 || Math.abs(X - 13) < 0.25 || (Math.abs(Y - 9) < 0.25 && (X < 9 || X > 13)); return line ? sel(C.blue, 1) : sel(C.blue, 0.12); } if (u > 32 && u < 47 && v > 6 && v < 22) return v % 2.4 < 0.8 && u < 34 + hash(Math.floor(v / 2.4), 1) * 13 ? sel(C.white, 0.6) : sel(C.screen, 0.4); return sel(C.screen, 0.4); })); }, 2),
  prop("bench", ({ b, two }) => { b([-14, 6, -2.8], [14, 7.2, 2.8], wood(C.oak, 0.5, { plank: 1.9 })); two([10, 0, -2.2], [11, 6, 2.2], flat(C.dark, 0.5)); }),
  prop("range_booth", ({ b, two }) => { two([13, 0, -7], [14, 30, 7], sheet(C.grey, 0.5)); b([-13, 13, -7], [13, 14.4, -1], wood(C.oak, 0.4)); b([-13, 0, -7], [13, 13, -6.2], sheet(C.dark, 0.5)); }),
  prop("target", ({ b }) => { b([-0.6, 0, -0.6], [0.6, 12, 0.6], flat(C.dark)); b([-3, 0, -3], [3, 0.8, 3], flat(C.dark)); const f = (u: number, v: number, w: number): RGBA | null => { const d = Math.hypot(u - w / 2, (v - 11) * 0.8); return Math.hypot(u - w / 2, v - 3) < 1.6 ? sel(C.red, 0.6) : d < 1 ? sel(C.red, 0.7) : d < 2.2 ? sel(C.white, 0.9) : d < 3.2 ? sel(C.black, 0.4) : null; }; b([-4, 12, -0.4], [4, 25, 0.4], front(flat(C.tan, 0.7), (u, v, w) => f(u, v + 5.6, w))); b([-2, 25, -0.4], [2, 29.4, 0.4], front(flat(C.tan, 0.7), (u, v, w) => (Math.hypot(u - w / 2, v - 2.2) < 1.2 ? sel(C.red, 0.7) : null))); }),
  prop("board", ({ b }) => { b([-14, -8, -0.8], [14, 8, 0], front(wood(C.oak, 0.4), (u, v, w, h) => { if (Math.min(u, v, w - u, h - v) < 0.8) return null; const i = Math.floor(u / 5.4), j = Math.floor(v / 5), fu = (u % 5.4), fv = v % 5; if (hash(i, j, 5) > 0.3 && fu > 0.8 && fu < 4.6 && fv > 0.9 && fv < 4.4) return fv > 1.6 && fv % 0.8 < 0.3 && fu > 1.3 && fu < 4 ? sel(C.grey, 0.4) : sel([C.white, C.yellow, C.cream][Math.floor(hash(i, j) * 3)], 0.8); return sel(C.rust, 0.5 + (hash(Math.floor(u * 2), Math.floor(v * 2)) - 0.5) * 0.4); })); }, 3),
  prop("desk_pc", ({ b, two }) => { b([-12, 11, -6], [12, 12, 6], sheet(C.cream, 0.5)); two([10.6, 0, -5.4], [11.6, 11, 5.4], flat(C.grey, 0.4)); b([-10.6, 4, -5.4], [10.6, 11, -4.8], flat(C.grey, 0.5)); b([5.4, 2, -4.4], [10.4, 11, 5], front(sheet(C.grey, 0.55), (_u, v) => (v % 3 < 0.34 ? sel(C.grey, 0.1) : null))); b([-1.2, 12, -4], [1.2, 14, -3], dk); b([-6, 13.6, -3.4], [6, 21, -2.6], front(dk, (u, v, w, h) => (Math.min(u, v, w - u, h - v) > 0.5 ? (v % 1.6 < 0.5 && u < 2 + hash(Math.floor(v / 1.6), 4) * 8 ? sel(C.blue, 0.9) : sel(C.screen, 0.6)) : null))); b([-4, 12, 0], [4, 12.5, 2.6], flat(C.dark, 0.6)); b([-10.4, 12, -2], [-7, 12.8, 2], flat(C.white, 0.8)); }),
  prop("coffee_corner", ({ b, two }) => { b([-10, 0, -4], [10, 13, 4], front(sheet(C.grey, 0.6), (u, v, w) => (Math.abs(u - w / 2) < 0.2 || v < 0.34 ? sel(C.grey, 0.1) : null))); b([-10.3, 13, -4], [10.3, 14, 4.6], flat(C.white, 0.7)); b([-7, 14, -3], [-2, 20, 2], flat(C.black, 0.5)); b([-5.6, 14.6, 2], [-3.4, 17, 2.8], flat(C.steel, 0.6)); two([4, 14, -1], [5.4, 15.6, 0.4], flat(C.white, 0.9)); }),
  prop("cone", ({ b }) => { b([-2.8, 0, -2.8], [2.8, 0.8, 2.8], flat(C.orange, 0.4)); b([-1.8, 0.8, -1.8], [1.8, 4, 1.8], flat(C.orange, 0.5)); b([-1.3, 4, -1.3], [1.3, 7, 1.3], flat(C.white, 0.9)); b([-0.8, 7, -0.8], [0.8, 10, 0.8], flat(C.orange, 0.6)); }),
  prop("lamp_wall", ({ b }) => { b([-1.4, -2, -1], [1.4, 2.4, 0], flat(C.dark, 0.6)); b([-1.8, -1.6, 0], [1.8, 1.6, 2.2], flat(C.yellow, 1, { grain: 0 })); }),
  prop("pallet", ({ b }) => { for (const z of [-7, -2.4, 2.2]) b([-10, 1.6, z], [10, 2.4, z + 4], wood(C.pine, 0.4)); for (const x of [-9.6, -1, 7.6]) b([x, 0, -7], [x + 2, 1.6, 6.2], wood(C.pine, 0.3)); }),
  prop("sofa_dark", ({ b, two }) => { const f = cloth(C.dark, 0.7); b([-15, 1, -6], [15, 7, 6.6], f); b([-15, 7, -6.6], [15, 14, -2.6], f); two([15, 1, -6.6], [17.4, 10, 6.8], f); two([0.15, 7, -2.6], [14.8, 8.4, 6.8], cloth(C.dark, 0.9)); }),
];
