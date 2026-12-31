// 집 안의 가구와 살림. 앞면은 +Z, 바닥은 y 0. 16단위가 1미터.
import { hash, hex, type Paint } from "./kit";
import { C, cloth, flat, front, prop, sel, sheet, wood } from "./stuff";
import type { ModelDef, RGBA } from "./types";

const handle = flat(C.steel, 0.7), dk = flat(C.black, 0.4);
const drawers = (n: number, base: Paint, line: RGBA): Paint => front(base, (u, v, w, h) => {
  const s = h / n, q = v % s;
  if (q < 0.34 || u < 0.34 || u > w - 0.34 || v > h - 0.34) return line;
  return null;
});
const books: Paint = (t) => {
  const i = Math.floor((t.x + 40) / 0.9), r = [C.red, C.navy, C.green, C.tan, C.teal, C.rust, C.grey, C.purple][Math.floor(hash(i, Math.floor(t.y / 6), 2) * 8)];
  const f = (t.x + 40) / 0.9 - i;
  return sel(r, 0.45 + (f < 0.3 ? -0.3 : f > 0.7 ? 0.15 : 0) + (Math.abs(((t.y % 6) + 6) % 6 - 3.6) < 0.3 ? 0.4 : 0));
};
const glassy = (u: number, v: number, w: number): RGBA => sel(C.screen, 0.35 + ((u + v * 0.6) % w > w * 0.6 && (u + v * 0.6) % w < w * 0.72 ? 0.35 : 0) + (1 - v / 20) * 0.1);

