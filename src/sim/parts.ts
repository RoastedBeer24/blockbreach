// 총의 부품. 자리마다 하나씩 고르고, 모두 뗄 수도 있다. 고른 것에 따라 무게, 반동, 조준, 소리가 달라진다.
import { GUNS, KIT, VESTS, weightOf, type Crew, type Gun, type GunId, type Kit, fits870, TOOLS } from "./arms";
/** 고를 수 있는 주무기. */
export const MAINS: GunId[] = ["mp5a5", "mp7", "p90", "m4a1", "hk416", "rattler", "r870", "benelli", "r870bb", "vks", "gl06"];
/** 팀원이 고를 수 있는 주무기. 한 발씩 넣는 발사기는 사람만 든다. */
export const CREWED: GunId[] = MAINS.filter((g) => g !== "gl06");
/** 고를 수 있는 권총. */
export const SIDES: GunId[] = ["glock17", "p320", "usp45"];
export type Slot = "optic" | "muzzle" | "grip" | "light" | "laser" | "shells";
export type Parts = Partial<Record<Slot, string>>;
export interface Part {
  name: string; note: string; /** 무게(kg) */ w: number; /** 보이는 뼈 */ bones: string[];
  /** 곱해지는 값 */ kick?: number; hip?: number; ads?: number; /** 더해지는 조준 시간(초) */ time?: number; zoom?: number; /** 총성이 닿는 거리(미터) */ near?: number;
  /** 조준축과 눈까지의 거리(cm) */ sight?: [number, number, number]; eye?: number; /** 유리: [폭, 높이, 앞뒤], 둥근가, 무늬 */ glass?: [number, number, number]; round?: boolean; ring?: boolean;
  /** 총구가 앞으로 나오는 길이(cm) */ long?: number; /** 빛과 레이저가 나오는 자리(cm) */ lamp?: [number, number, number]; laser?: [number, number, number]; ir?: boolean;
}
interface SlotDef { slot: Slot; name: string; /** 아무것도 달지 않을 때 */ none: Omit<Part, "w"> & { w?: number }; list: Record<string, Part> }
const S = "소리와 불꽃이 줄어 멀리 있는 사람이 듣지 못한다. 총이 길고 무거워진다.";
export const SLOTS: Partial<Record<GunId, SlotDef[]>> = {
  m4a1: [
    { slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: "가볍지만 조준이 조금 느리다.", bones: ["irUp"], sight: [0, 12.6, 4.3], eye: 11.5, ads: 1.25, time: 0.03, zoom: 0.94 }, list: {
      t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2", "irDn"], sight: [0, 13.02, -6.4], glass: [2.36, 2.36, -2.4], round: true },
      exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps", "irDn"], sight: [0, 13.1, -5.2], glass: [2.9, 2.5, -0.6], ring: true, time: -0.025, ads: 1.1 } } },
    { slot: "muzzle", name: "총구", none: { name: "소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "SureFire SOCOM556-RC2", note: S, w: 0.48, bones: ["supp"], kick: 0.9, time: 0.02, near: 17, long: 12 } } },
    { slot: "grip", name: "앞손잡이", none: { name: "없음", note: "덮개를 바로 쥔다.", bones: [] }, list: { vfg: { name: "BCM 수직 손잡이", note: "반동을 가장 잘 누른다.", w: 0.08, bones: ["vfg"], kick: 0.86, time: 0.01 }, afg: { name: "Magpul AFG2", note: "반동과 겨누는 빠르기를 고루 돕는다.", w: 0.08, bones: ["afg"], kick: 0.93, hip: 0.95, time: -0.012 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.15, 6.2, -47] } } },
    { slot: "laser", name: "레이저", none: { name: "없음", note: "", bones: [] }, list: { peq: { name: "AN/PEQ-15", note: "보이는 레이저와, 야간투시경으로만 보이는 적외선.", w: 0.21, bones: ["peq"], laser: [-1.9, 10.7, -40], ir: true } } },
  ],
  mp5a5: [
    { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "둥근 가늠구멍. 가볍다.", bones: [], sight: [0, 10.4, 5.6], eye: 10.5, ads: 1.25, time: 0.03, zoom: 0.94 }, list: {
      t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.2, bones: ["mount", "t2"], sight: [0, 13.59, -4.2], glass: [2.36, 2.36, -2.4], round: true },
      exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.39, bones: ["mount", "exps"], sight: [0, 13.65, -4.2], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
    { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "Rugged Obsidian 9", note: S, w: 0.33, bones: ["supp"], kick: 0.9, time: 0.02, near: 12, long: 15 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.75, 4.6, -33.6] } } },
    { slot: "laser", name: "레이저", none: { name: "없음", note: "", bones: [] }, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-3.8, 5.2, -31], ir: true } } },
  ],
  r870: [
    { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "고리 가늠자.", bones: ["iron"], sight: [0, 7.3, -3.6], eye: 19 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.2, bones: ["t2"], sight: [0, 10.19, -9.6], eye: 25, glass: [2.36, 2.36, -2.4], round: true, ads: 0.85, time: -0.01 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [2.95, 3.1, -65] } } },
    { slot: "shells", name: "옆 탄띠", none: { name: "없음", note: "여섯 발을 덜 가진다. 가볍다.", bones: [] }, list: { side: { name: "여섯 발 탄띠", note: "총 옆에서 바로 뽑아 넣는다.", w: 0.38, bones: ["saddle", "c0", "c1", "c2", "c3", "c4", "c5"] } } },
  ],
  glock17: [
    { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "흰 점 셋.", bones: [] }, list: { rmr: { name: "Trijicon RMR", note: "슬라이드 위의 붉은 점.", w: 0.03, bones: ["rmr"], sight: [0, 5.9, -1.55], eye: 45, glass: [2, 1.7, 0], ads: 0.8, time: 0.01 } } },
    { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "Rugged Obsidian 9", note: S, w: 0.33, bones: ["supp"], kick: 0.86, time: 0.03, near: 11, long: 17 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { x300: { name: "SureFire X300", note: "흰 빛.", w: 0.11, bones: ["light"], lamp: [0, -0.85, -16.9] }, x400: { name: "SureFire X400", note: "흰 빛과 붉은 레이저.", w: 0.14, bones: ["light", "peq"], lamp: [0, -0.85, -16.9], laser: [0, -2.9, -14] } } },
  ],
};
SLOTS.r870bb = SLOTS.r870!.map((s) => (s.slot === "shells" ? { ...s, list: { side: { ...s.list.side, name: "빈백 여섯 발" } } } : s));
SLOTS.vks = [
  { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "가볍다.", bones: ["iron"], sight: [0, 10.6, 2.4], eye: 13 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2"], sight: [0, 13.02, -6.4], glass: [2.36, 2.36, -2.4], round: true, ads: 0.8, time: -0.01 } } },
  { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.15, 6.2, -39] } } },
];
const NO = { name: "없음", note: "", bones: [] as string[] }, DARK = { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] as string[] }, FLIP = "가볍지만 조준이 조금 느리다.";
const of = (g: GunId, slot: Slot): SlotDef => SLOTS[g]!.find((q) => q.slot === slot)!;
SLOTS.hk416 = [of("m4a1", "optic"), { slot: "muzzle", name: "총구", none: { name: "소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "SureFire SOCOM556-RC2", note: S, w: 0.48, bones: ["supp"], kick: 0.9, time: 0.02, near: 18, long: 12.1 } } }, of("m4a1", "grip"),
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.25, 6.2, -40.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "AN/PEQ-15", note: "보이는 레이저와, 야간투시경으로만 보이는 적외선.", w: 0.21, bones: ["peq"], laser: [-1.9, 10.7, -36], ir: true } } }];
SLOTS.rattler = [of("m4a1", "optic"), { slot: "muzzle", name: "총구", none: { name: "세 갈래 소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "SIG SRD762-QD", note: "아음속탄과 함께 쓰면 가장 조용하다. 총이 길고 무거워진다.", w: 0.5, bones: ["supp"], kick: 0.88, time: 0.02, near: 16, long: 13.6 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-3.75, 6.2, -31.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [0.6, 10.2, -28.8], ir: true } } }];
SLOTS.mp7 = [{ slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: FLIP, bones: ["irUp"], sight: [0, 11.3, 6.2], eye: 10, ads: 1.25, time: 0.025, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2", "irDn"], sight: [0, 11.76, -4.4], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps", "irDn"], sight: [0, 12.8, -4], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "muzzle", name: "총구", none: { name: "소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "B&T Rotex-II", note: S, w: 0.5, bones: ["supp"], kick: 0.88, time: 0.02, near: 11, long: 14 } } }, { slot: "grip", name: "앞손잡이", none: { name: "접음", note: "몸 밑에 붙여 둔다. 몸통을 받쳐 쥔다.", bones: ["gripUp"], kick: 1.08 }, list: { fold: { name: "펴기", note: "곧게 내려온 손잡이를 쥔다. 덜 튄다.", w: 0, bones: ["gripDn"] } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.8, 5.1, -23.2] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-3.8, 5.7, -20], ir: true } } }];
SLOTS.p90 = [{ slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: FLIP, bones: ["irUp"], sight: [0, 14.8, -2.6], eye: 12, ads: 1.25, time: 0.025, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2", "irDn"], sight: [0, 15.24, -9], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps", "irDn"], sight: [0, 16.28, -9], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "muzzle", name: "총구", none: { name: "소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "Gemtech SFN-57", note: S, w: 0.45, bones: ["supp"], kick: 0.9, time: 0.02, near: 12, long: 16 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [5, 9.6, -21.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-5, 10.1, -17.7], ir: true } } }];
SLOTS.gl06 = [{ slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: FLIP, bones: ["irUp"], sight: [0, 12.2, -3.8], eye: 14, ads: 1.3, time: 0.02, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2"], sight: [0, 12.04, -7], glass: [2.36, 2.36, -2.4], round: true } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [5, 3.9, -29.1] } } }];
SLOTS.benelli = [{ slot: "optic", name: "조준경", none: { name: "둥근 가늠구멍", note: "뒤의 구멍으로 앞 기둥을 본다.", bones: ["iron"], sight: [0, 8.1, -3.7], eye: 19 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.2, bones: ["t2"], sight: [0, 10, -9.6], eye: 25, glass: [2.36, 2.36, -2.4], round: true, ads: 0.85, time: -0.01 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.3, 2.4, -60.6] } } }, of("r870", "shells")];
SLOTS.p320 = [{ slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "어두워도 빛나는 점 셋.", bones: [] }, list: { rmr: { name: "SIG ROMEO1 Pro", note: "슬라이드 위의 붉은 점.", w: 0.03, bones: ["rmr"], sight: [0, 6.45, -1.7], eye: 45, glass: [2.1, 1.9, 0], ads: 0.8, time: 0.01 } } }, { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "SIG SRD9", note: S, w: 0.33, bones: ["supp"], kick: 0.86, time: 0.03, near: 11, long: 16.8 } } }, of("glock17", "light")];
SLOTS.usp45 = [{ slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "SilencerCo Osprey 45", note: "네모난 통이 아래로 처져 가늠자를 가리지 않는다. .45는 느린 탄이라 아주 조용하다.", w: 0.32, bones: ["supp"], kick: 0.84, time: 0.03, near: 8, long: 17.9 } } }, { slot: "light", name: "라이트", none: DARK, list: { utl: { name: "HK UTL", note: "USP의 홈에 맞는 전용 라이트.", w: 0.1, bones: ["light"], lamp: [0, -0.95, -17] } } }];
/** 처음 달려 있는 것. 총의 숫자(arms.ts)는 이 상태가 기준이다. */
export const STOCK = KIT.parts as Partial<Record<GunId, Parts>>;
const BUILT: Partial<Record<GunId, Part>> = { taser7: { name: "", note: "", w: 0, bones: [], lamp: [0, -0.3, -13.8], laser: [0, -0.3, -13.8] } };
/** 달린 것들 (빈 자리의 기본 가늠자까지). */
export function fitted(id: GunId, p?: Parts): Part[] { const l = (SLOTS[id] ?? []).map((s): Part => { const k = p?.[s.slot]; return (k && s.list[k]) || { w: 0, ...s.none }; }); if (BUILT[id]) l.push(BUILT[id]!); return l; }
/** 그 자리에 그 총이 가질 수 없는 이름은 버린다 (오래된 저장이나 잘못된 값). */
export function clean(id: GunId, p?: Parts): Parts { const o: Parts = {}; for (const s of SLOTS[id] ?? []) { const k = p?.[s.slot]; if (k && s.list[k]) o[s.slot] = k; } return o; }
const mass = (id: GunId, p?: Parts) => fitted(id, p).reduce((n, q) => n + q.w, 0), memo = new Map<string, Gun>();
const key = (id: GunId, p?: Parts) => `${id}|${(SLOTS[id] ?? []).map((s) => p?.[s.slot] ?? "").join("|")}`;
/** 부품까지 셈한 총의 숫자. 부품이 적히지 않은 총(용의자의 것)은 기본값 그대로다. */
export function tuned(id: GunId, p?: Parts): Gun {
  const G = GUNS[id]; if (!p || !SLOTS[id]) return G; const k = key(id, p), hit = memo.get(k); if (hit) return hit;
  const l = fitted(id, p), base = fitted(id, STOCK[id]), prod = (f: "kick" | "hip" | "ads" | "zoom") => l.reduce((n, q) => n * (q[f] ?? 1), 1) / base.reduce((n, q) => n * (q[f] ?? 1), 1), dw = mass(id, p) - mass(id, STOCK[id]), dt = l.reduce((n, q) => n + (q.time ?? 0), 0) - base.reduce((n, q) => n + (q.time ?? 0), 0), near = l.find((q) => q.near)?.near;
  const o: Gun = { ...G, kick: G.kick * prod("kick"), hip: G.hip * prod("hip"), ads: G.ads * prod("ads"), zoom: 1 + (G.zoom - 1) * prod("zoom"), adsTime: Math.max(0.08, G.adsTime + dt + dw * 0.05), weight: Math.round((G.weight + dw) * 100) / 100, near, loud: near ? G.loud * 0.45 : G.loud };
  memo.set(k, o); return o;
}
/** 안 보이는 뼈. 부품이 적히지 않은 총은 맨 총으로 그린다. */
const gone = new Map<string, Set<string>>();
export function hidden(id: string, p?: Parts): Set<string> {
  const g = id as GunId, k = key(g, p); let s = gone.get(k); if (s) return s; s = new Set<string>(); for (const d of SLOTS[g] ?? []) { for (const q of Object.values(d.list)) q.bones.forEach((b) => s!.add(b)); d.none.bones.forEach((b) => s!.add(b)); } for (const q of fitted(g, p)) q.bones.forEach((b) => s!.delete(b)); gone.set(k, s); return s;
}
export interface Fit { sight?: [number, number, number]; eye?: number; glass?: [number, number, number]; round: boolean; ring: boolean; long: number; lamp?: [number, number, number]; laser?: [number, number, number]; ir: boolean; quiet: boolean; grip: string }
const fits = new Map<string, Fit>();
/** 그리는 쪽과 빛이 쓰는 자리들. */
export function fit(id: GunId, p?: Parts): Fit {
  const k = key(id, p); let f = fits.get(k); if (f) return f; const l = fitted(id, p), o = l.find((q) => q.sight), z = l.find((q) => q.laser);
  f = { sight: o?.sight, eye: o?.eye, glass: o?.glass, round: !!o?.round, ring: !!o?.ring, long: l.reduce((n, q) => n + (q.long ?? 0), 0), lamp: l.find((q) => q.lamp)?.lamp, laser: z?.laser, ir: !!z?.ir, quiet: l.some((q) => q.near), grip: p?.grip ?? "" }; fits.set(k, f); return f;
}
/** 팀원에게 적힌 장비. 모르는 값은 처음 것으로 되돌린다. */
export function crewOf(k: Kit, name: string, gun: GunId): Crew {
  const c = k.crew?.[name], main = c && CREWED.includes(c.main) ? c.main : gun, ammo = c && GUNS[main].ammo.includes(c.ammo) ? c.ammo : GUNS[main].ammo[0];
  return { main, ammo, vest: c && c.vest in VESTS ? c.vest : "plate", helmet: c?.helmet !== false, mask: !!c?.mask, face: !!c?.face, tool: c?.tool && c.tool in TOOLS && fits870(c.tool, main) ? c.tool : "none", parts: Object.fromEntries(MAINS.map((g) => [g, clean(g, c?.parts?.[g] ?? STOCK[g])])) };
}
/** 팀원이 지는 무게. 섬광탄 둘을 가진다. */
export const crewLoad = (c: Crew, k: Kit): number => weightOf({ ...KIT, main: c.main, vest: c.vest, helmet: c.helmet, mask: c.mask, face: c.face, tool: c.tool, bangs: 2, aux: k.aux === "nvg" && k.helmet ? "nvg" : "none" }, tuned(c.main, c.parts[c.main] ?? {}).weight);
/** 무게에 따른 걸음 (1이 맨몸쯤). */
export const stride = (kg: number): number => 1.06 - kg * 0.0095;
/** 가진 것 모두의 무게. */
export const loadOf = (k: Kit): number => weightOf(k, tuned(k.main, k.parts?.[k.main] ?? {}).weight, tuned(sideOf(k), k.parts?.[sideOf(k)] ?? {}).weight);
/** 고른 권총. 모르는 것이면 글록. */
export function sideOf(k: Kit): GunId { return k.side && SIDES.includes(k.side) ? k.side : "glock17"; }
