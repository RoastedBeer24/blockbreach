// 총의 부품. 자리마다 하나씩 고르고, 모두 뗄 수도 있다. 고른 것에 따라 무게, 반동, 조준, 소리가 달라진다.
import { GUNS, KIT, VESTS, weightOf, type Crew, type Gun, type GunId, type Kit, fits870, TOOLS } from "./arms";
/** 고를 수 있는 주무기. */
export const MAINS: GunId[] = ["mp5a5", "mp5sd", "mp7", "ump45", "p90", "thompson", "m4a1", "hk416", "g36c", "rattler", "x95", "k2", "scarh", "sr25", "garand", "r870", "m590m", "benelli", "ksg", "r870bb", "vks", "gl06"];
/** 장비 창에서 묶어 보이는 갈래. */
export const KINDS: [string, GunId[]][] = [["기관단총", ["mp5a5", "mp5sd", "mp7", "ump45", "p90", "thompson"]], ["소총", ["m4a1", "hk416", "g36c", "rattler", "x95", "k2", "scarh", "sr25", "garand"]], ["산탄총", ["r870", "m590m", "benelli", "ksg"]], ["비살상", ["r870bb", "vks", "gl06"]]];
/** 팀원이 고를 수 있는 주무기. 한 발씩 넣는 발사기는 사람만 든다. */
export const CREWED: GunId[] = MAINS.filter((g) => g !== "gl06");
/** 고를 수 있는 권총. */
export const SIDES: GunId[] = ["glock17", "p320", "staccato", "fiveseven", "usp45", "m1911", "python", "deagle"];
export type Slot = "rail" | "optic" | "muzzle" | "grip" | "light" | "laser" | "shells" | "mag" | "stock";
/** 배율 조준경: 가장 낮은 배율과 높은 배율, 뒤 렌즈의 반지름(cm)과 무늬. flip이면 옆으로 젖혀 배율을 끈다. */
export interface Scope { min: number; max: number; r: number; ret: "ring" | "chevron" | "cross"; flip?: boolean }
export type Parts = Partial<Record<Slot, string>>;
export interface Part {
  name: string; note: string; /** 무게(kg) */ w: number; /** 보이는 뼈 */ bones: string[];
  /** 곱해지는 값 */ kick?: number; hip?: number; ads?: number; /** 더해지는 조준 시간(초) */ time?: number; zoom?: number; /** 총성이 닿는 거리(미터) */ near?: number;
  /** 조준축과 눈까지의 거리(cm) */ sight?: [number, number, number]; eye?: number; /** 유리: [폭, 높이, 앞뒤], 둥근가, 무늬 */ glass?: [number, number, number]; round?: boolean; ring?: boolean;
  /** 총구가 앞으로 나오는 길이(cm) */ long?: number; /** 빛과 레이저가 나오는 자리(cm) */ lamp?: [number, number, number]; laser?: [number, number, number]; ir?: boolean;
  /** 배율 */ scope?: Scope; /** 장탄 수와 가져가는 탄창의 수, 장전 시간에 곱하는 값 */ mag?: number; mags?: number; slow?: number; /** 이 자리가 채워져야 달 수 있다 */ needs?: Slot;
}
interface SlotDef { slot: Slot; name: string; /** 아무것도 달지 않을 때 */ none: Omit<Part, "w"> & { w?: number }; list: Record<string, Part> }
const S = "소리와 불꽃이 줄어 멀리 있는 사람이 듣지 못한다. 총이 길고 무거워진다.";
/** AR 계열의 윗레일에 얹는 배율 조준경 셋. 렌즈 안만 커진다. */
const FAR: Record<string, Part> = {
  g33: { name: "EXPS3 + EOTech G33", note: "3배 배율경을 뒤에 단다. 겨눈 채 휠이나 U로 젖히면 그냥 EXPS3다.", w: 0.62, bones: ["exps2", "g33m", "g33", "irDn"], sight: [0, 13.1, 5.85], eye: 8.8, glass: [2.9, 2.5, -14.9], ring: true, time: 0.012, ads: 0.95, zoom: 0.6, scope: { min: 1, max: 3, r: 1.5, ret: "ring", flip: true } },
  acog: { name: "Trijicon ACOG 4x32", note: "늘 4배다. 먼 데는 또렷하지만 방 안에서는 좁고 느리다.", w: 0.43, bones: ["acog", "irDn"], sight: [0, 13.1, 3.1], eye: 7, time: 0.05, ads: 0.62, hip: 1.05, zoom: 0.3, scope: { min: 4, max: 4, r: 1.16, ret: "chevron" } },
  razor: { name: "Vortex Razor 1-6x24", note: "겨눈 채 휠로 1배에서 6배까지 돌린다. 가장 멀리 보지만 무겁고 겨누기 느리다.", w: 0.81, bones: ["razor", "dial", "irDn"], sight: [0, 13.1, 6.95], eye: 8.2, time: 0.052, ads: 0.6, hip: 1.06, zoom: 0.3, scope: { min: 1, max: 6, r: 1.9, ret: "cross" } },
};
const ACRO = (y: number, z: number): Part => ({ name: "Aimpoint ACRO P-2", note: "앞뒤가 유리로 막혀 먼지와 비가 들지 않는다. 창이 작다.", w: 0.06, bones: ["acro"], sight: [0, y, z], eye: 45, glass: [2, 1.75, 2.36], ads: 0.8, time: 0.012 });
const DRUM: SlotDef = { slot: "mag", name: "탄창", none: { name: "기본 30발", note: "", bones: ["mag"] }, list: { d60: { name: "Magpul D-60", note: "60발 드럼. 오래 쏘지만 무겁고 갈기 느리다. 셋만 가져간다.", w: 0.83, bones: ["drum"], mag: 60, mags: 2, slow: 1.22, time: 0.015, hip: 1.05 } } };
const FOLD = "짧아져 문과 차에서 빨리 겨눈다. 어깨에 대지 못해 크게 튄다.";
export const SLOTS: Partial<Record<GunId, SlotDef[]>> = {
  m4a1: [
    { slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: "가볍지만 조준이 조금 느리다.", bones: ["irUp"], sight: [0, 12.6, 4.3], eye: 11.5, ads: 1.25, time: 0.03, zoom: 0.94 }, list: {
      t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2", "irDn"], sight: [0, 13.02, -6.4], glass: [2.36, 2.36, -2.4], round: true },
      exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps", "irDn"], sight: [0, 13.1, -5.2], glass: [2.9, 2.5, -0.6], ring: true, time: -0.025, ads: 1.1 }, ...FAR } },
    { slot: "muzzle", name: "총구", none: { name: "소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "SureFire SOCOM556-RC2", note: S, w: 0.48, bones: ["supp"], kick: 0.9, time: 0.02, near: 17, long: 12 } } },
    { slot: "grip", name: "앞손잡이", none: { name: "없음", note: "덮개를 바로 쥔다.", bones: [] }, list: { vfg: { name: "BCM 수직 손잡이", note: "반동을 가장 잘 누른다.", w: 0.08, bones: ["vfg"], kick: 0.86, time: 0.01 }, afg: { name: "Magpul AFG2", note: "반동과 겨누는 빠르기를 고루 돕는다.", w: 0.08, bones: ["afg"], kick: 0.93, hip: 0.95, time: -0.012 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.15, 6.2, -47] } } },
    { slot: "laser", name: "레이저", none: { name: "없음", note: "", bones: [] }, list: { peq: { name: "AN/PEQ-15", note: "보이는 레이저와, 야간투시경으로만 보이는 적외선.", w: 0.21, bones: ["peq"], laser: [-1.9, 10.7, -40], ir: true } } }, DRUM,
    { slot: "stock", name: "개머리판", none: { name: "Colt 네 자리", note: "기본 개머리판.", bones: ["stk"] }, list: { ctr: { name: "Magpul CTR", note: "흔들리지 않게 조이는 개머리판. 덜 튀고 뺨이 잘 붙는다.", w: 0.04, bones: ["ctr"], kick: 0.93, ads: 0.95 } } },
  ],
  mp5a5: [
    { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "둥근 가늠구멍. 가볍다.", bones: [], sight: [0, 10.4, 5.6], eye: 10.5, ads: 1.25, time: 0.03, zoom: 0.94 }, list: {
      t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.2, bones: ["mount", "t2"], sight: [0, 13.59, -4.2], glass: [2.36, 2.36, -2.4], round: true },
      exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.39, bones: ["mount", "exps"], sight: [0, 13.65, -4.2], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
    { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "Rugged Obsidian 9", note: S, w: 0.33, bones: ["supp"], kick: 0.9, time: 0.02, near: 12, long: 15 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.75, 4.6, -33.6] } } },
    { slot: "laser", name: "레이저", none: { name: "없음", note: "", bones: [] }, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-3.8, 5.2, -31], ir: true } } },
    { slot: "stock", name: "개머리판", none: { name: "뽑음", note: "어깨에 단단히 댄다.", bones: ["stk"] }, list: { fold: { name: "밀어 넣음", note: FOLD, w: 0, bones: ["stk2"], kick: 1.35, ads: 1.25, time: -0.03 } } },
  ],
  r870: [
    { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "고리 가늠자.", bones: ["iron"], sight: [0, 7.3, -3.6], eye: 19 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.2, bones: ["t2"], sight: [0, 10.19, -9.6], eye: 25, glass: [2.36, 2.36, -2.4], round: true, ads: 0.85, time: -0.01 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [2.95, 3.1, -65] } } },
    { slot: "laser", name: "레이저", none: { name: "없음", note: "", bones: [] }, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.16, bones: ["peq"], laser: [-3.1, 3.1, -63.5], ir: true } } },
    { slot: "shells", name: "옆 탄띠", none: { name: "없음", note: "여섯 발을 덜 가진다. 가볍다.", bones: [] }, list: { side: { name: "여섯 발 탄띠", note: "총 옆에서 바로 뽑아 넣는다.", w: 0.38, bones: ["saddle", "c0", "c1", "c2", "c3", "c4", "c5"] } } },
  ],
  glock17: [
    { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "흰 점 셋.", bones: [] }, list: { rmr: { name: "Trijicon RMR", note: "슬라이드 위의 붉은 점.", w: 0.03, bones: ["rmr"], sight: [0, 5.9, -1.55], eye: 45, glass: [2, 1.7, 0], ads: 0.8, time: 0.01 }, acro: ACRO(6.35, -0.5) } },
    { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "Rugged Obsidian 9", note: S, w: 0.33, bones: ["supp"], kick: 0.86, time: 0.03, near: 11, long: 17 } } },
    { slot: "light", name: "라이트", none: { name: "없음", note: "가볍다. 어두운 곳에서는 보이지 않는다.", bones: [] }, list: { x300: { name: "SureFire X300", note: "흰 빛.", w: 0.11, bones: ["light"], lamp: [0, -0.85, -16.9] }, x400: { name: "SureFire X400", note: "흰 빛과 붉은 레이저.", w: 0.14, bones: ["light", "peq"], lamp: [0, -0.85, -16.9], laser: [0, -2.9, -14] } } },
    { slot: "mag", name: "탄창", none: { name: "기본 17발", note: "", bones: ["mag"] }, list: { l33: { name: "Glock 33발", note: "손잡이 밑으로 길게 내려온다. 하나만 더 가져간다.", w: 0.24, bones: ["magL"], mag: 33, mags: 1, slow: 1.08, time: 0.008 } } },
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
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.25, 6.2, -40.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "AN/PEQ-15", note: "보이는 레이저와, 야간투시경으로만 보이는 적외선.", w: 0.21, bones: ["peq"], laser: [-1.9, 10.7, -36], ir: true } } }, { ...DRUM, none: { ...DRUM.none, bones: ["mag"] } }];
SLOTS.rattler = [of("m4a1", "optic"), { slot: "muzzle", name: "총구", none: { name: "세 갈래 소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "SIG SRD762-QD", note: "아음속탄과 함께 쓰면 가장 조용하다. 총이 길고 무거워진다.", w: 0.5, bones: ["supp"], kick: 0.88, time: 0.02, near: 16, long: 13.6 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-3.75, 6.2, -31.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [0.6, 10.2, -28.8], ir: true } } }, { slot: "stock", name: "개머리판", none: { name: "폄", note: "어깨에 단단히 댄다.", bones: ["stk"] }, list: { fold: { name: "접음", note: FOLD, w: 0, bones: ["stk2"], kick: 1.42, ads: 1.3, time: -0.035 } } }];
SLOTS.mp7 = [{ slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: FLIP, bones: ["irUp"], sight: [0, 11.3, 6.2], eye: 10, ads: 1.25, time: 0.025, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2", "irDn"], sight: [0, 11.76, -4.4], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps", "irDn"], sight: [0, 12.8, -4], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "muzzle", name: "총구", none: { name: "소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "B&T Rotex-II", note: S, w: 0.5, bones: ["supp"], kick: 0.88, time: 0.02, near: 11, long: 14 } } }, { slot: "grip", name: "앞손잡이", none: { name: "접음", note: "몸 밑에 붙여 둔다. 몸통을 받쳐 쥔다.", bones: ["gripUp"], kick: 1.08 }, list: { fold: { name: "펴기", note: "곧게 내려온 손잡이를 쥔다. 덜 튄다.", w: 0, bones: ["gripDn"] } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.8, 5.1, -23.2] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-3.8, 5.7, -20], ir: true } } }, { slot: "mag", name: "탄창", none: { name: "기본 40발", note: "", bones: ["mag"] }, list: { m20: { name: "짧은 20발", note: "손잡이 밑으로 나오지 않아 가볍고 빨리 간다. 다섯을 더 가져간다.", w: -0.17, bones: ["magS"], mag: 20, mags: 5, slow: 0.9, time: -0.012 } } },
  { slot: "stock", name: "개머리판", none: { name: "뽑음", note: "어깨에 단단히 댄다.", bones: ["stk"] }, list: { fold: { name: "밀어 넣음", note: FOLD, w: 0, bones: ["stk2"], kick: 1.3, ads: 1.25, time: -0.025 } } }];
SLOTS.p90 = [{ slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: FLIP, bones: ["irUp"], sight: [0, 14.8, -2.6], eye: 12, ads: 1.25, time: 0.025, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2", "irDn"], sight: [0, 15.24, -9], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps", "irDn"], sight: [0, 16.28, -9], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "muzzle", name: "총구", none: { name: "소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "Gemtech SFN-57", note: S, w: 0.45, bones: ["supp"], kick: 0.9, time: 0.02, near: 12, long: 16 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [5, 9.6, -21.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-5, 10.1, -17.7], ir: true } } }];
SLOTS.gl06 = [{ slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: FLIP, bones: ["irUp"], sight: [0, 12.2, -3.8], eye: 14, ads: 1.3, time: 0.02, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2"], sight: [0, 12.04, -7], glass: [2.36, 2.36, -2.4], round: true } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [5, 3.9, -29.1] } } }];
SLOTS.benelli = [{ slot: "optic", name: "조준경", none: { name: "둥근 가늠구멍", note: "뒤의 구멍으로 앞 기둥을 본다.", bones: ["iron"], sight: [0, 8.1, -3.7], eye: 19 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.2, bones: ["t2"], sight: [0, 10, -9.6], eye: 25, glass: [2.36, 2.36, -2.4], round: true, ads: 0.85, time: -0.01 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.3, 2.4, -60.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.16, bones: ["peq"], laser: [-3.2, 2.4, -60.5], ir: true } } }, of("r870", "shells")];
SLOTS.p320 = [{ slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "어두워도 빛나는 점 셋.", bones: [] }, list: { rmr: { name: "SIG ROMEO1 Pro", note: "슬라이드 위의 붉은 점.", w: 0.03, bones: ["rmr"], sight: [0, 6.45, -1.7], eye: 45, glass: [2.1, 1.9, 0], ads: 0.8, time: 0.01 }, acro: ACRO(6.75, -0.4) } }, { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "SIG SRD9", note: S, w: 0.33, bones: ["supp"], kick: 0.86, time: 0.03, near: 11, long: 16.8 } } }, of("glock17", "light")];
SLOTS.usp45 = [{ slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "흰 점 셋.", bones: [] }, list: { acro: { ...ACRO(6.7, -0.4), note: "슬라이드를 깎아 얹었다. 앞뒤가 유리로 막혀 먼지와 비가 들지 않는다." } } }, { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "SilencerCo Osprey 45", note: "네모난 통이 아래로 처져 가늠자를 가리지 않는다. .45는 느린 탄이라 아주 조용하다.", w: 0.32, bones: ["supp"], kick: 0.84, time: 0.03, near: 8, long: 17.9 } } }, { slot: "light", name: "라이트", none: DARK, list: { utl: { name: "HK UTL", note: "USP의 홈에 맞는 전용 라이트.", w: 0.1, bones: ["light"], lamp: [0, -0.95, -17] } } }];
SLOTS.sr25 = [of("m4a1", "optic"), { slot: "muzzle", name: "총구", none: { name: "QDC 소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "KAC MCQ-PRT 7.62", note: S, w: 0.55, bones: ["supp"], kick: 0.86, time: 0.025, near: 19, long: 15.6 } } }, of("m4a1", "grip"),
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.15, 6.2, -50.4] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "AN/PEQ-15", note: "보이는 레이저와, 야간투시경으로만 보이는 적외선.", w: 0.21, bones: ["peq"], laser: [-1.9, 10.7, -46.6], ir: true } } }];
SLOTS.mp5sd = SLOTS.mp5a5!.filter((s) => s.slot !== "muzzle");
SLOTS.ump45 = [{ slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "둥근 울 속의 기둥. 가볍다.", bones: [], sight: [0, 10.6, 5.7], eye: 10.5, ads: 1.25, time: 0.03, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2"], sight: [0, 13.26, -6.4], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps"], sight: [0, 13.34, -6.4], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "SilencerCo Omega 45K", note: ".45는 느린 탄이라 소음기를 달면 아주 조용하다. 총이 길어진다.", w: 0.34, bones: ["supp"], kick: 0.88, time: 0.02, near: 9, long: 16.2 } } },
  { slot: "grip", name: "앞손잡이", none: { name: "없음", note: "몸통 앞을 바로 쥔다.", bones: [] }, list: { stub: { name: "HK 수직 손잡이", note: "반동을 잘 누른다.", w: 0.09, bones: ["stub"], kick: 0.87, time: 0.01 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.95, 5.6, -32.4] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-3.9, 5.7, -30.5], ir: true } } },
  { slot: "stock", name: "개머리판", none: { name: "폄", note: "어깨에 단단히 댄다.", bones: ["stk"] }, list: { fold: { name: "접음", note: FOLD, w: 0, bones: ["stk2"], kick: 1.4, ads: 1.3, time: -0.035 } } }];
