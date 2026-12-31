// 총, 탄약, 방어구의 숫자. 실물의 장탄과 발사 속도를 따르고, 위력은 게임에 맞춰 정했다.
export type AmmoId = "556fmj" | "556jhp" | "9fmj" | "9jhp" | "buck" | "38" | "762" | "taser";
export interface Ammo { name: string; dmg: number; /** 나무 몇 센티미터를 뚫는가 */ pen: number; /** 방탄에 대한 힘: 0 권총탄, 1 소총탄 */ rifle: boolean; pellets: number; soft: number }
export const AMMO: Record<AmmoId, Ammo> = {
  "556fmj": { name: "5.56mm FMJ", dmg: 58, pen: 34, rifle: true, pellets: 1, soft: 0.92 },
  "556jhp": { name: "5.56mm JHP", dmg: 74, pen: 16, rifle: true, pellets: 1, soft: 0.7 },
  "9fmj": { name: "9mm FMJ", dmg: 34, pen: 15, rifle: false, pellets: 1, soft: 0.3 },
  "9jhp": { name: "9mm JHP", dmg: 45, pen: 7, rifle: false, pellets: 1, soft: 0.2 },
  buck: { name: "12게이지 벅샷", dmg: 17, pen: 8, rifle: false, pellets: 9, soft: 0.35 },
  "38": { name: ".38 스페셜", dmg: 38, pen: 10, rifle: false, pellets: 1, soft: 0.25 },
  "762": { name: "7.62x39mm", dmg: 64, pen: 36, rifle: true, pellets: 1, soft: 0.95 },
  taser: { name: "전극 카트리지", dmg: 0, pen: 0, rifle: false, pellets: 1, soft: 0 },
};
export type GunId = "m4a1" | "mp5a5" | "r870" | "glock17" | "taser7" | "wasr10" | "m500" | "m10" | "knife";
export interface Gun {
  name: string; cls: string; ammo: AmmoId[]; mag: number; mags: number; /** 분당 발사 수 */ rpm: number; auto: boolean;
  /** 조준하지 않을 때와 했을 때의 흩어짐(라디안) */ hip: number; ads: number; kick: number; reload: number; /** 약실까지 비었을 때 */ dry?: number; /** 한 발씩 넣는가 */ single?: boolean; weight: number; adsTime: number; zoom: number; loud: number; note: string; pistol?: boolean; pump?: number; spread?: number;
}
export const GUNS: Record<GunId, Gun> = {
  m4a1: { name: "Colt M4A1", cls: "소총", ammo: ["556jhp", "556fmj"], mag: 30, mags: 4, rpm: 800, auto: true, hip: 0.034, ads: 0.0022, kick: 0.0115, reload: 2.5, dry: 3, weight: 3.6, adsTime: 0.24, zoom: 1.3, loud: 1, note: "강하고 정확하다. 벽 너머의 사람까지 조심해야 한다." },
  mp5a5: { name: "HK MP5A5", cls: "기관단총", ammo: ["9jhp", "9fmj"], mag: 30, mags: 5, rpm: 800, auto: true, hip: 0.026, ads: 0.003, kick: 0.0066, reload: 2.5, dry: 3.5, weight: 3.1, adsTime: 0.19, zoom: 1.22, loud: 0.75, note: "반동이 작고 좁은 실내에서 다루기 쉽다. 방탄복에는 약하다." },
  r870: { name: "Remington 870", cls: "산탄총", ammo: ["buck"], mag: 6, mags: 3, rpm: 75, auto: false, hip: 0.03, ads: 0.006, kick: 0.05, reload: 0.68, single: true, weight: 3.5, adsTime: 0.27, zoom: 1.15, loud: 1.1, note: "가까이서 한 발이면 끝난다. 잠긴 문도 쏘아 연다.", pump: 0.55, spread: 0.034 },
  glock17: { name: "Glock 17", cls: "권총", ammo: ["9jhp", "9fmj"], mag: 17, mags: 2, rpm: 420, auto: false, hip: 0.024, ads: 0.0045, kick: 0.017, reload: 1.8, dry: 2.1, weight: 0.9, adsTime: 0.15, zoom: 1.12, loud: 0.7, note: "빠르게 꺼내는 보조무기.", pistol: true },
  taser7: { name: "Axon TASER 7", cls: "비살상", ammo: ["taser"], mag: 2, mags: 2, rpm: 90, auto: false, hip: 0.016, ads: 0.007, kick: 0.004, reload: 2, weight: 0.4, adsTime: 0.15, zoom: 1.1, loud: 0.12, note: "7미터 안에서 상대를 멈춘다. 두꺼운 방탄복에는 실패할 수 있다.", pistol: true },
  wasr10: { name: "WASR-10", cls: "소총", ammo: ["762"], mag: 30, mags: 2, rpm: 330, auto: false, hip: 0.05, ads: 0.004, kick: 0.017, reload: 3, weight: 3.4, adsTime: 0.3, zoom: 1.15, loud: 1.05, note: "" },
  m500: { name: "Mossberg 500", cls: "산탄총", ammo: ["buck"], mag: 5, mags: 2, rpm: 55, auto: false, hip: 0.035, ads: 0.008, kick: 0.05, reload: 0.7, single: true, weight: 3.3, adsTime: 0.3, zoom: 1.1, loud: 1.1, note: "", pump: 0.7, spread: 0.04 },
  m10: { name: "S&W Model 10", cls: "권총", ammo: ["38"], mag: 6, mags: 2, rpm: 160, auto: false, hip: 0.035, ads: 0.006, kick: 0.02, reload: 3.2, weight: 0.9, adsTime: 0.2, zoom: 1.1, loud: 0.8, note: "", pistol: true },
  knife: { name: "칼", cls: "근접", ammo: ["38"], mag: 1, mags: 0, rpm: 70, auto: false, hip: 0, ads: 0, kick: 0, reload: 1, weight: 0.3, adsTime: 0.1, zoom: 1, loud: 0.1, note: "", pistol: true },
};
export type VestId = "none" | "soft" | "plate";
export const VESTS: Record<VestId, { name: string; weight: number; note: string }> = {
  none: { name: "방탄복 없음", weight: 0, note: "가장 빠르지만 두세 발에 쓰러진다." },
  soft: { name: "소프트 아머 IIIA", weight: 2.6, note: "권총탄 대부분을 막는다. 소총탄은 뚫린다." },
  plate: { name: "플레이트 캐리어 IV", weight: 9.4, note: "가슴과 등의 판이 소총탄까지 막는다. 무겁고, 맞을수록 약해진다." },
};
export interface Kit { main: GunId; ammo: AmmoId; sideAmmo: AmmoId; vest: VestId; helmet: boolean; bangs: number; mates: number }
export const KIT: Kit = { main: "mp5a5", ammo: "9jhp", sideAmmo: "9jhp", vest: "plate", helmet: true, bangs: 3, mates: 4 };
export const weightOf = (k: Kit) => GUNS[k.main].weight * 1.5 + GUNS.glock17.weight + 0.4 + VESTS[k.vest].weight + (k.helmet ? 1.5 : 0) + k.bangs * 0.45 + 3;
export type Zone = "head" | "chest" | "belly" | "arm" | "leg";
export const ZONE: Record<Zone, number> = { head: 4, chest: 1.15, belly: 1, arm: 0.5, leg: 0.6 };
