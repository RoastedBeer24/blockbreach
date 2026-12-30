// 사람. 16단위가 1미터, -Z를 본다. 동작은 게임이 뼈를 직접 움직여 만든다 (src/render/pose.ts).
import { hash, on, sculpt, type Paint, type Ramp } from "./kit";
import { ramp } from "./kit";
import { POLICE } from "./city";
import { C, cloth, flat, sel } from "./stuff";
import type { BoneDef, ModelDef, RGBA, V3 } from "./types";

export const JOINTS: BoneDef[] = [
  { name: "hips", pivot: [0, 14.4, 0] },
  { name: "spine", parent: "hips", pivot: [0, 15.4, 0] },
  { name: "head", parent: "spine", pivot: [0, 24.2, 0.2] },
  { name: "armR", parent: "spine", pivot: [3.9, 22.6, 0.2] }, { name: "foreR", parent: "armR", pivot: [3.9, 18, 0.2] }, { name: "handR", parent: "foreR", pivot: [3.9, 13.8, 0.2] },
  { name: "armL", parent: "spine", pivot: [-3.9, 22.6, 0.2] }, { name: "foreL", parent: "armL", pivot: [-3.9, 18, 0.2] }, { name: "handL", parent: "foreL", pivot: [-3.9, 13.8, 0.2] },
  { name: "legR", parent: "hips", pivot: [1.75, 14, 0] }, { name: "shinR", parent: "legR", pivot: [1.75, 7.6, 0.1] }, { name: "footR", parent: "shinR", pivot: [1.75, 1.4, 0.3] },
  { name: "legL", parent: "hips", pivot: [-1.75, 14, 0] }, { name: "shinL", parent: "legL", pivot: [-1.75, 7.6, 0.1] }, { name: "footL", parent: "shinL", pivot: [-1.75, 1.4, 0.3] },
];
const SKIN = { fair: ramp("#a8694f", "#c78566", "#dda081", "#edb898", "#f7cfb2"), tan: ramp("#7a4a31", "#965e40", "#b27551", "#c98d66", "#dca681"), deep: ramp("#3f241a", "#543225", "#6b4230", "#83543d", "#9b684e") };
interface Look {
  name: string; skin: Ramp; hair: Ramp; hairdo: "short" | "long" | "bald" | "bun" | "none"; top: Ramp; topFold?: number; pants: Ramp; shoes: Ramp; gloves?: Ramp; stripe?: [number, Ramp];
  mask?: Ramp; hood?: Ramp; helmet?: Ramp; vest?: { r: Ramp; police?: boolean }; jacket?: Ramp; beard?: Ramp; slim?: boolean; glasses?: boolean; cap?: Ramp; pads?: boolean; badge?: boolean; skirt?: Ramp;
}
/** 얼굴: 1단위에 5픽셀. 눈은 흰자와 눈동자, 눈썹, 코의 그늘, 입. */
const face = (o: Look): Paint => (t) => {
  const p = on(t), u = Math.floor((t.x + 2.2) * 5), v = Math.floor((t.y - 24.4) * 5), base = sel(o.skin, 0.6 + (p.n === 1 ? 0.1 : 0.14 * (p.v / p.h - 0.6)));
  if (t.nz > -0.5) return o.mask ? cloth(o.mask, 0.5)(t) : base;
  const m = Math.min(u, 21 - u);
  if (o.mask && !(v >= 10 && v <= 14 && m >= 2)) return cloth(o.mask, 0.5)(t);
  if (v === 13 || v === 12) { // 눈
    if (m === 4 || m === 7) return [236, 236, 232, 255];
    if (m === 5 || m === 6) return v === 13 && m === 5 ? [70, 52, 44, 255] : [28, 22, 24, 255];
  }
  if (v === 14 && m >= 3 && m <= 8) return sel(o.skin, 0.2);
  if (v === 15 && m >= 3 && m <= 8) return sel(o.hairdo === "bald" ? C.grey : o.hair, 0.3);
  if (o.glasses && (v === 11 || v === 14 || v === 15) && m >= 3 && m <= 8) return [30, 30, 34, 255];
  if (o.glasses && (m === 2 || m === 9 || m === 10) && v >= 12 && v <= 14 && (v === 13 || m < 10)) return [30, 30, 34, 255];
  if ((u === 9 && v >= 8 && v <= 12) || (v === 7 && u >= 9 && u <= 12)) return sel(o.skin, 0.32);
  if (v === 4 && u >= 7 && u <= 14) return sel(o.skin, 0.05);
  if (v === 3 && u >= 8 && u <= 13) return sel(o.skin, 0.36);
  if (o.beard && (v < 3 || (v < 6 && m < 6) || v === 5)) return sel(o.beard, 0.35 + hash(u, v) * 0.3);
  return base;
};
const word = (base: Paint, top: number, k: number): Paint => (t) => {
  if (Math.abs(t.nz) < 0.5) return base(t);
  const u = (t.nz < 0 ? -t.x : t.x) / k + 11.5, v = (top - t.y) / k;
  return POLICE[Math.floor(v)]?.[Math.floor(u)] === "#" ? [238, 240, 242, 255] : base(t);
};