SLOTS.m590m = [{ slot: "optic", name: "조준경", none: { name: "고리 가늠자", note: "큰 구멍으로 주황 기둥을 본다.", bones: ["iron"], sight: [0, 7.3, -3.6], eye: 19 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.2, bones: ["t2"], sight: [0, 10.14, -9.6], eye: 25, glass: [2.36, 2.36, -2.4], round: true, ads: 0.85, time: -0.01 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [2.95, 3.1, -63.2] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.16, bones: ["peq"], laser: [-3.1, 3.1, -61.7], ir: true } } }];
SLOTS.staccato = [{ slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "앞은 초록 광섬유.", bones: [] }, list: { rmr: { name: "Leupold DeltaPoint Pro", note: "슬라이드 위의 붉은 점. 창이 넓다.", w: 0.05, bones: ["rmr"], sight: [0, 6.4, -1.6], eye: 45, glass: [2.15, 1.9, 0], ads: 0.8, time: 0.01 }, acro: ACRO(6.65, -0.4) } }, { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "SureFire Ryder 9-Ti", note: S, w: 0.27, bones: ["supp"], kick: 0.86, time: 0.03, near: 11, long: 16.8 } } }, of("glock17", "light")];
// 넷째 묶음. 레일이 없는 총에는 레일에 다는 것을 두지 않는다: 개런드와 톰슨은 그 시절의 것만, K2는 레일 덮개를 달아야 조준경과 라이트가 올라간다
SLOTS.garand = [{ slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { cone: { name: "M2 원뿔 소염기", note: "불꽃을 가리고 조금 덜 튄다. 총이 더 길어진다.", w: 0.1, bones: ["cone"], kick: 0.93, time: 0.008, long: 7.9 } } },
  { slot: "stock", name: "개머리판", none: { name: "맨 나무", note: "가볍다.", bones: [] }, list: { cheek: { name: "가죽 뺨받침", note: "저격형에 쓰던 것. 뺨이 단단히 붙어 더 잘 맞고 덜 흔들린다.", w: 0.24, bones: ["cheek"], ads: 0.86, kick: 0.96 }, sack: { name: "천 탄주머니", note: "개머리판에 씌운다. 클립 둘을 더 가져간다.", w: 0.62, bones: ["sack"], mag: 8, mags: 10 } } }];
