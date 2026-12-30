// 총과 장비. 1단위가 1센티미터, 총구는 -Z, 오른손이 쥐는 자리가 원점이다.
// 길이와 굵기는 실물의 전체 길이에 맞췄다. 쥐는 자리와 총구, 조준선은 아래 GRIP에 함께 적는다.
import { hash, on, sculpt, type Paint } from "./kit";
import { C, flat, sel, sheet, wood } from "./stuff";
import type { BoneDef, ModelDef, V3 } from "./types";

type Add = ReturnType<typeof sculpt>;
const gun = (name: string, extra: BoneDef[], f: (s: Add) => void, density = 3): ModelDef => {
  const S = sculpt(); f(S);
  return { name, bones: [{ name: "body", pivot: [0, 0, 0] }, ...extra.map((b) => ({ parent: "body", ...b }))], boxes: S.boxes, anims: [], density };
};
const k = flat(C.black, 0.55, { grain: 0.06, edge: 0.3 }), kd = flat(C.black, 0.25, { grain: 0.05 }), kl = flat(C.dark, 0.5, { grain: 0.06, edge: 0.25 }), st = flat(C.steel, 0.4, { grain: 0.06 }), br = flat(C.brass, 0.6);
/** 미끄럼막이 홈. */
const grip = (r = C.black): Paint => (t) => { const p = on(t); return sel(r, 0.42 + (Math.floor(p.v * 1.5) % 2 ? -0.18 : 0.08) + (hash(Math.floor(p.u * 3), Math.floor(p.v * 3)) - 0.5) * 0.12); };
const rail: Paint = (t) => { const p = on(t); return sel(C.black, (p.n === 1 ? p.v : p.u) % 2 < 1 ? 0.62 : 0.15); };
const vent: Paint = (t) => { const p = on(t); return Math.abs(t.nx) > 0.5 && p.u % 4 > 1 && p.u % 4 < 3.2 && p.v > 1.4 && p.v < 3.2 ? sel(C.black, 0) : sel(C.black, 0.5 + (p.top < 0.35 ? 0.25 : 0)); };
/** 소형 도트 조준경. y는 레일 윗면, z는 가운데. 렌즈는 비워 둔다. */
function dot(S: Add, y: number, z: number, rise = 1.6): void {
  const { add, pair } = S;
  add("body", [-1.4, y, z - 1.8], [1.4, y + rise, z + 1.8], k); add("body", [-1.7, y + rise, z - 3], [1.7, y + rise + 0.6, z + 3], k);
  pair("body", [1.45, y + rise + 0.6, z - 3], [2, y + rise + 3.4, z + 3], k); add("body", [-1.7, y + rise + 3.4, z - 3], [1.7, y + rise + 4, z + 3], k);
  add("body", [2, y + rise + 1.2, z - 1], [2.9, y + rise + 2.8, z + 0.6], kl); add("body", [-0.7, y + rise + 4, z - 0.8], [0.7, y + rise + 4.7, z + 0.6], kl);
}
const torch = (S: Add, x: number, y: number, z: number) => { S.add("body", [x - 1.1, y - 1.1, z], [x + 1.1, y + 1.1, z + 8], k); S.add("body", [x - 1.4, y - 1.4, z - 2.6], [x + 1.4, y + 1.4, z], kl); S.add("body", [x - 1, y - 1, z - 2.75], [x + 1, y + 1, z - 2.6], flat(C.white, 1, { grain: 0 })); };
const pistolGrip = (S: Add, p: Paint) => { S.add("body", [-1.5, -8.2, -1.8], [1.5, 2.4, 2.4], p, [-14, 0, 0], [0, 1, 0]); };
const guard = (S: Add, z0: number, z1: number, y: number, low = 3) => { S.add("body", [-0.5, y - low, z0], [0.5, y - low + 0.5, z1], k); S.add("body", [-0.5, y - low, z0 - 0.5], [0.5, y, z0], k); S.add("trigger", [-0.3, y - 2.2, (z0 + z1) / 2 - 0.3], [0.3, y, (z0 + z1) / 2 + 0.3], kl); };