function person(o: Look): ModelDef {
  const S = sculpt(), { add, pair } = S, W = o.slim ? 0.88 : 1;
  const top = cloth(o.top, 0.5, { fold: o.topFold ?? 0.12, stripe: o.stripe }), topLo = cloth(o.top, 0.36, { fold: 0.12, stripe: o.stripe }), pants = cloth(o.pants, 0.5, { fold: 0.12 }), sk = flat(o.skin, 0.6, { grain: 0.04, edge: 0.1 }), shoe = flat(o.shoes, 0.5);
  const D = (n: number, d: number) => { for (const b of S.boxes.slice(n)) b.density = d; };
  // 다리와 엉덩이
  add("hips", [-3.3 * W, 12.6, -1.9], [3.3 * W, 15.8, 2.1], pants);
  add("hips", [-3.4 * W, 15, -2], [3.4 * W, 16, 2.2], flat(C.black, 0.5)); add("hips", [-0.6, 15, -2.25], [0.6, 16, -2], flat(C.steel, 0.5));
  if (o.skirt) add("hips", [-3.7 * W, 9.4, -2.4], [3.7 * W, 15, 2.6], cloth(o.skirt, 0.5, { fold: 0.2 }));
  pair("legR", [0.2, 7.2, -1.75], [3.3, 14, 1.75], pants); pair("shinR", [0.35, 1.8, -1.5], [3.1, 7.8, 1.65], o.skirt ? sk : cloth(o.pants, 0.44, { fold: 0.14 }));
  pair("footR", [0.25, 0.35, -3.1], [3.2, 2.6, 1.8], shoe); pair("footR", [0.15, 0, -3.2], [3.3, 0.45, 1.9], flat(C.black, 0.3));
  // 몸통
  add("spine", [-3.1 * W, 15.6, -1.8], [3.1 * W, 19.4, 1.9], topLo); add("spine", [-3.6 * W, 19, -2], [3.6 * W, 23.6, 2.1], top); add("spine", [-2.4, 23.4, -1.5], [2.4, 24, 1.8], top);
  add("spine", [-1.1, 23.6, -1.1], [1.1, 25, 1.4], o.mask ? cloth(o.mask, 0.4) : sk);
  if (o.jacket) {
    const j = cloth(o.jacket, 0.5, { fold: 0.1 });
    add("spine", [-3.75 * W, 14.6, 0.6], [3.75 * W, 23.8, 2.45], j); pair("spine", [1.1, 14.6, -2.35], [3.8 * W, 23.8, 0.6], j); pair("spine", [1, 21, -2.6], [2.2, 23.9, -2.35], cloth(o.jacket, 0.75));
  }
  // 팔
  const sleeve = cloth(o.jacket ?? o.top, 0.5, { fold: 0.12, stripe: o.jacket ? undefined : o.stripe }), hand = o.gloves ? flat(o.gloves, 0.5) : sk;
  pair("armR", [2.75, 18, -1.25], [5.15, 23.3, 1.65], sleeve); pair("foreR", [2.85, 13.7, -1.05], [4.95, 18.3, 1.4], sleeve);
  pair("handR", [3.05, 11.7, -1], [4.75, 13.9, 1.2], hand); pair("handR", [2.75, 12.3, -1.45], [3.55, 13.7, -0.2], hand);
  // 머리
  let n = S.boxes.length;
  add("head", [-2.2, 24.4, -2.4], [2.2, 29, 2.2], face(o)); D(n, 5); n = S.boxes.length;
  pair("head", [2.2, 26, -0.4], [2.6, 27.4, 0.7], o.mask ? cloth(o.mask, 0.45) : sk);
  if (!o.mask) add("head", [-0.4, 25.7, -2.85], [0.4, 26.8, -2.4], sk);
  const h = cloth(o.hair, 0.5, { fold: 0.2 });
  if (o.hairdo !== "none" && o.hairdo !== "bald" && !o.helmet) {
    add("head", [-2.45, 28, -2.7], [2.45, 29.9, 2.55], h); pair("head", [1.7, 26.9, -1.9], [2.5, 28.1, 2.5], h); add("head", [-2.4, 25.4, 1.5], [2.4, 28.2, 2.6], h);
    if (o.hairdo === "long") { add("head", [-2.5, 21.6, 1.7], [2.5, 26, 2.9], cloth(o.hair, 0.4, { fold: 0.25 })); pair("head", [2.1, 22.8, -1.2], [2.8, 28, 2.2], h); add("head", [-2.3, 28.2, -3], [0.6, 29.2, -2.6], h); }
    if (o.hairdo === "bun") { add("head", [-1.2, 28.2, 2.4], [1.2, 30.4, 4.4], h); }
  }
  if (o.hood) { const c = cloth(o.hood, 0.55); add("head", [-2.7, 28.2, -2.5], [2.7, 30, 2.9], c); pair("head", [2.15, 24.2, -2.1], [2.85, 28.6, 2.9], c); add("head", [-2.6, 24, 2.1], [2.6, 28.6, 3.1], c); }
  if (o.cap) { const c = cloth(o.cap, 0.55); add("head", [-2.45, 28, -2.6], [2.45, 30, 2.5], c); add("head", [-2, 28, -4.4], [2, 28.5, -2.4], c); }
  if (o.helmet) {
    const c = flat(o.helmet, 0.55, { grain: 0.1 }), k = flat(C.black, 0.4);
    add("head", [-2.8, 28, -2.9], [2.8, 30.4, 2.9], c); add("head", [-2.4, 30.4, -2.4], [2.4, 31, 2.4], c); pair("head", [2.2, 26.8, -1.6], [2.85, 28.2, 2.8], c); add("head", [-2.6, 26, 2], [2.6, 28.4, 2.95], c);
    pair("head", [2.5, 25.4, -1], [3.5, 27.8, 1.4], k); pair("head", [2.85, 28.2, -1.4], [3.1, 29, 2], flat(C.grey, 0.4)); add("head", [-0.9, 28.6, -3.4], [0.9, 30.2, -2.8], k);
    add("head", [-2.35, 28.1, -3.2], [2.35, 29.4, -2.8], (t) => (t.nz < -0.5 && Math.abs(t.x) < 2 ? sel(C.screen, 0.7 + (t.x + t.y) % 1.6 * 0.15) : k(t)));
    pair("head", [1.9, 24.2, -1.2], [2.3, 26.2, -0.7], k); add("head", [-1.4, 23.95, -2.2], [1.4, 24.5, -1.2], k); add("head", [-3.3, 25.1, -2.6], [-3, 25.5, -0.6], k); add("head", [-3.2, 25, -3], [-1.2, 25.5, -2.6], k);
  }
  if (o.vest) {
    const v = cloth(o.vest.r, 0.5), v2 = cloth(o.vest.r, 0.68), k = flat(C.black, 0.5);
    n = S.boxes.length;
    add("spine", [-3.3, 16.6, -3.1], [3.3, 23, -1.9], o.vest.police ? word(v, 22.3, 0.24) : v); add("spine", [-3.4, 16.6, 1.9], [3.4, 23.4, 3.2], o.vest.police ? word(v, 22, 0.24) : v); D(n, 5);
    pair("spine", [3.3, 16.8, -2], [4, 19.8, 2.2], v); pair("spine", [1.5, 22.9, -2.4], [2.9, 24.1, 2.8], v2);
    for (const x of [-3, -0.95, 1.1]) { add("spine", [x, 16.4, -4], [x + 1.85, 19.4, -3.1], v2); add("spine", [x + 0.3, 19.4, -3.8], [x + 1.55, 20, -3.2], k); }
    add("spine", [3.3, 19.9, -2.7], [4.2, 22.3, -1.7], k); add("spine", [3.6, 22.3, -2.4], [3.85, 25.2, -2.15], k); add("spine", [-3.2, 17, 3.2], [-0.2, 20, 4], v2); add("spine", [0.4, 17, 3.2], [3, 19.4, 3.8], flat(C.red, 0.4));
    if (o.vest.police) { add("legR", [3.3, 9.6, -1.4], [4.2, 13.6, 0.9], k); add("legR", [3.4, 13, -0.6], [4.1, 14.6, 1.4], flat(C.dark, 0.7)); add("legL", [-4, 10, -1], [-3.3, 12.8, 1], v2); pair("armR", [5.15, 20.6, -0.7], [5.35, 22.4, 1.1], (t) => (Math.abs(t.y - 21.5) < 0.3 ? sel(C.white, 0.9) : sel(C.blue, 0.6))); }
  }
  if (o.pads) { const k = flat(C.dark, 0.4); pair("shinR", [0.6, 6, -2.15], [2.9, 8.6, -1.45], k); pair("foreR", [3.1, 16.6, 1.35], [4.7, 18.6, 1.95], k); }
  if (o.badge) add("spine", [1.4, 20.6, -2.15], [2.4, 21.9, -2], flat(C.brass, 0.7));
  return { name: o.name, bones: JOINTS, boxes: S.boxes, anims: [], density: 3 };
}
export const people: ModelDef[] = [
  person({ name: "officer", skin: SKIN.tan, hair: C.black, hairdo: "short", top: C.navy, pants: C.navy, shoes: C.black, gloves: C.black, helmet: C.dark, vest: { r: C.black, police: true }, pads: true }),
  person({ name: "officer_b", skin: SKIN.deep, hair: C.black, hairdo: "short", top: C.navy, pants: C.navy, shoes: C.black, gloves: C.dark, helmet: C.dark, vest: { r: C.black, police: true }, pads: true, beard: C.black }),
  person({ name: "officer_c", skin: SKIN.fair, hair: C.walnut, hairdo: "short", top: C.navy, pants: C.navy, shoes: C.black, gloves: C.black, helmet: C.dark, vest: { r: C.black, police: true }, pads: true, slim: true }),
  person({ name: "clerk", skin: SKIN.fair, hair: C.rust, hairdo: "bun", top: C.blue, pants: C.navy, shoes: C.black, slim: true, badge: true }),
  person({ name: "chief", skin: SKIN.deep, hair: C.grey, hairdo: "short", top: C.white, pants: C.navy, shoes: C.black, badge: true, beard: C.grey }),
  person({ name: "sus_hood", skin: SKIN.fair, hair: C.black, hairdo: "none", top: C.grey, pants: C.blue, shoes: C.white, hood: C.grey, mask: C.black }),
  person({ name: "sus_jacket", skin: SKIN.tan, hair: C.walnut, hairdo: "short", top: C.white, pants: C.dark, shoes: C.walnut, jacket: C.rust, beard: C.walnut }),
  person({ name: "sus_red", skin: SKIN.deep, hair: C.black, hairdo: "bald", top: C.red, pants: C.tan, shoes: C.dark, stripe: [1.2, C.black], cap: C.black }),
  person({ name: "sus_heavy", skin: SKIN.fair, hair: C.black, hairdo: "none", top: C.olive, pants: C.dark, shoes: C.black, gloves: C.black, mask: C.dark, vest: { r: C.tan }, pads: true }),
  person({ name: "civ_woman", skin: SKIN.fair, hair: C.walnut, hairdo: "long", top: C.pink, pants: C.white, shoes: C.white, slim: true }),
  person({ name: "civ_man", skin: SKIN.tan, hair: C.black, hairdo: "short", top: C.yellow, pants: C.navy, shoes: C.white, glasses: true }),
  person({ name: "civ_elder", skin: SKIN.fair, hair: C.white, hairdo: "bun", top: C.teal, pants: C.grey, shoes: C.walnut, skirt: C.purple, slim: true, glasses: true }),
];
void ({} as RGBA | V3);