export const house: ModelDef[] = [
  prop("sofa", ({ b, two }) => {
    const f = cloth(C.teal, 0.5), d = cloth(C.teal, 0.36);
    b([-16, 1.5, -6], [16, 6, 7], d); b([-16, 6, -7], [16, 14, -2.6], f);
    two([15, 1.5, -7], [18.4, 10, 7.6], f);
    two([0.15, 6, -2.4], [14.8, 9, 7.4], f); two([0.3, 9, -2.8], [14.7, 14.8, 0.2], cloth(C.teal, 0.6));
    two([15.4, 0, 4.6], [17, 1.5, 6.6], wood(C.walnut)); two([15.4, 0, -6.4], [17, 1.5, -4.6], wood(C.walnut));
    b([9.6, 9.2, -0.4], [14, 13.4, 1.8], cloth(C.yellow, 0.5, { fold: 0.1 }), [-14, 0, 0]);
  }),
  prop("armchair", ({ b, two }) => {
    const f = cloth(C.rust, 0.5);
    b([-5, 1.5, -5.6], [5, 6, 6.4], cloth(C.rust, 0.35)); b([-7.6, 1.5, -7], [7.6, 15, -3], f); two([5.2, 1.5, -3], [7.8, 9.6, 6.6], f);
    b([-5, 6, -2.8], [5, 8.6, 6.8], cloth(C.rust, 0.62)); two([5.4, 0, 4], [7, 1.5, 5.8], wood(C.walnut)); two([5.4, 0, -6], [7, 1.5, -4.4], wood(C.walnut));
  }),
  prop("coffee_table", ({ b, four }) => {
    b([-9.5, 5.6, -5], [9.5, 6.8, 5], wood(C.walnut, 0.6)); four([7.8, 0, 3.4], [9, 5.6, 4.6], wood(C.walnut, 0.4)); b([-8.4, 2, -4], [8.4, 2.7, 4], wood(C.walnut, 0.45));
    b([-6, 6.8, -2.6], [-1.6, 7.3, 0.6], flat(C.red)); b([-5.6, 7.3, -2.2], [-1.8, 7.7, 0.4], flat(C.cream, 0.7)); b([3.2, 6.8, -1], [4.8, 8.4, 0.6], flat(C.white, 0.7)); b([1, 6.8, 2], [4.6, 7.2, 3], dk);
  }),
  prop("tv", ({ b, two }) => {
    b([-14, 0.8, -3.4], [14, 7, 3.4], drawers(1, wood(C.walnut, 0.5), sel(C.walnut, 0))); two([11, 0, -2.6], [13, 0.8, 2.6], dk);
    b([-0.18, 1.4, 3.4], [0.18, 6.4, 3.55], flat(C.walnut, 0)); two([1.2, 3.4, 3.4], [1.8, 4.6, 3.8], handle);
    b([-3, 7, -1.4], [3, 7.5, 1.4], dk); b([-0.8, 7.5, -0.9], [0.8, 9, -0.1], dk);
    b([-11, 8.6, -0.9], [11, 21, 0.4], front(flat(C.black, 0.4), (u, v, w, h) => (u < 0.5 || v < 0.5 || u > w - 0.5 || v > h - 0.8 ? null : glassy(u, v, 22))));
    b([6.6, 7, 0.6], [10.6, 8, 2.8], flat(C.dark, 0.4));
  }),
  prop("bookshelf", ({ b, two }) => {
    const w = wood(C.walnut, 0.5); two([7.2, 0, -2.6], [8, 32, 2.6], w); b([-7.2, 0, -2.6], [7.2, 32, -2], wood(C.walnut, 0.3));
    for (let i = 0; i < 6; i++) b([-7.2, i === 0 ? 0 : i * 6.24, -2], [7.2, i === 0 ? 1 : i * 6.24 + 0.8, 2.5], w);
    for (let i = 0; i < 5; i++) { const y = i ? i * 6.24 + 0.8 : 1, l = [13.4, 9, 12, 6.4, 10][i]; b([-7, y, -1.8], [-7 + l, y + 4.3, 1.7], books); if (l < 11) b([l - 4, y, -1.2], [l - 1.4, y + 3, 1.2], flat([C.brass, C.blue, C.white][i % 3])); }
  }),
  prop("dining_table", ({ b, four }) => { b([-14, 11, -7.4], [14, 12.2, 7.4], wood(C.oak, 0.6, { plank: 3.7 })); b([-12.6, 9.4, -6.2], [12.6, 11, 6.2], wood(C.oak, 0.35)); four([11.8, 0, 5.4], [13.4, 11, 7], wood(C.oak, 0.45)); b([-2, 12.2, -2], [2, 13, 2], flat(C.white, 0.7)); b([-1.2, 13, -1], [0.2, 14.2, 0.4], flat(C.red)); b([0, 13, 0], [1.2, 14.2, 1.2], flat(C.yellow)); b([-0.6, 13, -1.6], [0.8, 14, -1.1], flat(C.green, 0.7)); }),
  prop("chair", ({ b, two }) => { const w = wood(C.oak, 0.5); two([2.4, 0, 2.2], [3.4, 6.6, 3.2], w); two([2.4, 0, -3.4], [3.4, 15, -2.4], w); b([-3.5, 6.6, -3.5], [3.5, 7.6, 3.5], cloth(C.cream, 0.4)); b([-2.4, 12, -3.2], [2.4, 14.6, -2.6], w); b([-2.4, 9, -3.2], [2.4, 10.4, -2.6], w); }),
  prop("counter", ({ b, two }) => { b([-8, 1.4, -4.8], [8, 13.6, 4.4], drawers(1, sheet(C.white, 0.55), sel(C.grey, 0.3))); b([-8, 0, -4.8], [8, 1.4, 3.4], dk); b([-8, 13.6, -4.8], [8, 14.6, 5], flat(C.dark, 0.6, { grain: 0.4 })); b([-0.17, 1.7, 4.4], [0.17, 13.3, 4.5], flat(C.grey, 0.2)); two([0.9, 9, 4.4], [1.4, 12, 4.9], handle); }),
  prop("counter_sink", ({ b, two }) => {
    b([-8, 1.4, -4.8], [8, 11, 4.4], drawers(1, sheet(C.white, 0.55), sel(C.grey, 0.3))); b([-8, 0, -4.8], [8, 1.4, 3.4], dk); b([-0.17, 1.7, 4.4], [0.17, 10.7, 4.5], flat(C.grey, 0.2)); two([0.9, 7, 4.4], [1.4, 10, 4.9], handle);
    const top = flat(C.dark, 0.6, { grain: 0.4 }), s = sheet(C.steel, 0.5);
    b([-8, 11, 3.2], [8, 14.6, 5], front(top, (_u, v) => (v > 1 ? sel(C.white, 0.5) : null))); b([-8, 11, -4.8], [8, 14.6, -3.4], top); two([5, 11, -3.4], [8, 14.6, 3.2], top); b([-5, 11, -3.4], [5, 11.6, 3.2], s);
    b([-0.4, 14.6, -4.4], [0.4, 18, -3.6], s); b([-0.4, 17.4, -3.6], [0.4, 18, -0.6], s); b([-0.3, 16.6, -1.2], [0.3, 17.4, -0.6], s);
  }),
  prop("stove", ({ b, two, four }) => {
    b([-6, 0, -4.8], [6, 14.2, 4.6], front(sheet(C.steel, 0.45), (u, v, w) => (v > 4 && v < 11 && u > 1.2 && u < w - 1.2 ? glassy(u, v, 9) : v > 11.8 && v < 12.2 ? sel(C.dark, 0.2) : null)));
    b([-6, 14.2, -4.8], [6, 14.7, 4.6], flat(C.black, 0.5)); four([1.2, 14.7, 0.9], [4.6, 15.1, 3.8], flat(C.dark, 0.7)); b([-4.8, 10.8, 4.6], [4.8, 11.3, 5.3], handle);
    for (const x of [-4.4, -2, 0.8, 3.2]) b([x, 12.6, 4.6], [x + 1.2, 13.7, 5.1], dk); two([4, 0, 4.6], [5, 0.6, 4.7], dk); b([-6, 14.7, -4.8], [6, 17, -4.1], sheet(C.steel, 0.5));
  }),
  prop("fridge", ({ b }) => { const s = sheet(C.steel, 0.6); b([-6.4, 0.6, -5], [6.4, 29, 4], s); b([-6.2, 0, -4.6], [6.2, 0.6, 3.6], dk); b([-6.4, 1, 4], [6.4, 18.6, 5], s); b([-6.4, 19, 4], [6.4, 29, 5], s); b([4.4, 9, 5], [5, 17.6, 5.8], handle); b([4.4, 20, 5], [5, 27, 5.8], handle); b([-4, 23.4, 5], [-2, 25.8, 5.1], flat(C.yellow)); b([-1.2, 22.4, 5], [1.4, 25, 5.1], flat(C.white, 0.9)); }),
  prop("upper_cabinet", ({ b, two }) => { b([-8, 0, -2.8], [8, 11, 2.6], drawers(1, sheet(C.white, 0.6), sel(C.grey, 0.3))); b([-0.17, 0.4, 2.6], [0.17, 10.6, 2.7], flat(C.grey, 0.2)); two([0.9, 0.8, 2.6], [1.4, 3.6, 3.1], handle); }),
  prop("hood", ({ b }) => { b([-6, 0, -2.8], [6, 2, 4.4], sheet(C.steel, 0.6)); b([-3, 2, -2.8], [3, 12, 1.4], sheet(C.steel, 0.5)); b([-4.6, -0.2, -1.6], [4.6, 0, 3.2], flat(C.dark, 0.4)); }),
  prop("bed_double", ({ b, two }) => {
    const w = wood(C.walnut, 0.5); b([-13.4, 0, -16.6], [13.4, 18, -15.4], w); b([-13.2, 1.6, -15.4], [13.2, 5, 16.4], w); two([11.4, 0, 14], [13, 1.6, 16], w);
    b([-12.6, 5, -15.4], [12.6, 8.6, 15.8], cloth(C.white, 0.6)); b([-13.1, 4.4, -6.6], [13.1, 9.4, 16.2], cloth(C.navy, 0.62, { fold: 0.14 })); b([-13.1, 9.2, -8.4], [13.1, 9.9, -5.4], cloth(C.white, 0.8));
    two([1.4, 8.6, -14.8], [11.4, 11, -9.2], cloth(C.white, 0.75, { fold: 0.1 }));
  }),
  prop("bed_single", ({ b }) => { const w = wood(C.pine, 0.5); b([-8, 0, -16.4], [8, 14, -15.4], w); b([-7.8, 0, 15.2], [7.8, 9, 16.2], w); b([-7.8, 1.6, -15.4], [7.8, 5, 15.2], w); b([-7.4, 5, -15.4], [7.4, 8, 15], cloth(C.white, 0.6)); b([-7.7, 4.6, -7], [7.7, 8.8, 15.1], cloth(C.blue, 0.55, { stripe: [2.4, C.cream] })); b([-5, 8, -14.6], [5, 10.2, -9.4], cloth(C.white, 0.75)); }),
  prop("nightstand", ({ b, two }) => { b([-3.8, 1.4, -3.4], [3.8, 8.4, 3.2], drawers(2, wood(C.walnut, 0.5), sel(C.walnut, 0))); two([2.6, 0, 2], [3.6, 1.4, 3], dk); two([2.6, 0, -3], [3.6, 1.4, -2], dk); b([-4, 8.4, -3.6], [4, 9, 3.6], wood(C.walnut, 0.65)); b([-0.8, 6.2, 3.2], [0.8, 6.7, 3.7], handle); b([-0.8, 2.8, 3.2], [0.8, 3.3, 3.7], handle); b([-1.2, 9, -1.8], [1.2, 9.6, 0.6], flat(C.brass)); b([-0.3, 9.6, -0.9], [0.3, 12, -0.3], flat(C.brass)); b([-2, 12, -2.6], [2, 15.4, 1.4], cloth(C.cream, 0.85)); }),
  prop("wardrobe", ({ b, two }) => { b([-10, 0.8, -4.6], [10, 33, 4.2], wood(C.oak, 0.45)); b([-10, 0, -4.4], [10, 0.8, 3.6], dk); b([-10.4, 33, -4.8], [10.4, 34, 5], wood(C.oak, 0.6)); two([0.1, 1.2, 4.2], [9.7, 32.6, 4.8], front(wood(C.oak, 0.55), (u, v, w, h) => { const e = Math.min(u, v, w - u, h - v); return e > 1.4 && e < 1.8 ? sel(C.oak, 0.05) : null; })); two([0.7, 15, 4.8], [1.2, 18.4, 5.3], flat(C.brass)); }),
  prop("dresser", ({ b, two }) => { b([-10, 1, -3.8], [10, 13, 3.6], drawers(3, wood(C.oak, 0.5), sel(C.oak, 0))); two([8.4, 0, -3.4], [9.6, 1, 3.2], dk); b([-10.4, 13, -4], [10.4, 13.8, 4.2], wood(C.oak, 0.65)); for (const y of [2.6, 6.6, 10.6]) two([4, y, 3.6], [6, y + 0.5, 4.1], flat(C.brass)); b([-8, 13.8, -3.4], [8, 27, -2.6], front(wood(C.oak, 0.4), (u, v, w, h) => (Math.min(u, v, w - u, h - v) > 0.9 ? sel(C.steel, 0.55 + ((u + v) % 9 < 1.4 ? 0.3 : 0)) : null))); b([5, 13.8, -0.6], [6.4, 16, 0.8], flat(C.pink)); }),
  prop("desk", ({ b, two }) => { b([-11, 11, -5], [11, 12, 5], wood(C.walnut, 0.6)); b([5.4, 0, -4.4], [10.4, 11, 4.4], drawers(3, wood(C.walnut, 0.45), sel(C.walnut, 0))); b([-10.4, 0, -4.4], [-9.4, 11, 4.4], wood(C.walnut, 0.4)); b([-9.4, 5, -4.4], [5.4, 11, -3.8], wood(C.walnut, 0.35)); for (const y of [1.8, 5.4, 9]) b([7, y, 4.4], [8.8, y + 0.5, 4.9], handle); two([2.4, 12, -4.2], [2.6, 12.1, -4], dk);
    b([-6, 12, -3.6], [-1.4, 12.5, -1.4], dk); b([-4.2, 12.5, -3], [-3.2, 14.4, -2.4], dk); b([-9, 13.6, -3], [1.6, 20.4, -2.2], front(flat(C.black, 0.4), (u, v, w, h) => (Math.min(u, v, w - u, h - v) > 0.5 ? glassy(u, v, 14) : null))); b([-7.4, 12, 0.6], [-0.4, 12.5, 3], front(flat(C.dark, 0.5), (u, v) => ((Math.floor(u * 1.5) + Math.floor(v * 1.5)) & 1 ? sel(C.grey, 0.4) : null), "top")); b([1, 12, 1.2], [2, 12.5, 2.6], dk); b([5.4, 12, -2], [9, 12.7, 2.2], flat(C.white, 0.7)); }),
  prop("office_chair", ({ b, two }) => { b([-4, 0.6, -0.5], [4, 1.4, 0.5], dk); b([-0.5, 0.6, -4], [0.5, 1.5, 4], dk); two([3.4, 0, -0.5], [4.2, 0.8, 0.5], dk); b([-0.5, 0, 3.4], [0.5, 0.8, 4.2], dk); b([-0.5, 0, -4.2], [0.5, 0.8, -3.4], dk); b([-0.5, 1.5, -0.5], [0.5, 6, 0.5], handle); b([-3.8, 6, -3.6], [3.8, 7.6, 3.8], cloth(C.dark, 0.6)); b([-3.6, 9, -4.2], [3.6, 17, -3], cloth(C.dark, 0.7)); b([-0.6, 6.4, -4.5], [0.6, 10, -3.9], dk); two([3.8, 9.6, -2.4], [4.6, 10.2, 2], dk); two([3.9, 7, -0.6], [4.5, 9.6, 0], dk); }),
  prop("floor_lamp", ({ b }) => { b([-2.4, 0, -2.4], [2.4, 0.8, 2.4], dk); b([-0.35, 0.8, -0.35], [0.35, 23, 0.35], flat(C.brass)); b([-3, 21, -3], [3, 26.6, 3], cloth(C.cream, 0.95)); }),
  prop("ceiling_lamp", ({ b }) => { b([-3.4, -0.5, -3.4], [3.4, 0, 3.4], flat(C.grey, 0.7)); b([-2.8, -1.7, -2.8], [2.8, -0.5, 2.8], flat([hex("#fff3d6"), hex("#fff6e0"), hex("#fffaee")], 0.6, { grain: 0 })); }),
  prop("tube_lamp", ({ b, two }) => { b([-9.6, -0.9, -1.8], [9.6, 0, 1.8], flat(C.white, 0.5)); two([-9.2, -1.5, 0], [9.2, -0.9, 1], flat([hex("#eef6ff"), hex("#f6fbff")], 0.6, { grain: 0 })); }),
  prop("toilet", ({ b }) => { const w = flat(C.white, 0.7, { grain: 0.04 }); b([-1.8, 0, -3], [1.8, 5, 3], w); b([-3.2, 5, -3.4], [3.2, 6.6, 4.8], w); b([-3.3, 6.6, -3], [3.3, 7.3, 5], flat(C.white, 0.9, { grain: 0 })); b([-3.6, 6.6, -6], [3.6, 13, -3.4], w); b([-3.8, 13, -6.2], [3.8, 13.8, -3.2], w); b([2, 11, -3.4], [3, 11.6, -2.9], handle); }),
  prop("bathtub", ({ b, two }) => { const w = flat(C.white, 0.7, { grain: 0.04 }); two([5, 0, -13], [6.6, 9, 13], w); b([-5, 0, -13], [5, 9, -11.4], w); b([-5, 0, 11.4], [5, 9, 13], w); b([-5, 0, -11.4], [5, 2, 11.4], flat(C.white, 0.45, { grain: 0.04 })); b([-0.5, 9, -12.6], [0.5, 11.4, -11.8], handle); b([-0.4, 10.6, -11.8], [0.4, 11.4, -9.4], handle); }),
  prop("vanity", ({ b, two }) => { b([-7, 1, -4], [7, 11.4, 3.6], drawers(1, wood(C.walnut, 0.5), sel(C.walnut, 0))); b([-6.6, 0, -4], [6.6, 1, 3], dk); b([-7.4, 11.4, -4], [7.4, 12.6, 4.2], flat(C.white, 0.75)); b([-3.6, 12.6, -2.6], [3.6, 13.6, 3], front(flat(C.white, 0.8), (u, v, w, h) => (Math.min(u, v, w - u, h - v) > 0.7 ? sel(C.white, 0.35) : null), "top")); b([-0.4, 12.6, -3.6], [0.4, 15.6, -2.9], handle); b([-0.3, 15, -2.9], [0.3, 15.6, -0.8], handle); two([0.8, 7, 3.6], [1.3, 9.6, 4.1], handle);
    b([-7, 18, -4], [7, 31, -3.4], front(flat(C.grey, 0.6), (u, v, w, h) => (Math.min(u, v, w - u, h - v) > 0.5 ? sel(C.steel, 0.6 + ((u + v) % 8 < 1.2 ? 0.3 : 0)) : null))); }),
  prop("washer", ({ b }) => { b([-5, 0, -4.8], [5, 14, 4.8], front(sheet(C.white, 0.65), (u, v) => { const d = Math.hypot(u - 5, v - 8); return d < 2.8 ? glassy(u, v, 6) : d < 3.6 ? sel(C.steel, 0.4) : v > 2.4 && v < 2.8 ? sel(C.grey, 0.4) : u > 6.4 && u < 7.4 && v > 0.9 && v < 1.9 ? sel(C.dark, 0.4) : null; })); }),
  prop("plant", ({ b }) => { b([-2.4, 0, -2.4], [2.4, 4.6, 2.4], flat(C.rust, 0.5)); b([-2, 4.6, -2], [2, 4.9, 2], flat(C.walnut, 0.2)); const l = flat(C.leaf, 0.5, { grain: 0.5 }); b([-0.4, 4.9, -0.4], [0.4, 14, 0.4], flat(C.walnut, 0.6)); b([-3.6, 9, -2.6], [2.4, 13, 3], l); b([-2, 12.6, -3.4], [3.4, 17, 2], l); b([-2.8, 16.4, -1.8], [1.6, 20, 2.4], flat(C.leaf, 0.65, { grain: 0.5 })); }),
  prop("rug", ({ b }) => b([-17, 0, -11], [17, 0.3, 11], front(cloth(C.red, 0.4), (u, v, w, h) => { const e = Math.min(u, v, w - u, h - v); if (e < 1) return sel(C.cream, 0.5); if (e > 2 && e < 2.7) return sel(C.brass, 0.5); const q = (Math.abs(((u - w / 2) % 6 + 6) % 6 - 3) + Math.abs(((v - h / 2) % 6 + 6) % 6 - 3)); return e > 3.4 && q > 2.2 && q < 2.9 ? sel(C.cream, 0.35) : null; }, "top")), 2),
  prop("rug_small", ({ b }) => b([-9, 0, -6], [9, 0.3, 6], front(cloth(C.blue, 0.4), (u, v, w, h) => { const e = Math.min(u, v, w - u, h - v); return e < 0.8 ? sel(C.cream, 0.6) : Math.floor(v / 1.6) % 3 === 0 ? sel(C.cream, 0.4) : null; }, "top")), 2),
  ...([["picture_a", 5, 4, C.blue, C.leaf], ["picture_b", 3.4, 4.6, C.orange, C.purple], ["picture_c", 7, 3.6, C.teal, C.yellow]] as const).map(([n, w, h, a, c]) => prop(n, ({ b }) => b([-w, -h, -0.5], [w, h, 0.3], front(wood(C.walnut, 0.4), (u, v, W, H) => { const e = Math.min(u, v, W - u, H - v); if (e < 0.6) return null; if (e < 1.3) return sel(C.white, 0.8); const hill = H * 0.6 + Math.sin(u * 0.9) * 0.9 + Math.sin(u * 2.3) * 0.4; return v > hill ? sel(c, 0.3 + (v - hill) * 0.08) : sel(a, 0.9 - v / H * 0.7); })))),
  prop("curtain", ({ b, two }) => { b([-22, 24, -0.6], [22, 24.6, 0], flat(C.walnut, 0.5)); two([18.6, 1, -0.9], [21.6, 24, 0.5], cloth(C.cream, 0.45, { fold: 0.3 })); }),
  prop("shelf_metal", ({ b, four }) => { four([8, 0, 2.4], [8.6, 30, 3], flat(C.grey, 0.4)); for (const y of [2, 11, 20, 29]) b([-8.6, y, -3], [8.6, y + 0.6, 3], sheet(C.grey, 0.55)); b([-7.6, 2.6, -2.4], [-1, 8, 2.4], wood(C.pine, 0.5)); b([0.6, 2.6, -2], [4.2, 7, 1.8], flat(C.red)); b([-7, 11.6, -2], [-3, 16, 2], flat(C.blue)); b([-1.6, 11.6, -2.4], [6.8, 15, 2], wood(C.pine, 0.6)); b([-6, 20.6, -2], [1, 24, 2], wood(C.pine, 0.45)); b([3, 20.6, -1.4], [5.6, 25, 1.4], flat(C.green)); }),
  prop("workbench", ({ b, four, two }) => { b([-14, 13, -5], [14, 14.6, 5], wood(C.oak, 0.45, { plank: 2.5 })); four([12, 0, 3], [13.8, 13, 4.8], wood(C.oak, 0.35)); b([-12, 3, -4.4], [12, 4, 4.4], wood(C.oak, 0.4)); b([-14, 16, -5], [14, 30, -4.4], front(flat(C.tan, 0.4), (u, v) => ((Math.floor(u * 1.2) % 2 === 0 && Math.floor(v * 1.2) % 2 === 0) ? sel(C.tan, 0.1) : null))); b([-8, 22, -4.4], [-7, 28, -3.8], flat(C.steel)); b([-8.8, 27, -4.4], [-6.2, 28.6, -3.6], flat(C.steel, 0.3)); b([-2, 20, -4.4], [-1.4, 28, -3.9], flat(C.red)); b([4, 21, -4.4], [9, 27, -3.9], flat(C.yellow)); b([-10, 14.6, -2], [-4, 18, 1.6], sheet(C.red, 0.5, { seam: 1.7 })); two([6, 14.6, -1], [8, 16.4, 1.4], flat(C.grey)); b([-9, 4, -3], [-2, 9, 3], wood(C.pine, 0.5)); b([1, 4, -3], [9, 8, 3], flat(C.blue, 0.4)); }),
  prop("boxes", ({ b }) => { const c = (v: number) => front(flat(C.pine, v, { grain: 0.08 }), (u, _v, w) => (Math.abs(u - w / 2) < 0.8 ? sel(C.tan, 0.9) : null)); b([-7, 0, -5], [2, 8, 4], c(0.4)); b([2.4, 0, -4], [8.4, 5.6, 3], c(0.5)); b([-5.6, 8, -4], [1, 13, 2], c(0.55), [0, 8, 0]); }),
  prop("trash_can", ({ b }) => { b([-3, 0, -3], [3, 11, 3], sheet(C.dark, 0.5, { seam: 3 })); b([-3.3, 11, -3.3], [3.3, 12, 3.3], flat(C.dark, 0.7)); }),
  prop("toys", ({ b }) => { b([-6, 0, -2], [-3, 3, 1], flat(C.red)); b([-3, 0, -1], [0, 3, 2], flat(C.yellow)); b([-4.6, 3, -1.4], [-1.6, 6, 1.6], flat(C.blue)); b([3, 0, -2], [7, 2.6, 2], flat(C.green)); b([4, 2.6, -1.4], [6, 4.6, 1.4], flat(C.green, 0.7)); b([3, 0.4, 2], [4, 1.6, 2.4], dk); b([6, 0.4, 2], [7, 1.6, 2.4], dk); }),
  prop("low_shelf", ({ b, two }) => { const w = wood(C.pine, 0.5); two([9, 0, -2.6], [9.8, 12, 2.6], w); b([-9, 0, -2.6], [9, 12, -2], w); for (const y of [0, 5.6, 11.2]) b([-9, y, -2], [9, y + 0.8, 2.6], w); b([-8.6, 0.8, -1.6], [-1, 4.6, 1.8], books); b([1, 0.8, -1.6], [4.6, 4, 1.6], flat(C.red)); b([-8, 6.4, -1.6], [-4, 9.8, 1.8], flat(C.yellow)); b([-2, 6.4, -1.6], [8, 10, 1.8], books); b([-6, 12, -1.4], [-3, 15, 1.4], flat(C.orange)); b([4, 12, -1], [6, 16, 1], flat(C.teal)); }),
  prop("breaker", ({ b }) => { b([-3.6, -5, -1.4], [3.6, 5, 0.6], front(sheet(C.grey, 0.6), (u, v, w, h) => (Math.min(u, v, w - u, h - v) > 0.7 && Math.min(u, v, w - u, h - v) < 1.05 ? sel(C.grey, 0.1) : v > 1.6 && v < 3.2 && u > 2 && u < 5.2 ? sel(C.yellow, 0.6) : null))); b([2.2, -1, 0.6], [2.9, 1, 1], flat(C.dark)); b([-0.6, 5, -1], [0.6, 14, 0], flat(C.grey, 0.4)); }),
  prop("car", ({ b, two }) => {
    const p = sheet(C.blue, 0.5), g = flat(C.screen, 0.7, { grain: 0.04 }), t = flat(C.black, 0.4), rimP = flat(C.steel, 0.5);
    b([-13.6, 4, -34], [13.6, 12, 34], p); b([-13, 12, -34], [13, 13.2, -13], sheet(C.blue, 0.6)); b([-13, 12, 24], [13, 13.2, 34], sheet(C.blue, 0.6));
    b([-12, 12, -12], [12, 21, 23], (q) => (q.y < 13 || q.y > 20.2 ? p(q) : (Math.abs(q.nx) > 0.5 && (Math.abs(q.z - 4) < 0.8 || q.z < -11 || q.z > 22)) || (Math.abs(q.nz) > 0.5 && Math.abs(q.x) > 11.2) ? p(q) : g(q))); b([-11.4, 21, -10], [11.4, 22.2, 21], sheet(C.blue, 0.65));
    for (const z of [-21, 21]) { two([10.6, 0, z - 5], [14, 9.6, z + 5], t); two([14, 2.4, z - 2.4], [14.3, 7.2, z + 2.4], rimP); }
    two([8, 7.6, -34.5], [12.6, 10.4, -34], flat(C.white, 0.9)); two([8, 7.6, 34], [12.8, 10.4, 34.5], flat(C.red, 0.7)); b([-13.8, 4, -35], [13.8, 6.4, -34], flat(C.dark)); b([-13.8, 4, 34], [13.8, 6.4, 35], flat(C.dark)); b([-4, 7, 34], [4, 9.4, 34.4], flat(C.white, 0.7)); two([13, 13, -9], [15.6, 15, -7.4], p);
  }, 2),
];
