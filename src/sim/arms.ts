// 총, 탄약, 방어구의 숫자. 실물의 장탄과 발사 속도를 따르고, 위력은 게임에 맞춰 정했다.
import type { Stuff } from "../maps/types";
export type AmmoId = "556fmj" | "556jhp" | "9fmj" | "9jhp" | "buck" | "bag" | "40sp" | "40cs" | "57ap" | "57sr" | "pava" | "oc" | "bola" | "46sx" | "46jsp" | "300sup" | "300sub" | "45jhp" | "45fmj" | "308tap" | "308fmj" | "38" | "762" | "3006ball" | "3006ap" | "50ae" | "357" | "54r" | "slug" | "dragon" | "taser" | "butt" | "mag" | "blade" | "axe" | "baton";
export interface Ammo { name: string; dmg: number; /** 소나무로 몇 센티미터를 뚫는가 */ pen: number; /** 방탄에 대한 힘: 0 권총탄, 1 소총탄 */ rifle: boolean; pellets: number; soft: number }
export const AMMO: Record<AmmoId, Ammo> = {
  "556fmj": { name: "5.56mm FMJ", dmg: 58, pen: 32, rifle: true, pellets: 1, soft: 0.92 },
  "556jhp": { name: "5.56mm JHP", dmg: 74, pen: 16, rifle: true, pellets: 1, soft: 0.7 },
  "9fmj": { name: "9mm FMJ", dmg: 34, pen: 18, rifle: false, pellets: 1, soft: 0.54 },
  "9jhp": { name: "9mm JHP", dmg: 45, pen: 9, rifle: false, pellets: 1, soft: 0.3 },
  buck: { name: "12게이지 벅샷", dmg: 17, pen: 8, rifle: false, pellets: 9, soft: 0.35 },
  "38": { name: ".38 스페셜", dmg: 38, pen: 10, rifle: false, pellets: 1, soft: 0.25 },
  "762": { name: "7.62x39mm", dmg: 64, pen: 42, rifle: true, pellets: 1, soft: 0.95 },
  "46sx": { name: "4.6mm AP SX", dmg: 30, pen: 15, rifle: false, pellets: 1, soft: 0.88 },
  "46jsp": { name: "4.6mm JSP", dmg: 38, pen: 8, rifle: false, pellets: 1, soft: 0.58 },
  "300sup": { name: ".300 BLK 125gr", dmg: 70, pen: 24, rifle: true, pellets: 1, soft: 0.84 },
  "300sub": { name: ".300 BLK 220gr 아음속", dmg: 58, pen: 17, rifle: false, pellets: 1, soft: 0.6 },
  "45jhp": { name: ".45 ACP JHP", dmg: 58, pen: 8, rifle: false, pellets: 1, soft: 0.28 },
  "45fmj": { name: ".45 ACP FMJ", dmg: 45, pen: 15, rifle: false, pellets: 1, soft: 0.48 },
  "308tap": { name: "7.62mm TAP 168gr", dmg: 96, pen: 25, rifle: true, pellets: 1, soft: 0.78 },
  "308fmj": { name: "7.62mm M80 FMJ", dmg: 80, pen: 50, rifle: true, pellets: 1, soft: 0.97 },
  "57ap": { name: "5.7mm SS190", dmg: 32, pen: 16, rifle: false, pellets: 1, soft: 0.86 },
  "57sr": { name: "5.7mm SS197SR", dmg: 42, pen: 8, rifle: false, pellets: 1, soft: 0.5 },
  "3006ball": { name: ".30-06 M2 볼", dmg: 104, pen: 62, rifle: true, pellets: 1, soft: 0.97 },
  "3006ap": { name: ".30-06 M2 철갑탄", dmg: 88, pen: 96, rifle: true, pellets: 1, soft: 1 },
  "50ae": { name: ".50 AE JHP", dmg: 88, pen: 22, rifle: false, pellets: 1, soft: 0.5 },
  "357": { name: ".357 매그넘 JHP", dmg: 76, pen: 17, rifle: false, pellets: 1, soft: 0.45 },
  "54r": { name: "7.62x54mmR", dmg: 90, pen: 54, rifle: true, pellets: 1, soft: 0.97 },
  slug: { name: "12게이지 슬러그", dmg: 112, pen: 26, rifle: false, pellets: 1, soft: 0.5 },
  "40sp": { name: "40mm 스펀지탄", dmg: 30, pen: 0, rifle: false, pellets: 1, soft: 0.5 },
  "40cs": { name: "40mm SPEDE-HEAT CS", dmg: 0, pen: 0, rifle: false, pellets: 1, soft: 0 },
  bag: { name: "빈백 40g", dmg: 26, pen: 0, rifle: false, pellets: 1, soft: 0.6 },
  pava: { name: "PAVA 가루탄", dmg: 4, pen: 0, rifle: false, pellets: 1, soft: 0.4 },
  oc: { name: "OC 최루액", dmg: 0, pen: 0, rifle: false, pellets: 1, soft: 0 },
  bola: { name: "케블라 줄 카세트", dmg: 0, pen: 0, rifle: false, pellets: 1, soft: 0 },
  butt: { name: "개머리판", dmg: 24, pen: 0, rifle: false, pellets: 1, soft: 0.5 },
  mag: { name: "탄창 바닥", dmg: 17, pen: 0, rifle: false, pellets: 1, soft: 0.45 },
  blade: { name: "나이프", dmg: 46, pen: 0, rifle: false, pellets: 1, soft: 0.45 },
  axe: { name: "도끼", dmg: 92, pen: 0, rifle: false, pellets: 1, soft: 0.6 },
  baton: { name: "삼단봉", dmg: 15, pen: 0, rifle: false, pellets: 1, soft: 0.7 },
  dragon: { name: "용의 숨결 탄", dmg: 7, pen: 0, rifle: false, pellets: 9, soft: 0.45 },
  taser: { name: "전극 카트리지", dmg: 0, pen: 0, rifle: false, pellets: 1, soft: 0 },
};
/** 재질 1센티미터가 소나무 몇 센티미터만큼 막는가. 석고벽은 두 장 사이가 비어 있어 두께에 견주어 거의 막지 못한다. */
export const HARD: Record<Stuff, number> = { wood: 1, plaster: 0.13, brick: 6.5, stone: 9, metal: 26, soil: 4, cloth: 0.22, ceramic: 2.4, glass: 0.4 };
/** 속이 빈 살림: 통짜가 아니라 얇은 판 두 겹만 막는다 (소나무 센티미터). */
export const HOLLOW: Record<string, number> = { fridge: 11, washer: 15, stove: 13, car: 24, van: 46, locker: 7, shelf_metal: 5, trash_can: 2, gun_rack: 9, ammo_crate: 26, range_booth: 60, garage_door: 3, breaker: 4, hood: 4, sofa: 6, sofa_dark: 6, armchair: 6, bed_double: 7, bed_single: 6, wardrobe: 5, dresser: 7, nightstand: 5, desk: 6, tv: 5, counter: 7, counter_sink: 8, upper_cabinet: 4, vanity: 7, toilet: 12, bathtub: 12, boxes: 3, plant: 1, hedge: 3, low_shelf: 7, coffee_corner: 7, desk_pc: 6 };
/** 문짝 한 겹의 버팀, 그리고 판이 뜯겨 나가기까지의 힘. */
export const DOORS: Record<string, { pen: number; panel: number; lock: number }> = { door_wood: { pen: 1.8, panel: 26, lock: 60 }, door_motel: { pen: 1.9, panel: 28, lock: 66 }, door_white: { pen: 1.6, panel: 22, lock: 50 }, door_front: { pen: 4.6, panel: 90, lock: 100 }, door_back: { pen: 3.4, panel: 60, lock: 85 }, door_bank: { pen: 2.4, panel: 34, lock: 80 }, door_steel: { pen: 14, panel: 1e9, lock: 260 } };
export type GunId = "m4a1" | "mp5a5" | "r870" | "r870bb" | "vks" | "hk416" | "rattler" | "mp7" | "p90" | "gl06" | "benelli" | "glock17" | "p320" | "usp45" | "sr25" | "mp5sd" | "ump45" | "m590m" | "staccato" | "garand" | "k2" | "ksg" | "g36c" | "deagle" | "thompson" | "scarh" | "x95" | "fiveseven" | "m1911" | "python" | "minimi" | "pkm" | "aa12" | "vector" | "glock18" | "masterkey" | "m320" | "hawk" | "baton" | "taser7" | "spray" | "bola" | "wasr10" | "m500" | "uzi" | "sawn" | "m10" | "knife" | "strongarm";
export interface Gun {
  name: string; cls: string; ammo: AmmoId[]; mag: number; mags: number; /** 분당 발사 수 */ rpm: number; auto: boolean;
  /** 조준하지 않을 때와 했을 때의 흩어짐(라디안) */ hip: number; ads: number; kick: number; reload: number; /** 약실까지 비었을 때 */ dry?: number; /** 한 발씩 넣는가 */ single?: boolean; weight: number; adsTime: number; zoom: number; loud: number; note: string; pistol?: boolean; pump?: number; spread?: number; /** 소음기를 달았을 때 총성이 닿는 거리(미터) */ near?: number; /** 총열 때문에 달라지는 탄의 힘 */ force?: number; /** 죽이지 않는 총 */ soft?: boolean; /** 쥐는 법과 동작이 같은 총 */ like?: GunId; /** 세 발씩 끊어 쏘는 자리가 있다 */ burst?: boolean; /** 여덟 발 클립을 통째로 넣는다. 다 쏘면 클립이 튀어 나온다 */ clip?: boolean; /** 탄창관이 둘이다 */ twin?: boolean; /** 노리쇠가 열린 채 쏜다: 약실에 남는 발이 없다 */ open?: boolean; /** 벨트로 먹인다. 길게 쏘고, 장전이 아주 길다 */ belt?: boolean;
}
/** 40mm 발사기에 함께 가져가는 탄의 수. */
export const SHELLS40: Partial<Record<AmmoId, number>> = { "40sp": 8, "40cs": 3 };
/** 몸을 때려 멈추는 탄. */
export const thumps = (a: AmmoId): boolean => a === "bag" || a === "40sp";
export const GUNS: Record<GunId, Gun> = {
  m4a1: { name: "Colt M4A1", cls: "소총", ammo: ["556jhp", "556fmj"], mag: 30, mags: 4, rpm: 800, auto: true, hip: 0.034, ads: 0.0022, kick: 0.0115, reload: 2.5, dry: 3, weight: 3.6, adsTime: 0.24, zoom: 1.3, loud: 1, note: "강하고 정확하다. 벽 너머의 사람까지 조심해야 한다." },
  mp5a5: { name: "HK MP5A5", cls: "기관단총", ammo: ["9jhp", "9fmj"], mag: 30, mags: 5, rpm: 800, auto: true, hip: 0.026, ads: 0.003, kick: 0.0066, reload: 2.5, dry: 3.5, weight: 3.1, adsTime: 0.19, zoom: 1.22, loud: 0.75, note: "반동이 작고 좁은 실내에서 다루기 쉽다. 방탄복에는 약하다." },
  r870: { name: "Remington 870", cls: "산탄총", ammo: ["buck", "dragon"], mag: 6, mags: 3, rpm: 75, auto: false, hip: 0.03, ads: 0.006, kick: 0.05, reload: 0.74, dry: 1.35, single: true, weight: 3.5, adsTime: 0.27, zoom: 1.15, loud: 1.1, note: "가까이서 한 발이면 끝난다. 잠긴 문도 쏘아 연다.", pump: 0.55, spread: 0.034 },
  r870bb: { name: "Remington 870 빈백", cls: "비살상 산탄총", ammo: ["bag"], mag: 6, mags: 3, rpm: 70, auto: false, hip: 0.032, ads: 0.0075, kick: 0.034, reload: 0.74, dry: 1.35, single: true, weight: 3.5, adsTime: 0.27, zoom: 1.15, loud: 0.8, note: "주머니탄으로 때려 주저앉힌다. 23m까지 쓸모 있고, 6m 안에서는 크게 다칠 수 있다.", pump: 0.55, soft: true, like: "r870" },
  vks: { name: "PepperBall VKS", cls: "비살상 발사기", ammo: ["pava"], mag: 15, mags: 5, rpm: 420, auto: false, hip: 0.03, ads: 0.008, kick: 0.004, reload: 2.4, dry: 2.4, weight: 2.8, adsTime: 0.2, zoom: 1.15, loud: 0.34, note: "맞으면 터지는 매운 가루탄. 한 발은 약하지만 거듭 맞으면 숨을 못 쉰다. 방독면에는 안 통한다.", soft: true, like: "m4a1" },
  glock17: { name: "Glock 17", cls: "권총", ammo: ["9jhp", "9fmj"], mag: 17, mags: 2, rpm: 420, auto: false, hip: 0.024, ads: 0.0045, kick: 0.017, reload: 1.8, dry: 2.1, weight: 0.9, adsTime: 0.15, zoom: 1.12, loud: 0.7, note: "빠르게 꺼내는 보조무기.", pistol: true },
  hk416: { name: "HK416 D10", cls: "소총", ammo: ["556jhp", "556fmj"], mag: 30, mags: 4, rpm: 850, auto: true, hip: 0.031, ads: 0.0027, kick: 0.0126, reload: 2.45, dry: 2.95, weight: 3.7, adsTime: 0.215, zoom: 1.28, loud: 1.12, note: "총열이 짧아 문과 복도에서 빨리 돌아간다. M4A1보다 시끄럽고 조금 더 튄다.", like: "m4a1" },
  rattler: { name: "SIG MCX Rattler", cls: "소총", ammo: ["300sup", "300sub"], mag: 30, mags: 4, rpm: 800, auto: true, hip: 0.029, ads: 0.0036, kick: 0.0142, reload: 2.4, dry: 2.9, weight: 3, adsTime: 0.18, zoom: 1.22, loud: 0.98, note: "가장 짧은 소총. 아음속탄에 소음기를 달면 거의 들리지 않는다.", like: "m4a1" },
  mp7: { name: "HK MP7A1", cls: "기관단총", ammo: ["46sx", "46jsp"], mag: 40, mags: 4, rpm: 950, auto: true, hip: 0.024, ads: 0.0031, kick: 0.0054, reload: 2.2, dry: 2.6, weight: 2.4, adsTime: 0.165, zoom: 1.2, loud: 0.68, note: "가볍고 40발을 넣는다. 작은 탄이 방탄복을 뚫지만 한 발의 힘은 약하다." },
  p90: { name: "FN P90", cls: "기관단총", ammo: ["57ap", "57sr"], mag: 50, mags: 3, rpm: 900, auto: true, hip: 0.0235, ads: 0.0032, kick: 0.0052, reload: 2.9, dry: 3.6, weight: 3, adsTime: 0.18, zoom: 1.22, loud: 0.7, note: "위에 얹은 탄창에 50발. 짧고 얌전해 오래 쏠 수 있다. 탄창을 가는 데 시간이 걸린다." },
  gl06: { name: "B&T GL06", cls: "비살상 발사기", ammo: ["40sp", "40cs"], mag: 1, mags: 7, rpm: 60, auto: false, hip: 0.026, ads: 0.0042, kick: 0.04, reload: 2.7, dry: 2.7, weight: 2.1, adsTime: 0.21, zoom: 1.2, loud: 0.62, note: "한 발씩 넣는 40mm 발사기. 스펀지탄은 멀리서도 정확히 주저앉히고, 최루탄은 창으로 쏘아 넣는다. B로 탄을 바꾼다.", soft: true },
  benelli: { name: "Benelli M4", cls: "산탄총", ammo: ["buck"], mag: 7, mags: 3, rpm: 220, auto: false, hip: 0.031, ads: 0.006, kick: 0.044, reload: 0.76, dry: 1.3, single: true, weight: 4.2, adsTime: 0.29, zoom: 1.15, loud: 1.1, note: "당기는 대로 나가는 반자동 산탄총. 펌프를 당기지 않는 대신 무겁다.", spread: 0.036, like: "r870" },
  p320: { name: "SIG P320", cls: "권총", ammo: ["9jhp", "9fmj"], mag: 17, mags: 2, rpm: 440, auto: false, hip: 0.0245, ads: 0.0039, kick: 0.0185, reload: 1.8, dry: 2.1, weight: 0.95, adsTime: 0.155, zoom: 1.14, loud: 0.71, note: "글록보다 정확하고 조금 더 튄다. 슬라이드에 조준경을 얹을 수 있다.", pistol: true, like: "glock17" },
  usp45: { name: "HK USP45", cls: "권총", ammo: ["45jhp", "45fmj"], mag: 12, mags: 2, rpm: 380, auto: false, hip: 0.026, ads: 0.0042, kick: 0.0235, reload: 1.85, dry: 2.15, weight: 1.05, adsTime: 0.17, zoom: 1.12, loud: 0.76, note: "크고 느린 .45구경. 한 발이 묵직하지만 열두 발이다. 소음기를 달면 아주 조용하다.", pistol: true, like: "glock17" },
  sr25: { name: "KAC SR-25 K5", cls: "저격소총", ammo: ["308tap", "308fmj"], mag: 20, mags: 4, rpm: 450, auto: false, hip: 0.044, ads: 0.0013, kick: 0.0225, reload: 2.7, dry: 3.2, weight: 4.7, adsTime: 0.325, zoom: 1.09, loud: 1.22, note: "7.62mm 반자동. 한 발의 힘이 가장 크고 멀리서도 정확하다. 무겁고 길어 방 안에서는 느리고, 벽 너머가 위험하다.", like: "m4a1" },
  mp5sd: { name: "HK MP5SD6", cls: "기관단총", ammo: ["9jhp", "9fmj"], mag: 30, mags: 5, rpm: 700, auto: true, hip: 0.027, ads: 0.0031, kick: 0.0056, reload: 2.5, dry: 3.5, weight: 3.5, adsTime: 0.2, zoom: 1.22, loud: 0.28, near: 8, force: 0.87, note: "총열을 소음기가 통째로 감쌌다. 늘 조용하고 거의 튀지 않는다. 탄이 느려져 힘은 조금 약하다.", like: "mp5a5" },
  ump45: { name: "HK UMP45", cls: "기관단총", ammo: ["45jhp", "45fmj"], mag: 25, mags: 4, rpm: 600, auto: true, hip: 0.0275, ads: 0.0035, kick: 0.0098, reload: 2.4, dry: 2.9, weight: 2.6, adsTime: 0.18, zoom: 1.22, loud: 0.78, note: "묵직한 .45구경을 천천히 쏜다. 가볍고 한 발이 세지만 방탄복에 막힌다. 느린 탄이라 소음기와 잘 맞는다.", like: "m4a1" },
  m590m: { name: "Mossberg 590M", cls: "산탄총", ammo: ["buck", "dragon"], mag: 10, mags: 2, rpm: 72, auto: false, hip: 0.032, ads: 0.006, kick: 0.051, reload: 2.9, dry: 3.6, weight: 3.9, adsTime: 0.3, zoom: 1.15, loud: 1.1, note: "열 발 상자 탄창을 쓰는 펌프 산탄총. 한 번에 다 채우지만, 탄창이 크고 무거워 가는 동안 무방비다.", pump: 0.55, spread: 0.034, like: "r870" },
  staccato: { name: "Staccato P", cls: "권총", ammo: ["9jhp", "9fmj"], mag: 17, mags: 2, rpm: 480, auto: false, hip: 0.0235, ads: 0.0033, kick: 0.0125, reload: 1.75, dry: 2.05, weight: 1.05, adsTime: 0.165, zoom: 1.14, loud: 0.7, note: "강철 틀과 짧은 방아쇠. 권총 가운데 가장 덜 튀어 잇달아 쏘기 좋다. 조금 무겁다.", pistol: true, like: "glock17" },
  garand: { name: "M1 개런드", cls: "반자동 소총", ammo: ["3006ball", "3006ap"], mag: 8, mags: 8, rpm: 330, auto: false, hip: 0.046, ads: 0.0015, kick: 0.0275, reload: 3.1, dry: 2.5, weight: 4.4, adsTime: 0.31, zoom: 1.16, loud: 1.32, note: "가장 센 한 발. 벽 둘쯤은 거침없이 지난다. 여덟 발을 다 쏘면 클립이 핑 소리를 내며 튀어 나오고, 가까운 적은 그 소리를 듣고 나온다. 남은 채로 갈면 클립째 버린다. 레일이 없다.", clip: true },
  k2: { name: "K2", cls: "소총", ammo: ["556jhp", "556fmj"], mag: 30, mags: 4, rpm: 750, auto: true, hip: 0.033, ads: 0.0028, kick: 0.0103, reload: 2.5, dry: 3, weight: 3.5, adsTime: 0.27, zoom: 1.24, loud: 1.02, note: "긴 총열과 묵직한 피스톤. M4A1보다 길지만 덜 튄다. B로 단발, 3점사, 연발을 바꾼다. 레일 덮개를 달아야 조준경과 라이트를 올릴 수 있다.", like: "m4a1", burst: true },
  ksg: { name: "Kel-Tec KSG", cls: "산탄총", ammo: ["buck", "slug", "dragon"], mag: 7, mags: 2, rpm: 74, auto: false, hip: 0.029, ads: 0.0056, kick: 0.053, reload: 0.76, dry: 1.4, single: true, weight: 3.5, adsTime: 0.235, zoom: 1.16, loud: 1.12, note: "탄창관이 둘이다. 한쪽에는 벅샷, 한쪽에는 슬러그를 넣고 B로 바꾼다. 짧고 열네 발이 들지만, 채우는 데 오래 걸린다.", pump: 0.55, spread: 0.034, like: "r870", twin: true },
  g36c: { name: "HK G36C", cls: "소총", ammo: ["556jhp", "556fmj"], mag: 30, mags: 4, rpm: 750, auto: true, hip: 0.0295, ads: 0.0031, kick: 0.0118, reload: 2.5, dry: 3.3, weight: 3.2, adsTime: 0.2, zoom: 1.24, loud: 1.1, note: "가볍고 짧은 플라스틱 소총. 탄창이 비쳐 남은 탄이 보인다. 개머리판을 접으면 더 짧아진다.", like: "m4a1" },
  deagle: { name: "Desert Eagle Mark XIX", cls: "권총", ammo: ["50ae"], mag: 7, mags: 3, rpm: 260, auto: false, hip: 0.031, ads: 0.0038, kick: 0.046, reload: 2, dry: 2.35, weight: 2, adsTime: 0.215, zoom: 1.14, loud: 1.08, note: "권총 가운데 가장 세다. 일곱 발뿐이고, 무겁고, 쏠 때마다 크게 솟는다. 얇은 방탄복은 절반쯤 뚫는다.", pistol: true, like: "glock17" },
  thompson: { name: "톰슨 M1A1", cls: "기관단총", ammo: ["45fmj", "45jhp"], mag: 30, mags: 4, rpm: 700, auto: true, hip: 0.029, ads: 0.0039, kick: 0.0084, reload: 2.7, weight: 4.9, adsTime: 0.27, zoom: 1.2, loud: 0.8, note: "나무와 강철로 된 묵직한 .45구경. 무거워서 덜 튀지만 걷고 겨누기가 느리다. 다 쏴도 노리쇠가 뒤에 걸려 탄창만 갈면 된다. 레일이 없다.", like: "m4a1", open: true },
  scarh: { name: "FN SCAR-H", cls: "소총", ammo: ["308fmj", "308tap"], mag: 20, mags: 4, rpm: 600, auto: true, hip: 0.038, ads: 0.0024, kick: 0.0245, reload: 2.6, dry: 3.1, weight: 3.63, adsTime: 0.275, zoom: 1.25, loud: 1.24, note: "7.62mm를 연발로 쏘는 소총. SR-25보다 짧고 빠르지만 크게 튄다. 이어 쏘면 총구가 솟으니 짧게 끊는다. 벽 너머가 위험하다.", like: "m4a1" },
  x95: { name: "IWI Tavor X95", cls: "소총", ammo: ["556jhp", "556fmj"], mag: 30, mags: 4, rpm: 850, auto: true, hip: 0.0285, ads: 0.0027, kick: 0.0108, reload: 2.95, dry: 3.5, weight: 3.5, adsTime: 0.19, zoom: 1.22, loud: 1.04, note: "탄창이 손잡이 뒤에 있어 아주 짧다. 좁은 데서 빨리 돌아가고 긴 총열 덕에 정확하다. 탄창을 어깨 밑에서 갈아야 해서 장전이 느리다." },
  fiveseven: { name: "FN Five-seveN", cls: "권총", ammo: ["57sr", "57ap"], mag: 20, mags: 2, rpm: 460, auto: false, hip: 0.0235, ads: 0.0036, kick: 0.0108, reload: 1.8, dry: 2.1, weight: 0.68, adsTime: 0.145, zoom: 1.13, loud: 0.72, force: 0.92, note: "가볍고 스무 발이 들며 거의 튀지 않는다. P90과 같은 작은 탄이라 방탄복에는 강하고 맨몸에는 약하다.", pistol: true, like: "glock17" },
  m1911: { name: "Colt M1911A1", cls: "권총", ammo: ["45fmj", "45jhp"], mag: 7, mags: 4, rpm: 380, auto: false, hip: 0.0265, ads: 0.0041, kick: 0.0215, reload: 1.8, dry: 2.1, weight: 1.1, adsTime: 0.17, zoom: 1.12, loud: 0.77, note: "개런드, 톰슨과 함께 쓰던 강철 권총. 묵직한 .45구경 일곱 발. 방아쇠가 짧아 첫 발이 잘 맞는다. 라이트를 달 수 없다.", pistol: true, like: "glock17" },
  python: { name: "Colt Python", cls: "권총", ammo: ["357"], mag: 6, mags: 3, rpm: 175, auto: false, hip: 0.029, ads: 0.0032, kick: 0.036, reload: 3.1, weight: 1.19, adsTime: 0.18, zoom: 1.14, loud: 0.98, note: "여섯 발 리볼버. 한 발이 세고 정확하지만 방아쇠가 길어 천천히 나간다. 약실을 열고 장전기로 여섯 발을 한꺼번에 넣는다. 남은 탄도 함께 쏟아진다.", pistol: true },
  taser7: { name: "Axon TASER 7", cls: "비살상", ammo: ["taser"], mag: 2, mags: 2, rpm: 90, auto: false, hip: 0.016, ads: 0.007, kick: 0.004, reload: 2, weight: 0.4, adsTime: 0.15, zoom: 1.1, loud: 0.12, note: "7미터 안에서 상대를 멈춘다. 두꺼운 방탄복에는 실패할 수 있다.", pistol: true },
  spray: { name: "SABRE MK-3.5", cls: "비살상", ammo: ["oc"], mag: 80, mags: 0, rpm: 480, auto: true, hip: 0, ads: 0, kick: 0, reload: 1, weight: 0.13, adsTime: 0.12, zoom: 1, loud: 0.08, note: "3미터 안의 얼굴에 뿌리는 최루액. 누르고 있으면 계속 나온다. 10초쯤 쓴다.", pistol: true, soft: true },
  bola: { name: "BolaWrap 150", cls: "비살상", ammo: ["bola"], mag: 1, mags: 3, rpm: 60, auto: false, hip: 0.014, ads: 0.006, kick: 0.006, reload: 1.9, weight: 0.82, adsTime: 0.15, zoom: 1.1, loud: 0.3, note: "3~7미터에서 줄로 다리를 감아 걷지 못하게 한다. 방탄복에 막히지 않는다. 두 팔은 자유로워 총을 든 사람은 계속 쏠 수 있다.", pistol: true, soft: true },
  vector: { name: "KRISS Vector", cls: "기관단총", ammo: ["45jhp", "45fmj"], mag: 25, mags: 5, rpm: 1200, auto: true, hip: 0.0255, ads: 0.0034, kick: 0.0068, reload: 2.3, dry: 2.8, weight: 3.1, adsTime: 0.175, zoom: 1.24, loud: 0.78, note: "노리쇠가 아래로 꺾여 내려가 총구가 거의 솟지 않는다. 1초에 스무 발이라 탄창이 금방 빈다." },
  glock18: { name: "Glock 18C", cls: "연발 권총", ammo: ["9jhp", "9fmj"], mag: 17, mags: 3, rpm: 1200, auto: true, hip: 0.0255, ads: 0.0049, kick: 0.0155, reload: 1.8, dry: 2.1, weight: 0.92, adsTime: 0.155, zoom: 1.15, loud: 0.9, note: "연발로 쏘는 글록. 방패를 들고도 쏠 수 있다. 짧게 끊어 쏘지 않으면 총구가 솟는다.", pistol: true, like: "glock17" },
  minimi: { name: "FN Minimi Para", cls: "경기관총", ammo: ["556fmj", "556jhp"], mag: 100, mags: 2, rpm: 750, auto: true, hip: 0.046, ads: 0.0034, kick: 0.0088, reload: 6.6, dry: 7.6, weight: 7.1, adsTime: 0.42, zoom: 1.2, loud: 1.04, note: "100발 벨트. 길게 쏘아 적이 고개를 못 들게 한다. 무겁고 느리며, 벨트를 거는 데 일곱 초쯤 걸린다.", force: 0.94, open: true, belt: true },
  pkm: { name: "PKM", cls: "기관총", ammo: ["54r"], mag: 100, mags: 2, rpm: 650, auto: true, hip: 0.055, ads: 0.0032, kick: 0.0175, reload: 7.2, dry: 8.2, weight: 7.5, adsTime: 0.47, zoom: 1.18, loud: 1.15, note: "벽과 차를 꿰뚫는 센 탄을 100발 잇는다. 아주 길고 무거워 방 안에서는 둔하다. 벽 너머의 사람까지 조심해야 한다.", open: true, belt: true },
  aa12: { name: "AA-12", cls: "연발 산탄총", ammo: ["buck", "slug"], mag: 8, mags: 4, rpm: 300, auto: true, hip: 0.034, ads: 0.0066, kick: 0.027, reload: 3, dry: 3.9, weight: 5.2, adsTime: 0.34, zoom: 1.14, loud: 1.08, note: "누르고 있으면 산탄이 이어진다. 긴 용수철이 반동을 삼켜 생각보다 덜 튄다. 크고 무거워 겨누기 느리다.", spread: 0.038, open: true },
  wasr10: { name: "WASR-10", cls: "소총", ammo: ["762"], mag: 30, mags: 4, rpm: 330, auto: false, hip: 0.037, ads: 0.0036, kick: 0.017, reload: 2.9, dry: 3.5, weight: 3.4, adsTime: 0.28, zoom: 1.18, loud: 1.05, note: "일당이 흔히 쓰는 루마니아제 AK. 단발만 된다. 벽을 잘 뚫고 튼튼하지만 가늠자뿐이다." },
  m500: { name: "Mossberg 500", cls: "산탄총", ammo: ["buck", "dragon"], mag: 5, mags: 3, rpm: 55, auto: false, hip: 0.032, ads: 0.0066, kick: 0.05, reload: 0.7, dry: 1.3, single: true, weight: 3.3, adsTime: 0.27, zoom: 1.13, loud: 1.1, note: "나무를 댄 펌프 산탄총. 다섯 발. 문 파괴용 산탄도 쓸 수 있다.", pump: 0.7, spread: 0.04, like: "r870" },
  uzi: { name: "Micro Uzi", cls: "기관단총", ammo: ["9fmj", "9jhp"], mag: 32, mags: 3, rpm: 1200, auto: true, hip: 0.036, ads: 0.0085, kick: 0.0135, reload: 2.1, dry: 2.6, weight: 2.2, adsTime: 0.18, zoom: 1.1, loud: 0.82, note: "권총 자리에 들어가는 기관단총. 방패와 함께 쓸 수 있지만 마구 흩어진다.", pistol: true, open: true, like: "glock17" },
  sawn: { name: "Stevens 311 (자른 것)", cls: "산탄총", ammo: ["buck", "slug", "dragon"], mag: 2, mags: 9, rpm: 170, auto: false, hip: 0.04, ads: 0.016, kick: 0.075, reload: 2.7, weight: 2.3, adsTime: 0.17, zoom: 1.08, loud: 1.25, note: "총열을 자른 쌍열. 두 발을 잇달아 쏘고 꺾어서 간다. 코앞에서는 무섭지만 몇 걸음만 떨어져도 흩어진다.", spread: 0.095 },
  m10: { name: "S&W Model 10", cls: "권총", ammo: ["38"], mag: 6, mags: 3, rpm: 160, auto: false, hip: 0.027, ads: 0.0036, kick: 0.0175, reload: 3, weight: 0.9, adsTime: 0.16, zoom: 1.12, loud: 0.8, note: "낡은 .38 리볼버. 약하지만 가볍고 덜 튄다.", pistol: true },
  knife: { name: "칼", cls: "근접", ammo: ["38"], mag: 1, mags: 0, rpm: 70, auto: false, hip: 0, ads: 0, kick: 0, reload: 1, weight: 0.3, adsTime: 0.1, zoom: 1, loud: 0.1, note: "", pistol: true },
  hawk: { name: "SOG Tactical Tomahawk", cls: "근접", ammo: ["axe"], mag: 1, mags: 0, rpm: 60, auto: false, hip: 0, ads: 0, kick: 0, reload: 1, weight: 0.68, adsTime: 0.1, zoom: 1, loud: 0.1, note: "느리지만 세다. 나무 문의 손잡이 쪽을 몇 번 찍으면 자물쇠째 뜯겨 열리고, 유리는 한 번에 무너진다. 철문에는 소용없다.", pistol: true },
  baton: { name: "ASP Talon Infinity", cls: "근접 (비살상)", ammo: ["baton"], mag: 1, mags: 0, rpm: 90, auto: false, hip: 0, ads: 0, kick: 0, reload: 1, weight: 0.53, adsTime: 0.1, zoom: 1, loud: 0.1, note: "50cm로 펴지는 삼단봉. 때려서 죽이지 않는다. 팔을 치면 무기를 떨어뜨리고, 다리를 치면 주저앉는다. 판 위는 잘 듣지 않는다.", pistol: true },
  masterkey: { name: "KAC Masterkey", cls: "총열 밑 산탄총", ammo: ["buck"], mag: 4, mags: 3, rpm: 70, auto: false, hip: 0.034, ads: 0.0085, kick: 0.056, reload: 0.9, dry: 1.3, single: true, weight: 2.6, adsTime: 0.3, zoom: 1.14, loud: 1.12, note: "소총 밑에 다는 짧은 펌프 산탄총. 네 발.", pump: 0.62, spread: 0.05 },
  m320: { name: "HK M320", cls: "총열 밑 발사기", ammo: ["40sp", "40cs"], mag: 1, mags: 5, rpm: 60, auto: false, hip: 0.029, ads: 0.0056, kick: 0.036, reload: 2.9, dry: 2.9, weight: 1.5, adsTime: 0.28, zoom: 1.16, loud: 0.62, note: "소총 밑에 다는 40mm 발사기. 한 발씩.", soft: true },
  strongarm: { name: "Gerber StrongArm", cls: "근접", ammo: ["blade"], mag: 1, mags: 0, rpm: 110, auto: false, hip: 0, ads: 0, kick: 0, reload: 1, weight: 0.2, adsTime: 0.1, zoom: 1, loud: 0.1, note: "", pistol: true },
};
/** 동작과 쥐는 법을 빌려 오는 총. */
export const like = (id: string): string => GUNS[id as GunId]?.like ?? id;
/** 손에 드는 근접 무기 (5번). */
export type BladeId = "strongarm" | "hawk" | "baton";
export const BLADES: Record<BladeId, AmmoId> = { strongarm: "blade", hawk: "axe", baton: "baton" };
export const bladed = (id: string | undefined): boolean => !!id && id in BLADES;
/** 총열 밑에 다는 무기 (앞손잡이 자리의 부품 이름과 같다). */
export const UNDER = new Set<string>(["masterkey", "m320"]);
export type Blow = "butt" | "mag" | "blade" | "axe" | "baton";
/** 근접 공격. 긴 총은 개머리판, 권총과 테이저는 손잡이 밑, 나이프는 날. len 한 동작, at 닿는 때(초), stun 비틀거리는 시간. */
export const BLOWS: Record<Blow, { len: number; at: number; reach: number; stun: number }> = { butt: { len: 0.66, at: 0.25, reach: 1.45, stun: 2.6 }, mag: { len: 0.52, at: 0.2, reach: 1.25, stun: 1.9 }, blade: { len: 0.5, at: 0.17, reach: 1.35, stun: 0.5 }, axe: { len: 0.86, at: 0.36, reach: 1.5, stun: 1.6 }, baton: { len: 0.6, at: 0.22, reach: 1.65, stun: 3 } };
export const blowOf = (id: GunId): Blow => (id === "hawk" ? "axe" : id === "baton" ? "baton" : id === "knife" || id === "strongarm" ? "blade" : GUNS[id].pistol ? "mag" : "butt");
export type VestId = "none" | "soft" | "light" | "plate";
/** 가슴에 단단한 판이 있는가. */
export const plated = (v: VestId): boolean => v === "plate" || v === "light";
/** 가벼운 판을 뚫는 탄: 강철심이 든 것. */
export const CORE = new Set<AmmoId>(["556fmj", "3006ap"]);
export const VESTS: Record<VestId, { name: string; weight: number; note: string }> = {
  none: { name: "방탄복 없음", weight: 0, note: "가장 빠르지만 두세 발에 쓰러진다." },
  soft: { name: "소프트 아머 IIIA", weight: 2.6, note: "권총탄의 힘을 크게 줄인다. 소총탄은 뚫린다." },
  light: { name: "Spartan Elaphros III", weight: 4.9, note: "가벼운 폴리에틸렌 판. 가슴과 등에서 권총탄과 AK의 소총탄을 막는다. 강철심이 든 탄은 뚫리고, 판이 덮지 않는 배에는 아무것도 없다." },
  plate: { name: "플레이트 캐리어 IV", weight: 9.4, note: "가슴과 등의 판이 소총탄까지 막는다. 무겁고, 맞을수록 약해진다." },
};
/** 던지는 것. 주머니 네 칸에 섞어 담는다. */
export type ThrowId = "bang" | "multi" | "smoke" | "cs" | "sting" | "frag" | "glow";
/** 주머니에 담는 것들과, 하나가 차지하는 칸. */
export const PACKED = ["bang", "multi", "smoke", "cs", "sting", "frag"] as const;
export type Packed = (typeof PACKED)[number];
export const ROOM: Record<Packed, number> = { bang: 1, multi: 2, smoke: 1, cs: 1, sting: 1, frag: 1 };
/** 고른 수. 섬광탄만 이름이 다르다. */
export const packed = (k: Kit, t: Packed): number => (t === "bang" ? k.bangs : k[t] ?? 0);
export const filled = (k: Kit): number => PACKED.reduce((s, t) => s + packed(k, t) * ROOM[t], 0);
export const THROWS: Record<ThrowId, { name: string; kind: string; weight: number; model: string; note: string }> = {
  bang: { name: "CTS 7290", kind: "섬광탄", weight: 0.45, model: "flashbang", note: "잠깐 눈과 귀를 막는다." },
  multi: { name: "CTS 7290-9", kind: "다발 섬광탄", weight: 0.55, model: "ninebang", note: "0.5초마다 아홉 번 터진다. 한 번 한 번은 약하지만 5초 가까이 고개를 못 들게 한다. 그동안 들어가면 우리도 눈이 부시다. 주머니 두 칸을 쓴다." },
  smoke: { name: "Maximum Smoke", kind: "연막탄", weight: 0.5, model: "smoker", note: "35초쯤 흰 연기를 뿜어 서로 보지 못하게 한다. 트인 곳을 건널 때 쓴다. 맵지 않다. 우리도 앞이 안 보이지만 열화상에는 보인다." },
  cs: { name: "Triple-Chaser CS", kind: "최루탄", weight: 0.4, model: "chaser", note: "세 조각으로 나뉘어 24초쯤 가스를 뿜는다. 숨은 적을 방에서 내몬다. 방독면이 없으면 우리도 괴롭다." },
  sting: { name: "Stinger", kind: "고무탄", weight: 0.55, model: "stinger", note: "2초 뒤 작은 고무공이 사방으로 튄다. 여럿이 한꺼번에 움츠러든다. 민간인도 다친다." },
  frag: { name: "M67", kind: "세열 수류탄", weight: 0.4, model: "m67", note: "4초쯤 뒤에 터진다. 5미터 안은 거의 죽고 12미터까지 파편이 난다. 벽과 가구 뒤는 안전하다. 민간인과 동료를 가리지 않는다. 인화성 증기에 불이 붙는다." },
  glow: { name: "Cyalume SnapLight", kind: "야광봉", weight: 0.03, model: "glowstick", note: "꺾어 던지면 그 자리를 초록빛으로 밝힌다. 확인한 방을 표시할 때 쓴다. 평면도에도 보인다." },
};
/** 누구나 지니는 야광봉의 수. 주머니 칸을 쓰지 않는다. */
export const GLOWS = 6;
export const POUCH = 4;
/** 전자 귀마개: 작은 소리는 키우고 큰 소리는 막는다. 큰 소리가 막 지나간 동안에는 작은 소리까지 눌린다. */
export const EARS = { name: "3M Peltor ComTac VI", kind: "전자 귀마개", weight: 0.34, model: "comtac", note: "발소리와 문 너머의 말소리가 커지고, 총소리와 섬광탄에 귀가 울리지 않는다. 큰 소리가 난 직후에는 작은 소리까지 잠깐 눌린다." };
/** 진입 도구. 한 사람이 하나씩 맡는다. */
export type ToolId = "none" | "shield" | "bunker" | "halligan" | "picks" | "ram" | "slugs" | "charge" | "robot" | "drone" | "medkit" | "ladder" | "camera";
export const TOOLS: Record<ToolId, { name: string; kind: string; weight: number; model: string; /** 가진 수 */ n: number; note: string }> = {
  none: { name: "없음", kind: "진입 도구", weight: 0, model: "", n: 0, note: "가장 가볍다. 팀은 파성추를 함께 쓴다." },
  shield: { name: "Baker Batshield", kind: "방탄 방패", weight: 6.8, model: "batshield", n: 0, note: "권총탄과 산탄을 막는다. 소총탄은 뚫린다. Y를 누르면 한 손 무기와 함께 들고, 다시 누르거나 주무기를 들면 등에 멘다. 앉으면 발끝까지 가린다." },
  bunker: { name: "Safariland Assault II VP", kind: "소총 방탄 방패", weight: 9.1, model: "bunker", n: 0, note: "소총탄까지 막는다. 철갑탄만 뚫린다. 두꺼워서 들면 걸음이 더 느리고 총이 더 흔들린다. Y로 들고 멘다." },
  halligan: { name: "Pro-Bar 할리건", kind: "지렛대", weight: 3.9, model: "halligan", n: 0, note: "잠긴 문과 쐐기 박힌 문을 3초쯤에 벌려 연다. 부수는 것보다 훨씬 조용하고, 몇 번이든 쓴다." },
  ram: { name: "Blackhawk MonoShock", kind: "파성추", weight: 15.7, model: "ram", n: 0, note: "잠긴 문과 쐐기 박힌 문을 한 번에 부순다. 문 뒤에 선 사람은 휘청인다. 몹시 무거워 걸음이 느려지고, 소리가 크다." },
  picks: { name: "SouthOrd PXS-14", kind: "자물쇠 따개", weight: 0.14, model: "pickset", n: 0, note: "잠긴 문을 거의 소리 없이 연다. 6초쯤 걸리고 그동안 무방비다. 쐐기 박힌 문은 못 연다." },
  slugs: { name: "CTS 2570", kind: "문 파괴용 산탄", weight: 0.3, model: "slugs", n: 6, note: "자물쇠를 한 발에 부순다. 가장 빠르지만 총소리가 난다. Remington 870이 있어야 한다." },
  charge: { name: "스트립 폭약", kind: "폭파 장약", weight: 1, model: "charge", n: 2, note: "문에 붙이고 물러서서 터뜨린다. 문 너머 가까이 있던 사람은 크게 휘청이거나 다친다. 가장 시끄럽다." },
  robot: { name: "Throwbot 2", kind: "정찰 로봇", weight: 1.3, model: "robot", n: 1, note: "던져 넣고 손에 든 화면으로 조종한다. 어두워도 흑백으로 보인다. 다시 주워 쓴다." },
  drone: { name: "BRINC Lemur 2", kind: "실내 드론", weight: 1.5, model: "lemur", n: 1, note: "날려 보내 계단과 회랑과 위층을 본다. 등이 달려 어두워도 보이고, 앞의 뿔로 유리를 깨고 들어가고, 확성기로 외칠 수 있다. 날개 소리가 커서 들키고, 한 발 맞으면 부서진다. 조종하는 동안 나는 무방비다." },
  medkit: { name: "NAR CCRK", kind: "구급 키트", weight: 2.2, model: "medkit", n: 3, note: "쓰러졌지만 아직 숨이 있는 사람을 살린다. 세 번 쓴다. 대원은 다시 일어서지만 팔다리가 성치 않다. 머리를 맞았거나 너무 늦으면 살릴 수 없다." },
  camera: { name: "Tactical Electronics CORE", kind: "정찰 카메라", weight: 1.7, model: "camkit", n: 0, note: "얇은 판은 문 밑으로 넣어 방 안과 문에 걸린 함정을 보고, 늘어나는 봉은 모퉁이 너머와 높은 데를 본다. 화면은 왼손에 들려 있어 둘레가 보이지만, 그동안 쏠 수 없다. 봉을 오래 내밀면 들킨다." },
  ladder: { name: "Xtend+Climb 785P", kind: "접이식 사다리", weight: 9.5, model: "climb_fold", n: 1, note: "2층 창 밑의 바깥에 세우고 올라가 창으로 들어간다. 팀원도 따라 오르내린다. 오르는 동안에는 쏠 수 없다. 접어서 다시 쓴다." },
};
/** 드는 방패인가. */
export const shieldy = (t?: string): boolean => t === "shield" || t === "bunker";
/** 탄창 주머니: 주무기의 탄창 둘을 더 지닌다. */
export const SPARE = { name: "Blue Force Gear Ten-Speed", weight: 1.1, n: 2, note: "주무기의 탄창 둘을 더 지닌다. 산탄총은 그만큼의 탄을 더 꽂는다." };
/** 주무기가 있어야 쓰는 도구. */
export const fits870 = (t: ToolId | undefined, main: GunId): boolean => t !== "slugs" || (like(main) === "r870" && !!GUNS[main].pump && !!GUNS[main].single && !GUNS[main].twin);
/** 팀원 한 명의 장비. 권총과 섬광탄은 모두 같은 것을 받는다. */
export type StunId = "taser7" | "spray" | "bola";
export const STUNS: Record<StunId, AmmoId> = { taser7: "taser", spray: "oc", bola: "bola" };
/** 면갑을 쓰는가: 헬멧에 달고, 방독면과는 함께 쓰지 못한다. */
export const faced = (k: { face?: boolean; helmet: boolean; mask?: boolean }): boolean => !!k.face && k.helmet && !k.mask;
export interface Crew { main: GunId; ammo: AmmoId; vest: VestId; helmet: boolean; /** 방독면 */ mask?: boolean; /** 방탄 면갑 */ face?: boolean; /** 진입 도구 */ tool?: ToolId; parts: Partial<Record<GunId, Partial<Record<string, string>>>> }
export interface Kit { main: GunId; ammo: AmmoId; /** 권총. 팀이 함께 받는다 */ side?: GunId; sideAmmo: AmmoId; vest: VestId; helmet: boolean; bangs: number; /** 최루탄, 고무탄의 수 */ cs?: number; sting?: number; /** 세열 수류탄의 수 */ frag?: number; /** 연막탄과 다발 섬광탄의 수 */ smoke?: number; multi?: number; /** 전자 귀마개 */ ears?: boolean; /** 탄창 주머니를 더 단다 */ spare?: boolean; /** 방독면 */ mask?: boolean; /** 방탄 면갑 */ face?: boolean; /** 비살상 무기 */ stun?: StunId; /** 5번에 드는 근접 무기 */ blade?: BladeId; /** 진입 도구 */ tool?: ToolId; mates: number; /** 총마다 단 부품 */ parts: Partial<Record<GunId, Partial<Record<string, string>>>>; /** 보조장비 */ aux: "none" | "nvg" | "flir"; /** 이름마다의 팀원 장비. 없으면 처음 것 */ crew?: Record<string, Crew> }
export const KIT: Kit = { main: "mp5a5", ammo: "9jhp", sideAmmo: "9jhp", vest: "plate", helmet: true, bangs: 3, mates: 4, parts: { m4a1: { optic: "t2", light: "m600", laser: "peq" }, mp5a5: { optic: "t2", light: "m600", laser: "peq" }, r870: { light: "m600", shells: "side" }, r870bb: { light: "m600", shells: "side" }, vks: { optic: "t2", light: "m600" }, glock17: { light: "x400" }, hk416: { optic: "t2", light: "m600", laser: "peq" }, rattler: { optic: "t2", light: "m600", laser: "peq" }, mp7: { optic: "t2", light: "m600", laser: "peq", grip: "fold" }, p90: { optic: "t2", light: "m600", laser: "peq" }, gl06: { optic: "t2", light: "m600" }, benelli: { light: "m600", shells: "side" }, p320: { light: "x300" }, usp45: { light: "utl" }, sr25: { optic: "razor", light: "m600", laser: "peq" }, mp5sd: { optic: "t2", light: "m600", laser: "peq" }, ump45: { optic: "t2", light: "m600", laser: "peq" }, m590m: { light: "m600" }, staccato: { light: "x300" }, ksg: { optic: "t2", light: "m600" }, g36c: { optic: "t2", light: "m600", laser: "peq" }, k2: {}, garand: {}, thompson: {}, deagle: {}, scarh: { optic: "t2", light: "m600", laser: "peq" }, x95: { optic: "t2", light: "m600", laser: "peq" }, fiveseven: { light: "x300" }, m1911: {}, python: {}, vector: { optic: "t2", light: "m600" }, glock18: { mag: "l33" }, minimi: { optic: "t2", light: "m600" }, pkm: {}, aa12: {}, wasr10: {}, m500: {}, sawn: {}, uzi: {}, m10: {} }, aux: "nvg" };
/** main과 side는 부품까지 단 총의 무게. */
export const weightOf = (k: Kit, main = GUNS[k.main].weight, side = GUNS[k.side ?? "glock17"].weight) => main * 1.5 + side + (k.aux === "nvg" && k.helmet ? 0.6 : k.aux === "flir" && k.helmet ? 0.25 : 0) + (faced(k) ? 1.35 : 0) + 0.4 + VESTS[k.vest].weight + (k.helmet ? 1.5 : 0) + PACKED.reduce((s, t) => s + packed(k, t) * THROWS[t].weight, 0) + GUNS[k.blade ?? "strongarm"].weight - GUNS.strongarm.weight + (k.ears ? EARS.weight : 0) + (k.spare ? SPARE.weight : 0) + (k.mask ? 0.5 : 0) + TOOLS[k.tool ?? "none"].weight + 3;
export type Zone = "head" | "chest" | "belly" | "arm" | "leg";
export const ZONE: Record<Zone, number> = { head: 4, chest: 1.15, belly: 1, arm: 0.5, leg: 0.6 };