const RAILED = { needs: "rail" as Slot };
SLOTS.k2 = [{ slot: "rail", name: "덮개", none: { name: "공장 덮개", note: "플라스틱 덮개. 가늠자로 겨눈다. 조준경이나 라이트는 달 수 없다.", bones: ["hg"] }, list: { kit: { name: "레일 덮개", note: "네 면 레일과 몸통 위의 레일. 조준경, 라이트, 레이저, 앞손잡이를 달 수 있다.", w: 0.38, bones: ["hgr", "top"] } } },
  { slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "두 귀 사이의 구멍으로 둥근 울 속의 기둥을 본다.", bones: [], sight: [0, 10.9, 4.2], eye: 11 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2"], sight: [0, 13.24, -6.4], eye: 21, glass: [2.36, 2.36, -2.4], round: true, ads: 0.8, time: -0.02, ...RAILED }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps"], sight: [0, 13.32, -5.2], eye: 21, glass: [2.9, 2.5, -0.6], ring: true, time: -0.045, ads: 0.88, ...RAILED } } },
  { slot: "grip", name: "앞손잡이", none: { name: "없음", note: "덮개를 바로 쥔다.", bones: [] }, list: { vfg: { name: "BCM 수직 손잡이", note: "반동을 가장 잘 누른다.", w: 0.08, bones: ["vfg"], kick: 0.86, time: 0.01, ...RAILED } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.25, 6.2, -41.4], ...RAILED } } },
  { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "AN/PEQ-15", note: "보이는 레이저와, 야간투시경으로만 보이는 적외선.", w: 0.21, bones: ["peq"], laser: [-1.9, 10.92, -37.6], ir: true, ...RAILED } } },
  { slot: "stock", name: "개머리판", none: { name: "폄", note: "어깨에 단단히 댄다.", bones: ["stk"] }, list: { fold: { name: "접음", note: FOLD, w: 0, bones: ["stk2"], kick: 1.38, ads: 1.3, time: -0.035 } } }];