export const guns: ModelDef[] = [
  gun("m4a1", [{ name: "mag", pivot: [0, 1, -10] }, { name: "bolt", pivot: [0, 8, 8] }, { name: "trigger", pivot: [0, 2, -4] }], (S) => {
    const { add, pair } = S;
    pistolGrip(S, grip()); guard(S, -7.4, -2.2, 2.4);
    add("body", [-1.6, 2, -8], [1.6, 5, 7], k); add("body", [-1.75, 0.6, -13.6], [1.75, 5, -7.4], k); add("body", [-1.55, 5, -13.6], [1.55, 8.2, 7], k); add("body", [-1.1, 8.2, -13.6], [1.1, 9.2, 6.4], rail);
    add("body", [1.55, 5.6, -7.6], [1.8, 7.4, -1], st); add("body", [1.55, 5.4, 0.4], [2.4, 7, 2], k); add("body", [-1.9, 3.2, -1.4], [-1.6, 4.2, 0.6], kl); add("body", [-1.95, 4.2, -9.6], [-1.6, 5.4, -7.8], kl);
    add("body", [-2.5, 3.9, -31.6], [2.5, 8.7, -13.6], vent); add("body", [-1.1, 8.7, -31.6], [1.1, 9.6, -13.6], rail); add("body", [-1.1, 3, -31.6], [1.1, 3.9, -16], rail);
    add("body", [-0.95, 5.5, -45], [0.95, 7.4, -31.6], kl); add("body", [-1.3, 5.1, -50.4], [1.3, 7.8, -45], (t) => (Math.abs(t.nx) + Math.abs(t.ny) > 0.5 && on(t).u % 1.6 < 0.6 && t.z < -46 ? sel(C.black, 0) : k(t))); add("body", [-0.45, 6, -50.5], [0.45, 6.9, -50.4], kd);
    add("body", [-1.3, 4.4, 7], [1.3, 7.2, 20], kl); add("body", [-1.7, 2.6, 13], [1.7, 7.7, 25], k); add("body", [-1.5, -1.6, 22.6], [1.5, 3, 27.4], k); add("body", [-1.8, -4.4, 27], [1.8, 7.9, 29], grip()); add("body", [-1.7, 2.8, 24.8], [1.7, 7.6, 27.2], k);
    add("bolt", [-1.2, 7.4, 7], [1.2, 8.3, 8.6], kl); add("bolt", [-2.6, 7.4, 7.6], [2.6, 8.2, 8.7], kl);
    add("mag", [-1.2, -9, -12.6], [1.2, 1.6, -8.2], (t) => (on(t).v % 2.6 < 0.5 && Math.abs(t.nx) > 0.5 ? sel(C.dark, 0.05) : kl(t)), [5, 0, 0], [0, 1, -10]); add("mag", [-1.2, -15.6, -13.5], [1.2, -8, -9.1], kl, [14, 0, 0], [0, -8.8, -11.3]); add("mag", [-1.45, -16.2, -13.8], [1.45, -15.3, -8.8], k, [14, 0, 0], [0, -8.8, -11.3]); add("mag", [-0.5, 1.6, -12.2], [0.5, 2.1, -8.6], br, [5, 0, 0], [0, 1, -10]);
    dot(S, 9.2, -6); torch(S, -3.9, 7, -29); pair("body", [2.5, 5.2, -29], [2.7, 7.4, -15], kd);
  }),
  gun("mp5a5", [{ name: "mag", pivot: [0, 1, -11] }, { name: "bolt", pivot: [-2, 8, -20] }, { name: "trigger", pivot: [0, 2, -4] }], (S) => {
    const { add, pair } = S;
    add("body", [-1.5, -7.6, -1.8], [1.5, 2.6, 2.4], grip(C.dark), [-14, 0, 0], [0, 1, 0]); add("body", [-1.7, 0.8, -8.4], [1.7, 4, 5.4], kl); guard(S, -7.6, -2.2, 1.2, 2.6);
    add("body", [-1.7, 4, -14.4], [1.7, 8.2, 8], sheet(C.black, 0.6)); add("body", [-1.6, 1, -14], [1.6, 4, -8.6], k); add("body", [1.7, 5, -7], [1.9, 7, -2], st); pair("body", [1.7, 4.6, -13], [1.85, 5.2, 6], kd);
    add("body", [-2.5, 2.6, -28], [2.5, 7.4, -14.4], (t) => (Math.abs(t.nx) > 0.5 && on(t).v % 1.4 < 0.45 ? sel(C.black, 0.1) : k(t))); add("body", [-1.2, 7.4, -30], [1.2, 9.6, -14.4], sheet(C.black, 0.6)); add("body", [-0.9, 4, -35], [0.9, 5.8, -28], kl); add("body", [-0.4, 4.5, -35.1], [0.4, 5.3, -35], kd);
    add("body", [-0.3, 9.6, -29.6], [0.3, 10.7, -28.6], k); pair("body", [0.8, 9.4, -30], [1.3, 11, -28.2], k);
    add("bolt", [-3.2, 7.9, -21], [-1.2, 8.9, -19.8], kl);
    pair("body", [1, 5, 8], [1.6, 6.2, 23], kl); add("body", [-1.7, -4, 23], [1.7, 7, 25], grip()); add("body", [-1.7, 3.8, 7.4], [1.7, 8, 9], k);
    add("mag", [-0.95, -8, -13.4], [0.95, 1.4, -9.6], st, [6, 0, 0], [0, 1, -11.4]); add("mag", [-0.95, -17, -14.3], [0.95, -7, -10.5], flat(C.steel, 0.32), [16, 0, 0], [0, -7.8, -12.4]); add("mag", [-0.4, 1.4, -13], [0.4, 1.8, -10], br, [6, 0, 0], [0, 1, -11.4]);
    add("body", [-1.3, 8.2, -9], [1.3, 9.2, 0], rail); dot(S, 9.2, -5, 1.2); torch(S, 0, 1.1, -27);
  }),
  gun("r870", [{ name: "pump", pivot: [0, 3, -40] }, { name: "trigger", pivot: [0, 1, -5] }, { name: "shell", pivot: [0, 1, -12] }], (S) => {
    const { add } = S, w = wood(C.dark, 0.5);
    add("body", [-1.5, -5.6, -1], [1.5, 2, 4], grip(), [-38, 0, 0], [0, 0, 0]); add("body", [-1.7, -1.6, 3], [1.7, 3.2, 14], k, [6, 0, 0], [0, 1, 4]); add("body", [-1.8, -5.6, 13], [1.8, 3.6, 32], kl, [4, 0, 0], [0, 2, 14]); add("body", [-1.9, -7.2, 31.6], [1.9, 2.8, 34], grip());
    guard(S, -9, -3, 0.8, 3); add("body", [-1.6, 0.6, -23.6], [1.6, 6.4, 1.4], sheet(C.black, 0.6)); add("body", [1.6, 2.8, -18], [1.75, 5.2, -10], st); add("body", [-1.2, 0, -20], [1.2, 0.6, -10], kd);
    add("body", [-1.15, 3.6, -70], [1.15, 5.9, -23.6], k); add("body", [-0.7, 4.1, -70.1], [0.7, 5.4, -70], kd); add("body", [-1.1, 0.9, -63], [1.1, 3.1, -23.6], kl); add("body", [-1.4, 0.7, -65], [1.4, 3.4, -63], k); add("body", [-0.3, 5.9, -69], [0.3, 7, -68], br); add("body", [-1, 6.4, -20], [1, 7.2, -4], rail); add("body", [-1.3, 7.2, -6.4], [-0.6, 8.8, -5.4], k); add("body", [0.6, 7.2, -6.4], [1.3, 8.8, -5.4], k);
    for (let i = 0; i < 4; i++) { add("body", [-2.6, 2, -20 + i * 3.4], [-1.7, 6, -17.6 + i * 3.4], flat(C.red, 0.5)); add("body", [-2.7, 1.2, -20.1 + i * 3.4], [-1.7, 2.2, -17.5 + i * 3.4], br); }
    add("pump", [-2.3, 0, -51], [2.3, 3.6, -34], (t) => (on(t).n !== 2 && on(t).u % 1.8 < 0.6 && t.z < -36 && t.z > -49 ? sel(C.dark, 0.1) : w(t))); add("pump", [-1.7, 1, -34], [-1.4, 2, -20], st);
    add("shell", [-1, -0.6, -15], [1, 1.2, -11], flat(C.red, 0.5)); add("shell", [-1.05, -0.65, -11], [1.05, 1.25, -9.6], br); torch(S, 2.6, 2.2, -62);
  }),
  gun("glock17", [{ name: "slide", pivot: [0, 4, 0] }, { name: "mag", pivot: [0, 0, 1] }, { name: "trigger", pivot: [0, 1, -4] }], (S) => {
    const { add } = S;
    add("body", [-1.45, -8.6, -2.2], [1.45, 2.4, 2.9], grip(), [-14, 0, 0], [0, 1, 0]); add("body", [-1.4, 1.4, -14.4], [1.4, 3.4, 2.6], kl); guard(S, -6.6, -2.4, 1.8, 2.8);
    add("slide", [-1.3, 3.4, -15.6], [1.3, 6.3, 3], (t) => (Math.abs(t.nx) > 0.5 && ((t.z > -0.6 && t.z < 2.4) || (t.z < -12.4 && t.z > -14.6)) && Math.floor(t.z * 2 + 40) % 2 ? sel(C.black, 0.05) : k(t))); add("slide", [1.3, 4.6, -7.4], [1.4, 6, -3.4], st); add("slide", [-0.55, 4.2, -15.7], [0.55, 5.4, -15.6], kd);
    add("slide", [-0.25, 6.3, -15], [0.25, 7.1, -14.4], flat(C.white, 1)); add("slide", [-1, 6.3, 1.6], [-0.35, 7.1, 2.4], k); add("slide", [0.35, 6.3, 1.6], [1, 7.1, 2.4], k);
    add("mag", [-1.05, -8.4, -1.4], [1.05, 1.4, 2.2], st, [-14, 0, 0], [0, 1, 0]); add("mag", [-1.5, -9.4, -2.4], [1.5, -8.6, 3.1], k, [-14, 0, 0], [0, 1, 0]);
    add("body", [-1.5, -1.6, -14.2], [1.5, 1.4, -8], k); add("body", [-1, -1.2, -14.35], [1, 1, -14.2], flat(C.white, 1, { grain: 0 }));
  }, 4),
  gun("taser7", [{ name: "trigger", pivot: [0, 1, -4] }], (S) => {
    const { add } = S, y = flat(C.yellow, 0.5, { grain: 0.05 });
    add("body", [-1.6, -8.6, -2], [1.6, 2, 3], grip(C.dark), [-12, 0, 0], [0, 1, 0]); add("body", [-1.7, 1.4, -11], [1.7, 5.6, 3.4], y); add("body", [-1.75, 3, -10], [1.75, 3.9, 2.6], kl); guard(S, -6.6, -2.4, 1.6, 2.8);
    add("body", [-1.8, 0.4, -15], [1.8, 5.8, -11], kl); add("body", [-1.3, 3.4, -15.2], [1.3, 5.2, -15], flat(C.blue, 0.6)); add("body", [-1.3, 1, -15.2], [1.3, 2.8, -15], flat(C.blue, 0.6)); add("body", [-0.3, 5.6, -9], [0.3, 6.4, -8], k); add("body", [-0.9, 5.6, 1.4], [-0.3, 6.4, 2.4], k); add("body", [0.3, 5.6, 1.4], [0.9, 6.4, 2.4], k);
  }, 4),
  gun("flashbang", [{ name: "pin", pivot: [0, 6, 0] }, { name: "lever", pivot: [0, 7, 1] }], (S) => {
    const { add } = S, b = (t: Parameters<Paint>[0]) => (Math.abs(t.nx) + Math.abs(t.nz) > 0.5 && on(t).u % 1.8 > 0.7 && on(t).u % 1.8 < 1.4 && Math.abs(t.y) > 1 && Math.abs(t.y) < 3.6 ? sel(C.black, 0) : flat(C.dark, 0.6)(t));
    add("body", [-2, -5, -2], [2, 5, 2], b); add("body", [-2.2, -5.8, -2.2], [2.2, -5, 2.2], kl); add("body", [-2.2, 5, -2.2], [2.2, 5.7, 2.2], kl); add("body", [-1.2, 5.7, -1.2], [1.2, 7.4, 1.2], st); add("body", [-2.05, -0.6, -2.05], [2.05, 0.6, 2.05], flat(C.white, 0.8));
    add("lever", [-0.7, 7.4, -1], [0.7, 7.9, 2.8], st); add("lever", [-0.7, -1, 2.3], [0.7, 7.9, 2.8], st); add("pin", [1.2, 6.2, -0.2], [2.2, 6.6, 0.2], st); add("pin", [2.2, 5, -0.2], [2.6, 7.6, 0.2], st); add("pin", [2.6, 5, -0.2], [4.4, 5.4, 0.2], st); add("pin", [2.6, 7.2, -0.2], [4.4, 7.6, 0.2], st); add("pin", [4.4, 5, -0.2], [4.8, 7.6, 0.2], st);
  }, 4),
  gun("ram", [], (S) => { const { add } = S, b = flat(C.black, 0.6), r = flat(C.red, 0.5); add("body", [-5, -16, -44], [5, -6, 12], b); add("body", [-6.4, -17.4, -48], [6.4, -4.6, -44], st); add("body", [-5.2, -16.2, -30], [5.2, -5.8, -27], r); add("body", [-5.2, -16.2, 2], [5.2, -5.8, 5], r); for (const z of [-1, -30]) { add("body", [-1, -6, z - 5], [1, -1, z - 3.6], kl); add("body", [-1, -6, z + 3.6], [1, -1, z + 5], kl); add("body", [-1.3, -1.2, z - 5], [1.3, 1.2, z + 5], grip()); } }, 2),
  gun("scope", [], (S) => { const { add } = S; add("body", [-1.4, -8, -1.4], [1.4, 2, 1.8], grip()); add("body", [-9, 2, -1], [9, 13, 0.6], k); add("body", [-8, 3, 0.6], [8, 12, 0.75], flat(C.screen, 0.6)); add("body", [-0.5, 0, -40], [0.5, 1, -1], kl); add("body", [-0.9, -0.4, -42], [0.9, 1.4, -40], k); }),
  gun("wasr10", [{ name: "mag", pivot: [0, 1, -10] }, { name: "bolt", pivot: [1, 6, -4] }, { name: "trigger", pivot: [0, 1, -4] }], (S) => {
    const { add } = S, w = wood(C.rust, 0.5), m = sheet(C.dark, 0.35);
    add("body", [-1.4, -8, -1.6], [1.4, 1.6, 2], w, [-16, 0, 0], [0, 1, 0]); guard(S, -7.4, -2.2, 1.6, 3); add("body", [-1.7, 1.4, -14], [1.7, 5.2, 8], m); add("body", [-1.5, 5.2, -12], [1.5, 7.4, 8], (t) => (on(t).u % 4 < 0.4 && t.z > -8 ? sel(C.dark, 0.1) : m(t)));
    add("body", [-1.7, 0, 8], [1.7, 4.8, 20], w, [5, 0, 0], [0, 4, 8]); add("body", [-1.8, -4.8, 18], [1.8, 4.4, 32], w, [5, 0, 0], [0, 4, 8]); add("body", [-1.9, -8.4, 31], [1.9, 2.6, 32.4], m);
    add("body", [-2.3, 2, -31], [2.3, 5.4, -14], w); add("body", [-1.8, 5.4, -30], [1.8, 7.4, -14], w); add("body", [-0.8, 3.4, -52], [0.8, 5, -31], m); add("body", [-0.9, 5.4, -38], [0.9, 7, -30], m); add("body", [-1.2, 3, -55], [1.2, 5.4, -52], k); add("body", [-0.4, 5, -50], [0.4, 9, -49], k); add("body", [-1.2, 7.4, -13], [1.2, 8.6, -9], k); add("bolt", [1.7, 5, -6], [3.4, 5.8, -5], st);
    add("mag", [-1.2, -8, -13], [1.2, 1.4, -8], m, [8, 0, 0], [0, 1, -10]); add("mag", [-1.2, -18, -14.2], [1.2, -6.4, -9.3], sheet(C.dark, 0.3), [24, 0, 0], [0, -7.4, -11.7]);
  }, 2),
  gun("m500", [{ name: "pump", pivot: [0, 3, -40] }, { name: "trigger", pivot: [0, 1, -5] }], (S) => {
    const { add } = S, w = wood(C.walnut, 0.6), m = sheet(C.grey, 0.25);
    add("body", [-1.5, -5, -1], [1.5, 2, 4], w, [-38, 0, 0], [0, 0, 0]); add("body", [-1.7, -2, 3], [1.7, 3, 14], w, [6, 0, 0], [0, 1, 4]); add("body", [-1.8, -5.6, 13], [1.8, 3.4, 33], w, [4, 0, 0], [0, 2, 14]); guard(S, -9, -3, 0.8, 3); add("body", [-1.6, 0.6, -21], [1.6, 6.4, 1.4], m); add("body", [-1.1, 3.6, -68], [1.1, 5.8, -21], m); add("body", [-1.1, 1, -58], [1.1, 3.2, -21], m); add("body", [-0.3, 5.8, -67], [0.3, 6.8, -66], br);
    add("pump", [-2.2, 0.2, -48], [2.2, 3.6, -32], (t) => (on(t).u % 2 < 0.7 && on(t).n !== 2 ? sel(C.walnut, 0.15) : w(t)));
  }, 2),
  gun("m10", [{ name: "cylinder", pivot: [0, 3.4, -5] }, { name: "trigger", pivot: [0, 1, -3] }], (S) => {
    const { add } = S, m = sheet(C.steel, 0.35), w = wood(C.walnut, 0.6);
    add("body", [-1.3, -8, -1], [1.3, 1.6, 3], w, [-18, 0, 0], [0, 1, 0]); add("body", [-1, 1, -8.4], [1, 6, 1.6], m); add("body", [-0.8, 3.6, -18.6], [0.8, 5.6, -8.4], m); add("body", [-0.5, 2.4, -14], [0.5, 3.6, -8.4], m); add("body", [-0.25, 5.6, -18.4], [0.25, 6.8, -16.6], m); add("body", [-0.4, 5, 1.6], [0.4, 7, 2.8], m); add("cylinder", [-1.9, 1.8, -7.8], [1.9, 5.4, -3.6], (t) => (on(t).v % 1.4 < 0.4 ? sel(C.steel, 0) : m(t))); guard(S, -5.2, -1.4, 1.2, 2.8);
  }, 3),
  gun("knife", [], (S) => { S.add("body", [-0.9, -1.4, -1], [0.9, 1.4, 11], wood(C.walnut, 0.5)); S.add("body", [-1.1, -1.8, -2], [1.1, 1.8, -1], st); S.add("body", [-0.25, -1.4, -20], [0.25, 1.4, -2], flat(C.steel, 0.8)); S.add("body", [-0.25, -1.4, -23], [0.25, 0.2, -20], flat(C.steel, 0.9)); }, 3),
  // 눈앞의 손과 팔뚝. 손은 쥔 자리가 원점, 팔뚝은 손목이 원점이고 +Z로 뻗는다
  { name: "hands", density: 4, anims: [], bones: [{ name: "handR", pivot: [0, 0, 0] }, { name: "handL", pivot: [0, 0, 0] }, { name: "foreR", pivot: [0, 0, 0] }, { name: "foreL", pivot: [0, 0, 0] }], boxes: (() => {
    const S = sculpt(), { add } = S, g = flat(C.black, 0.6, { grain: 0.14 }), g2 = flat(C.dark, 0.55, { grain: 0.14 }), hard = flat(C.dark, 0.9, { grain: 0.05 });
    // 오른손: 권총 손잡이를 감싼다
    add("handR", [1.5, -6.2, -1.6], [3.7, 1.6, 4.8], g); add("handR", [-1.6, -6, 2.8], [1.6, 1.8, 5], g); add("handR", [3.7, -4.6, -0.6], [4.2, 0.6, 3.8], g2);
    for (let i = 0; i < 3; i++) { const y = -1.9 - i * 2; add("handR", [-1.9, y, -4.1 + i * 0.35], [3.3, y + 1.8, -2 + i * 0.35], g); add("handR", [-3, y + 0.05, -3.5 + i * 0.35], [-1.55, y + 1.75, 0.6 + i * 0.3], g2); }
    add("handR", [1.9, 0.5, -6.6], [3.3, 2.1, -1.2], g); add("handR", [-3.1, 0.5, -2.2], [-1.55, 2.2, 3.8], g);
    // 왼손: 총열 덮개를 아래에서 받친다
    add("handL", [-3, -2.6, -4.2], [3, -0.05, 4.4], g); add("handL", [-2.4, -3.1, -3], [2.4, -2.6, 3.4], g2);
    for (let i = 0; i < 4; i++) { const z = -4.3 + i * 2.15; add("handL", [2.7, -1.8, z], [4.3, 1.9, z + 1.95], g); add("handL", [2.6, 1.9, z + 0.1], [3.8, 4, z + 1.8], g2); }
    add("handL", [-4.3, -1.8, -2.4], [-2.7, 1.6, 0.4], g); add("handL", [-4, 1.6, -3], [-2.8, 4, -0.4], g2);
    const sl: Paint = (t) => { const p = on(t); return sel(C.navy, 0.45 + Math.sin(t.z * 0.9 + t.x * 0.3) * 0.16 + ((Math.floor(p.u * 2) + Math.floor(p.v * 2)) & 1 ? 0.05 : -0.05)); };
    for (const b of ["foreR", "foreL"]) { add(b, [-2.7, -2.5, -1], [2.7, 2.5, 3.4], g2); add(b, [-3.1, -2.9, 3], [3.1, 2.9, 4.4], hard); add(b, [-3.4, -3.2, 4.2], [3.4, 3.2, 15], sl); add(b, [-4, -3.8, 14.8], [4, 3.8, 32], sl); }
    return S.boxes;
  })() },
];

