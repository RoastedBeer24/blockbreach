// 설정과 장비를 이 브라우저에 담아 둔다. 저장이 막힌 곳에서도 돌아야 하므로 실패는 넘긴다.
import { MODES, type Mode } from "../sim/crush";
import { STUNS, BLADES, GUNS, KIT, POUCH, filled, VESTS, type GunId, type Kit, fits870, TOOLS } from "../sim/arms";
import { clean, crewOf, MAINS, SLOTS, STOCK, sideOf } from "../sim/parts";
import { LEVELS, type Level } from "../sim/habits";
import { type Look, RUNGS, tidy } from "../render/grade";
import { MATES } from "../sim/world";
export interface Settings { sens: number; adsSens: number; fov: number; volume: number; /** 배경음의 크기 */ music: number; quality: "auto" | "custom"; /** 직접 고른 화질 */ look: Look; /** 자동이 익힌 단계. 아직 재지 않았으면 -1 */ rung: number; /** 가장자리 다듬기 (다시 열면 적용) */ smooth: boolean; fps: boolean; invert: boolean; /** 조준: 누르는 동안만 */ adsHold: boolean; /** 앉기: 누르는 동안만 */ crouchHold: boolean; blood: boolean; /** 차 안 장면 */ ride: boolean; /** 전체 화면 (테두리 없음) */ full: boolean; /** 프레임 제한. 0이면 없음 */ cap: number; bright: number; /** 화면 글자의 크기 */ ui: number; ratio: string; /** 화면 흔들림 (0~1) */ shake: number; /** 조준점 */ cross: "full" | "dot" | "off"; /** 달리기와 기울이기: 누르는 동안만 */ runHold: boolean; leanHold: boolean; /** 화면의 글자: 늘 보이기 또는 바뀔 때만 */ hud: "always" | "calm"; /** 난이도 */ level: Level; /** 일반이나 진압 */ mode: Mode; /** 바꾼 조작 키: 처음의 키 → 지금의 키 */ binds: Record<string, string>; /** 레펠 안내를 본 횟수 */ roped: number; /** 함께할 때의 이름 */ name: string }
const DEF: Settings = { sens: 1, adsSens: 0.8, fov: 74, volume: 0.8, music: 0.5, quality: "auto", look: { ...RUNGS[1] }, rung: -1, smooth: true, fps: false, invert: false, adsHold: true, crouchHold: true, blood: true, ride: true, full: false, cap: 0, bright: 1, ui: 1, ratio: "auto", shake: 1, cross: "full", runHold: true, leanHold: true, hud: "calm", level: "normal", mode: "normal", binds: {}, roped: 0, name: "" };
const read = <T extends object>(k: string, d: T): T => { try { return { ...d, ...(JSON.parse(localStorage.getItem(k) ?? "{}") as Partial<T>) }; } catch { return { ...d }; } };
export const settings = read("bb-settings", DEF), kit: Kit = read("bb-kit", KIT);
{ const q = settings.quality as string; settings.look = tidy(q === "high" ? RUNGS[0] : q === "low" ? RUNGS[3] : settings.look); settings.quality = q === "auto" ? "auto" : "custom"; if (!Number.isInteger(settings.rung) || settings.rung >= RUNGS.length) settings.rung = -1; }
{ const n = (v: unknown, a: number, b: number, d: number) => (typeof v === "number" && v >= a && v <= b ? v : d); settings.cap = n(settings.cap, 0, 1000, 0); settings.bright = n(settings.bright, 0.6, 1.6, 1); settings.ui = n(settings.ui, 0.8, 1.3, 1); settings.shake = n(settings.shake, 0, 1, 1); if (!["full", "dot", "off"].includes(settings.cross)) settings.cross = "full"; }
if (typeof settings.name !== "string") settings.name = "";
if (!(settings.level in LEVELS)) settings.level = "normal"; if (!(settings.mode in MODES)) settings.mode = "normal"; if (!settings.binds || typeof settings.binds !== "object") settings.binds = {}; settings.binds = { ...settings.binds };
/** 지난 판이 남긴 값이나 망가진 값은 처음 것으로 되돌린다. */
export function mend(k: Kit): Kit {
  const n = (v: unknown, d: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 4 ? v : d); if (!MAINS.includes(k.main)) k.main = KIT.main; if (!GUNS[k.main].ammo.includes(k.ammo)) k.ammo = GUNS[k.main].ammo[0]; k.side = sideOf(k); if (!GUNS[k.side].ammo.includes(k.sideAmmo)) k.sideAmmo = GUNS[k.side].ammo[0];
  if (!(k.vest in VESTS)) k.vest = KIT.vest; k.helmet = k.helmet !== false; if (k.aux !== "none" && k.aux !== "nvg" && k.aux !== "flir") k.aux = KIT.aux; k.bangs = n(k.bangs, KIT.bangs); k.cs = n(k.cs, 0); k.sting = n(k.sting, 0); k.frag = n(k.frag, 0); k.smoke = n(k.smoke, 0); k.multi = n(k.multi, 0); k.ears = !!k.ears; k.spare = !!k.spare; k.mask = !!k.mask; k.face = !!k.face && !k.mask; k.stun = k.stun && k.stun in STUNS ? k.stun : "taser7"; k.blade = k.blade && k.blade in BLADES ? k.blade : "strongarm"; k.tool = k.tool && k.tool in TOOLS && fits870(k.tool, k.main) ? k.tool : "none"; while (filled(k) > POUCH) { if (k.frag) k.frag--; else if (k.multi) k.multi--; else if (k.smoke) k.smoke--; else if (k.sting) k.sting--; else if (k.cs) k.cs--; else k.bangs--; } k.mates = n(k.mates, KIT.mates);
  // 부품: 적힌 적이 없으면 처음 것으로, 모르는 이름은 버린다. 팀원의 것도 같다
  k.parts = Object.fromEntries((Object.keys(SLOTS) as GunId[]).map((g) => [g, clean(g, k.parts?.[g] ?? STOCK[g])])); const c = k.crew && typeof k.crew === "object" ? k.crew : {}; k.crew = Object.fromEntries(MATES.filter((m) => c[m.name]).map((m) => [m.name, crewOf({ ...k, crew: c }, m.name, m.gun)])); return k;
}
mend(kit);
/** 다른 구성으로 통째로 바꾼다. */
export function take(k: Kit): void { for (const q of Object.keys(kit)) delete (kit as unknown as Record<string, unknown>)[q]; Object.assign(kit, mend(k)); }
/** 저장해 둔 내 구성 셋. */
export const sets: (Kit | null)[] = (() => { try { const l = JSON.parse(localStorage.getItem("bb-sets") ?? "[]") as (Kit | null)[]; return [0, 1, 2].map((i) => (l[i] && typeof l[i] === "object" ? mend({ ...KIT, ...l[i] }) : null)); } catch { return [null, null, null]; } })();
export const saveSets = (): void => { try { localStorage.setItem("bb-sets", JSON.stringify(sets)); } catch { /* 저장이 막힌 창 */ } };
export const keep = (): void => { try { localStorage.setItem("bb-settings", JSON.stringify(settings)); localStorage.setItem("bb-kit", JSON.stringify(kit)); } catch { /* 저장이 막힌 창 */ } };