SLOTS.ksg = [{ slot: "optic", name: "조준경", none: { name: "접이식 가늠자", note: FLIP, bones: ["irUp"], sight: [0, 12.3, 5.5], eye: 10.5, ads: 1.2, time: 0.02, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2", "irDn"], sight: [0, 13.64, -4.4], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps", "irDn"], sight: [0, 13.72, -4], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "grip", name: "앞손잡이", none: { name: "없음", note: "펌프를 바로 쥔다.", bones: [] }, list: { kvfg: { name: "BCM 수직 손잡이", note: "펌프의 밑레일에 단다. 당기기 쉽고 덜 튄다.", w: 0.08, bones: ["kvfg"], kick: 0.9, time: 0.008 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.55, 7, -35.6] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-3.5, 7.1, -34], ir: true } } }];
SLOTS.g36c = [{ slot: "optic", name: "조준경", none: { name: "레일 가늠자", note: "레일에 얹은 구멍과 둥근 울. 가볍다.", bones: ["iron"], sight: [0, 12.8, 4.3], eye: 11, ads: 1.25, time: 0.03, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2"], sight: [0, 14.8, -6.4], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps"], sight: [0, 14.88, -5.6], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "muzzle", name: "총구", none: { name: "네 갈래 소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "B&T Rotex-X", note: S, w: 0.46, bones: ["supp"], kick: 0.9, time: 0.02, near: 18, long: 13.4 } } },
  { slot: "grip", name: "앞손잡이", none: { name: "없음", note: "덮개를 바로 쥔다.", bones: [] }, list: { gvfg: { name: "HK 수직 손잡이", note: "반동을 가장 잘 누른다.", w: 0.09, bones: ["vfg"], kick: 0.86, time: 0.01 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.9, 4.3, -37.4] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.14, bones: ["peq"], laser: [-3.9, 4.4, -35.6], ir: true } } },
  { slot: "stock", name: "개머리판", none: { name: "폄", note: "어깨에 단단히 댄다.", bones: ["stk"] }, list: { fold: { name: "접음", note: FOLD, w: 0, bones: ["stk2"], kick: 1.4, ads: 1.3, time: -0.035 } } }];
SLOTS.deagle = [{ slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "흰 점 셋.", bones: [] }, list: { t2: { name: "Aimpoint Micro T-2", note: "총열에 깎인 레일에 얹는다. 총열은 움직이지 않아 점이 튀지 않는다.", w: 0.1, bones: ["t2"], sight: [0, 10.4, -13.8], eye: 45, glass: [2.36, 2.36, -2.4], round: true, ads: 0.78, time: 0.015 } } },
  { slot: "muzzle", name: "총구", none: { name: "기본 총열", note: "", bones: [] }, list: { brake: { name: "반동 제어 총열", note: "앞의 구멍으로 가스를 위로 뿜어 덜 솟는다. 더 시끄럽지는 않지만 길다.", w: 0.12, bones: ["brake"], kick: 0.8, time: 0.01, long: 1.5 } } },
  { slot: "light", name: "라이트", none: DARK, list: { x300: { name: "SureFire X300", note: "흰 빛.", w: 0.11, bones: ["light"], lamp: [0, -0.85, -16.9] }, x400: { name: "SureFire X400", note: "흰 빛과 붉은 레이저.", w: 0.14, bones: ["light", "peq"], lamp: [0, -0.85, -16.9], laser: [0, -2.9, -14] } } }];