/** 총마다의 자리 (센티미터). sight는 조준선이 지나는 곳, left는 왼손이 받치는 곳. */
export interface Points { muzzle: V3; sight: V3; left: V3; eject: V3; optic?: boolean; pistol?: boolean; light?: V3; mag?: V3 }
export const POINTS: Record<string, Points> = {
  m4a1: { muzzle: [0, 6.4, -51], sight: [0, 12.8, -3], left: [0, 3, -23], eject: [2, 6.6, -4], optic: true, light: [-3.9, 7, -32], mag: [0, -10, -12] },
  mp5a5: { muzzle: [0, 4.9, -36], sight: [0, 12.4, -2], left: [0, 2.6, -21], eject: [2, 6, -4], optic: true, light: [0, 1.1, -30], mag: [0, -10, -13.5] },
  r870: { muzzle: [0, 4.7, -71], sight: [0, 7.9, -5.4], left: [0, 0, -42], eject: [2, 4, -14], light: [2.6, 2.2, -65], mag: [0, -1, -14] },
  glock17: { muzzle: [0, 4.8, -16], sight: [0, 6.9, 2], left: [-2.2, -2.6, 0.2], eject: [1.6, 5.4, -5], pistol: true, light: [0, 0, -15], mag: [0, -9, 1.6] },
  taser7: { muzzle: [0, 4, -15.5], sight: [0, 6.2, 2], left: [-2.2, -2.6, 0.2], eject: [0, 0, 0], pistol: true, light: [0, 2, -15] },
  flashbang: { muzzle: [0, 0, 0], sight: [0, 6, 0], left: [0, -40, 0], eject: [0, 0, 0] },
  ram: { muzzle: [0, -11, -48], sight: [0, 6, 0], left: [0, 0, -30], eject: [0, 0, 0] },
  scope: { muzzle: [0, 0, -42], sight: [0, 7.5, 0], left: [0, -40, 0], eject: [0, 0, 0] },
  wasr10: { muzzle: [0, 4.2, -56], sight: [0, 9, -9], left: [0, 2, -23], eject: [2, 6, -4] },
  m500: { muzzle: [0, 4.7, -69], sight: [0, 6.6, -10], left: [0, 0.2, -40], eject: [2, 4, -14] },
  m10: { muzzle: [0, 4.6, -19], sight: [0, 6.8, 0], left: [-2.2, -2.6, 0.2], eject: [0, 0, 0], pistol: true },
  knife: { muzzle: [0, 0, -20], sight: [0, 4, 0], left: [0, -40, 0], eject: [0, 0, 0] },
};
