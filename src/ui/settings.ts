// 설정과 장비를 이 브라우저에 담아 둔다. 저장이 막힌 곳에서도 돌아야 하므로 실패는 넘긴다.
import { GUNS, KIT, VESTS, type GunId, type Kit } from "../sim/arms";
import { clean, SLOTS, STOCK } from "../sim/parts";
export interface Settings { sens: number; adsSens: number; fov: number; volume: number; quality: "auto" | "high" | "low"; fps: boolean; invert: boolean; /** 조준: 누르는 동안만 */ adsHold: boolean; /** 앉기: 누르는 동안만 */ crouchHold: boolean; blood: boolean }
const DEF: Settings = { sens: 1, adsSens: 0.8, fov: 74, volume: 0.8, quality: "auto", fps: false, invert: false, adsHold: true, crouchHold: true, blood: true };
const read = <T extends object>(k: string, d: T): T => { try { return { ...d, ...(JSON.parse(localStorage.getItem(k) ?? "{}") as Partial<T>) }; } catch { return { ...d }; } };
export const settings = read("bb-settings", DEF), kit: Kit = read("bb-kit", KIT);
/** 지난 판이 남긴 값이나 망가진 값은 처음 것으로 되돌린다. */
export function mend(k: Kit): Kit {
  const n = (v: unknown, d: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 4 ? v : d); if (!["mp5a5", "m4a1", "r870"].includes(k.main)) k.main = KIT.main; if (!GUNS[k.main].ammo.includes(k.ammo)) k.ammo = GUNS[k.main].ammo[0]; if (!GUNS.glock17.ammo.includes(k.sideAmmo)) k.sideAmmo = KIT.sideAmmo;
  if (!(k.vest in VESTS)) k.vest = KIT.vest; k.helmet = k.helmet !== false; if (k.aux !== "none" && k.aux !== "nvg") k.aux = KIT.aux; k.bangs = n(k.bangs, KIT.bangs); k.mates = n(k.mates, KIT.mates); return k;
}
mend(kit);
// 부품: 적힌 적이 없으면 처음 것으로, 모르는 이름은 버린다
kit.parts = Object.fromEntries((Object.keys(SLOTS) as GunId[]).map((g) => [g, clean(g, kit.parts?.[g] ?? STOCK[g])]));
export const keep = (): void => { try { localStorage.setItem("bb-settings", JSON.stringify(settings)); localStorage.setItem("bb-kit", JSON.stringify(kit)); } catch { /* 저장이 막힌 창 */ } };