SLOTS.thompson = [{ slot: "mag", name: "탄창", none: { name: "기본 30발", note: "", bones: ["mag"] }, list: { t20: { name: "짧은 20발", note: "가볍고 빨리 간다. 다섯을 가져간다.", w: -0.24, bones: ["magS"], mag: 20, mags: 5, slow: 0.9, time: -0.012 } } }];
/** 처음 달려 있는 것. 총의 숫자(arms.ts)는 이 상태가 기준이다. */
SLOTS.scarh = [of("m4a1", "optic"), { slot: "muzzle", name: "총구", none: { name: "공장 소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "AAC 762-SDN", note: S, w: 0.57, bones: ["supp"], kick: 0.86, time: 0.025, near: 19, long: 15.8 } } }, of("m4a1", "grip"),
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [-4.15, 5.4, -43.8] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "AN/PEQ-15", note: "보이는 레이저와, 야간투시경으로만 보이는 적외선.", w: 0.21, bones: ["peq"], laser: [-1.9, 10.7, -40.2], ir: true } } }];
SLOTS.x95 = [{ slot: "optic", name: "조준경", none: { name: "레일 가늠자", note: "레일에 얹은 구멍과 기둥. 가볍다.", bones: ["iron"], sight: [0, 12, 4.2], eye: 11, ads: 1.25, time: 0.03, zoom: 0.94 }, list: { t2: { name: "Aimpoint Micro T-2", note: "작고 가벼운 붉은 점.", w: 0.13, bones: ["t2"], sight: [0, 14.05, -5], glass: [2.36, 2.36, -2.4], round: true }, exps: { name: "EOTech EXPS3", note: "넓은 창과 둥근 조준 무늬. 빨리 겨누지만 무겁다.", w: 0.32, bones: ["exps"], sight: [0, 14.13, -4.4], glass: [2.9, 2.5, -0.6], ring: true, time: -0.02, ads: 1.1 } } },
  { slot: "muzzle", name: "총구", none: { name: "새장 소염기", note: "기본 총구.", bones: [] }, list: { supp: { name: "B&T Rotex-X", note: S, w: 0.5, bones: ["supp"], kick: 0.88, time: 0.025, near: 17, long: 12.6 } } }, { slot: "grip", name: "앞손잡이", none: { name: "덮개", note: "덮개를 그대로 쥔다.", bones: [] }, list: { tvfg: { name: "BCM 수직 손잡이", note: "반동이 줄지만 조금 무겁다.", w: 0.09, bones: ["vfg"], kick: 0.9, time: 0.006 } } },
  { slot: "light", name: "라이트", none: DARK, list: { m600: { name: "SureFire M600", note: "멀리 비추는 흰 빛.", w: 0.16, bones: ["light"], lamp: [3.95, 4.9, -25.8] } } }, { slot: "laser", name: "레이저", none: NO, list: { peq: { name: "Steiner OTAL-C", note: "작은 레이저. 적외선도 낸다.", w: 0.16, bones: ["peq"], laser: [-3.95, 4.9, -23.8], ir: true } } }];
SLOTS.fiveseven = [{ slot: "optic", name: "조준경", none: { name: "기본 가늠자", note: "흰 점 셋.", bones: [] }, list: { rmr: { name: "Trijicon RMR", note: "슬라이드 위의 붉은 점.", w: 0.03, bones: ["rmr"], sight: [0, 6.4, -1.6], eye: 45, glass: [2.12, 1.9, 0], ads: 0.8, time: 0.01 } } }, { slot: "muzzle", name: "총구", none: { name: "기본 총구", note: "", bones: [] }, list: { supp: { name: "Gemtech SFN-57", note: S, w: 0.2, bones: ["supp"], kick: 0.86, time: 0.026, near: 11, long: 16 } } }, of("glock17", "light")];
SLOTS.m1911 = [{ slot: "mag", name: "탄창", none: { name: "기본 7발", note: "", bones: ["mag"] }, list: { w8: { name: "Wilson Combat 47D", note: "여덟 발. 손잡이 밑으로 고무 받침이 조금 나온다.", w: 0.03, bones: ["magS"], mag: 8, mags: 4 } } }];
SLOTS.python = [{ slot: "stock", name: "손잡이", none: { name: "호두나무 손잡이", note: "아래가 넓은 공장 손잡이.", bones: ["gripW"] }, list: { hogue: { name: "Hogue 고무 손잡이", note: "손가락 자리가 파여 덜 튀고 미끄러지지 않는다.", w: 0.02, bones: ["gripR"], kick: 0.86, ads: 1.04 } } }];
export const STOCK = KIT.parts as Partial<Record<GunId, Parts>>;
const BUILT: Partial<Record<GunId, Part>> = { taser7: { name: "", note: "", w: 0, bones: [], lamp: [0, -0.3, -13.8], laser: [0, -0.3, -13.8] } };
/** 달린 것들 (빈 자리의 기본 가늠자까지). */
export function fitted(id: GunId, p?: Parts): Part[] { const l = (SLOTS[id] ?? []).map((s): Part => { const k = p?.[s.slot]; return (k && s.list[k]) || { w: 0, ...s.none }; }); if (BUILT[id]) l.push(BUILT[id]!); return l; }
/** 그 자리에 그 총이 가질 수 없는 이름은 버린다 (오래된 저장이나 잘못된 값). */
export function clean(id: GunId, p?: Parts): Parts { const o: Parts = {}; for (const s of SLOTS[id] ?? []) { const k = p?.[s.slot]; if (k && s.list[k]) o[s.slot] = k; } for (const s of SLOTS[id] ?? []) { const q = o[s.slot] && s.list[o[s.slot]!].needs; if (q && !o[q]) delete o[s.slot]; } return o; }
const mass = (id: GunId, p?: Parts) => fitted(id, p).reduce((n, q) => n + q.w, 0), memo = new Map<string, Gun>();
const key = (id: GunId, p?: Parts) => `${id}|${(SLOTS[id] ?? []).map((s) => p?.[s.slot] ?? "").join("|")}`;
/** 부품까지 셈한 총의 숫자. 부품이 적히지 않은 총(용의자의 것)은 기본값 그대로다. */
export function tuned(id: GunId, p?: Parts): Gun {
  const G = GUNS[id]; if (!p || !SLOTS[id]) return G; const k = key(id, p), hit = memo.get(k); if (hit) return hit;
  const l = fitted(id, p), base = fitted(id, STOCK[id]), prod = (f: "kick" | "hip" | "ads" | "zoom") => l.reduce((n, q) => n * (q[f] ?? 1), 1) / base.reduce((n, q) => n * (q[f] ?? 1), 1), dw = mass(id, p) - mass(id, STOCK[id]), dt = l.reduce((n, q) => n + (q.time ?? 0), 0) - base.reduce((n, q) => n + (q.time ?? 0), 0), near = l.find((q) => q.near)?.near ?? G.near, slow = l.reduce((n, q) => n * (q.slow ?? 1), 1);
  const o: Gun = { ...G, kick: G.kick * prod("kick"), hip: G.hip * prod("hip"), ads: G.ads * prod("ads"), zoom: 1 + (G.zoom - 1) * prod("zoom"), adsTime: Math.max(0.08, G.adsTime + dt + dw * 0.05), weight: Math.round((G.weight + dw) * 100) / 100, mag: l.find((q) => q.mag)?.mag ?? G.mag, mags: l.find((q) => q.mag)?.mags ?? G.mags, reload: G.reload * slow, ...(G.dry ? { dry: G.dry * slow } : {}), near, loud: near && !G.near ? G.loud * 0.45 : G.loud };
  memo.set(k, o); return o;
}
/** 안 보이는 뼈. 부품이 적히지 않은 총은 맨 총으로 그린다. */
const gone = new Map<string, Set<string>>();
export function hidden(id: string, p?: Parts): Set<string> {
  const g = id as GunId, k = key(g, p); let s = gone.get(k); if (s) return s; s = new Set<string>(); for (const d of SLOTS[g] ?? []) { for (const q of Object.values(d.list)) q.bones.forEach((b) => s!.add(b)); d.none.bones.forEach((b) => s!.add(b)); } for (const q of fitted(g, p)) q.bones.forEach((b) => s!.delete(b)); if (g === "python") { s.add("mag"); s.add("shots"); } /* 장전기는 꽂는 동안에만 보인다 (view.ts) */ gone.set(k, s); return s;
}
export interface Fit { sight?: [number, number, number]; eye?: number; glass?: [number, number, number]; round: boolean; ring: boolean; long: number; lamp?: [number, number, number]; laser?: [number, number, number]; ir: boolean; quiet: boolean; grip: string; scope?: Scope; /** 기본이 아닌 탄창 */ box: string }
const fits = new Map<string, Fit>();
/** 그리는 쪽과 빛이 쓰는 자리들. */
export function fit(id: GunId, p?: Parts): Fit {
  const k = key(id, p); let f = fits.get(k); if (f) return f; const l = fitted(id, p), o = l.find((q) => q.sight), z = l.find((q) => q.laser);
  f = { sight: o?.sight, eye: o?.eye, glass: o?.glass, round: !!o?.round, ring: !!o?.ring, long: l.reduce((n, q) => n + (q.long ?? 0), 0), lamp: l.find((q) => q.lamp)?.lamp, laser: z?.laser, ir: !!z?.ir, quiet: l.some((q) => q.near) || !!GUNS[id]?.near, grip: p?.grip ?? "", scope: o?.scope, box: p?.mag ?? "" }; fits.set(k, f); return f;
}
/** 팀원에게 적힌 장비. 모르는 값은 처음 것으로 되돌린다. */
export function crewOf(k: Kit, name: string, gun: GunId): Crew {
  const c = k.crew?.[name], main = c && CREWED.includes(c.main) ? c.main : gun, ammo = c && GUNS[main].ammo.includes(c.ammo) ? c.ammo : GUNS[main].ammo[0];
  return { main, ammo, vest: c && c.vest in VESTS ? c.vest : "plate", helmet: c?.helmet !== false, mask: !!c?.mask, face: !!c?.face, tool: c?.tool && c.tool in TOOLS && fits870(c.tool, main) ? c.tool : !c && name === "베크" ? "camera" : "none", parts: Object.fromEntries(MAINS.map((g) => [g, clean(g, c?.parts?.[g] ?? STOCK[g])])) };
}
/** 팀원이 지는 무게. 섬광탄 둘을 가진다. */
export const crewLoad = (c: Crew, k: Kit): number => weightOf({ ...KIT, main: c.main, vest: c.vest, helmet: c.helmet, mask: c.mask, face: c.face, tool: c.tool, bangs: 2, aux: k.aux === "nvg" && k.helmet ? "nvg" : "none" }, tuned(c.main, c.parts[c.main] ?? {}).weight);
/** 무게에 따른 걸음 (1이 맨몸쯤). */
export const stride = (kg: number): number => 1.06 - kg * 0.0095;
/** 가진 것 모두의 무게. */
export const loadOf = (k: Kit): number => weightOf(k, tuned(k.main, k.parts?.[k.main] ?? {}).weight, tuned(sideOf(k), k.parts?.[sideOf(k)] ?? {}).weight);
/** 고른 권총. 모르는 것이면 글록. */
export function sideOf(k: Kit): GunId { return k.side && SIDES.includes(k.side) ? k.side : "glock17"; }
