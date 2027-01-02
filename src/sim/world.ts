// 게임의 규칙. 화면도 시계도 모른다. 같은 입력과 씨앗이면 같은 결과가 나온다 (나중에 여럿이 접속할 때를 위해).
import { bola, stepWrap } from "./bola";
import { bodyAt, canHaul, drop as dropHaul, HAUL_SPEED, stepHaul, type Haul } from "./haul";
import { builtMap, type Built } from "../maps";
import { DEEP, TARGETS } from "../maps/drill";
import type { Spot } from "../maps/types";
import { kindle, stepBurn } from "./burn";
import { AMMO, BLADES, bladed, blowOf, BLOWS, DOORS, GUNS, HARD, HOLLOW, KIT, like, VESTS, ZONE, type AmmoId, type Blow, type GunId, type Kit, type ThrowId, type ToolId, TOOLS, type VestId, type Zone, faced, GLOWS, STUNS, SHELLS40, thumps, PACKED, packed, plated, CORE, shieldy, SPARE, UNDER } from "./arms";
import { hollowNear, stepNest, stepTraps, type Nest } from "./duty";
import { castClues, clueNear, type Clue } from "./clues";
import { castDeal, PROOF, proofNear, proofsLeft, stepDeal, type Deal } from "./deal";
import { stepCiv } from "./civs";
import { settle, sway } from "./nerve";
import { clamp, damp, dist2, dist3, fwd, lerp, near, Rng, turnTo, v3, wrap, yawTo, type V3 } from "./math";
import { inSights, slain, slip, stepFriend, type Slip } from "./friend";
import { lain, live, stepZap, wired, zapAgain, zapFail, zapOn, type Zap } from "./shock";
import { clean, crewLoad, crewOf, fit, loadOf, STOCK, stride, tuned, type Parts, sideOf } from "./parts";
import { anchorNear, anchorsOf, hangMate, inward, leapLen, stepDrops, stepRope, type Anchor, type Drop, type Rope } from "./rope";
import { Nav, type Step } from "./nav";
import { CELL_U, CELL_V, Space, type Door, type Leap } from "./space";
import { BURN, breathe, Gas, SMOKE } from "./gas";
import { castBank, stepHeist, type Heist } from "./bank";
import { castDye, stepPlant, stirred, type Plant } from "./dye";
import { escape, fumy, ignite, makeFumes, sparks, stepFumes, type Fumes } from "./fumes";
import { castCold } from "./cold";
import { castCrush, type Mode } from "./crush";
import { hasKit, patient, stepMedic } from "./medic";
import { makeSquad, relieve, stepOfficer, stepSquad, heard, struck, type Order, type Squad } from "./squad";
import { carry, free as letGo } from "./hostage";
import { burstFrag, warnFrag } from "./frag";
import { caller, swat } from "./drone";
import { shedCharges, onPlate, plateOf, stepBot, stepGuard, tuck, type Bot, type Charge, setWedge } from "./tools";
import { hitRag, makeRag, middle, shoveRag, stepRag, type Rag } from "./ragdoll";
import { LEVELS, rise, stepRise, type Level } from "./habits";
import { complySuspect, hearSuspect, pinged, stepSuspect, type Brain } from "./suspects";
import { LINES, lasts, RANK, type Call, type Line } from "./talk";
import { Banter } from "./banter";
import { fall, harm, inDrill, stepDrill, type Harm } from "./drill";
import { says, voiceOf } from "./cast";
import { Dispatch } from "./dispatch";
import { downNear, keepOff, mount, topFree, type Perch, perchesOf, perchNear, rungMate, stepRung, takeHop } from "./ladder";

export const DT = 1 / 60;
/** 훈련장 불의 세 단계 */
export const LAMP = ["끔", "어둡게", "켬"];
export interface GunState { id: GunId; ammo: AmmoId; load: number; chamber: boolean; mags: number[]; /** 총 옆에 꽂힌 탄 (mags에 든 것 가운데) */ side?: number; /** 이번 탄을 옆에서 뽑는가 */ pick?: boolean; /** 단 부품. 없으면 맨 총 */ parts?: Parts; /** 조정간이 연발에 있다 */ full?: boolean; /** 지금 맞춘 배율 (배율 조준경) */ pw?: number; /** 40mm 발사기: 주머니에 있는 다른 탄 */ alt?: { ammo: AmmoId; n: number }; /** 탄창관이 둘인 총의 다른 관: 든 것과 주머니에 남은 것 */ twin?: { ammo: AmmoId; load: number; spare: number }; /** 조정간이 3점사에 있다 */ trip?: boolean; /** 총열 밑에 단 무기와, 지금 그것을 쓰는가 */ under?: GunState; sub?: boolean }
/** 턱을 넘는 중. t는 0..1, 유리를 먼저 깨면 음수에서 시작한다. */
export interface Climb { x0: number; y0: number; z0: number; to: Leap; t: number; len: number; smash: boolean }
/** 앉는 자리. x, z는 엉덩이, yaw는 바라보는 쪽, k는 앉은 정도, x0부터는 앉기 전에 서 있던 자리. */
export interface Seat { x: number; /** 바닥에서 잰 높이 */ y: number; z: number; yaw: number; /** 자리 앞까지 걸어간 정도 */ go: number; k: number; up: boolean; /** 놀라 벌떡 일어나는 중 */ rush?: boolean; x0: number; y0: number; z0: number; /** 자리 앞에 서는 곳 */ fx: number; fz: number; len: number }
export type Pose = "stand" | "hands" | "kneel" | "cuffed" | "cower" | "held" | "down" | "dead";
export interface Actor {
  id: number; /** 사람이 조종한다 */ man?: boolean; /** 이 팀원이 따르는 사람 */ boss?: number; /** 손님의 화면에서: 방장이 알려 온 자리 */ far?: { x: number; y: number; z: number; yaw: number; pitch: number; rag?: number[] }; side: "cop" | "sus" | "civ"; model: string; name: string; team: 0 | 1 | 2;
  x: number; y: number; z: number; vy: number; px: number; py: number; pz: number; vx: number; vz: number; yaw: number; pitch: number; lean: number; crouch: number;
  /** 구급 키트로 살렸다 */ saved?: boolean; /** 쓰러질 때 지녔던 총 */ spare?: (GunState | null)[]; /** 처치하고 있는 사람 */ tend?: number; hp: number; bleed: number; vest: VestId; plate: number; helmet: number; /** 헬멧을 썼다 (깨져도 쓰고 있다) */ helm: boolean; pose: Pose; stun: number; blind: number; hit: number; hitDir: number;
  guns: (GunState | null)[]; slot: number; swap: number; cool: number; reload: number; dry: boolean; ads: number; /** 어깨에 붙이고 가늠자 없이 겨눈 정도 */ pt: number; kickP: number; kickY: number; bloom: number; lastShot: number; torch: boolean; /** 켜 둔 레이저: 보이는 것, 적외선 */ laser: "" | "vis" | "ir"; /** 야간투시경을 내려 썼다 */ nv: boolean; run: boolean; aiming: boolean;
  threat: number; warned: number; cuffer: number; busy: number; safe: boolean; dist: number; talkT: number; deadT: number; fall: number; hands: number; /** 앉은 자리 */ seat: Seat | null; /** 쓰러진 몸 */ rag: Rag | null; /** 아파하는 남은 시간과 자리와 세기 0..1 */ pain: number; painZone: Zone; painK: number; painT: number; /** 이번 한 방에 받은 힘과 피해 */ jolt: number; bite: number; /** 휘두르기 시작한 뒤의 시간. 음수면 쉬는 중 */ swing: number; /** 클립을 넣다 엄지를 찧는다 */ nip?: boolean; /** 쏘지 않고 펌프를 당긴 때 */ lastRack?: number; /** 총 대신 든 것 */ tool: string; /** 붙잡고 있는 사람 */ grab: number; /** 나를 붙잡은 사람 */ held: number;
  /** 발을 얹은 사다리와, 팀원이 가는 쪽 */ rung?: number; rungGo?: 1 | -1; /** 불난 방에서 뛰쳐나가는 중 */ dash?: { to: V3; was: Actor["pose"] }; /** 감전 */ zap?: Zap; /** 몸에 붙은 불이 꺼질 때까지 */ burn?: number; /** 다리에 줄이 감겨 있을 시간 */ wrap: number; /** 방탄 면갑의 남은 힘 (없으면 0) */ visor: number; /** 어깨에 멘 사람, 들거나 놓느라 굽힌 정도 0..1 */ load?: number; stoop?: number; /** 이 사람을 잘못 맞힌 경찰 */ slipBy?: number; /** 진입 도구와 남은 수 */ gear: ToolId; gearN: number; /** 방패를 든 정도 */ guard: number; /** 일당이 모아 놓고 지키는 인질 (bank.ts) */ kept?: boolean; /** 사람이 방패를 들기로 했다 (팀원은 스스로 든다) */ raised?: boolean; /** 방패에 맞은 자리 (가운데 아래에서 잰 미터) */ dents: { u: number; v: number }[]; /** 방독면을 가졌는가, 썼는가 */ mask: boolean; masked: boolean; /** 들이마신 가스 0..1.5 */ gas: number; coughT: number; /** 장비 무게에 따른 팀원의 걸음 (1이 처음 장비) */ stride?: number; /** 뛰어올라 땅에서 떨어져 있다 */ air?: boolean; climb: Climb | null; /** 줄에 매달려 있다 */ rope?: Rope; /** 다친 다리와 팔 (0..1). 다리는 걸음을, 팔은 조준을 늦춘다 */ legs: number; arms: number; /** 흘리는 피 */ leak: number; /** 키 (1이 기준) */ size: number; /** 문가에서 비켜 앉을 자리 */ aside?: V3; asideT?: number; /** 건물 밖으로 달아났다 */ gone?: boolean; /** 가구 속에 숨었다 */ nest?: Nest; /** 민간인인 척하는 용의자 */ guise?: boolean; /** 저항하지 못하는데 맞았다 */ wronged?: boolean; /** 가진 붕대 */ kits: number; /** 저항을 그만둔 때 */ quitT?: number; /** 우리 편의 한 방에 이미 맞은 때 (산탄은 한 방에 여러 알) */ shotT?: number;
  /** 민간인: 하려는 일과 갈 곳 */ civ?: { k: "freeze" | "bolt" | "run"; to: V3 | null; t: number; told: boolean; brave: number; /** 총소리에 한 번 놀랐다 */ jumped?: boolean }; brain?: Brain; order?: Order; nav: { path: Step[]; i: number; gx: number; gy: number; gz: number; t: number; stuck: number; /** 길을 새로 찾아도 거듭 걸린 횟수와, 문짝을 비집고 지나는 동안 */ jam?: number; wait?: number; slip?: number; fail: boolean; /** 얼마나 나아갔는지 재는 자리와 때 */ ax: number; az: number; at: number };
  eye?: { x: number; y: number; z: number };
}
/** 시작 자리. front와 roof 말고는 맵의 starts에 적는다 */
export type From = "front" | "roof" | "dock" | "drain";
export interface Input { mx: number; mz: number; run: boolean; crouch: boolean; lean: number; yaw: number; pitch: number; fire: boolean; ads: boolean; /** 뛰어넘기 */ jump?: boolean; /** 조준 대신 지향 사격 */ point?: boolean }
export const IDLE: Input = { mx: 0, mz: 0, run: false, crouch: false, lean: 0, yaw: 0, pitch: 0, fire: false, ads: false };
/** only가 있으면 그 사람에게만, but이 있으면 그 사람만 빼고 알린다 (여럿이 할 때). */
export type Ev = { only?: number; but?: number; /** 본부에서 다른 사람이 한 일이다 */ relay?: boolean } & (
  | { t: "shot"; id: number; gun: GunId; /** 소음기 */ quiet: boolean; /** 용의 숨결 탄 */ hot?: boolean; from: V3; to: V3; ends: { p: V3; n: V3; stuff: string; /** 문짝에 맞았다 (탄흔은 문짝에 그린다) */ door?: boolean; /** 맞은 소품 */ prop?: number }[] }
  | { t: "body"; id: number; p: V3; d: V3; armor: boolean; zone: Zone; front: boolean; dmg: number } | { t: "hole"; door: number; u: number; v: number; r: number; gone: number[] } | { t: "drip"; id: number; p: V3 }
  | { t: "say"; id: number; text: string; loud: boolean; /** 녹음의 이름: 갈래.번호 */ c: string } | { t: "radio"; /** 본부의 무전 */ k: Call; i: number; /** 본부 안에서 나는 자리 */ p?: V3 }
  | { t: "door"; door: number; how: "open" | "close" | "kick" | "burst" | "locked" | "peek" | "wedge" | "ram" | "slug" | "pry" | "picked"; p: V3; id?: number }
  | { t: "plate"; id: number; p: V3; d: V3; through: boolean } | { t: "blast"; p: V3; side: number; ax: boolean; /** 붙어 있던 문 */ door: number; /** 열린 문에서 터졌다 */ ajar: boolean } | { t: "hum"; p: V3 } | { /** 증기에 불이 붙었다 */ t: "flare"; p: V3 }
  | { t: "bola"; id: number; to: number; from: V3; p: V3; k: "hit" | "fail" | "miss" | "free" } | { t: "ladder"; k: "up" | "down" | "step"; p: V3; id?: number } | { t: "bang"; p: V3; /** 다발의 한 발: 얼마나 센가 */ part?: number } | { t: "swat"; p: V3 } | { t: "split"; p: V3; /** 연막이 피기 시작했다 */ s?: boolean } | { t: "sting"; p: V3 } | { /** 수류탄이 터졌다 */ t: "frag"; p: V3 } | { /** 적이 산탄총의 펌프나 쌍열을 철컥인다 */ t: "cock"; id: number; p: V3 } | { t: "mist"; id: number; from: V3; d: V3; far: number } | { t: "powder"; p: V3 } | { t: "cough"; id: number; k: number } | { t: "mask"; id: number; on: boolean } | { t: "bounce"; p: V3; v: number } | { t: "throw"; id: number } | { t: "glass"; i: number; p: V3; d: V3; whole: boolean } | { t: "climb"; id: number; over: boolean; p: V3 } | { t: "land"; id: number; p: V3; v: number } | { t: "blow"; id: number; k: Blow; hit: "none" | "body" | "wall"; p: V3 } | { t: "drop"; /** 쓰러진 사람의 것 */ who?: number; gun: GunId; parts?: Parts; p: V3; yaw: number } | { t: "step"; id: number; p: V3; run: boolean; stuff: string } | { t: "hurt"; dir: number; dmg: number; armor: boolean }
  | { t: "ping"; id: number; p: V3 } | { t: "nip"; id: number } | { t: "breath"; id: number; p: V3 } | { t: "alarm"; p: V3 } | { t: "up"; id: number }
  | { t: "zap"; id: number; by: number; k: "hit" | "tick" | "again" | "snap" | "fail" | "miss"; p: V3 }
  | { t: "harm"; /** 훈련장에서 남을 맞혔다 (drill.ts) */ to: number; h: Harm } | { t: "down"; id: number; by: number } | { t: "back"; id: number } | { t: "tidy" }
  | { t: "rope"; id: number; k: "hook" | "step" | "kick"; p: V3 }
  | { t: "ui"; k: "empty" | "reload" | "swap" | "note" | "mode" | "cuff" | "clear" | "fail" | "order" | "power" | "bandage" | "rack" | "flush" | "clue" | "fan"; text?: string; id?: number; p?: V3 } | { t: "target"; i: number; p: V3; score: number; /** 함께하는 다른 사람이 맞혔다 */ far?: boolean });
export interface Bang { x: number; y: number; z: number; vx: number; vy: number; vz: number; fuse: number; by: number; spin: number; /** 발밑에 온 것을 적이 보았다 */ told?: boolean; /** can은 갈라진 최루탄 조각 */ kind: ThrowId | "can"; puff?: number; /** 40mm 한 발: 조각 셋 몫의 가스 */ big?: boolean; /** 연막을 뿜는 통 */ smoke?: boolean; /** 다발 섬광탄에 남은 발 */ more?: number }
export interface Stats { shots: number; hits: number; kills: number; bad: number; arrests: number; downs: number; civSafe: number; civHurt: number; /** 구급 키트로 살린 사람 */ saved: number; civDead: number; mates: number; time: number; bangs: number; friendly: number; freed: number; /** 동료와 민간인을 맞힌 기록 */ log: Slip[]; /** 이 사람들의 명령은 팀원이 듣지 않는다 */ revolt: number[] }

const gun = (id: GunId, ammo: AmmoId, many?: number, parts?: Parts): GunState => { const T = tuned(id, parts), mags = many ?? T.mags; return { id, ammo, load: T.mag, chamber: true, mags: GUNS[id].single ? [GUNS[id].mag * mags - (parts && like(id) === "r870" && !GUNS[id].twin && !parts.shells ? 6 : 0)] : Array(mags).fill(T.mag), ...(GUNS[id].twin ? { twin: { ammo: GUNS[id].ammo.find((q) => q !== ammo)!, load: T.mag, spare: T.mag } } : {}), ...(like(id) === "r870" && GUNS[id].single && !GUNS[id].twin ? { side: parts && !parts.shells ? 0 : 6 } : {}), ...(parts ? { parts } : {}), ...(parts?.grip && UNDER.has(parts.grip) ? { under: gun(parts.grip as GunId, GUNS[parts.grip as GunId].ammo[0]) } : {}), ...(id === "m320" ? { mags: Array(4).fill(1), alt: { ammo: "40cs", n: 3 } as GunState["alt"] } : {}), ...(id === "gl06" ? { mags: Array(SHELLS40[ammo]! - 1).fill(1), alt: { ammo: ammo === "40cs" ? "40sp" : "40cs", n: SHELLS40[ammo === "40cs" ? "40sp" : "40cs"]! } as GunState["alt"] } : {}) }; };
const pistol = (k: Kit): GunState => { const s = sideOf(k); return gun(s, GUNS[s].ammo.includes(k.sideAmmo) ? k.sideAmmo : GUNS[s].ammo[0], undefined, clean(s, k.parts?.[s])); };
/** 고른 총과 부품으로 네 자루를 갖춘다. */
/** 주머니에 담아 온 것들. */
const fill = (k: Kit): Record<ThrowId, number> => ({ ...(Object.fromEntries(PACKED.map((t) => [t, packed(k, t)])) as Record<(typeof PACKED)[number], number>), glow: GLOWS });
const load = (k: Kit): GunState[] => [gun(k.main, k.ammo, k.spare ? tuned(k.main, clean(k.main, k.parts?.[k.main])).mags + SPARE.n : undefined, clean(k.main, k.parts?.[k.main])), pistol(k), gun(k.stun ?? "taser7", STUNS[k.stun ?? "taser7"]), gun(k.blade ?? "strongarm", BLADES[k.blade ?? "strongarm"])];
/** 부품까지 셈한 총의 숫자. */
export const stat = (g: GunState) => tuned(g.id, g.parts);
export const MATES = [
  { name: "모건", model: "officer_b", team: 1 as const, gun: "mp5a5" as GunId }, { name: "카터", model: "officer", team: 1 as const, gun: "m4a1" as GunId },
  { name: "베크", model: "officer_c", team: 2 as const, gun: "mp5a5" as GunId }, { name: "레이스", model: "officer", team: 2 as const, gun: "r870" as GunId },
];

/** 사람마다의 키. 1은 약 1미터 86. */
const SIZE: Record<string, number> = { officer: 0.98, officer_b: 1, officer_c: 0.94, clerk: 0.9, chief: 0.97, sus_hood: 0.95, sus_hood_b: 0.98, sus_jacket: 0.97, sus_jacket_b: 0.94, sus_red: 0.99, sus_heavy: 1.01, sus_dealer: 0.98, sus_track: 0.96, sus_tank: 1.02, civ_woman: 0.9, civ_woman_b: 0.92, civ_man: 0.95, civ_man_b: 0.97, civ_elder: 0.87, worker_a: 0.97, worker_b: 0.91, worker_c: 0.98 };
export interface Focus { k: "door" | "cuff" | "use" | "haul" | "treat" | "proof" | "rope" | "ladder" | "nook" | "clue" | "none"; id: number; label: string }
/** 함께하는 사람마다의 것. World의 같은 이름과 맞바꿔 쓴다 (as). */
export interface Station { me: Actor; kit: Kit; left: Record<ThrowId, number>; pick: ThrowId; hands: boolean; kits: number; haul: Haul | null; trail: V3[]; speedK: number; hold: World["hold"]; bot: Bot | null; stick: World["stick"]; shoutT: number; team: number }
/** 그 높이를 부르는 이름: 지하, 1층, 2층, 옥상은 맨 위 층으로 친다. */
export const storey = (F: number[], y: number): string => (y < -0.6 ? "지하" : `${Math.max(1, F.filter((f) => f > -0.5 && f < y + 0.6).length)}층`);
export class World {
  /** 함께하는 다른 사람들 (방장의 세계에만 있다) */ seats: Station[] = []; /** 여럿이 한다 */ crew = false; /** 손님: 세상을 바꾸는 일은 방장에게 부탁한다 */ link: ((name: string, args: unknown[]) => void) | null = null; private mute = false; /** 다른 사람이 굴리는 로봇 (그리기만 한다) */ wild: Bot | null = null;
  /** 현장의 단서 (clues.ts) */ clues: Clue[] = [];
  readonly map: Built; readonly sp: Space; readonly nav: Nav; readonly rng: Rng;
  t = 0; actors: Actor[] = []; me: Actor; ev: Ev[] = []; bangs: Bang[] = []; power = true; squad: Squad; stats: Stats = { shots: 0, hits: 0, kills: 0, bad: 0, arrests: 0, downs: 0, civSafe: 0, civHurt: 0, saved: 0, civDead: 0, mates: 0, time: 0, bangs: 0, friendly: 0, freed: 0, log: [], revolt: [] }; slipT = new Map<string, number>();
  /** 사다리를 세울 수 있는 자리와, 지금 세워진 자리들 (ladder.ts) */ readonly perches: Perch[]; ladders: number[] = [];
  phase: "play" | "clear" | "fail" = "play"; private warnT = -9; /** 남은 투척물과 지금 고른 것 */ left: Record<ThrowId, number> = { bang: 0, multi: 0, smoke: 0, cs: 0, sting: 0, frag: 0, glow: 0 }; /** 바닥에 놓인 야광봉 */ glows: { x: number; y: number; z: number; a: number }[] = []; pick: ThrowId = "bang"; get bangsLeft(): number { return this.left.bang; } /** 붙여 둔 폭약과 나가 있는 로봇 */ charges: Charge[] = []; bot: Bot | null = null; /** 로봇에게 하는 조종 */ stick: { turn: number; go: number; /** 드론: 옆과 위아래, 화면을 보고 있는가 */ side?: number; up?: number; on?: boolean } = { turn: 0, go: 0 }; /** 두 손으로 다른 일을 하는 중 */ hands = false; gas = new Gas(); /** 모텔 총기 거래 */ deal: Deal | null = null; /** 옥상의 레펠 고리와 줄에 매달린 조 */ anchors: Anchor[] = []; drops: Drop[] = []; /** 이미 뒤져 본 가구 */ searched = new Set<number>(); kits = 2; /** 어깨에 멘 사람 */ haul: Haul | null = null; /** 마실 것을 들고 있다 (쓰레기통을 쓸 수 있다) */ carrying = false; /** 든 총의 조정간. 모든 총은 단발로 시작하고, 총마다 따로 기억한다. */ get semi(): boolean { const g = this.gunOf(this.me); return !!g && g.id !== "spray" && !g.full; } set semi(v: boolean) { const g = this.gunOf(this.me); if (g && GUNS[g.id].auto) g.full = !v; } mission: boolean; trail: V3[] = []; speedK: number; private prevFire = false; private prevJump = false; failT = 0; failWhy = ""; private shoutT = -9; private pullD: Door | null = null; private pullT = -9; private pathT = -1; god = false;
  targets: { x: number; y: number; z: number; /** 보는 쪽 (소품처럼 90도씩) */ turn: number; up: number; hit: number }[] = [];
  /** 훈련장: 나를 마지막으로 맞힌 사람, 내려가 있었는가, 누군가 쓰고 있는가 (drill.ts) */ foe = -1; trained = false; used = false; private aim = false;
  /** 진압 모드인가. */ get crush(): boolean { return this.mode === "crush"; }
  /** 쏘고 던지고 부술 수 있는 곳인가: 임무 중이거나 지하 훈련장 안. */ get live(): boolean { return this.mission || inDrill(this, this.me); }
  hold = { k: "", id: -1, t: 0, need: 1 }; /** 계단의 자리들 */ private steps: V3[] = []; /** 임무의 쉬움 0..1: 용의자가 늦게 알아채고 덜 맞힌다 */ ease = 0;

  /** 말을 고르는 주사위와, 벌어진 일을 보고 하는 말, 본부의 무전 */ private lips: Rng; private banter: Banter; private dispatch: Dispatch;
  constructor(id: string, public kit: Kit = KIT, readonly seed = 1, /** 시작 자리 */ readonly from: From = "front", readonly level: Level = "normal", /** 함께하는 사람들 */ guests: { name: string; kit: Kit }[] = [], host = "나", /** 일반이나 진압 (crush.ts) */ readonly mode: Mode = "normal") {
    this.map = builtMap(id); this.sp = new Space(this.map); this.nav = new Nav(this.sp); this.rng = new Rng(seed); this.lips = new Rng(seed ^ 0x2f6e1); this.banter = new Banter(new Rng(seed ^ 0x7b1d3)); this.dispatch = new Dispatch(new Rng(seed ^ 0x19c55)); this.anchors = anchorsOf(this.sp); this.perches = perchesOf(this.sp);
    this.mission = id !== "hq"; this.pouch(kit); this.speedK = stride(loadOf(kit));
    const S = (from === "roof" && this.map.def.roof) || this.map.def.starts?.[from] || this.map.def.spawn;
    this.me = this.add({ side: "cop", model: "officer", name: host, ...S[0] }); this.me.man = true; this.crew = guests.length > 0; if (this.mission) { const f = fwd(this.me.yaw); for (let k = 9; k >= 0; k--) { const p = v3(this.me.x - f.x * k * 0.36, this.me.y, this.me.z - f.z * k * 0.36); if (this.sp.fits(p.x, p.y, p.z, 0.2, 1.6) && this.sp.clear(v3(this.me.x, this.me.y + 1, this.me.z), v3(p.x, p.y + 1, p.z))) this.trail.push(p); else this.trail = []; } } /* 팀원은 처음부터 내 뒤에 줄지어 선다 */
    this.me.guns = load(kit);
    this.me.torch = this.mission && !this.map.def.day; this.me.vest = kit.vest; this.me.plate = 100; this.me.helmet = kit.helmet ? 100 : 0; this.me.helm = kit.helmet; this.me.mask = !!kit.mask; this.me.visor = faced(kit) ? 100 : 0; this.issue(this.me, kit.tool);
    guests.forEach((g, i) => { const a = this.add({ side: "cop", model: ["officer_b", "officer_c", "officer", "officer_b"][i], name: g.name, ...S[1 + i] }), k = g.kit; a.man = true; a.guns = load(k); a.torch = !this.map.def.day; a.vest = k.vest; a.plate = 100; a.helmet = k.helmet ? 100 : 0; a.helm = k.helmet; a.mask = !!k.mask; a.visor = faced(k) ? 100 : 0; this.issue(a, k.tool); this.seats.push({ me: a, kit: k, left: fill(k), pick: "bang", hands: false, kits: 2, haul: null, trail: [], speedK: stride(loadOf(k)), hold: { k: "", id: -1, t: 0, need: 1 }, bot: null, stick: { turn: 0, go: 0 }, shoutT: -9, team: 0 }); });
    MATES.slice(0, id === "hq" ? 4 : Math.min(kit.mates, 4 - guests.length)).forEach((m, i) => {
      const s = S[1 + guests.length + i], a = this.add({ side: "cop", model: m.model, name: m.name, ...s });
      a.team = m.team;
    });
    this.crewUp();
    const FL = this.map.def.floors ?? [0, 3]; for (let i = 0; i < this.nav.x.length; i++) if (i % 2 && !FL.some((f) => Math.abs(this.nav.y[i] - f) <= 0.1) && this.nav.y[i] > Math.min(...FL) + 0.1) this.steps.push(v3(this.nav.x[i], this.nav.y[i], this.nav.z[i]));
    this.squad = makeSquad(this); if (this.mission) this.fumes = makeFumes(this);
    if (id === "motel") castDeal(this); else if (this.mission && this.crush) castCrush(this); else if (id === "cold") castCold(this); else if (id === "bank") castBank(this); else if (id === "dye") castDye(this); else if (this.mission) this.populate(); else { this.add({ side: "civ", model: "chief", name: "국장", x: 6.6, y: 0, z: 1.7, yaw: Math.PI * 0.8 }).safe = true; this.add({ side: "civ", model: "clerk", name: "상황 요원", x: 2.1, y: 0, z: 5.5, yaw: 2.4 }).safe = true; for (const a of this.actors) if (a !== this.me) a.order = { k: "idle", yaw: a.yaw }; }
    if (this.mission) castClues(this);
    if (id === "hq") for (const z of [-2, -6, -11]) for (const x of [18.8, 21.1, 23.4]) this.targets.push({ x: x + (z === -6 ? 0.5 : z === -11 ? -0.4 : 0), y: 0, z, turn: 0, up: 1, hit: 0 });
    if (id === "hq") for (const [x, z, turn] of TARGETS) this.targets.push({ x, y: DEEP, z, turn, up: 1, hit: 0 });
  }
  /** 그 사람이 되어 일한다: 함께하는 사람의 것을 잠깐 내 것과 맞바꾼다. */
  as<T>(a: Actor, f: () => T): T {
    const s = a === this.me ? undefined : this.seats.find((q) => q.me === a); if (!s) return f(); const swap = () => { const k = { me: this.me, kit: this.kit, left: this.left, pick: this.pick, hands: this.hands, kits: this.kits, haul: this.haul, trail: this.trail, speedK: this.speedK, hold: this.hold, bot: this.bot, stick: this.stick, shoutT: this.shoutT, team: this.squad.pick }; this.me = s.me; this.kit = s.kit; this.left = s.left; this.pick = s.pick; this.hands = s.hands; this.kits = s.kits; this.haul = s.haul; this.trail = s.trail; this.speedK = s.speedK; this.hold = s.hold; this.bot = s.bot; this.stick = s.stick; this.shoutT = s.shoutT; this.squad.pick = s.team; Object.assign(s, k); };
    const n = this.ev.length; swap(); try { return f(); } finally { swap(); for (let i = n; i < this.ev.length; i++) { const e = this.ev[i]; if (e.t === "ui" && e.only === undefined && /^(empty|reload|swap|note|mode|bandage|rack)$/.test(e.k)) e.only = a.id; } }
  }
  /** 손님의 세계에서: i번째 손님이 나다. */
  become(i: number): void { const s = this.seats[i]; this.seats = []; this.me = s.me; this.kit = s.kit; this.left = s.left; this.pick = "bang"; this.kits = 2; this.trail = []; this.speedK = s.speedK; }
  /** 나간 사람의 몸은 팀원이 이어받는다. */
  vacate(a: Actor): void { const s = this.seats.find((q) => q.me === a); if (!s) return; if (s.haul) this.as(a, () => dropHaul(this)); this.seats = this.seats.filter((q) => q !== s); a.man = false; a.order = { k: "follow" }; a.climb = null; if (a.rope) a.rope.to = undefined; if (a.rung !== undefined) a.rungGo = -1; a.team = 1; }
  /** 본부에 온 다른 사람을 세운다. 사람이 온 만큼 팀원은 자리를 비운다. */
  visit(name: string, model: string): Actor { const old = this.actors.find((a) => a.man && a.gone && a.model === model), a = old ?? this.add({ side: "cop", model, name, x: 0, y: 0, z: 0, yaw: 0 }); a.name = name; a.man = true; a.gone = false; a.safe = true; a.order = undefined; a.far = undefined; a.torch = false; this.seatMates(); return a; }
  unvisit(a: Actor): void { a.gone = true; a.far = undefined; a.seat = null; a.x = a.px = -400; a.vx = a.vz = 0; this.seatMates(); }
  private seatMates(): void { const n = this.actors.filter((a) => a.man && a !== this.me && !a.gone).length; MATES.forEach((m, i) => { const a = this.actors.find((q) => !q.man && q.side === "cop" && q.name === m.name); if (!a) return; const out = i >= 4 - n; if (out === !!a.gone) return; a.gone = out; const s = this.map.def.spawn[1 + i]; a.x = a.px = out ? -400 : s.x; a.z = a.pz = s.z; }); }
  men(): Actor[] { return this.actors.filter((a) => a.man && a.hp > 0); }
  /** 그 사람을 이끄는 사람: 명령을 내린 사람, 없으면 가장 가까운 사람. */
  private lead(a: Actor): Actor { const b = a.boss === undefined ? undefined : this.actors[a.boss]; if (b?.man && b.hp > 0) return b; const l = this.men(); return l.length ? l.reduce((p, q) => (dist3(a, q) < dist3(a, p) ? q : p)) : this.me; }
  /** 누군가 메고 있는 몸인가. */
  hauled(id: number): boolean { return this.haul?.id === id || this.seats.some((s) => s.haul?.id === id); }
  /** 고른 장비를 다시 입는다. 본부에서 장비를 바꾸거나 탄약을 채울 때. */
  equip(want: Kit): void { Object.assign(this.kit, want); const a = this.me, k = this.kit; a.guns = load(k); a.laser = ""; a.nv = a.nv && (this.hasNvg || this.hasFlir); a.vest = k.vest; a.plate = 100; a.helmet = k.helmet ? 100 : 0; a.helm = k.helmet; a.reload = 0; a.swap = 0.6; this.pouch(k); a.mask = !!k.mask; a.visor = faced(k) ? 100 : 0; a.masked = false; this.issue(a, k.tool); this.bot = null; this.kits = 2; this.speedK = stride(loadOf(k)); this.crewUp(); }
  private issue(a: Actor, t: ToolId = "none"): void { a.gear = t; a.gearN = TOOLS[t].n; a.guard = 0; a.raised = false; a.dents = []; }
  private pouch(k: Kit): void { this.left = fill(k); if (!this.left[this.pick]) this.pick = PACKED.find((q) => this.left[q]) ?? "bang"; }
  /** 투척물이 하나라도 남았는가. */
  /** 던질 수 있는 것 모두 (야광봉까지). */
  get loose(): number { return this.thrown + this.left.glow; }
  get thrown(): number { return PACKED.reduce((s, k) => s + this.left[k], 0); }
  /** 팀원마다 고른 장비를 입힌다. 무거우면 조금 느리다. */
  private crewUp(): void {
    for (const m of MATES) {
      const a = this.actors.find((q) => q.side === "cop" && q !== this.me && q.name === m.name); if (!a) continue; const c = crewOf(this.kit, m.name, m.gun), base = crewOf(KIT, m.name, m.gun);
      a.guns = [gun(c.main, c.ammo, 8, c.parts[c.main]), gun(sideOf(this.kit), GUNS[sideOf(this.kit)].ammo[0], shieldy(c.tool) ? 8 : undefined, STOCK[sideOf(this.kit)]), null]; this.issue(a, c.tool); a.slot = shieldy(c.tool) ? 1 : 0; a.reload = 0; a.laser = ""; a.vest = c.vest; a.plate = 100; a.helmet = c.helmet ? 100 : 0; a.helm = c.helmet; a.mask = !!c.mask; a.visor = faced(c) ? 100 : 0; a.masked = false; if (!c.helmet) a.nv = false; a.stride = stride(crewLoad(c, this.kit)) / stride(crewLoad(base, KIT));
    }
  }
  /** 용의자 하나를 세운다. */
  enlist(s: Spot, k: string, vest: number): Actor {
    const R = this.rng, a = this.add({ side: "sus", model: k, name: "용의자", x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) });
    const big = k === "sus_heavy" || k === "sus_tank", rover = !big && R.chance(0.5), lot = (x: GunId, p: number, y: GunId, q: number, z: GunId): GunId => { const u = R.next(); return u < p ? x : u < q ? y : z; };
    const g: GunId = k === "sus_tank" ? (R.chance(0.55) ? "mp5a5" : "m4a1") : k === "sus_dealer" ? (R.chance(0.35) ? "r870" : "usp45") : k === "sus_track" ? lot("uzi", 0.45, "m10", 0.72, "usp45") : k === "sus_heavy" ? "wasr10" : k === "sus_red" ? lot("m500", 0.42, "sawn", 0.72, "knife") : k.startsWith("sus_jacket") ? (R.chance(0.7) ? "m10" : "glock17") : "glock17";
    a.guns = [gun(g, GUNS[g].ammo[0], ["wasr10", "m500", "uzi", "m10"].includes(g) ? 2 : g === "sawn" ? 4 : undefined), null, null]; a.vest = big && R.chance(vest) ? "soft" : "none"; a.torch = false;
    a.brain = { mode: "calm", nerve: big ? R.range(0.55, 0.95) : R.range(0.1, 0.8), t: R.range(1, 6), think: R.next() * 0.1, notice: 0, react: 0, err: 0.09, burst: 0, press: 0, home: v3(s.x, s.y, s.z), last: null, lastT: -99, target: -1, seen: false, fake: R.chance(0.14), fakeT: 0, cops: 0, moved: 0, shotAt: -9, goal: null, rover, post: false, spray: 0, wait: 0, taker: false, grip: 0, trust: 0, talkAt: 0, warned: false, peek: false, since: 0, jolt: 0, hurtT: 0 };
    return a;
  }
  private populate(): void {
    const R = this.rng, D = this.map.def, taken = new Map<string, number>(), pick = (l: Spot[], cap: number) => { const s = l.find((q) => (taken.get(q.room) ?? 0) < cap) ?? l[0]; l.splice(l.indexOf(s), 1); taken.set(s.room, (taken.get(s.room) ?? 0) + 1); return s; };
    const spots = R.shuffle([...D.sus]), T = D.tune ?? { sus: [4, 6], heavy: 1, vest: 0.6, hostage: 0.55, ease: 0 }, n = R.int(T.sus[0], T.sus[1]), kinds = [...(R.chance(T.heavy) ? ["sus_heavy"] : []), ...R.shuffle(["sus_hood", "sus_jacket", "sus_red", "sus_hood_b", "sus_jacket_b"])]; this.setEase(T.ease);
    for (let i = 0; i < n; i++) {
      this.enlist(pick(spots, 1), kinds[i], T.vest);
    }
    taken.clear();
    const cs = R.shuffle([...D.civ]), m = R.int(2, 3), who = R.shuffle(["civ_woman", "civ_man", "civ_elder"]); // 브리핑에 얼굴이 실린 세 식구 가운데 둘이나 셋
    for (let i = 0; i < m; i++) { const s = pick(cs, 1), a = this.add({ side: "civ", model: who[i], name: "민간인", x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) }); a.pose = R.chance(0.6) ? "cower" : "stand"; a.torch = false; }
    // 절반쯤은 인질극이 벌어질 수 있다: 권총을 든 하나가 민간인과 같은 방에 있다
    if (R.chance(T.hostage)) {
      const near = (s: Spot) => this.actors.some((a) => a.side === "sus" && dist3(a, s) < 1.2), who = this.actors.find((a) => a.brain && GUNS[a.guns[0]!.id].pistol), l = D.sus.filter((s) => !near(s) && this.actors.some((c) => c.side === "civ" && dist3(c, s) < 6 && this.roomOf(c) === this.sp.room(s.x, s.y, s.z)));
      if (who && l.length) { const s = R.pick(l), g = this.sp.ground(s.x, s.y, s.z, 0.2), b = who.brain!; who.x = who.px = s.x; who.z = who.pz = s.z; who.y = who.py = g > -5 ? g : s.y; b.home = v3(s.x, s.y, s.z); b.taker = true; b.rover = false; b.nerve = R.range(0.3, 0.75); }
    }
  }
  /** 임무의 쉬움과 난이도로 용의자의 솜씨를 정한다. ease 0이 가장 날래다. */
  setEase(e: number): void { this.ease = 1 - clamp(LEVELS[this.level].skill - e * 0.27); }
  add(o: { side: Actor["side"]; model: string; name: string; x: number; y: number; z: number; yaw: number }): Actor {
    const a: Actor = { id: this.actors.length, team: 0, vy: 0, px: o.x, py: o.y, pz: o.z, vx: 0, vz: 0, pitch: 0, lean: 0, crouch: 0, hp: 100, bleed: 0, kits: 1, vest: "none", plate: 0, helmet: 0, helm: false, pose: "stand", stun: 0, blind: 0, gear: "none", gearN: 0, guard: 0, dents: [], mask: false, wrap: 0, visor: 0, masked: false, gas: 0, coughT: 0, hit: 0, hitDir: 0, guns: [null, null, null], slot: 0, swap: 0, cool: 0, reload: 0, dry: false, ads: 0, pt: 0, kickP: 0, kickY: 0, bloom: 0, lastShot: -9, torch: o.side === "cop", laser: "", nv: false, run: false, aiming: false, threat: -99, warned: -99, cuffer: -1, busy: 0, safe: false, dist: 0, talkT: -9, deadT: 0, fall: 0, hands: 0, seat: null, rag: null, pain: 0, painZone: "chest", painK: 0, painT: 0, jolt: 0, bite: 0, swing: -1, tool: "", grab: -1, held: -1, climb: null, legs: 0, arms: 0, leak: 0, size: SIZE[o.model] ?? 1, nav: { path: [], i: 0, gx: 0, gy: -99, gz: 0, t: -9, stuck: 0, fail: false, ax: 0, az: 0, at: 0 }, ...o };
    const g = this.sp.ground(a.x, a.y, a.z, 0.2); if (g > -5) a.y = a.py = g;
    this.actors.push(a);
    return a;
  }
  // ---- 자리
  eyeH(a: Actor): number { return (a === this.me ? 1 : a.size) * this.rawEye(a); }
  private rawEye(a: Actor): number { if (a.seat) { const k = a.seat.k; return lerp(1.64, a.seat.y + 0.76, k * k * (3 - 2 * k)); } return a.pose === "dead" || a.pose === "down" || lain(a) ? 0.25 : a.pose === "kneel" || a.pose === "cuffed" ? 1.26 : a.pose === "cower" ? 1 : lerp(1.64, 1.31 - 0.25 * Math.max(this.duck(a), tuck(a)), a.crouch); }
  /** 창을 넘거나 줄로 뛰어드는 동안은 머리를 더 숙인다 (창틀의 위가 낮다). */
  private duck(a: Actor): number { const c = a.climb, r = a.rope; if (c) return clamp(Math.sin(clamp(c.t) * Math.PI) * 1.8); return r?.s === "in" ? clamp((1 - clamp(r.t / leapLen(r.pow))) * 4) : 0; }
  eye(a: Actor): V3 { const s = a.lean * 0.36; return v3(a.x + Math.cos(a.yaw) * s, a.y + this.eyeH(a) - Math.abs(a.lean) * 0.05, a.z - Math.sin(a.yaw) * s); }
  chest(a: Actor): V3 { return v3(a.x, a.y + this.eyeH(a) * 0.76, a.z); }
  /** 지금 쏘는 무기. 총열 밑의 것을 쓰고 있으면 그것이다. */ gunOf(a: Actor): GunState | null { const g = a.guns[a.slot]; return g?.sub && g.under ? g.under : g; }
  /** 손에 든 총 (그리는 쪽과 라이트가 본다). */ heldOf(a: Actor): GunState | null { return a.guns[a.slot]; }
  able(a: Actor): boolean { return a.pose === "stand" && a.hp > 0 && a.stun <= 0; }
  armed(a: Actor): boolean { return !!this.gunOf(a); }
  roomOf(a: { x: number; y: number; z: number }): number { return this.sp.room(a.x, a.y, a.z); }
  /** 여러 층에 걸친 방(계단실)은 y를 주면 층까지 적는다. */
  roomName(r: number, y?: number): string { const F = this.map.def.floors, q = this.map.def.rooms[r]; return r < 0 ? "바깥" : F && y !== undefined && q.h > 5 ? `${q.name} ${storey(F, y)}` : q.name; }
  inFov(a: Actor, x: number, z: number, half: number): boolean { return Math.abs(wrap(yawTo(a.x, a.z, x, z) - a.yaw)) < half; }
  sees(a: Actor, b: Actor, half = 1.1, far = 22): boolean {
    far = Math.min(far, this.haze(a, b)); if (a.blind > 0.4 || b.nest || dist2(a, b) > far || !this.inFov(a, b.x, b.z, half)) return false;
    const e = this.eye(a);
    return (this.sp.clear(e, this.eye(b)) || this.sp.clear(e, this.chest(b))) && !(this.gas.any && this.gas.veil(this, e, this.chest(b)));
  }
  /** 찬 김 속에서는 멀리 보지 못한다: 둘 가운데 하나라도 그 방에 있으면 (미터). */
  haze(a: Actor, b: Actor): number { const R = this.map.def.rooms, f = Math.max(R[this.roomOf(a)]?.fog ?? 0, R[this.roomOf(b)]?.fog ?? 0); return f ? 1.05 / f : 99; }
  cops(): Actor[] { return this.actors.filter((a) => a.side === "cop" && a.hp > 0 && a.pose === "stand"); }

  // ---- 말과 소리
  /** 오는 길에 이미 들은 상황실의 말. */
  told(k: Call): void { this.dispatch.heard(k); }
  /** 본부가 한 번 알려 준다. */ call(k: Call): void { this.dispatch.call(this, k); }
  /** 금고의 일당 (bank.ts) */ heist?: Heist; /** 염색공장의 네 곳 (dye.ts) */ plant?: Plant; /** 불이 붙는 증기 (fumes.ts) */ fumes?: Fumes;
  say(a: Actor, k: Line, force = false): void {
    if (this.link) { if (a === this.me && !this.mute) this.link("say", [k]); return; }
    if (a.hp <= 0 || (!force && this.t - a.talkT < 2.2)) return;
    if (a.side === "cop" && !a.man && this.mission) { // 팀원들은 한 무전을 나눠 쓴다: 급한 말이 먼저고, 나머지는 차례를 기다리거나 하지 않는다
      const r = RANK[k] ?? 1, R = this.radio; if (R.k === k && this.t - R.at < 2.5) return;
      if (this.t < R.till && !(r === 3 && R.rank < 3)) { if (r > 0 && this.queue.length < 3 && !this.queue.some((q) => q.k === k)) this.queue.push({ id: a.id, k, r, by: this.t + (r === 1 ? 2.2 : 3) }); return; }
      this.speak(a, k); return;
    }
    a.talkT = this.t; this.ev.push({ t: "say", id: a.id, ...this.word(k, a), loud: a.side !== "civ" });
  }
  /** 갈래에서 한마디를 고른다. 싸움의 주사위와 따로 굴린다. */ private word(k: Line, a: Actor): { text: string; c: string } { const l = LINES[k] as readonly string[], v = voiceOf(a, a === this.me), own = l.map((_, n) => n).filter((n) => says(v, n, l.length)), i = own[Math.floor(this.lips.next() * own.length)]; return { text: l[i], c: `${k}.${i}` }; }
  /** 본부의 무전에 팀원이 답한다. */ reply(a: Actor, k: Line, within: number): void { if (this.queue.length < 3) this.queue.push({ id: a.id, k, r: 1, by: this.t + within }); }
  radio: { k: Line | ""; rank: number; at: number; till: number } = { k: "", rank: 0, at: -9, till: -9 }; private queue: { id: number; k: Line; r: number; by: number }[] = [];
  private speak(a: Actor, k: Line): void { const o = this.word(k, a), text = o.text; a.talkT = this.t; this.radio = { k, rank: RANK[k] ?? 1, at: this.t, till: this.t + lasts(text, o.c) }; this.ev.push({ t: "say", id: a.id, ...o, loud: true }); }
  /** 무전이 비면 기다리던 말 가운데 급한 것부터 한다. 때를 놓친 말은 버린다. */
  private stepRadio(): void { if (!this.queue.length || this.t < this.radio.till + 0.12) return; this.queue = this.queue.filter((q) => q.by > this.t && this.actors[q.id].hp > 0); this.queue.sort((p, q) => q.r - p.r); const q = this.queue.shift(); if (q) this.speak(this.actors[q.id], q.k); }
  noise(p: V3, radius: number, by: Actor | null): void {
    if (this.link) { if (by === this.me && !this.mute) this.link("noise", [v3(p.x, p.y, p.z), radius]); return; }
    if (by?.side === "sus" && radius >= 16 && this.mission) heard(this, p); if (this.plant) stirred(this, p, radius);
    for (const a of this.actors) {
      if (a.side !== "sus" || !a.brain || !this.able(a) || a === by || (by && by.side === "sus" && radius < 20)) continue;
      const d = dist3(a, p);
      if (d > radius) continue;
      const open = d < 3 || this.sp.clear(this.eye(a), v3(p.x, p.y + 0.6, p.z));
      if (d < radius * (open ? 1 : 0.55)) hearSuspect(this, a, p, radius, by);
    }
  }
  // ---- 문
  openDoor(d: Door, by: Actor | null, how: "open" | "pull" | "close" | "peek" | "kick" | "ram", from?: { x: number; z: number }): boolean {
    if (this.link) { this.link("door", [d.i, how]); if (how === "kick" || how === "ram" || d.broken) return true; return how === "close" || (!d.wedged && !(d.locked && by && this.sp.side(d, by.x, by.z) !== d.inner)); }
    const p = v3(d.def.x, d.def.y + 1, d.def.z), src = from ?? by ?? { x: p.x, z: p.z + 1 }, side = this.sp.side(d, src.x, src.z);
    if (d.broken && how !== "open" && how !== "close") return true;
    if (how === "close") { if (d.broken) return false; if (this.inFrame(d)) { if (by === this.me) this.ev.push({ t: "ui", k: "note", text: "문틀에 사람이 있어 닫을 수 없다", only: by.id }); return false; } d.to = 0; d.speed = 2.6; this.ev.push({ t: "door", door: d.i, how: "close", p }); this.noise(p, 3.5, by); return true; }
    if (how === "open" || how === "peek" || how === "pull") {
      d.tried = true; if (d.trap && by?.side === "sus" && !d.trap.ring) d.trap = undefined; // 건 사람은 풀고 나간다
      if (d.locked && by && side === d.inner) { d.locked = false; this.ev.push({ t: "door", door: d.i, how: "picked", p }); } // 안쪽에서는 손으로 잠금을 푼다
      if (d.locked) { this.ev.push({ t: "door", door: d.i, how: "locked", p }); this.noise(p, 3, by); return false; }
      if (d.wedged && by && !by.man && side === d.wedge) { setWedge(this, d, by, false); by.busy = Math.max(by.busy, 0.6); } // 안쪽의 사람은 쐐기를 빼고 연다
      if (d.wedged) { this.ev.push({ t: "door", door: d.i, how: "locked", p }); this.noise(p, 3, by); return false; }
      // 밀어서 여는 것이 먼저다. 저쪽에 가구나 쓰러진 사람이 걸리면 당겨서 연다
      const free = (q: number) => this.sp.swings(d, q) && !this.actors.some((a) => a !== by && !this.hauled(a.id) && (a.pose !== "stand" || a.hp <= 0) && Math.abs(a.y - d.def.y) < 1 && this.sp.side(d, a.x, a.z) === -q && dist2(a, d.def) < 0.95), want = how === "pull" ? -side : side, s = Math.abs(d.open) > 0.05 ? Math.sign(d.open) : free(want) || !free(-want) ? want : -want;
      d.to = s * (how === "peek" ? 0.2 : 1); d.speed = how === "peek" ? 0.7 : 2.4; if (by === this.me && s !== side && how !== "peek" && dist2(by, d.def) < 1.15) { this.pullT = this.t + 0.45; this.pullD = d; } // 내 쪽으로 열리는 문은 당기며 한 발 물러선다
      this.ev.push({ t: "door", door: d.i, how: how === "pull" ? "open" : how, p }); this.noise(p, how === "peek" ? 1.6 : 4.5, by);
      return true;
    }
    // 차거나 부순다: 발로는 두 번에 한 번쯤, 파성추는 한 번에
    this.ev.push({ t: "door", door: d.i, how, p }); this.noise(p, 15, by);
    d.hp -= how === "ram" ? 100 : d.def.model === "door_steel" ? 26 : d.wedged ? 34 : d.locked ? 45 : 100;
    if (d.hp > 0) return false;
    this.burst(d, side, p, by); if (how === "ram" && d.def.model !== "door_steel" && this.rng.chance(0.4)) { d.broken = d.fallen = true; }
    return true;
  }
  /** 여닫히는 문짝과 사람: 서 있으면 밀려나고, 밀릴 데가 없으면 문이 멈춘다. 조금 열린 문은 몸으로 밀고 들어간다. */
  private shove(): void {
    for (const d of this.sp.doors) {
      if (d.broken || Math.abs(d.open) < 0.02) continue; const moving = d.open !== d.to;
      for (const a of this.link ? [this.me] : this.actors) {
        if ((a.man && a !== this.me) || a !== this.me && (a.nav.slip ?? 0) > this.t || a.climb || a.rope || a.rung !== undefined || this.hauled(a.id) || Math.abs(a.y - d.def.y) > 1 || Math.abs(a.x - d.def.x) > 1.6 || Math.abs(a.z - d.def.z) > 1.6) continue; const lie = a.hp <= 0, q = this.sp.toLeaf(d, a.x, a.z), R = 0.23; if (q.l >= R || q.k < 0.12) continue;
        if (lie) continue;
         const l = q.l || 0.01, nx = (a.x - q.x) / l, nz = (a.z - q.z) / l, x = a.x, z = a.z; this.sp.walk(a, nx * (R - q.l) * 0.6, nz * (R - q.l) * 0.6, a === this.me ? 0.22 : 0.17, 1.6, 0); if (moving && d.speed < 6 && Math.hypot(a.x - x, a.z - z) < 0.002) d.open -= Math.sign(d.to - d.open) * d.speed * DT;
      }
      // 누운 몸: 문짝이 천천히 밀고, 끼면 멈춘다
      if (moving && !this.link) for (const a of this.actors) if (a.rag && Math.abs(a.y - d.def.y) < 1 && dist2(a, d.def) < 2.2) { let near = 9; for (let i = 0; i < 13; i++) if (a.rag.p[i * 3 + 1] > d.def.y - 0.1) near = Math.min(near, this.sp.toLeaf(d, a.rag.p[i * 3], a.rag.p[i * 3 + 2]).l); if (near < 0.14) { a.rag.asleep = false; a.rag.still = 0; a.rag.t = Math.min(a.rag.t, 4); d.open -= Math.sign(d.to - d.open) * d.speed * DT * (near < 0.045 ? 1 : 0.7); } }
      // 살짝 열린 문에 걸어 들어가면 더 열린다
      const m = this.me; if (Math.abs(d.to) > 0.05 && Math.abs(d.to) < 0.6 && !d.wedged && Math.abs(m.y - d.def.y) < 1 && dist2(m, d.def) < 0.62) { const s = this.sp.side(d, m.x, m.z), v = d.def.axis === "x" ? -m.vz * s : m.vx * s; if (v > 0.7 && Math.sign(d.to) === s) { if (this.link) this.link("push", [d.i, s]); d.to = s; d.speed = 1.7; this.noise(v3(d.def.x, d.def.y + 1, d.def.z), 2.4, m); } }
    }
  }
  /** 붙잡힌 이와 구한 이는 문가와 계단에서 비켜 앉는다. 길을 막지 않는다. */
  private yieldWay(a: Actor): boolean {
    if (!this.mission || this.t < 1) return false;
    if (!a.aside && this.t < (a.asideT ?? 0)) return false;
    if (!a.aside) { const tight = (x: number, y: number, z: number) => this.sp.doors.some((d) => Math.abs(d.def.y - y) < 1 && Math.hypot(d.def.x - x, d.def.z - z) < 1.05) || this.steps.some((q) => Math.abs(q.y - y) < 0.5 && Math.hypot(q.x - x, q.z - z) < 0.85) || this.actors.some((o) => o !== a && o.safe && o.hp > 0 && Math.abs(o.y - y) < 1 && Math.hypot((o.aside ?? o).x - x, (o.aside ?? o).z - z) < 0.6); if (!tight(a.x, a.y, a.z)) return false; let best = -1, bd = 1e9; for (let i = 0; i < this.nav.x.length; i++) { const d = Math.hypot(this.nav.x[i] - a.x, this.nav.z[i] - a.z) + Math.abs(this.nav.y[i] - a.y) * 2; if (d < bd && d < 6 && this.nav.door[i] < 0 && !tight(this.nav.x[i], this.nav.y[i], this.nav.z[i]) && this.sp.clear(v3(a.x, a.y + 0.9, a.z), v3(this.nav.x[i], this.nav.y[i] + 0.9, this.nav.z[i]))) (bd = d), (best = i); } if (best < 0) { a.asideT = this.t + 0.7; return false; } /* 비켜 앉을 데가 없으면 잠시 뒤에 다시 본다 */ a.aside = v3(this.nav.x[best], this.nav.y[best], this.nav.z[best]); a.hands = 0; }
    a.hands += DT; if (a.hands > 6 || dist2(a, a.aside) < 0.12) { a.vx = a.vz = 0; return false; }
    const d = dist2(a, a.aside); a.vx = ((a.aside.x - a.x) / d) * 0.85; a.vz = ((a.aside.z - a.z) / d) * 0.85; return true;
  }
  /** 문짝이 지나갈 자리에 사람이 서 있는가. */
  private inFrame(d: Door): boolean { return this.actors.some((a) => { const ax = d.def.axis === "x", u = Math.abs(ax ? a.x - d.def.x : a.z - d.def.z), v = Math.abs(ax ? a.z - d.def.z : a.x - d.def.x); return Math.abs(a.y - d.def.y) < 1 && u < d.w / 2 + 0.12 && v < 0.27; }); }
  burst(d: Door, side: number, p: V3, by: Actor | null): void {
    d.locked = d.wedged = false; d.to = side; d.speed = 9; d.hp = 0; d.tried = true;
    this.ev.push({ t: "door", door: d.i, how: "burst", p });
    // 문짝 바로 뒤에 있던 사람은 휘청인다
    for (const a of this.actors) if (a !== by && a.hp > 0 && dist2(a, d.def) < 1.15 && Math.abs(a.y - d.def.y) < 1 && this.sp.side(d, a.x, a.z) !== side) this.stun(a, 1.6);
  }
  stun(a: Actor, s: number): void { if (this.link) { if (!this.mute) this.link("stun", [a.id, s]); return; } if (!a.man) rise(a); if (a.hp > 0) a.stun = Math.max(a.stun, s); }

  // ---- 쏘기
  shoot(a: Actor, dir: V3, from?: V3): void {
    if (this.link && !this.mute) { this.link("shoot", [dir, from ?? this.eye(a)]); this.mute = true; this.shoot(a, dir, from); this.mute = false; return; }
    if (!this.aim && !this.mission) { this.aim = true; this.shoot(a, dir, from); this.aim = false; return; }
    const g = this.gunOf(a); if (!g) return;
    const G = stat(g), A = AMMO[g.ammo], o = from ?? this.eye(a), ends: { p: V3; n: V3; stuff: string; door?: boolean; prop?: number }[] = [];
    g.load--; a.cool = 60 / G.rpm; a.lastShot = this.t; if (a.side === "sus") a.threat = this.t;
    if (g.ammo === "oc") return this.mist(a, dir, o); if (g.ammo === "40cs") return this.lob(a, g, dir, o); if (g.ammo === "bola") { this.ev.push({ t: "shot", id: a.id, gun: g.id, quiet: false, from: o, to: o, ends: [] }); return bola(this, a, dir, o); }
    if (a.man && !G.soft) this.stats.shots++;
    let first: V3 | null = null, landed = false;
    for (let i = 0; i < A.pellets; i++) {
      let d = dir;
      if (G.spread && A.pellets > 1) { const u = this.rng.next() * 6.283, r = Math.sqrt(this.rng.next()) * G.spread, rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw); d = v3(dir.x + rx * Math.cos(u) * r, dir.y + Math.sin(u) * r, dir.z + rz * Math.cos(u) * r); }
      const l = Math.hypot(d.x, d.y, d.z), h = this.trace(a, o, v3(d.x / l, d.y / l, d.z / l), g.ammo, ends, G.force);
      first ??= h.p; landed ||= h.hit;
    }
    if (!this.link && first && !G.soft && (this.bot?.air || this.seats.some((s) => s.bot?.air))) swat(this, o, first);
    if (g.ammo === "buck") for (const q of this.sp.doors) if (!this.blast.has(q.i) && dist2(o, q.def) < 5) { const l = Math.hypot(dir.x, dir.y, dir.z), h = this.sp.onLeaf(q, o, v3(dir.x / l, dir.y / l, dir.z / l), 5); if (h && this.sp.clear(o, v3(h.x - (dir.x / l) * 0.06, h.y - (dir.y / l) * 0.06, h.z - (dir.z / l) * 0.06))) this.hitDoor(q, h, "buck", a); } // 구멍으로 빠지는 산탄도 가장자리를 뜯는다
    if (this.fumes && !this.link && sparks(g.id)) { if (fumy(this, o)) ignite(this, o, a); else { const q = ends.find((n) => fumy(this, n.p)); if (q) ignite(this, q.p, a); } } if (this.fumes && !this.link && g.ammo === "dragon") { const l = Math.hypot(dir.x, dir.y, dir.z); for (let t = 1; t < Math.min(13, first ? dist3(o, first) : 13); t += 1) { const q = v3(o.x + (dir.x / l) * t, o.y + (dir.y / l) * t, o.z + (dir.z / l) * t); if (fumy(this, q)) { ignite(this, q, a); break; } } } // 총구의 불꽃이나 튀는 불똥이 증기에 붙는다
    this.faces.clear(); this.blast.clear(); for (const b of this.actors) if (b.jolt) this.react(b, a, first ?? o, dir, g.ammo === "buck");
    if (landed && a.man) this.stats.hits++; if (g.ammo === "taser" && !landed && first) zapFail(this, a, null, first);
    this.ev.push({ t: "shot", id: a.id, gun: g.id, quiet: !!G.near, from: o, to: first ?? o, ends, ...(g.ammo === "dragon" ? { hot: true } : {}) });
    this.noise(o, G.near ? G.near * (g.ammo === "300sub" ? 0.5 : 1) : G.loud > 0.3 ? 30 + G.loud * 8 : 5, a);
    if (G.clip && g.load <= 0) { g.chamber = false; this.ev.push({ t: "ping", id: a.id, p: o }); if (!this.link && a.side === "cop") pinged(this, a); } // 빈 클립이 핑 하고 튀어 나온다
    // 가까이 스친 총알은 겁을 준다
    if (a.side === "cop") for (const b of this.actors) if (b.brain && this.able(b) && first && dist3(b, first) < 2.2) { b.brain.press += 0.05; if (G.auto) b.brain.pin = Math.min(this.t + 1.5, Math.max(b.brain.pin ?? 0, this.t) + (G.belt ? 0.2 : 0.06)); } // 이어지는 총알은 머리를 들지 못하게 한다
  }
  /** 최루액: 앞 3미터의 얼굴에 뿌린다. */
  private mist(a: Actor, dir: V3, o: V3): void {
    const l = Math.hypot(dir.x, dir.y, dir.z), d = v3(dir.x / l, dir.y / l, dir.z / l), w = this.sp.ray(o, d, 3.4, true), far = w ? w.t : 3.4; this.ev.push({ t: "mist", id: a.id, from: o, d, far }); if (this.t - this.mistT > 0.5) { this.mistT = this.t; this.noise(o, 4, a); }
    if (this.link) return; for (const b of this.actors) { if (b === a || b.hp <= 0 || (!this.mission && !b.man)) continue; const e = this.eye(b), x = e.x - o.x, y = e.y - 0.05 - o.y, z = e.z - o.z, q = Math.hypot(x, y, z); if (q > 3.4 || (x * d.x + y * d.y + z * d.z) / q < Math.cos(0.12 + 0.12 / Math.max(0.6, q)) || !this.sp.clear(o, e) || !this.inFov(b, a.x, a.z, 1.9)) continue; if (b.masked) continue; if (!this.mission) { harm(this, b, { ammo: "oc", zone: "head", front: true, k: 1, p: e, d }); continue; } b.gas = Math.min(1.4, b.gas + 0.13); if (b.brain) { b.brain.press += 0.02; b.brain.react = Math.max(b.brain.react, 0.4); } if (b.gas > 0.4 && b.side !== "cop" && b.pose === "stand") this.stun(b, 1.4); if (b.side === "civ" && a.side === "cop" && this.t - b.talkT > 1.5) this.say(b, "choke", true); }
  }
  /** 40mm 최루탄: 곧게 날아가 창을 깨고 들어가서 가스를 뿜는다. */
  private lob(a: Actor, g: GunState, dir: V3, o: V3): void {
    const l = Math.hypot(dir.x, dir.y, dir.z), d = v3(dir.x / l, dir.y / l, dir.z / l); this.ev.push({ t: "shot", id: a.id, gun: g.id, quiet: false, from: o, to: o, ends: [] }); this.noise(o, 24, a); if (this.link) return;
    this.bangs.push({ x: o.x + d.x * 0.25, y: o.y + d.y * 0.25 - 0.04, z: o.z + d.z * 0.25, vx: d.x * 42, vy: d.y * 42 + 0.4, vz: d.z * 42, fuse: BURN, by: a.id, spin: 0, kind: "can", puff: this.t + 0.7, big: true });
  }
  private mistT = -9; private gasN = 0; private blast = new Set<number>(); /** 이번 한 발의 산탄에 이미 얼굴을 맞은 사람 */ private faces = new Set<number>();
  /** 맞은 몸의 반응: 힘과 부위에 따라 밀리고, 움켜쥐고, 주저앉고, 총을 놓친다. */
  private react(b: Actor, a: Actor, p: V3, d: V3, buck: boolean): void {
    const F = b.jolt, D = b.bite, z = b.painZone; b.jolt = b.bite = 0; if (b.rag) { shoveRag(b.rag, p, d, Math.min(6.5, 1.3 + F / 32)); return; } if (b.hp <= 0) return;
    const l = Math.hypot(d.x, d.z) || 1, cop = b.side === "cop"; if (b.man && b !== this.me) return; if (b === this.me) { b.kickP += Math.min(0.09, F / 2200); b.vx += (d.x / l) * Math.min(1.4, F / 130); b.vz += (d.z / l) * Math.min(1.4, F / 130); return; }
    const k = clamp(D / 60 + F / 260), t = (0.3 + D / 75 + F / 190) * (cop ? 0.42 : b.vest === "soft" ? 1.35 : 1); /* 막아 냈어도 때리는 힘은 몸에 남는다 */ b.pain = Math.max(b.pain, Math.min(2.8, t)); b.painK = Math.max(b.pain > 0 ? b.painK : 0, k); b.painT = this.t; b.vx += (d.x / l) * Math.min(3.2, F / 55); b.vz += (d.z / l) * Math.min(3.2, F / 55); if (!(cop && a.side === "cop")) this.cry(b, k > 0.4);
    if (cop || b.pose !== "stand") return;
    // 가까이서 산탄을 맞으면 방탄복이 막아도 나자빠진다. 살갗에 맞으면 어디든 더 싸우지 못한다
    if (buck && D > 62 && this.rng.chance(0.8)) { b.hp = 0; this.drop(b, z === "head" ? "head" : "leg", d); if (b.rag) shoveRag(b.rag, p, d, Math.min(5.5, F / 42)); return; }
    if (z === "arm" && this.gunOf(b) && this.rng.chance(clamp(D / 55 + (buck ? 0.3 : 0)))) this.disarm(b);
    if (b.grab >= 0 && k > 0.3) b.pain = Math.max(b.pain, 0.8);
    if (b.brain) { const q = b.brain; q.press += D / 150 + F / 500; q.hurtT = 1; for (const o of this.actors) if (o.brain && o !== b && this.able(o) && dist3(o, b) < 9 && this.sees(o, b, 3.2)) o.brain.press += 0.08 + k * 0.12; }
  }
  /** 훈련장에서 내가 맞았을 때의 밀림. */ flinch(b: Actor, a: Actor, p: V3, d: V3, buck: boolean): void { this.react(b, a, p, d, buck); }
  private cry(b: Actor, loud: boolean): void { if (b.hp > 0 && this.t - b.talkT > 0.7) { b.talkT = this.t; this.ev.push({ t: "say", id: b.id, ...this.word(loud ? "scream" : "pain", b), loud: true }); } }
  /** 총을 놓친다. */
  disarm(b: Actor): void { const g = this.heldOf(b); if (!g) return; this.ev.push({ t: "drop", gun: g.id, parts: g.parts, p: this.near(b, 0.45), yaw: b.yaw + 0.8 }); b.guns[b.slot] = null; b.reload = 0; b.aiming = false; }
  /** 몸 곁의, 벽에 막히지 않는 자리 (떨어뜨린 것이 놓일 곳). */
  private near(b: Actor, far: number, side = 0.6): V3 { const f = fwd(b.yaw), x = f.x + Math.cos(b.yaw) * side, z = f.z - Math.sin(b.yaw) * side, l = Math.hypot(x, z), o = v3(b.x, b.y + 0.9, b.z), h = this.sp.ray(o, v3(x / l, 0, z / l), far + 0.15), r = h ? Math.max(0, h.t - 0.15) : far; return v3(b.x + (x / l) * r, b.y, b.z + (z / l) * r); }
  private trace(a: Actor, o: V3, d: V3, ammo: AmmoId, ends: { p: V3; n: V3; stuff: string; door?: boolean; prop?: number }[], force = 1): { p: V3; hit: boolean } {
    const A = AMMO[ammo]; let pow = A.pen * force, k = force, from = o, left = ammo === "taser" ? 7.6 : 60, p = v3(o.x + d.x * left, o.y + d.y * left, o.z + d.z * left), hit = false; const skip = new Set<number>([a.id]), thru = new Set<number>();
    for (let n = 0; n < 6; n++) {
      const w = this.sp.ray(from, d, left, true), lim = w ? w.t : left;
      let who: Actor | null = null, zone: Zone = "chest", T = lim, front = true, plate: { u: number; v: number } | null = null;
      for (const b of this.actors) { if (skip.has(b.id)) continue; const h = this.hitBody(b, from, d, T, thru.has(b.id)); if (h) { who = b; T = h.t; zone = h.zone; front = h.front; plate = h.plate ?? null; } }
      for (let i = 0; i < this.targets.length; i++) { const q = this.targets[i], m = this.mark(q, from, d, T); if (!m) continue; const r = Math.hypot(m.u, (m.v - 1.18) * 0.8), s = m.v > 1.56 ? 10 : r < 0.07 ? 10 : r < 0.15 ? 8 : 6; p = v3(from.x + d.x * m.t, from.y + d.y * m.t, from.z + d.z * m.t); this.ev.push({ t: "target", i, p, score: s }); q.hit = 1.4; q.up = 0; return { p, hit: true }; }
      if (who && plate) { const hard = (who as Actor).gear === "bunker"; // 방패: 소총탄만 힘을 잃고 뚫는다. 소총 방패는 그것도 막는다
        p = v3(from.x + d.x * T, from.y + d.y * T, from.z + d.z * T); const b = who as Actor; if (ammo !== "taser" && ammo !== "pava") { b.dents.push(plate); if (b.dents.length > 14) b.dents.shift(); } this.ev.push({ t: "plate", id: b.id, p, d, through: A.rifle && !(hard && !CORE.has(ammo)) }); if (ammo === "pava") this.powder(p); if (b === this.me) { b.kickP += 0.012; b.kickY += (this.rng.next() - 0.5) * 0.02; } if (a.brain) a.brain.foiled = (a.brain.foiled ?? 0) + 1; if (b.brain) b.brain.press += 0.05;
        if (!A.rifle || (hard && !CORE.has(ammo))) return { p, hit }; pow -= 10; k *= 0.6; thru.add(b.id); if (pow <= 0) return { p, hit }; from = p; left -= T; continue;
      }
      if (who) {
        p = v3(from.x + d.x * T, from.y + d.y * T, from.z + d.z * T);
        // 팔을 지난 총알은 힘을 조금 잃고 몸통으로 들어간다
        const in2 = zone === "arm" && A.pen > 5 && !(who as Actor).rag ? this.hitBody(who, from, d, lim, true, true) : null, deep = in2 && (in2.zone === "chest" || in2.zone === "belly") && in2.t > T ? in2 : null;
        if (ammo === "dragon") k *= clamp(1.15 - dist3(o, p) / 16, 0.1, 1); /* 불똥은 멀리 못 간다 */ else if (A.pellets > 1 && a.side === "sus") k *= clamp(1 - (dist3(o, p) - 5) * 0.055, 0.5, 1); // 적의 산탄은 5미터부터 힘이 준다
        this.wound(who, a, ammo, zone, front, k * (deep ? 0.45 : 1), p, d); if (deep && (who as Actor).hp > 0) this.wound(who, a, ammo, deep.zone, deep.front, k * 0.8, v3(from.x + d.x * deep.t, from.y + d.y * deep.t, from.z + d.z * deep.t), d); hit = true; skip.add(who.id);
        pow -= 14; k *= 0.55; if (pow <= 0 || ammo === "taser") return { p, hit };
        from = p; left -= T; continue;
      }
      if (!w) return { p: v3(from.x + d.x * left, from.y + d.y * left, from.z + d.z * left), hit };
      p = v3(w.x, w.y, w.z); if (thumps(ammo) || ammo === "pava") { if (w.glass !== undefined && thumps(ammo)) { this.hitGlass(w.glass, p, d, 1, a); from = v3(p.x + d.x * 0.05, p.y + d.y * 0.05, p.z + d.z * 0.05); left -= w.t + 0.05; continue; } if (ammo === "pava") this.powder(v3(p.x + w.n.x * 0.1, p.y, p.z + w.n.z * 0.1)); else this.ev.push({ t: "bounce", p, v: 3 }); return { p, hit }; }
      ends.push(w.door ? { p, n: w.n, stuff: w.stuff, door: true } : w.solid?.prop !== undefined ? { p, n: w.n, stuff: w.stuff, prop: w.solid.prop } : { p, n: w.n, stuff: w.stuff });
      if (w.glass !== undefined) { if (ammo === "taser") return { p, hit }; this.hitGlass(w.glass, p, d, ammo === "buck" ? 2 : 1, a); from = v3(p.x + d.x * 0.05, p.y + d.y * 0.05, p.z + d.z * 0.05); left -= w.t + 0.05; continue; }
      if (w.door) this.hitDoor(w.door, p, ammo, a);
      const thick = Math.max(0.01, Math.min(w.out, 9) - w.t) * 100, prop = w.solid?.prop !== undefined ? HOLLOW[this.map.def.props[w.solid.prop].m] : undefined, cost = w.door ? DOORS[w.door.def.model].pen : Math.min(thick * HARD[w.stuff], prop ?? 1e9);
      if (cost >= pow || ammo === "taser") return { p, hit };
      k *= 1 - (cost / pow) * 0.7; const wob = (cost / pow) * (A.rifle ? 0.035 : 0.02); d = v3(d.x + this.rng.bell() * wob, d.y + this.rng.bell() * wob, d.z + this.rng.bell() * wob); pow -= cost; // 뚫고 나면 흔들린다
      const go = w.out + 0.01; from = v3(from.x + d.x * go, from.y + d.y * go, from.z + d.z * go); left -= go;
      if (left <= 0) return { p, hit };
      ends.push(w.door ? { p: from, n: d, stuff: w.stuff, door: true } : { p: from, n: d, stuff: w.stuff });
    }
    return { p, hit };
  }
  /** 세워 둔 표적에 닿는 자리. u는 가운데에서 옆으로, v는 바닥에서 위로. */
  private mark(q: World["targets"][0], o: V3, d: V3, max: number): { t: number; u: number; v: number } | null { const side = q.turn % 2 === 1, D = side ? d.x : d.z; if (q.up < 0.9 || Math.abs(D) < 0.01) return null; const t = (side ? q.x - o.x : q.z - o.z) / D, u = side ? o.z + d.z * t - q.z : o.x + d.x * t - q.x, v = o.y + d.y * t - q.y; return t > 0 && t < max && Math.abs(u) < 0.26 && v > 0.74 && v < 1.86 && (v < 1.56 || Math.abs(u) < 0.13) ? { t, u, v } : null; }
  /** 가루탄이 터진 자리에 매운 가루가 잠깐 뜬다. */
  private powder(p: V3): void { if (this.mute) return; this.ev.push({ t: "powder", p }); if (this.gas.puffs.length < 60) this.gas.emit(this, v3(p.x, p.y - 0.25, p.z), 0.32, 7); }
  /** 문짝: 맞은 자리에 구멍이 나고, 거듭 맞은 칸은 뜯겨 나간다. 자물쇠 언저리를 부수면 열린다. */
  private hitDoor(d: Door, p: V3, ammo: AmmoId, a: Actor): void {
    if (this.link) return;
    const { u, v } = this.sp.onDoor(d, p), A = AMMO[ammo], buck = ammo === "buck", steel = d.def.model === "door_steel", axe = ammo === "axe", hit = ammo === "taser" ? 0 : axe ? (steel ? 0 : 10) : ammo === "butt" ? 5 : A.rifle ? 15 : buck ? 9 : 8, c = this.sp.cell(d, u, v), gone: number[] = []; if (!hit || c < 0) return;
    const chew = (i: number, f: number) => { if (d.cells[i] > 0 && (d.cells[i] -= f) <= 0) { d.cells[i] = 0; gone.push(i); } }; chew(c, hit); const near = dist2(a, d.def) < 7;
    // 가까이서 쏜 산탄은 한 덩어리로 때려 맞은 둘레를 뜯어낸다. 한 번 쏠 때 한 번만 셈한다
    if (buck && near && !this.blast.has(d.i)) { this.blast.add(d.i); if (!steel) for (let i = 0; i < d.cells.length; i++) { const r = Math.hypot(((i % CELL_U) + 0.5) * (d.w / CELL_U) - u, (Math.floor(i / CELL_U) + 0.5) * (d.h / CELL_V) - v); if (r < 0.46) chew(i, (r < 0.17 ? 44 : r < 0.3 ? 20 : 14) * this.rng.range(0.8, 1.25)); } }
    if (axe) for (let i = 0; i < d.cells.length; i++) { const r = Math.hypot(((i % CELL_U) + 0.5) * (d.w / CELL_U) - u, (Math.floor(i / CELL_U) + 0.5) * (d.h / CELL_V) - v); if (i !== c && r < 0.2) chew(i, 6); } // 도끼날은 찍은 자리 언저리만 뜯는다
    // 경첩: 셋 가운데 둘이 부서지면 문짝이 떨어진다
    if (hit && u < 0.2) [0.25, 1.05, 1.85].forEach((h, i) => { if (Math.abs(v - h) < 0.2) d.hinge[i] -= axe ? 18 : buck ? (near ? (steel ? 9 : 14) : 4) : A.rifle ? 14 : 6; });
    // 붙은 데가 없는 조각은 함께 떨어진다
    if (gone.length) { const ok = new Set<number>(), st: number[] = []; for (let r = 0; r < CELL_V; r++) for (const x of Math.abs(d.open) < 0.05 && !d.broken ? [0, CELL_U - 1] : [0]) { const i = r * CELL_U + x; if (d.cells[i] > 0) ok.add(i), st.push(i); } while (st.length) { const i = st.pop()!, x = i % CELL_U; for (const j of [x ? i - 1 : -1, x < CELL_U - 1 ? i + 1 : -1, i - CELL_U, i + CELL_U]) if (j >= 0 && j < d.cells.length && d.cells[j] > 0 && !ok.has(j)) ok.add(j), st.push(j); } for (let i = 0; i < d.cells.length; i++) if (d.cells[i] > 0 && !ok.has(i)) { d.cells[i] = 0; gone.push(i); } }
    if ((ammo !== "butt" && !axe) || gone.length) this.ev.push({ t: "hole", door: d.i, u, v, r: A.rifle ? 0.006 : ammo === "buck" ? 0.009 : 0.007, gone });
    if (gone.length) d.holed = true; let left = 0; for (const q of d.cells) if (q > 0) left++; if (!d.broken && (d.hinge.filter((h) => h <= 0).length > 1 || left < d.cells.length * 0.62)) { const s = this.sp.side(d, a.x, a.z); d.locked = d.wedged = false; d.to = s * 0.02; d.broken = d.fallen = true; d.fallTo = s; this.ev.push({ t: "door", door: d.i, how: "burst", p: v3(d.def.x, d.def.y + 1, d.def.z) }); this.noise(p, 15, a); for (const b of this.actors) if (b !== a && b.hp > 0 && dist2(b, d.def) < 1.3 && Math.abs(b.y - d.def.y) < 1 && this.sp.side(d, b.x, b.z) !== s) this.stun(b, 1.4); return; }
    if (u > d.w - 0.3 && Math.abs(v - 1.02) < 0.26 && dist2(a, d.def) < 6) { d.lock -= axe ? 24 : hit; if (gone.some((g) => g % CELL_U === CELL_U - 1)) d.lock = 0; if (d.lock <= 0 && Math.abs(d.to) < 0.5 && !d.broken) { if (d.locked || d.wedged || ammo === "buck" || axe) this.burst(d, this.sp.side(d, a.x, a.z), p, a); } }
  }
  /** 유리: 총알 한두 발은 구멍과 금만 남기고, 더 맞거나 세게 치면 무너진다. */
  hitGlass(i: number, p: V3, d: V3, hard: number, by: Actor | null): void {
    if (this.link) { if (!this.mute) this.link("glass", [i, p, d, hard]); return; }
    const g = this.sp.glass[i], ax = g.b.x1 - g.b.x0 > g.b.z1 - g.b.z0; if (g.broken) return;
    for (let k = 0; k < Math.min(hard, 2); k++) if (g.hits.length < 4) g.hits.push({ u: (ax ? p.x - g.b.x0 : p.z - g.b.z0) + (k ? 0.07 : 0), v: p.y - g.b.y0 + (k ? 0.05 : 0) });
    g.broken = hard > 2 || g.hits.length > 3; this.ev.push({ t: "glass", i, p, d, whole: g.broken }); this.noise(p, g.broken ? 12 : 7, by);
  }
  /** 맞는 자리의 상자들. 몸의 좌표(x 오른쪽, y 위, z 뒤)로 적는다. 그려지는 몸(render/pose.ts)과 시험으로 맞춰 둔다. */
  hitBoxes(b: Actor): { a: [number, number, number]; b: [number, number, number]; zone: Zone }[] {
    const S = b === this.me ? 0.98 : b.size, o: { a: [number, number, number]; b: [number, number, number]; zone: Zone }[] = [], add = (zone: Zone, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => o.push({ zone, a: [x0 * S, y0 * S, z0 * S], b: [x1 * S, y1 * S, z1 * S] });
    if (b.pose === "dead" || b.pose === "down" || lain(b)) { // 누운 몸: 머리에서 발까지. fall 0은 뒤로, 1은 앞으로
      const f = b.fall ? -1 : 1, seg = (zone: Zone, w: number, lo: number, hi: number) => add(zone, -w, 0, Math.min(f * lo, f * hi), w, 0.3, Math.max(f * lo, f * hi)); seg("head", 0.16, 0.66, 0.98); seg("chest", 0.24, 0.3, 0.66); seg("belly", 0.22, 0.02, 0.3); seg("leg", 0.21, -0.86, 0.02); return o;
    }
    const L = b.lean * 0.34;
    // 줄에 매달린 몸은 뒤로 기대고 다리를 벽으로 뻗는다
    if (b.rope && b.rope.s !== "over" && b.rope.s !== "back") { add("head", -0.17, 1.4, 0.12, 0.17, 1.8, 0.5); add("chest", -0.23, 1.14, 0.0, 0.23, 1.44, 0.38); add("belly", -0.21, 0.82, -0.12, 0.21, 1.14, 0.26); for (const q of [-1, 1]) add("arm", q < 0 ? -0.36 : 0.23, 0.9, -0.1, q < 0 ? -0.23 : 0.36, 1.42, 0.34); add("leg", -0.27, 0.34, -0.6, 0.27, 0.96, 0.1); return o; }
    if (b.pose === "kneel" || b.pose === "cuffed" || b.pose === "cower") { const c = b.pose === "cower" ? 1 : 0, z = -c * 0.33, y = -c * 0.13; if (c) add("head", -0.17, 0.74, -0.8, 0.17, 1.2, -0.3); else { const k = b.pose === "cuffed" ? -0.07 : 0; add("head", -0.17, 1.08, -0.2 + k, 0.17, 1.52, 0.18 + k); } add("chest", -0.23, 0.78 + y * 0.5, -0.15 + z * 0.62, 0.23, 1.05 + y, 0.16 + z * 0.62); add("belly", -0.21, 0.5, -0.14 + z * 0.2, 0.21, 0.78 + y * 0.5, 0.15 + z * 0.2); if (b.pose === "kneel") { add("arm", -0.36, 0.86, -0.12, -0.23, 1.3, 0.2); add("arm", 0.23, 0.86, -0.12, 0.36, 1.3, 0.2); } else if (!c) { add("arm", -0.34, 0.5, -0.08, -0.23, 1.02, 0.26); add("arm", 0.23, 0.5, -0.08, 0.34, 1.02, 0.26); } add("leg", -0.21, 0, -0.34, 0.21, 0.5, 0.42); return o; }
    // 서거나 앉은 몸. 앉으면 엉덩이가 내려가고 윗몸이 앞으로 기운다
    if (b.seat && b.seat.k > 0.5) { const H = b.seat.y + 0.09, u = H - 0.872; add("head", -0.16, 1.5 + u, -0.2, 0.16, 1.9 + u, 0.17); add("chest", -0.23, 1.17 + u, -0.17, 0.23, 1.5 + u, 0.19); add("belly", -0.21, H - 0.06, -0.15, 0.21, 1.17 + u, 0.16); for (const s of [-1, 1]) add("arm", s < 0 ? -0.35 : 0.23, 0.92 + u, -0.16, s < 0 ? -0.23 : 0.35, 1.46 + u, 0.14); add("leg", -0.24, H - 0.14, -0.52, 0.24, H + 0.1, 0.1); add("leg", -0.24, 0, -0.58, 0.24, H - 0.14, -0.28); return o; }
    const c = b.crouch, dn = (0.3 + 0.25 * tuck(b)) * c, fw = -0.1 * c - (b.run ? 0.08 : 0); add("head", -0.16 + L, 1.5 - dn - 0.03 * c, -0.18 + fw * 1.9, 0.16 + L, 1.88 - dn - 0.03 * c, 0.17 + fw * 1.9); add("chest", -0.23 + L * 0.7, 1.17 - dn, -0.17 + fw, 0.23 + L * 0.7, 1.5 - dn, 0.17 + fw); add("belly", -0.21 + L * 0.35, 0.86 - dn, -0.15 + fw * 0.4, 0.21 + L * 0.35, 1.17 - dn, 0.16 + fw * 0.4);
    const up = b.pose === "hands" ? 1 : 0, aim = b.aiming && !up ? 1 : 0; for (const s of [-1, 1]) { const x0 = s < 0 ? -0.35 : 0.23, x1 = s < 0 ? -0.23 : 0.35; if (up) add("arm", x0 - 0.02, 1.2 - dn, -0.16, x1 + 0.04, 2.02 - dn, 0.14); else add("arm", x0 + L * 0.7, (aim ? 1.12 : 0.92) - dn, -0.14 + fw - aim * 0.16, x1 + L * 0.7, 1.46 - dn, 0.14 + fw); }
    add("leg", -0.21, 0, -0.16 - 0.16 * c, 0.21, 0.86 - dn, 0.16 + 0.12 * c); return o;
  }
  /** 그 자리에서 쏘면 다른 사람을 건드리지 않고 닿는가. 몸 둘레로 조금 넉넉하게 본다. */
  clearShot(from: V3, to: V3, a: Actor, T: Actor): boolean {
    if (!this.sp.clear(from, to)) return false; const L = dist3(from, to), x = (to.x - from.x) / L, y = (to.y - from.y) / L, z = (to.z - from.z) / L, h = Math.hypot(x, z) || 1;
    for (const m of [0, 0.06, -0.06]) { const o = v3(from.x - (z / h) * m, from.y, from.z + (x / h) * m); for (const b of this.actors) if (b !== a && b !== T && b.hp > 0 && this.hitBody(b, o, v3(x, y, z), L + 0.5)) return false; } return true;
  }
  // ---- 근접 공격
  strike(a: Actor): boolean { if (a.swing >= 0 || a.rung !== undefined || a.swap > 0 || a.climb || a.hp <= 0 || a.stun > 0.5 || !this.gunOf(a)) return false; a.reload = 0; a.swing = 0; if (a === this.me) this.letGo(); return true; }
  private stepBlow(a: Actor): void {
    if (a.swing < 0) return; const g = this.gunOf(a); if (!g || a.hp <= 0) { a.swing = -1; return; } const k = blowOf(g.id), B = BLOWS[k], was = a.swing; a.swing += DT; if (!was) this.ev.push({ t: "blow", id: a.id, k, hit: "none", p: this.eye(a) });
    if (was < B.at && a.swing >= B.at) this.land(a, k); if (a.swing >= B.len) a.swing = -1;
  }
  /** 앞을 조금 넓게 훑어 가장 먼저 닿는 사람이나 물건을 친다. */
  land(a: Actor, k: Blow): void {
    if (this.link) { this.link("blow", [k, a.yaw, a.pitch]); return; }
    const B = BLOWS[k], e = this.eye(a), wall = this.sp.ray(e, fwd(a.yaw, a.pitch), B.reach, true); let who: Actor | null = null, T = 9, zone: Zone = "chest", front = true, D = fwd(a.yaw, a.pitch);
    for (const [y, p] of [[0, 0], [0.16, 0], [-0.16, 0], [0, -0.28], [0.3, -0.1], [-0.3, -0.1], [0, -0.6]]) { const d = fwd(a.yaw + y, clamp(a.pitch + p, -1.4, 1.4)), w = this.sp.ray(e, d, B.reach, true); for (const b of this.actors) { if (b === a || b.hp <= 0 || (this.mission ? b.side === a.side : !b.man || !this.live)) continue; const h = this.hitBody(b, e, d, w ? w.t : B.reach); if (h?.plate) { this.ev.push({ t: "blow", id: a.id, k, hit: "wall", p: v3(e.x + d.x * h.t, e.y + d.y * h.t, e.z + d.z * h.t) }); this.noise(e, 6, a); if (!b.climb) this.sp.walk(b, d.x * 0.08, d.z * 0.08, 0.17, 1.6, 0); return; } if (h && h.t < T - 0.02) (who = b), (T = h.t), (zone = h.zone), (front = h.front), (D = d); } if (who && !y && !p) break; }
    if (who) {
      const p = v3(e.x + D.x * T, e.y + D.y * T, e.z + D.z * T), plate = plated(who.vest) && zone === "chest" && front; this.aim = !this.mission; this.wound(who, a, k, zone, front, 1, p, D); this.aim = false; this.ev.push({ t: "blow", id: a.id, k, hit: "body", p }); if (!this.mission) return;
      if (who.hp > 0 && who.pose === "stand") { this.stun(who, B.stun * (zone === "head" ? 1.3 : plate ? 0.5 : 1)); if (!who.climb) this.sp.walk(who, D.x * 0.12, D.z * 0.12, 0.17, 1.6, 0); if (who.brain) { who.brain.press += k === "blade" ? 0.2 : k === "butt" || k === "mag" ? 0.3 : 0.45; if (who.grab < 0 && this.rng.chance(clamp(0.25 + who.brain.press * 0.4 - who.brain.nerve * 0.35, 0.03, 0.8))) this.yieldTo(who); } }
      this.noise(p, 5, a); return;
    }
    if (!wall) return; const p = v3(wall.x, wall.y, wall.z), d = fwd(a.yaw, a.pitch); this.ev.push({ t: "blow", id: a.id, k, hit: "wall", p }); this.noise(p, 7, a);
    if (wall.glass !== undefined) this.hitGlass(wall.glass, p, d, k === "blade" ? 1 : 9, a); else if (wall.door && (k === "butt" || k === "axe") && this.live) this.hitDoor(wall.door, p, k, a);
  }
  /** 몸에 맞는 자리. 몸은 앞을 보는 상자 몇 개로 본다. */
  private hitBody(b: Actor, o: V3, d: V3, max: number, bare = false, noArm = false): { t: number; zone: Zone; front: boolean; plate?: { u: number; v: number } } | null {
    if (b.rag) { const h = hitRag(b.rag, o, d, max); return h && { ...h, front: true }; }
    const by = b.rope && b.rope.s !== "over" && b.rope.s !== "back" ? inward(b.rope.a) : b.yaw, c = Math.cos(by), s = Math.sin(by), ox = o.x - b.x, oz = o.z - b.z;
    // 몸의 방향으로 돌린다: x 오른쪽, z 뒤쪽
    const X = ox * c - oz * s, Z = ox * s + oz * c, dx = d.x * c - d.z * s, dz = d.x * s + d.z * c, Y = o.y - b.y;
    let best: { t: number; zone: Zone; front: boolean; plate?: { u: number; v: number } } | null = null; const guard = bare ? null : plateOf(this, b), at = guard && onPlate(guard, X, Y, Z, dx, d.y, dz);
    const test = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, zone: Zone) => {
      let t0 = 0, t1 = best ? best.t : max;
      for (const [q, v, lo, hi] of [[X, dx, x0, x1], [Y, d.y, y0, y1], [Z, dz, z0, z1]]) { if (Math.abs(v) < 1e-9) { if (q < lo || q > hi) return; continue; } let a = (lo - q) / v, e = (hi - q) / v; if (a > e) [a, e] = [e, a]; if (a > t0) t0 = a; if (e < t1) t1 = e; if (t0 > t1) return; }
      best = { t: t0, zone, front: Math.abs(dz) > Math.abs(dx) * 0.8 };
    };
    for (const q of this.hitBoxes(b)) if (!noArm || q.zone !== "arm") test(q.a[0], q.a[1], q.a[2], q.b[0], q.b[1], q.b[2], q.zone);
    if (at && at.t < max && (!best || at.t < (best as { t: number }).t)) best = { t: at.t, zone: "chest", front: true, plate: { u: at.u, v: at.v } };
    return best;
  }
  /** 헬멧이 덮는 아래 끝의 높이. 앞은 이마 위, 옆은 귀 위, 뒤는 뒤통수까지. 자세가 바뀌어도 맞는 머리 상자를 따라간다. */
  private brim(b: Actor, d: V3): number { const h = this.hitBoxes(b).find((q) => q.zone === "head")!, f = fwd(b.yaw), k = (d.x * f.x + d.z * f.z) / (Math.hypot(d.x, d.z) || 1); return b.y + lerp(h.a[1], h.b[1], k > 0.6 ? 0.38 : k > -0.5 ? 0.52 : 0.64); }
  wound(b: Actor, a: Actor, ammo: AmmoId, zone: Zone, front: boolean, k: number, p: V3, d: V3): void {
    if (this.link) return;
    if (!this.mission && b !== this.me) { if (this.aim && a === this.me) harm(this, b, { ammo, zone, front, k, p, d }); return; } // 본부에서는 맞은 사람이 셈한다
    if (!this.mission && !inDrill(this, b)) return;
    if (b.hp <= 0 && b.pose === "dead") return;
    const A = AMMO[ammo]; if (ammo !== "taser") { const f = (A.dmg * k) * (A.rifle ? 0.75 : 1); if (f > b.jolt * 0.5) b.painZone = zone; b.jolt += f; }
    if (ammo === "taser") {
      const ok = zone === "head" || (plated(b.vest) && zone === "chest" && front ? this.rng.chance(0.25) : plated(b.vest) ? this.rng.chance(0.7) : this.rng.chance(0.96));
      this.ev.push({ t: "body", id: b.id, p, d, armor: !ok, zone, front, dmg: 0 });
      if (a.side === "cop" && b.side === "sus" && !b.wronged && (b.pose === "hands" || b.pose === "kneel" || b.pose === "cuffed") && this.t - (b.quitT ?? -9) > 0.45) { b.wronged = true; this.stats.bad++; this.ev.push({ t: "ui", k: "note", text: "저항하지 못하는 용의자를 감전시켰다", only: a.id }); } slip(this, a, b, GUNS.taser7.name, true);
      if (ok) { zapOn(this, a, b); if (b.brain) b.brain.press += 0.5; } else { zapFail(this, a, b, p); if (b.brain) b.brain.press += 0.1; } return;
    }
    const bag = thumps(ammo), near = dist3(this.eye(a), p) < (ammo === "40sp" ? 3 : 6);
    if (ammo === "pava") { this.powder(p); if (!b.masked) b.gas = Math.min(1.4, b.gas + (zone === "head" || zone === "chest" ? 0.24 : 0.14)); if (b.side !== "cop") this.stun(b, b.gas > 0.45 ? 1.5 : 0.35); if (b.brain) b.brain.press += 0.1; }
    if (bag && b.side !== "cop") { const pad = plated(b.vest) && (zone === "chest" || zone === "belly"); this.stun(b, (zone === "head" ? 6 : zone === "chest" || zone === "belly" ? 3.6 : 2.4) * (pad ? 0.45 : b.vest === "soft" ? 0.7 : 1) * (ammo === "40sp" ? 1.2 : 1)); if (b.brain) b.brain.press += pad ? 0.2 : 0.42; if (zone === "arm" && this.gunOf(b) && this.rng.chance(0.55)) this.disarm(b); }
    if (ammo === "baton" && b.side !== "cop") { if (zone === "arm" && this.gunOf(b) && this.rng.chance(0.75)) this.disarm(b); if (zone === "leg") b.legs = Math.min(1, b.legs + 0.55); } if (ammo === "dragon") kindle(this, b, 0.55);
    const blunt = ammo === "butt" || ammo === "mag" || ammo === "baton" || ammo === "pava" || (bag && !(near && zone === "head")); let dmg = A.dmg * k * (bag && near ? 1.7 : 1) * (blunt || bag ? (zone === "head" ? (bag ? 2.4 : 1.5) : zone === "arm" || zone === "leg" ? 0.6 : 1) : zone === "head" && A.pellets > 1 && a.side === "sus" ? (this.faces.has(b.id) ? 1 : 2.2) : ammo === "dragon" && zone === "head" ? 1.5 : ZONE[zone]), armor = blunt; if (zone === "head" && A.pellets > 1) this.faces.add(b.id); /* 적의 산탄은 얼굴에 튄 한 알만 크게 센다. 아니면 첫 발에 죽는 일이 너무 잦다 */
    if ((zone === "chest" || zone === "belly") && b.vest !== "none") {
      if (b.vest === "plate" && zone === "chest" && front && b.plate > 0) { armor = true; dmg *= 0.1; b.plate -= A.rifle ? 26 : 9 / Math.sqrt(A.pellets); }
      else if (b.vest === "light") { if (zone === "chest" && b.plate > 0) { b.plate -= A.rifle ? 34 : 10 / Math.sqrt(A.pellets); if (CORE.has(ammo)) dmg *= 0.82; else { armor = true; dmg *= 0.13; } } }
      else if (b.vest === "soft" || b.vest === "plate") { armor = !A.rifle; dmg *= A.soft; }
    }
    if (zone === "head" && b.helmet > 0 && p.y > this.brim(b, d)) { armor = !A.rifle; dmg *= A.rifle ? 0.8 : 0.22; b.helmet -= A.rifle ? 100 : 40; }
    else if (zone === "head" && b.visor > 0 && ammo !== "pava" && d.x * -Math.sin(b.yaw) + d.z * -Math.cos(b.yaw) < 0.35 * Math.hypot(d.x, d.z)) { armor = !A.rifle; dmg *= A.rifle ? 0.85 : 0.24; b.visor = Math.max(0, b.visor - (A.rifle ? 100 : blunt ? 12 : 45 / Math.sqrt(A.pellets))); } // 면갑: 얼굴 앞과 옆. 권총탄 두세 발이면 깨진다
    if (b.side === "cop") dmg *= LEVELS[this.level].hurt;
    if (b.man && this.god) dmg = 0;
    if (blunt) dmg = Math.min(dmg, Math.max(0, b.hp - 5)); // 때려서 죽이지는 않는다
    const was = b.pose, hostile = this.t - b.threat < 3.5 || this.t - b.warned < 6;
    const helpless = b.side === "sus" && (was === "cuffed" || (!this.crush && (was === "hands" || was === "kneel" || was === "down"))) && this.t - (b.quitT ?? -9) > 0.45, again = b.shotT === this.t; // 막 그만둔 사람에게 이미 날아간 총알은 탓하지 않는다
    if (was === "down" && this.t === b.deadT && ammo === "buck") return; // 같은 한 방의 나머지 알갱이
    if (!b.man) rise(b); b.hp -= dmg; b.bite += dmg; b.hit = 1; b.hitDir = Math.atan2(-d.x, -d.z); if (dmg > 14 && b.side === "cop") b.bleed = Math.min(3, b.bleed + 0.8);
    this.ev.push({ t: "body", id: b.id, p, d, armor, zone, front, dmg }); if (dmg > 9) b.leak = Math.min(1, b.leak + dmg / 90); if (zone === "leg") b.legs = Math.min(1, b.legs + dmg / 45); if (zone === "arm") b.arms = Math.min(1, b.arms + dmg / 40);
    if (b.man) this.ev.push({ t: "hurt", dir: wrap(Math.atan2(d.x, d.z) - b.yaw), dmg, armor, only: b.id }); if (b === this.me) { b.kickP += 0.03; b.kickY += (this.rng.next() - 0.5) * 0.05; }
    if (b.side === "cop" && !b.man && a.side === "sus") struck(this, b, a);
    if (b.brain) { b.brain.press += dmg / 90; if (b.pose !== "stand" && was !== "down") { b.brain.fake = false; } hearSuspect(this, b, a, 99, a); }
    if (a.side === "cop") b.shotT = this.t;
    if (b.side !== "sus" && !again) slip(this, a, b, blunt && ammo !== "pava" ? "때림" : GUNS[this.gunOf(a)?.id ?? "glock17"].name, blunt || bag); else if (b.side === "sus") b.slipBy = undefined; if (a.side !== "cop") b.slipBy = undefined;
    if (a.side === "cop" && !b.wronged && (helpless || (b.side === "sus" && !hostile && !this.crush && b.hp <= 0))) { b.wronged = true; this.stats.bad++; this.ev.push({ t: "ui", k: "note", text: helpless ? A.pen || ammo === "dragon" ? "저항하지 못하는 용의자를 쏘았다" : "저항하지 못하는 용의자를 쳤다" : "경고 없이 공격했다" }); }
    if (b.hp <= 0) this.drop(b, zone, d);
  }
  /** 파편에 찢긴다 (frag.ts). */
  shred(b: Actor, k: number, by: Actor | undefined, u: V3, dir: number): void { if (b.hp <= 0 || k <= 0 || (this.god && b.man)) return; if (by?.side === "cop") { b.shotT = this.t; if (b.pose === "cuffed" && !b.wronged) { b.wronged = true; this.stats.bad++; } } b.hp -= k; b.hit = 1; b.leak = Math.min(1, b.leak + k / 90); if (b.side === "cop" && k > 14) b.bleed = Math.min(3, b.bleed + 0.8); this.ev.push({ t: "body", id: b.id, p: this.chest(b), d: u, armor: false, zone: "chest", front: true, dmg: k }); if (b.man) this.ev.push({ t: "hurt", dir, dmg: k, armor: false, only: b.id }); if (b.hp <= 0) this.drop(b, "belly", u); else if (this.t - b.talkT > 1) this.cry(b, false); }
  /** 불에 덴다. 방어구는 막아 주지 못한다. */
  scorch(b: Actor, k: number): void { if (b.hp <= 0 || this.god && b === this.me) return; b.hp -= k; b.hit = 1; if (this.t - b.talkT > 2.5) this.cry(b, false); if (b.hp <= 0) { this.drop(b, "belly", v3(0, 0, 1)); } }
  private drop(b: Actor, zone: Zone, d: V3): void {
    if (!this.mission) { if (b === this.me) fall(this, d); return; }
    b.zap = undefined; slain(this, b); const g = this.gunOf(b), first = b.pose !== "down", was = b.pose; if (b.side === "sus" && b.pose === "cuffed") this.stats.arrests--; if (b.side === "sus" && !first) { this.stats.downs--; this.stats.kills++; } b.climb = null;
    const low = b.pose === "kneel" || b.pose === "cuffed" || b.pose === "cower"; b.pose = (b.man && !this.crew) || zone === "head" || b.hp < -35 || !first || (!b.man && this.rng.chance(0.5) && b.side !== "cop") ? "dead" : "down"; /* 대원은 머리를 맞지 않았으면 한동안 숨이 붙어 있다 */
    const tied = b.pose === "dead" ? !!b.rag?.tied : b.rag?.tied || was === "cuffed"; if (first) b.quitT = this.t; if (b.nest) { b.x = b.nest.x; b.z = b.nest.z; b.nest = undefined; } b.rope = undefined; b.rung = b.rungGo = undefined; b.hp = 0; b.deadT = this.t; b.pain = 0; b.fall = Math.abs(wrap(Math.atan2(-d.x, -d.z) - b.yaw)) > 1.6 ? 0 : 1; b.aiming = false; b.stun = 0; if ((!b.man || this.crew) && !b.rag) b.rag = makeRag(this.sp, b, low ? 1 : 0); if (b.rag && tied) b.rag.tied = true;
    if (g && (!b.man || this.crew) && first) { this.ev.push({ t: "drop", who: b.id, gun: g.id, parts: g.parts, p: this.near(b, 0.5), yaw: b.yaw + 0.7 }); if (b.side === "cop") b.spare = b.guns; b.guns = [null, null, null]; }
    if (b.side === "sus" && first) { if (b.pose === "dead") this.stats.kills++; else this.stats.downs++; b.safe = true; for (const o of this.actors) if (o.brain && this.able(o) && this.sees(o, b, 3.2)) o.brain.press += 0.22; }
    if (b.side === "civ" && first) { if (!b.safe) { /* 아직 구하지 못했다 */ } this.stats.civDead++; }
    if (b.side === "cop" && (!b.man || this.crew) && first) { this.stats.mates++; this.ev.push({ t: "ui", k: "note", text: `${b.name} 쓰러짐` }); }
    if (b.man && !this.men().length) { this.phase = "fail"; this.failT = this.t; this.failWhy = this.crew ? "모두 쓰러졌다" : "내가 쓰러졌다"; this.ev.push({ t: "ui", k: "fail" }); }
  }
  // ---- 섬광탄
  toss(a: Actor, dir: V3, speed = 9, kind: ThrowId = "bang"): void {
    if (this.link) { this.link("toss", [dir, speed, kind]); return; } const e = this.eye(a), s = fwd(a.yaw); this.stats.bangs += a.man && kind !== "glow" ? 1 : 0;
    const r = { x: Math.cos(a.yaw) * 0.16, z: -Math.sin(a.yaw) * 0.16 }, st = v3(e.x + r.x + s.x * 0.1, e.y - 0.08, e.z + r.z + s.z * 0.1);
    this.bangs.push({ ...st, vx: dir.x * speed, vy: dir.y * speed + 1.1, vz: dir.z * speed, fuse: kind === "glow" ? 2.4 : kind === "sting" ? 2 : kind === "frag" ? 4 : 1.55, by: a.id, spin: 0, kind });
    this.ev.push({ t: "throw", id: a.id });
  }
  private stepBangs(): void {
    for (let i = this.bangs.length - 1; i >= 0; i--) {
      const b = this.bangs[i]; { const v = Math.hypot(b.vx, b.vy, b.vz); if (b.big && v > 14) { const d = v3(b.vx / v, b.vy / v, b.vz / v), by = this.actors[b.by], h = this.touch(by, b, d, v * DT), q = h && this.sp.ray(b, d, h.t, true); if (h && !q) { const p = v3(b.x + d.x * h.t, b.y + d.y * h.t, b.z + d.z * h.t); this.wound(h.who, by, "40sp", h.zone, true, 0.8, p, d); this.react(h.who, by, p, d, false); b.x = p.x - d.x * 0.1; b.z = p.z - d.z * 0.1; b.vx *= -0.06; b.vy = 0.5; b.vz *= -0.06; } } } // 사람에게 맞으면 튕겨 떨어진다
      b.fuse -= DT; b.vy -= 9.81 * DT; b.spin += Math.hypot(b.vx, b.vy, b.vz) * DT * 4;
      let left = DT;
      for (let n = 0; n < 3 && left > 1e-5; n++) {
        const v = Math.hypot(b.vx, b.vy, b.vz); if (v < 0.01) break;
        const h = this.sp.ray(b, v3(b.vx / v, b.vy / v, b.vz / v), v * left + 0.05, true);
        if (!h || h.t > v * left + 0.04) { b.x += b.vx * left; b.y += b.vy * left; b.z += b.vz * left; break; }
        const go = Math.max(0, h.t - 0.045); b.x += (b.vx / v) * go; b.y += (b.vy / v) * go; b.z += (b.vz / v) * go; left -= go / v;
        if (h.glass !== undefined && v > 4) { this.hitGlass(h.glass, v3(b.x, b.y, b.z), v3(b.vx / v, b.vy / v, b.vz / v), 9, null); b.vx *= 0.7; b.vz *= 0.7; continue; }
        const q = b.vx * h.n.x + b.vy * h.n.y + b.vz * h.n.z, e = 1.38; if (q >= 0) break;
        b.vx = (b.vx - h.n.x * q * e) * 0.72; b.vy = (b.vy - h.n.y * q * e) * 0.72; b.vz = (b.vz - h.n.z * q * e) * 0.72;
        if (-q > 0.8) { this.ev.push({ t: "bounce", p: v3(b.x, b.y, b.z), v: -q }); this.noise(b, 4, null); }
      }
      if (b.kind === "can" && this.t >= (b.puff ?? 0)) { b.puff = this.t + (b.big ? 0.34 : 0.75); this.gas.emit(this, b, clamp(b.fuse / 4, 0.4, 1)); }
      if (b.kind === "smoke" && b.smoke && this.t >= (b.puff ?? 0)) { b.puff = this.t + 0.42; this.gas.emit(this, b, clamp(b.fuse / 3, 0.5, 1.25), 30, true); }
      if (b.kind === "frag" && !b.told && b.fuse < 2.9 && Math.hypot(b.vx, b.vz) < 2.5) { b.told = true; warnFrag(this, b); }
      if (b.fuse > 0) continue;
      if (b.kind === "frag") { this.bangs.splice(i, 1); burstFrag(this, b); continue; }
      if (b.kind === "can" || b.smoke) { this.bangs.splice(i, 1); continue; }
      if (b.kind === "smoke") { b.smoke = true; b.fuse = SMOKE; b.puff = this.t; this.ev.push({ t: "split", p: v3(b.x, b.y, b.z), s: true }); this.noise(b, 9, null); continue; }
      if (b.kind === "cs") { this.bangs.splice(i, 1); this.ev.push({ t: "split", p: v3(b.x, b.y, b.z) }); this.noise(b, 12, null); const o = this.rng.range(0, 6.28); for (let k = 0; k < 3; k++) { const q = o + k * 2.094; this.bangs.push({ x: b.x, y: b.y + 0.05, z: b.z, vx: Math.cos(q) * 3.4, vy: 1.6, vz: Math.sin(q) * 3.4, fuse: BURN, by: b.by, spin: b.spin, kind: "can", puff: this.t + 0.15 + k * 0.2 }); } continue; }
      if (b.kind === "glow") { this.bangs.splice(i, 1); this.rest(b); continue; }
      if (b.kind === "sting") { this.bangs.splice(i, 1); this.sting(b); if (this.fumes) ignite(this, b, null); continue; }
      const part = b.kind === "multi" ? 0.34 : 1; if (b.kind === "multi" && (b.more ??= 9) > 1) { b.more--; b.fuse = 0.5; b.vy = 1.1; b.vx += this.rng.range(-0.5, 0.5); b.vz += this.rng.range(-0.5, 0.5); } else this.bangs.splice(i, 1); this.ev.push({ t: "bang", p: v3(b.x, b.y, b.z), ...(part < 1 ? { part } : {}) }); this.noise(b, 32, null); if (this.fumes) ignite(this, b, null);
      const c = v3(b.x, b.y + 0.12, b.z);
      for (const a of this.actors) {
        if (a.hp <= 0 || (!this.mission && a !== this.me)) continue;
        const d = dist3(c, this.eye(a)); if (d > 9 || !(this.sp.clear(c, this.eye(a)) || this.sp.clear(c, this.chest(a)))) continue;
        const face = this.inFov(a, b.x, b.z, 1.2) ? 1 : 0.55, s = clamp((9.5 - d) / 6, 0.25, 1) * face * part * (this.gas.any && this.gas.veil(this, c, this.eye(a)) ? 0.5 : 1);
        a.blind = Math.max(a.blind, (a.side === "cop" && !a.man ? 0.5 : (a === this.me ? this.tube : a.nv) ? 5.6 : 4.2) * s);
        if (a.side !== "cop") { this.stun(a, 5.6 * s); if (a.brain) a.brain.press += 0.45 * s; }
      }
    }
  }
  /** 야광봉이 바닥에 놓였다. 본 용의자는 그쪽을 살핀다. */
  private rest(b: Bang): void {
    const g = this.sp.ground(b.x, b.y + 0.1, b.z, 0.02); if (g < -5) return; const s = { x: b.x, y: g + 0.012, z: b.z, a: b.spin % 6.28 }; this.glows.push(s); if (this.glows.length > 30) this.glows.shift(); const by = this.actors[b.by];
    for (const a of this.actors) if (a.brain && this.able(a) && !a.brain.seen && dist3(a, s) < 9 && this.inFov(a, s.x, s.z, 1.1) && this.sp.clear(this.eye(a), v3(s.x, s.y + 0.08, s.z))) hearSuspect(this, a, s, 6, by);
  }
  /** 야광봉 곁에 서면 어두워도 잘 보인다. */
  aglow(a: Actor): boolean { return this.glows.some((g) => Math.abs(g.y - a.y) < 1 && Math.hypot(g.x - a.x, g.z - a.z) < 1.5); }
  /** 그 빛줄기에 처음 닿는 사람 (쏜 사람은 뺀다). */
  touch(by: Actor, o: V3, d: V3, max: number): { who: Actor; zone: Zone; t: number } | null { let r: { who: Actor; zone: Zone; t: number } | null = null; for (const b of this.actors) { if (b === by || b.hp <= 0 || b.nest || b.gone) continue; const h = this.hitBody(b, o, d, r ? r.t : max); if (h) r = { who: b, zone: h.zone, t: h.t }; } return r; }
  /** 고무탄: 보이는 사람마다 작은 공이 튄다. 가까울수록 많이 맞는다. 죽이지는 않는다. */
  private sting(b: Bang): void {
    const c = v3(b.x, b.y + 0.15, b.z), by = this.actors[b.by]; this.ev.push({ t: "sting", p: v3(b.x, b.y, b.z) }); this.noise(b, 26, null);
    for (const a of this.actors) {
      if (a.hp <= 0 || (!this.mission && (a !== this.me || !inDrill(this, a)))) continue; const e = this.chest(a), d = dist3(c, e); if (d > 7 || !(this.sp.clear(c, e) || this.sp.clear(c, this.eye(a)))) continue; const s = clamp((7.5 - d) / 5.5, 0.12, 1), n = Math.max(1, Math.round(7 * s)), u = v3((e.x - c.x) / d, (e.y - c.y) / d, (e.z - c.z) / d);
      const soft = (a.vest === "none" ? 1 : 0.55) * (a.guard > 0.5 && this.inFov(a, b.x, b.z, 0.8) ? 0.3 : 1); if (a.man && this.god) continue; a.hp = Math.max(a.hp > 8 ? 6 : a.hp, a.hp - n * 1.5 * soft); a.hit = 1; a.blind = Math.max(a.blind, a.side === "cop" && !a.man ? 0.3 : 0.7 * s); this.ev.push({ t: "body", id: a.id, p: v3(e.x - u.x * 0.2, e.y, e.z - u.z * 0.2), d: u, armor: true, zone: "chest", front: this.inFov(a, b.x, b.z, 1.57), dmg: 0 });
      if (a.man) this.ev.push({ t: "hurt", dir: wrap(Math.atan2(u.x, u.z) - a.yaw), dmg: n * 1.5, armor: true, only: a.id }); if (a.side === "cop") continue; if (by?.side === "cop") a.shotT = this.t; this.stun(a, 1.2 + 3 * s * (0.6 + soft * 0.4)); if (a.brain) a.brain.press += 0.5 * s; else { if (by?.side === "cop") slip(this, by, a, "고무탄", true); }
      if (a.pose === "stand" && d < 4) this.say(a, "pain", true);
    }
  }
  /** 방독면을 쓰거나 벗는다. */
  setMask(on: boolean): void { const a = this.me; if (!a.mask || a.masked === on) return; a.masked = on; this.ev.push({ t: "mask", id: a.id, on }); }
  // ---- 사람에게 하는 일
  /** 무기를 버리고 손을 든다. 진압 모드에서는 아무도 항복하지 않고, 대신 덤빈다. */
  yieldTo(a: Actor): void {
    if (this.crush && a.side === "sus") { const b = a.brain; if (a !== this.me) rise(a); if (a.grab >= 0) { const c = this.actors[a.grab]; a.grab = -1; a.lean = 0; letGo(this, c, false); } if (b) { b.fake = false; b.press = 0; if (b.mode !== "fight") { b.mode = "fight"; b.react = Math.max(b.react, 0.4); } } return; }
    if (a !== this.me) rise(a); const g = this.gunOf(a);
    if (g) this.ev.push({ t: "drop", gun: g.id, parts: g.parts, p: this.near(a, 0.5, 0), yaw: a.yaw + 1 });
    a.guns = [null, null, null]; a.pose = "hands"; a.quitT = this.t; a.aiming = false; a.hands = 0; a.nav.path = []; a.vx = a.vz = 0; this.say(a, "yield", true);
  }
  canCuff(b: Actor): boolean { return b.hp > 0 && !b.safe && b.held < 0 && (b.side === "civ" || (b.side === "sus" && ((b.wrap > 0 && !this.gunOf(b) && b.grab < 0) || b.pose === "hands" || b.pose === "kneel" || b.stun > 0.4 || !!b.guise))) && !b.nest; }
  cuff(b: Actor, by: Actor): void {
    if (this.link) { this.link("cuff", [b.id]); return; }
    if (b.guise) { b.guise = false; b.name = "용의자"; this.ev.push({ t: "ui", k: "order", text: `숨긴 권총이 나왔다. ${this.map.def.id === "cold" ? "직원이" : this.map.def.id === "bank" ? "인질이" : "투숙객이"} 아니었다` }); }
    if (b.side === "sus") { const g = this.gunOf(b); if (g) this.ev.push({ t: "drop", gun: g.id, parts: g.parts, p: this.near(b, 0.4), yaw: b.yaw }); b.guns = [null, null, null]; b.pose = "cuffed"; b.stun = 0; b.wrap = 0; b.zap = undefined; b.safe = true; this.stats.arrests++; this.say(by, "cuffed", true); this.ev.push({ t: "ui", k: "cuff", id: b.id }); }
    else { b.zap = undefined; b.stun = 0; b.pose = "cower"; b.safe = true; this.stats.civSafe++; this.say(by, "secured", true); this.ev.push({ t: "ui", k: "cuff", id: b.id }); }
    b.vx = b.vz = 0; b.aiming = false; if (b.side === "civ" && b.civ) b.civ.t = 0;
  }
  shout(a: Actor): boolean {
    if (this.t - this.shoutT < 0.9 && a === this.me) return false;
    if (a === this.me) this.shoutT = this.t; if (this.link) { this.link("shout", []); return true; }
    const far = caller(this, a), S = a; if (far) a = far; const l = this.actors.filter((b) => b.side !== "cop" && b.hp > 0 && !b.safe && b.pose !== "cuffed" && dist3(a, b) < 14 && (this.sees(a, b, 1.35, 14) || (dist3(a, b) < 7 && this.roomOf(a) === this.roomOf(b))));
    this.say(S, a.man && l.some((b) => b.grab >= 0) ? "talk" : l.some((b) => b.side === "sus" && b.pose === "stand") || !l.length ? "shout" : "calm", true);
    // 들이닥친 순간의 놀람이 먼저다. 소리를 듣고 경계하는 것은 그다음
    for (const b of l) { b.warned = this.t; if (b.brain) complySuspect(this, b, a); else if (b.pose === "stand") { b.pose = "cower"; if (b.civ?.k === "bolt") { b.civ.k = "freeze"; b.run = false; } this.say(b, "civ"); } } // 놀라 달리던 사람도 멈춰 엎드린다
    this.noise(this.eye(a), 13, far ? null : a);
    return true;
  }
  sit(i: number): void {
    const u = this.map.def.uses[i], a = this.me, yaw = u.yaw ?? 0, f = fwd(yaw); let fx = a.x, fz = a.z; for (const d of [0.52, 0.44, 0.36, 0.3]) if (this.sp.fits(u.x + f.x * d, a.y, u.z + f.z * d, 0.2, 1.7)) { fx = u.x + f.x * d; fz = u.z + f.z * d; break; }
    a.seat = { x: u.x, y: u.y, z: u.z, yaw, go: 0, k: 0, up: false, x0: a.x, y0: a.y, z0: a.z, fx, fz, len: Math.max(0.35, Math.hypot(fx - a.x, fz - a.z) / 1.5) }; a.reload = 0;
  }
  /** 손이 닿게 트여 있는가: 벽이나 닫힌 문 너머의 사람에게는 아무 일도 할 수 없다. */
  handy(a: Actor, b: Actor): boolean { const e = this.eye(a); return (b.rag ? bodyAt(b) : [this.chest(b), v3(b.x, b.y + 0.4, b.z), this.eye(b)]).some((p) => !this.sp.walled(e, p)); }
  /** 지금 바라보며 할 수 있는 일. */
  focus(): Focus {
    const m = this.me, e = this.eye(m), d = fwd(m.yaw, m.pitch); let best: Focus = { k: "none", id: -1, label: "" }, bs = 1e9;
    for (const b of this.actors) if (b !== m && this.canCuff(b)) { const c = this.chest(b), L = dist3(e, c); if (L > 2.1) continue; const q = ((c.x - e.x) * d.x + (c.y - e.y) * d.y + (c.z - e.z) * d.z) / L; if (q > 0.72 && L - q < bs && this.handy(m, b)) (bs = L - q), (best = { k: "cuff", id: b.id, label: b.side === "sus" && !b.guise ? "수갑 채우기" : "안심시키기" }); }
    if (best.k !== "none") return best;
    { const i = patient(this); if (i >= 0) return { k: "treat", id: i, label: `응급 처치 (${m.gearN}번 남음)` }; }
    { const i = anchorNear(this); if (i >= 0) return { k: "rope", id: i, label: "줄 걸고 내려가기" }; }
    if (m.rung !== undefined) return best; { const i = perchNear(this); if (i >= 0) { const up = this.ladders.includes(i); return { k: "ladder", id: i, label: up ? "사다리 오르기" : "사다리 세우기" }; } }
    { const i = this.mission && !m.rope ? clueNear(this) : -1; if (i >= 0) return { k: "clue", id: i, label: `${this.clues[i].title} 살펴보기` }; }
    { const i = proofNear(this); if (i >= 0) return { k: "proof", id: i, label: `${PROOF[this.deal!.proofs[i].k]} 확보` }; }
    // 묶였거나 쓰러진 사람: 바로 쳐다볼 때만. 문 앞에 누워 있어도 문을 여닫을 수 있어야 한다
    let hs = 0.9; for (const b of this.actors) if (canHaul(this, b)) for (const c of bodyAt(b)) { const L = dist3(e, c); if (L > 2.2) continue; const q = ((c.x - e.x) * d.x + (c.y - e.y) * d.y + (c.z - e.z) * d.z) / L + (m.pitch < -0.45 && Math.hypot(c.x - m.x, c.z - m.z) < 1.1 ? 0.2 : 0); /* 발밑의 몸은 내려다보기만 해도 잡힌다 */ if (q > hs && !this.sp.walled(e, c)) (hs = q), (best = { k: "haul", id: b.id, label: "들어 옮기기" }); }
    if (best.k !== "none") return best;
    for (const q of this.sp.doors) { const w = v3(q.def.x, q.def.y + 1.1, q.def.z), L = dist3(e, w); if (L > 2.3 || q.broken) continue; const l = Math.hypot(w.x - e.x, w.z - e.z) || 1, dot = ((w.x - e.x) * d.x + (w.z - e.z) * d.z) / (l * Math.max(0.2, Math.hypot(d.x, d.z))); if (dot > 0.62 && L < bs && !this.sp.walled(e, this.sp.before(q, e, w.y), q)) (bs = L), (best = { k: "door", id: q.i, label: Math.abs(q.to) > 0.5 ? "문 닫기" : q.wedged && this.sp.side(q, m.x, m.z) === q.wedge ? "쐐기 빼기" : q.locked && this.sp.side(q, m.x, m.z) === q.inner ? "잠금 풀고 문 열기" : (q.locked || q.wedged) && q.tried ? q.locked ? "잠긴 문" : "막힌 문" : "문 열기" }); }
    if (best.k === "none" && this.mission && !m.rope) { const i = hollowNear(this); if (i >= 0) best = { k: "nook", id: i, label: /bed/.test(this.map.def.props[i].m) ? "침대 밑 보기" : "옷장 열어 보기" }; }
    if (m.seat) return best; let top = 0;
    this.map.def.uses.forEach((u, i) => { if (u.k === "van" && this.mission && this.phase === "play") return; /* 일하는 중에 잘못 눌러 떠나지 않게. 그만두기는 멈춤 창에 있다 */ if ((u.k === "bin" && !this.carrying) || (u.k === "book" && this.deal?.known)) return; const w = v3(u.x, u.y, u.z), L = dist3(e, w); if (L > u.r + 1.3) return; const dot = ((w.x - e.x) * d.x + (w.y - e.y) * d.y + (w.z - e.z) * d.z) / L; const q = dot - (u.r > 1 ? 0.12 : 0); if (dot < (u.r > 1 ? 0.55 : 0.8) || q <= top || L > bs + 0.2 || (u.k !== "van" && this.sp.walled(e, w, undefined, 0.3))) return; top = q; // 넓은 자리(탁자, 차)는 또렷이 보는 작은 것에 양보한다
      best = { k: "use", id: i, label: u.k === "lamp" ? `훈련장 불: ${LAMP[this.lamp]} → ${LAMP[(this.lamp + 1) % 3]}` : u.k === "light" ? (this.dark ? "불 켜기" : "불 끄기") : u.k === "power" ? (this.power ? "전기 내리기" : "전기 올리기") : u.k === "vent" ? (this.fumes?.fan ? "환풍기 끄기" : "환풍기 켜기") : u.label }; });
    return best;
  }
  setPower(on: boolean): void { if (this.link) { this.link("power", [on]); return; } this.power = on; this.ev.push({ t: "ui", k: "power" }); for (const a of this.actors) if (a.brain && this.able(a) && !on) { const u = this.map.def.uses.find((q) => q.k === "power")!; hearSuspect(this, a, v3(u.x, u.y - 0.5, u.z), 50, null); } }

  // ---- 재장전과 바꿔 들기
  startReload(a: Actor): boolean {
    const g = this.gunOf(a); if (!g || a.reload > 0 || a.swap > 0 || a.swing >= 0) return false;
    const G = stat(g); if (g.load >= G.mag + (this.plus(g) && g.load > G.mag ? 1 : 0) || !g.mags.some((m) => m > 0)) return false;
    a.dry = !g.chamber || g.load <= 0; a.nip = !!G.clip && a.man === true && this.mission && this.rng.chance(0.07 + this.tense * 0.1); g.pick = !!g.side; a.reload = (a.dry ? G.dry ?? G.reload : G.reload) * (a.side === "cop" ? 1 : 1.2); if (a === this.me) { this.ev.push({ t: "ui", k: "reload" }); if (this.mission && !this.link && this.actors.some((b) => b.side === "sus" && b.hp > 0 && this.t - b.threat < 6 && dist3(a, b) < 16)) relieve(this, a, -1); } else if (a.side === "cop") this.say(a, "reload");
    return true;
  }
  /** 총과 총열 밑의 무기를 바꿔 쓴다. */
  swapUnder(a: Actor = this.me): boolean { const g = a.guns[a.slot]; if (!g?.under || a.swap > 0 || a.swing >= 0) return false; a.reload = 0; g.sub = !g.sub; a.cool = Math.max(a.cool, 0.28); return true; }
  /** 40mm 발사기의 탄을 바꿔 넣는다. 들어 있던 것은 주머니로 돌아간다. */
  swapRound(): boolean {
    const a = this.me, g = this.gunOf(a); if (!g?.alt || a.reload > 0 || a.swap > 0 || a.swing >= 0) return false; if (!g.alt.n) { this.ev.push({ t: "ui", k: "note", text: `${AMMO[g.alt.ammo].name}이 없다` }); return false; }
    const old = { ammo: g.ammo, n: g.mags.length + (g.load > 0 ? 1 : 0) }; g.ammo = g.alt.ammo; g.mags = Array(g.alt.n).fill(1); g.alt = old; g.load = 0; return this.startReload(a);
  }
  /** 관이 둘인 산탄총: 다른 관으로 바꾸고 펌프를 당긴다. 바꾸는 데 탄이 들지 않는다. */
  swapTube(a: Actor = this.me): boolean {
    const g = this.gunOf(a), q = g?.twin; if (!g || !q || a.swap > 0 || a.swing >= 0) return false; a.reload = 0; g.twin = { ammo: g.ammo, load: g.load, spare: g.mags[0] }; g.ammo = q.ammo; g.load = q.load; g.mags = [q.spare]; g.chamber = g.load > 0; a.cool = Math.max(a.cool, 0.55); a.lastRack = this.t; if (a === this.me) this.ev.push({ t: "ui", k: "rack" }); return true;
  }
  /** 닫힌 노리쇠로 쏘는 총은 탄창을 갈아도 약실의 한 발이 남는다. */
  private plus(g: GunState): boolean { return !GUNS[g.id].single && !GUNS[g.id].clip && !GUNS[g.id].open && !["gl06", "m320", "taser7", "spray", "vks", "sawn", "m10", "python", "knife"].includes(g.id) && !bladed(g.id); }
  private stepGun(a: Actor): void {
    this.stepBlow(a);
    a.cool = Math.max(0, a.cool - DT); a.swap = Math.max(0, a.swap - DT);
    const g = this.gunOf(a);
    if (a.reload > 0 && g) {
      a.reload -= DT;
      if (a.reload <= 0) {
        a.reload = 0; const G = stat(g);
        if (G.single) { if (g.pick) g.side!--; g.load++; g.mags[0]--; g.chamber = true; a.dry = false; if (g.load < G.mag && g.mags[0] > 0) { a.reload = G.reload; g.pick = !!g.side; if (a === this.me) this.ev.push({ t: "ui", k: "reload" }); } }
        else { const old = g.load; g.mags.sort((x, y) => y - x); const one = old > 0 && this.plus(g) ? 1 : 0; g.load = g.mags.shift()! + one; if (old - one > 0 && !G.clip) g.mags.push(old - one); /* 클립은 남은 탄째 튀어 나가 버려진다 */ if (a.nip) { a.nip = false; a.cool = 0.75; this.ev.push({ t: "nip", id: a.id }); if (a === this.me) this.ev.push({ t: "ui", k: "note", text: "노리쇠에 엄지를 찧었다" }); } if (a.side !== "cop") { /* 적의 탄창은 버린다 */ } }
      }
    }
    const back = a === this.me ? 7 : 5;
    if (a === this.me) { a.kickP -= this.swP; a.kickY -= this.swY; }
    a.kickP = damp(a.kickP, 0, back, DT); a.kickY = damp(a.kickY, 0, back, DT); if (a === this.me) { settle(this, DT); [this.swP, this.swY] = sway(this, this.heldOf(a)?.pw ?? 1); a.kickP += this.swP; a.kickY += this.swY; } a.bloom = damp(a.bloom, 0, 6, DT);
  }

  // ---- 한 틱
  step(i: Input): void {
    this.t += DT; for (const a of this.actors) { a.px = a.x; a.py = a.y; a.pz = a.z; }
    if (this.phase === "play") this.stats.time = this.t;
    for (const d of this.sp.doors) if (!d.to && Math.abs(d.open) > 0.05 && Math.abs(d.open) < 0.8 && this.inFrame(d)) { d.to = Math.sign(d.open); d.speed = 2.4; } // 문짝이 몸에 걸리면 도로 열린다
    for (const d of this.sp.doors) { const k = Math.abs(d.to) > 0.5 ? Math.sign(d.to) : 0; if (k !== d.was) { if (d.was !== undefined) d.turn = this.turnT = this.t; d.was = k; } } this.sp.step(DT); this.shove(); const ev0 = this.ev.length; this.stepMe(this.haul ? { ...i, run: false, jump: false, ads: false, fire: false, lean: 0 } : i); if (this.crew) for (let n = ev0; n < this.ev.length; n++) if (this.ev[n].t === "ui") this.ev[n].only = this.me.id; stepHaul(this, DT); for (const s of [...this.seats]) this.as(s.me, () => { stepHaul(this, DT); stepBot(this, this.stick.turn, this.stick.go); }); if (this.mission) { stepSquad(this); stepFriend(this); if (this.drops.length) stepDrops(this); stepTraps(this); if (this.charges.length) shedCharges(this); stepBot(this, this.stick.turn, this.stick.go); this.gas.step(this); if (++this.gasN % 6 === 0) breathe(this); if (this.deal) stepDeal(this); if (this.fumes && this.gasN % 6 === 3) stepFumes(this); if (this.plant) stepPlant(this); stepMedic(this); } else { stepDrill(this); if (this.charges.length) shedCharges(this); stepBot(this, this.stick.turn, this.stick.go); this.gas.step(this); if (++this.gasN % 6 === 0) breathe(this); }
    for (const a of this.actors) {
      if (!a.man || a === this.me) { this.stepGun(a); if (shieldy(a.gear)) stepGuard(this, a); }
      a.hit = Math.max(0, a.hit - DT * 4); a.stun = Math.max(0, a.stun - DT); a.blind = Math.max(0, a.blind - DT); a.busy = Math.max(0, a.busy - DT); if (a.zap) stepZap(this, a); if (a.wrap > 0) stepWrap(this, a); if (a.burn) stepBurn(this, a);
      if (a.pose === "hands" && !a.zap) { a.hands += DT; if (a.hands > 2.2) a.pose = "kneel"; }
      if (a.bleed > 0 && a.hp > 0) { a.hp -= a.bleed * 0.55 * DT; if (a.hp <= 0) this.drop(a, "belly", v3(0, 0, 1)); if (!a.man) a.bleed = Math.max(0, a.bleed - DT * 0.12); }
      if (a.man && !a.rag) { if (a !== this.me && a.far && a.hp > 0) this.flow(a); continue; } if (this.hauled(a.id) || a.gone) continue;
      if (a.hp <= 0 || a.rag) { a.vx = a.vz = 0; if (a.rag) { if (a.pose === "down" && this.t - a.deadT < 40 && this.t > a.painT) { a.painT = this.t + this.rng.range(1.4, 4.5); if (a.rag.t > 1.2) { const i = this.rng.pick([5, 6, 9, 10, 4]) * 3; shoveRag(a.rag, v3(a.rag.p[i], a.rag.p[i + 1], a.rag.p[i + 2]), v3(this.rng.range(-1, 1), 0.4, this.rng.range(-1, 1)), 0.7); } if (this.rng.chance(0.5)) this.ev.push({ t: "say", id: a.id, ...this.word("groan", a), loud: false }); } if (!a.rag.asleep) { stepRag(this.sp, a.rag, DT); const c = middle(a.rag); a.x = c.x; a.z = c.z; const g = this.sp.ground(c.x, c.y - 0.1, c.z, 0.05); a.y = g > -5 ? g : c.y - 0.1; } } continue; }
      if (a.seat?.rush && !stepRise(a)) { if (!a.zap && a.pain <= 0 && a.side === "sus") stepSuspect(this, a); a.vx = a.vz = 0; continue; }
      if (a.zap) { a.vx = damp(a.vx, 0, 14, DT); a.vz = damp(a.vz, 0, 14, DT); a.aiming = a.run = false; a.pain = 0; if (!a.rope && a.rung === undefined && !a.climb && !a.seat && a.held < 0) { this.move(a); continue; } }
      if (a.pain > 0 && (a.rope || a.climb || a.rung !== undefined)) a.pain = Math.max(0, a.pain - DT); // 매달리거나 넘는 중에는 주저앉지 않는다
      else if (a.pain > 0) { a.pain = Math.max(0, a.pain - DT); a.vx = damp(a.vx, 0, 5, DT); a.vz = damp(a.vz, 0, 5, DT); a.aiming = false; a.run = false; a.reload = 0; if (a.pose === "stand") a.crouch = damp(a.crouch, a.painZone === "leg" || a.painK > 0.7 ? 1 : a.painZone === "belly" ? 0.6 : 0.25, 9, DT); this.move(a); if (a.grab >= 0) carry(this, a); continue; }
      if (a.nest) { stepNest(this, a); continue; }
      if (a.rope) { hangMate(this, a); continue; }
      if (a.rung !== undefined) { rungMate(this, a); continue; }
      if (a.climb) { this.stepClimb(a); continue; }
      if (a.safe && a.side !== "cop" && this.yieldWay(a)) { this.move(a); continue; }
      if (this.fumes && !a.seat && escape(this, a)) { this.move(a); continue; } const think = () => { if (a.side === "cop") { stepOfficer(this, a); if (this.map.def.day && !a.nv && a.order?.k !== "idle") a.torch = a.y < -1; /* 낮에는 지하에서만 손전등을 켠다 */ } else if (a.side === "sus") stepSuspect(this, a); else stepCiv(this, a); }; if (this.crew) this.as(this.lead(a), think); else think();
      if (a.held >= 0 || a.seat) continue; if (a.legs > 0.85 && a.pose === "stand") a.crouch = Math.max(a.crouch, 0.85); this.move(a); // 다리를 크게 다치면 일어서지 못한다
      if (a.grab >= 0) carry(this, a);
    }
    for (const a of this.actors) if (a.grab >= 0 && (a.hp <= 0 || this.actors[a.grab].hp <= 0)) carry(this, a);
    this.stepBangs(); this.crowd(); if (this.ladders.length) keepOff(this, this.actors.filter((a) => !a.man || a === this.me)); this.fold(); this.stepRadio(); if (this.mission) this.banter.step(this); if (this.heist) stepHeist(this); this.dispatch.step(this);
    for (const q of this.targets) { q.hit = Math.max(0, q.hit - DT); if (!q.hit) q.up = near(q.up, 1, DT * 2.4); }
    if (this.mission && this.phase === "play" && !proofsLeft(this) && !this.actors.some((a) => (a.side === "sus" && !a.safe) || (a.side === "civ" && a.hp > 0 && !a.safe))) {
      if (this.actors.some((a) => a.side === "civ") && !this.actors.some((a) => a.side === "civ" && a.hp > 0)) { this.phase = "fail"; this.failT = this.t; this.failWhy = "구할 사람이 모두 숨졌다"; this.ev.push({ t: "ui", k: "note", text: this.failWhy }, { t: "ui", k: "fail" }); return; }
      this.phase = "clear"; this.ev.push({ t: "ui", k: "clear" }); if (!this.power) this.setPower(true); /* 상황이 끝나면 불을 켠다 */ const c = this.actors.find((a) => a.side === "cop" && a !== this.me && a.hp > 0); if (c) this.say(c, "clearAll", true); }
  }
  /** 다른 컴퓨터가 알려 온 자리로 매끄럽게 흘러간다. */
  private flow(a: Actor): void { const f = a.far!, k = 1 - Math.exp(-DT * 20); f.x += a.vx * DT; f.z += a.vz * DT; if (dist3(a, f) > 1.6) { a.x = a.px = f.x; a.y = a.py = f.y; a.z = a.pz = f.z; } else { a.x += (f.x - a.x) * k; a.y += (f.y - a.y) * k; a.z += (f.z - a.z) * k; } a.yaw = wrap(a.yaw + wrap(f.yaw - a.yaw) * k); a.pitch += (f.pitch - a.pitch) * k; }
  /** 손님의 한 틱: 내 몸만 스스로 움직이고, 나머지는 방장이 알려 온 자리로 흘러간다. */
  drift(i: Input): void {
    this.t += DT; for (const a of this.actors) { a.px = a.x; a.py = a.y; a.pz = a.z; } this.sp.step(DT); this.shove(); const m = this.me; this.stepMe(this.haul ? { ...i, run: false, jump: false, ads: false, fire: false, lean: 0 } : i); if (m.hp > 0) { this.stepGun(m); if (shieldy(m.gear)) stepGuard(this, m); }
    const k = 1 - Math.exp(-DT * 20); for (const a of this.actors) {
      a.hit = Math.max(0, a.hit - DT * 4); a.blind = Math.max(0, a.blind - DT); a.stun = Math.max(0, a.stun - DT); if (a.zap) stepZap(this, a); if (a.wrap > 0) stepWrap(this, a); if (a.burn) a.burn = Math.max(0, a.burn - DT); if (a === m) continue; const f = a.far; if (!f) continue; this.flow(a); if (a.climb) a.climb.t = Math.min(1, a.climb.t + DT / a.climb.len);
      if (a.rag && f.rag) for (let n = 0; n < f.rag.length; n++) { const d = f.rag[n] - a.rag.p[n]; a.rag.p[n] += Math.abs(d) > 0.8 ? d : d * k; } if (a.swing >= 0) a.swing += DT; if (a.reload > 0) a.reload = Math.max(0.01, a.reload - DT);
    }
    if (this.fumes && ++this.gasN % 6 === 0) stepFumes(this); for (const b of this.bangs) { b.vy -= 9.81 * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; b.spin += Math.hypot(b.vx, b.vy, b.vz) * DT * 4; } for (const p of this.gas.puffs) { p.t += DT; p.x += p.vx * DT; p.z += p.vz * DT; } if (this.haul) this.haul.t += DT; if (m.hp > 0) { this.crowd(); if (this.ladders.length) keepOff(this, [m]); }
  }
  private stepMe(i: Input): void {
    const a = this.me, g = this.gunOf(a), G = g ? stat(g) : GUNS.glock17; a.tend = this.hold.k === "treat" && hasKit(a) ? this.hold.id : undefined; if (a.tend !== undefined) i = { ...i, crouch: true };
    if (a.hp <= 0) { a.vx = a.vz = 0; return; }
    if (a.zap) { const k = live(a) ? 1 : 0.3; i = { ...i, mx: 0, mz: 0, lean: 0, fire: false, ads: false, jump: false, run: false, crouch: true }; a.kickP += Math.sin(this.t * 97) * 0.011 * k - 0.002 * k; a.kickY += Math.sin(this.t * 83 + 1) * 0.012 * k; this.letGo(); } // 온몸이 굳어 움직이지도 쏘지도 못한다
    const hop = !!i.jump && !this.prevJump; this.prevJump = !!i.jump;
    if (a.seat) { // 앉아 있다: 고개만 돌린다. 움직이려 하면 일어선다
      const q = a.seat, sm = (k: number) => k * k * (3 - 2 * k); a.yaw = i.yaw; a.pitch = i.pitch; a.run = a.aiming = false; a.ads = a.pt = a.lean = a.crouch = 0; a.vx = a.vz = 0; this.prevFire = i.fire; if (q.k >= 1 && (Math.hypot(i.mx, i.mz) > 0.1 || i.jump || i.crouch)) q.up = true;
      // 자리 앞으로 가서 돌아선 뒤, 엉덩이를 뒤로 빼며 앉는다. 일어설 때는 앞으로 일어난다
      if (!q.up && q.go < 1) { const x = a.x, z = a.z; q.go = near(q.go, 1, DT / q.len); a.x = lerp(q.x0, q.fx, sm(q.go)); a.z = lerp(q.z0, q.fz, sm(q.go)); const d = Math.hypot(a.x - x, a.z - z), w = Math.floor(a.dist / 0.72); a.dist += d; a.vx = (a.x - x) / DT; a.vz = (a.z - z) / DT; if (Math.floor(a.dist / 0.72) !== w) this.ev.push({ t: "step", id: a.id, p: v3(a.x, a.y, a.z), run: false, stuff: "stone" }); return; }
      q.k = near(q.k, q.up ? 0 : 1, DT / (q.up ? 0.7 : 0.8)); a.x = lerp(q.fx, q.x, sm(q.k)); a.z = lerp(q.fz, q.z, sm(q.k)); a.y = q.y0; if (q.up && q.k <= 0) a.seat = null; return;
    }
    if (a.climb) { a.yaw = i.yaw; a.pitch = i.pitch; a.run = false; a.ads = near(a.ads, 0, DT * 8); a.pt = near(a.pt, 0, DT * 8); a.lean = near(a.lean, 0, DT * 5); this.prevFire = i.fire; this.stepClimb(a); return; }
    if (a.rung !== undefined) { a.yaw = i.yaw; a.pitch = i.pitch; this.prevFire = i.fire; stepRung(this, a, a.zap ? 0 : -i.mz, i.run, hop); return; }
    if (a.rope) { a.yaw = i.yaw; a.pitch = i.pitch; stepRope(this, a, { v: i.mz, h: Math.cos(a.yaw) * a.rope.a.out < 0 ? -i.mx : i.mx, fast: i.run, jump: hop, hold: !!i.jump }); }
    if (!a.rope && hop && !a.air && !this.hold.k) { const dn = this.ladders.length ? downNear(this, i.yaw) : -1, l = dn >= 0 ? this.perches[dn].out : this.vault(i.yaw); if (dn >= 0 && !topFree(this, dn, a)) { this.ev.push({ t: "ui", k: "note", text: "사다리에 사람이 있다" }); return; } if (l === "high") this.ev.push({ t: "ui", k: "note", text: "너무 높다" }); else if (l) { this.climb(a, l); return; } }
    a.yaw = i.yaw; a.pitch = i.pitch; a.run = i.run && !a.rope && a.legs < 0.75 && i.mz < -0.3 && !i.crouch && a.ads < 0.5 && !this.hold.k; if (!a.rope) a.crouch = near(a.crouch, i.crouch ? 1 : 0, DT * 4.2); a.lean = near(a.lean, a.run || (a.rope && a.rope.s !== "hang") ? 0 : i.lean, DT * 5.5);
    // 벽에 대고는 기울이지 못한다
    if (a.lean) { const e = v3(a.x, a.y + this.eyeH(a), a.z), s = Math.sign(a.lean), h = this.sp.ray(e, v3(Math.cos(a.yaw) * s, 0, -Math.sin(a.yaw) * s), 0.6); if (h) a.lean = s * Math.min(Math.abs(a.lean), Math.max(0, (h.t - 0.2) / 0.36)); }
    const safe = this.safe, wantAds = i.ads && !safe && !a.run && a.swap <= 0 && a.swing < 0 && !bladed(g?.id) && (a.reload <= 0 || !!G.single); a.ads = near(a.ads, wantAds && !i.point ? 1 : 0, DT / G.adsTime); a.pt = near(a.pt, wantAds && i.point ? 1 : 0, DT / (G.adsTime * 0.7)); a.aiming = a.ads > 0.5 || a.pt > 0.5; { const L = this.laserOf(a); if (a.laser && (!L || (a.laser === "ir" && L !== "both"))) a.laser = ""; }
    const hurt = (a.hp < 35 ? 0.86 : 1) * (1 - a.legs * 0.38), sp = (a.run ? 4.5 : lerp(2.55, 1.35, Math.max(a.crouch, a.ads * 0.72, a.pt * 0.3))) * (this.haul ? HAUL_SPEED : 1) * this.speedK * (1 - a.guard * (a.gear === "bunker" ? 0.24 : 0.12)) * (1 - Math.min(0.4, a.gas * 0.3)) * hurt * (a.stun > 0 ? 0.5 : 1) * (this.hold.k ? 0 : 1);
    const l = Math.hypot(i.mx, i.mz) || 1, c = Math.cos(a.yaw), s = Math.sin(a.yaw), mx = (i.mx / l) * Math.min(1, l), mz = (i.mz / l) * Math.min(1, l);
    // 무게가 실린 걸음: 떼는 데보다 서는 데가 빠르고, 뛸 때와 짐이 무거울 때는 방향이 늦게 바뀐다. 공중에서는 거의 바꾸지 못한다
    let tx = (mx * c + mz * s) * sp, tz = (-mx * s + mz * c) * sp; const wait = this.pullD, late = !!wait && this.t < this.pullT + 0.8 && wait.open !== wait.to && !wait.broken && dist2(a, wait.def) < 1.05; /* 문짝이 아직 내 쪽으로 오는 중이면 마저 비켜선다. 몸으로 막으면 문도 나도 꼼짝 못 한다 */ if (this.t < this.pullT || late) { const q = this.sp.doors.reduce((x, y) => (dist2(a, y.def) + Math.abs(a.y - y.def.y) < dist2(a, x.def) + Math.abs(a.y - x.def.y) ? y : x)).def, l2 = dist2(a, q) || 1; tx = ((a.x - q.x) / l2) * 1.5; tz = ((a.z - q.z) / l2) * 1.5; } const go = Math.hypot(tx, tz) > 0.1, grip = a.air ? 0.8 : (go ? (a.run ? 8 : 13) : a.run || Math.hypot(a.vx, a.vz) > 3 ? 9 : 16) * (0.55 + this.speedK * 0.5); a.vx = damp(a.vx, tx, grip, DT); a.vz = damp(a.vz, tz, grip, DT);
    if (a.rope) a.vx = a.vz = 0; else this.move(a);
    let last: V3 | undefined = this.trail[this.trail.length - 1]; if (last && dist3(last, a) > 3) { this.trail = []; last = undefined; } if (!last || dist3(last, a) > 0.35) { this.trail.push(v3(a.x, a.y, a.z)); if (this.trail.length > 60) this.trail.shift(); }
    // 쏘기
    const edge = i.fire && !this.prevFire; this.prevFire = i.fire; if (a.run) this.ranT = this.t; const raising = this.t < this.ranT + 0.1, held = a.run || a.swap > 0 || a.swing >= 0 || a.cool > 0 || raising; if (edge && held && !safe) this.tapT = this.t + 0.28; const tap = edge || this.t < this.tapT; /* 총을 올리거나 바꾸는 중에 누른 한 발은 준비되는 대로 나간다 */
    if (safe && edge && !bladed(g?.id)) this.refuse();
    const hooked = edge && g?.id === "taser7" && a.cool <= 0 && a.swap <= 0 && a.reload <= 0 ? wired(this, a) : undefined, front = hooked ? inSights(this, a, 7.6) : null;
    if (hooked && (!front || front === hooked)) { a.cool = 0.5; zapAgain(this, a, hooked); } // 꽂힌 사람에게 다시 흘린다. 다른 사람을 겨누면 둘째 침을 쏜다
    else if (bladed(g?.id)) { if (edge) this.strike(a); } else if (g && (i.fire || tap || this.left3 > 0) && !safe && !a.run && !raising && a.swing < 0 && a.swap <= 0 && a.cool <= 0 && !this.hold.k && (tap || this.left3 > 0 || (G.auto && !this.semi))) { this.tapT = -9;
      if (a.reload > 0 && G.single && g.load > 0) a.reload = 0; if (g.load <= 0 || a.reload > 0) this.left3 = 0;
      if (a.reload <= 0) {
        if (g.load <= 0) { if (tap) { this.ev.push({ t: "ui", k: "empty" }); if (g.twin && g.twin.load > 0) this.ev.push({ t: "ui", k: "note", text: `이 관은 비었다. B로 ${AMMO[g.twin.ammo].name} 쪽으로 바꾼다` }); else if (!this.startReload(a)) this.ev.push({ t: "ui", k: "note", text: "탄약이 없다" }); } }
        else {
          const mv = Math.hypot(a.vx, a.vz) / 2.5, err = this.spreadOf(a) * (1 + mv * 0.8) * (1 - a.crouch * 0.22) * (1 + a.arms * 0.9) + a.bloom, u = this.rng.next() * 6.283, r = Math.sqrt(this.rng.next()) * err;
          this.shoot(a, fwd(a.yaw + a.kickY + Math.cos(u) * r, a.pitch + a.kickP + Math.sin(u) * r));
          const k = G.kick * (1 + a.arms * 0.6) * (1 + a.guard * 0.4) * (1 - a.crouch * 0.18) * (1 - a.ads * 0.12 - a.pt * 0.06); const c = a.pt * (G.pistol ? 0.53 : 0.64); a.kickP += k * Math.cos(c); a.kickY += k * Math.sin(c) * 0.8 + (this.rng.next() - 0.46) * k * 0.6; /* 눕힌 총은 옆으로 튄다 */ a.bloom = Math.min(0.03, a.bloom + G.kick * 0.22);
          if (G.burst && this.trip) this.left3 = this.left3 > 0 ? this.left3 - 1 : 2; else this.left3 = 0;
          if (G.pump) this.ev.push({ t: "ui", k: "rack" });
        }
      }
    }
  }
  /** 지금 자세의 흩어짐(라디안): 허리, 지향, 조준. 보이는 점이 있으면 가늠자 없이도 잘 맞는다. */
  spreadOf(a: Actor): number { const g = this.gunOf(a); if (!g) return 0; const G = stat(g), one = 1 + a.guard * (a.gear === "bunker" ? 0.5 : 0.3), dot = a.laser === "vis" || (a.laser === "ir" && (a !== this.me || this.tube)); return one * (1 + a.gas * 1.6) * lerp(lerp(G.hip * (dot ? 0.72 : 1), Math.max(G.ads, G.hip * (dot ? 0.2 : 0.4)), a.pt), G.ads * (a.visor > 0 ? 1.25 : 1), a.ads); }
  /** 든 총에 라이트나 레이저가 있는가. 나이프와 섬광탄을 들었을 때는 손전등을 쓴다. */
  lampOf(a: Actor): boolean { const g = this.heldOf(a); return !!g && (bladed(g.id) || !!fit(g.id, g.parts).lamp); }
  laserOf(a: Actor): "" | "vis" | "both" { const g = this.heldOf(a), f = g && fit(g.id, g.parts); return !f?.laser ? "" : f.ir ? "both" : "vis"; }
  lit(a: Actor): boolean { return a.torch && this.lampOf(a); }
  /** 야간투시경이 눈앞에 내려와 있다 (열화상이 아니다). */
  get tube(): boolean { return this.me.nv && this.hasNvg; }
  /** 열화상 단안경을 쓰고 보고 있다. */
  get heat(): boolean { return this.me.nv && this.hasFlir; }
  get hasFlir(): boolean { return this.kit.aux === "flir" && this.kit.helmet; }
  get hasNvg(): boolean { return this.kit.aux === "nvg" && this.kit.helmet; }
  /** 빛줄기가 닿는 곳: 벽이나 물건, 사람, 표적 가운데 가장 가까운 것. */
  beam(a: Actor, o: V3, d: V3, far = 40): { p: V3; t: number } { const w = this.sp.ray(o, d, far, true); let T = w ? w.t : far; for (const b of this.actors) if (b !== a) { const h = this.hitBody(b, o, d, T); if (h) T = h.t; } for (const q of this.targets) { const m = this.mark(q, o, d, T); if (m) T = m.t; } return { p: v3(o.x + d.x * T, o.y + d.y * T, o.z + d.z * T), t: T }; }
  /** 야간투시경을 내리거나 올린다. 내리면 흰 빛을 끄고 적외선으로 바꾼다. 팀원도 나를 따른다. */
  setNv(on: boolean): void {
    if (on && !this.hasNvg && !this.hasFlir) return; const m = this.me; if (on === m.nv) return; if (this.hasFlir) { m.nv = on; return; } if (on) { this.wasLit = m.torch; this.wasVis = m.laser === "vis"; } m.nv = on; m.torch = on ? false : this.wasLit; if (on && m.laser === "vis" && this.laserOf(m) === "both") m.laser = "ir"; else if (!on && m.laser === "ir") m.laser = this.wasVis ? "vis" : "";
    for (const a of this.actors) if (a.side === "cop" && !a.man && !this.link && a.hp > 0 && a.helm) { a.nv = on; if (this.mission) { a.torch = !on; a.laser = on && this.laserOf(a) === "both" ? "ir" : ""; } }
  }
  private wasLit = true; private wasVis = false;
  /** 사격장의 불. */
  /** 어느 문이든 마지막으로 여닫힌 때 */ private turnT = -9; /** 긴장 (0~1). nerve.ts */ tense = 0; /** 오래 달려 찬 숨 */ puffed = 0; /** 달리기를 멈춘 때, 미뤄 둔 한 발의 끝 */ private ranT = -9; private tapT = -9; /** 3점사에서 아직 나갈 발 */ private left3 = 0; /** 조정간이 3점사 자리다 (그 자리가 있는 총만) */ get trip(): boolean { const g = this.gunOf(this.me); return !!g?.trip && !g.full; } set trip(v: boolean) { const g = this.gunOf(this.me); if (g) { g.trip = v; if (v) g.full = false; } } private swP = 0; private swY = 0;
  dark = false; /** 지하 훈련장의 불: 0 끔, 1 어둡게, 2 켬 */ lamp: 0 | 1 | 2 = 0;
  /** 총을 내려야 하는 곳인가. 본부에서는 사격장의 사로에서 표적 쪽을 볼 때만 쏠 수 있다. */
  get safe(): boolean {
    if (this.live) return false; const a = this.me, r = this.roomOf(a);
    return !(r >= 0 && this.map.def.rooms[r].id === "range" && a.z > 5.2 && a.z < 9 && Math.abs(wrap(a.yaw)) < 1.05);
  }
  private refuse(): void { if (this.t - this.warnT < 2.5) return; this.warnT = this.t; this.ev.push({ t: "ui", k: "note", text: "본부에서는 사격장 사로와 지하 훈련장에서만 쏠 수 있다" }); }
  /** 누르고 있어야 하는 일 (수갑, 붕대). 다 되면 참. */
  holding(k: string, id: number, need: number): boolean {
    if (this.hold.k !== k || this.hold.id !== id) this.hold = { k, id, t: 0, need };
    this.hold.t += DT;
    if (this.hold.t < need) return false;
    this.hold = { k: "", id: -1, t: 0, need: 1 };
    return true;
  }
  letGo(): void { if (this.hold.k) this.hold = { k: "", id: -1, t: 0, need: 1 }; }
  bandage(): void { this.kits--; this.me.bleed = this.me.leak = 0; this.me.legs *= 0.35; this.me.arms *= 0.35; this.me.hp = Math.min(100, this.me.hp + 30); if (this.link) this.link("bandage", []); this.ev.push({ t: "ui", k: "bandage" }); }

  /** 내 앞에 짚고 넘을 것이 있는가. 본부에서는 넘지 않는다. */
  vault(yaw: number): Leap | "high" | null { return this.live && !this.me.seat ? this.sp.leap(this.me, yaw) : null; }
  /** 턱을 넘기 시작한다. */
  climb(a: Actor, to: Leap): void {
    const h = to.top - a.y, smash = to.pane >= 0 && !this.sp.glass[to.pane].broken;
    a.climb = { x0: a.x, y0: a.y, z0: a.z, to, t: 0, smash, len: (0.42 + h * 0.42) / (a === this.me ? this.speedK : 0.92) }; if (smash) a.climb.t = -0.4 / a.climb.len;
    a.reload = 0; a.vx = a.vz = a.vy = 0; a.air = false; a.nav.stuck = 0; this.letGoIf(a); this.ev.push({ t: "climb", id: a.id, over: to.over, p: v3(a.x, a.y, a.z) }); this.noise(a, 4, a);
  }
  private letGoIf(a: Actor): void { if (a === this.me) this.letGo(); }
  private stepClimb(a: Actor): void {
    const c = a.climb!, q = c.to, was = c.t; c.t += DT / c.len; a.crouch = near(a.crouch, c.t > 0 ? 1 : 0.3, DT * 5); a.vx = a.vz = 0;
    if (c.smash && was < -0.12 / c.len && c.t >= -0.12 / c.len) { const b = this.sp.glass[q.pane].b; this.hitGlass(q.pane, v3((b.x0 + b.x1) / 2, b.y0 + 0.5, (b.z0 + b.z1) / 2), v3(q.x1 - q.x, 0, q.z1 - q.z), 9, a); }
    const s = (k: number, e0: number, e1: number) => { const u = clamp((k - e0) / (e1 - e0)); return u * u * (3 - 2 * u); }, k = clamp(c.t);
    // 손을 짚고 몸을 끌어올린 뒤, 넘어가서 내려선다
    const m = s(k, 0.3, 0.86), e = s(k, 0, 0.3); a.x = lerp(lerp(c.x0, q.x, e), q.x1, m); a.z = lerp(lerp(c.z0, q.z, e), q.z1, m); a.y = lerp(lerp(c.y0, q.top, s(k, 0.02, 0.46)), q.y1, s(k, 0.66, 1));
    if (k >= 1 && q.rung !== undefined) { a.climb = null; a.x = q.x1; a.z = q.z1; a.y = q.y1; mount(this, a, q.rung, -1); return; }
    if (k >= 1) { a.climb = null; a.x = q.x1; a.z = q.z1; a.y = q.y1; const l = Math.hypot(q.x1 - q.x, q.z1 - q.z) || 1; a.vx = ((q.x1 - q.x) / l) * 1.6; a.vz = ((q.z1 - q.z) / l) * 1.6; this.ev.push({ t: "land", id: a.id, p: v3(a.x, a.y, a.z), v: q.top - q.y1 }); this.noise(a, 4.5, a); if (a === this.me) this.trail.push(v3(a.x, a.y, a.z)); }
  }
  /** 깨진 창 밑의 유리 조각을 밟는가. */
  private onShards(a: Actor): boolean { return this.sp.glass.some(({ b, broken }) => broken && Math.abs(a.x - (b.x0 + b.x1) / 2) < (b.x1 - b.x0) / 2 + 0.75 && Math.abs(a.z - (b.z0 + b.z1) / 2) < (b.z1 - b.z0) / 2 + 0.75 && a.y < b.y0 && a.y > b.y0 - 2); }

  move(a: Actor): void {
    const x = a.x, z = a.z, vy = a.vy, air = a.air;
    if (a.wrap > 0) a.vx = a.vz = 0;
    this.sp.walk(a, a.vx * DT, a.vz * DT, a === this.me ? 0.22 : 0.17, lerp(1.72, 1.2, a.crouch), DT);
    if (a.hp > 0) this.sp.free(a, a === this.me ? 0.22 : 0.17, lerp(1.72, 1.2, a.crouch));
    if (air && !a.air) { this.ev.push({ t: "land", id: a.id, p: v3(a.x, a.y, a.z), v: -vy * 0.2 }); this.noise(a, 4, a); if (vy < -7 && a.hp > 0) { a.hp = Math.max(1, a.hp - (-vy - 6) * 5); a.kickP -= 0.12; } }
    if (a.air) return;
    const d = Math.hypot(a.x - x, a.z - z), k = a.run ? 1.05 : 0.72, was = Math.floor(a.dist / k);
    a.dist += d;
    if (a.leak > 0.06 && d > 0.002 && Math.floor(a.dist / 0.42) !== Math.floor((a.dist - d) / 0.42)) { a.leak *= 0.94; this.ev.push({ t: "drip", id: a.id, p: v3(a.x + (this.rng.next() - 0.5) * 0.2, a.y, a.z + (this.rng.next() - 0.5) * 0.2) }); }
    if (d > 0.004 && Math.floor(a.dist / k) !== was) {
      const q = a.run || Math.hypot(a.vx, a.vz) > 3; let stuff = "wood"; const r = this.roomOf(a);
      stuff = r < 0 ? "soil" : this.map.def.rooms[r].floor.startsWith("carpet") ? "cloth" : /tile|concrete|vinyl/.test(this.map.def.rooms[r].floor) ? "stone" : "wood";
      const crunch = this.onShards(a); if (crunch) stuff = "glass"; this.ev.push({ t: "step", id: a.id, p: v3(a.x, a.y, a.z), run: q, stuff });
      if (a.side === "cop") this.noise(a, (q ? 6.5 : a.crouch > 0.5 ? 1.2 : 2.6) * (stuff === "cloth" ? 0.6 : crunch ? 2.2 : 1), a);
    }
  }
  /** 서로 파고들지 않게 민다. 팀원은 나에게 길을 비켜 준다. */
  /** 웅크린 사람은 머리가 앞으로 나온다. 벽이나 가구에 박히면 트인 쪽으로 돌아앉는다. */
  private fold(): void {
    for (const a of this.actors) {
      if (a.pose !== "cower" || a.hp <= 0 || a.man || a.nest || a.held >= 0 || this.hauled(a.id)) continue;
      const open = (yaw: number, l: number) => { const o = v3(a.x, a.y + 0.75, a.z); return [-0.3, 0, 0.3].every((q) => this.sp.clear(o, v3(a.x - Math.sin(yaw + q) * l, a.y + 0.75, a.z - Math.cos(yaw + q) * l))); };
      if (open(a.yaw, 0.78)) continue;
      for (let i = 1; i <= 16; i++) { const t = a.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.39; if (open(t, 0.8)) { a.yaw = turnTo(a.yaw, t, DT * 4); break; } if (i === 16) { // 어디로 돌아도 머리가 박히는 자리면 트인 데로 조금씩 옮겨 앉는다
        const o = v3(a.x, a.y, a.z); let to: V3 | null = null; for (const r of [0.2, 0.35, 0.5, 0.7]) for (let k = 0; k < 8 && !to; k++) { const p = v3(o.x + Math.cos(k * 0.785) * r, o.y, o.z + Math.sin(k * 0.785) * r); if (!this.sp.fits(p.x, p.y, p.z, 0.17, 1.2) || !this.sp.clear(v3(o.x, o.y + 0.6, o.z), v3(p.x, p.y + 0.6, p.z))) continue; a.x = p.x; a.z = p.z; for (let j = 0; j < 12 && !to; j++) if (open(j * 0.524, 0.8)) to = p; a.x = o.x; a.z = o.z; }
        if (to) { const l = dist2(o, to) || 1; this.sp.walk(a, ((to.x - o.x) / l) * DT * 0.7, ((to.z - o.z) / l) * DT * 0.7, 0.15, 1.2, 0); } } }
    }
  }
  private crowd(): void {
    if (!this.mission && this.me.y < -1) for (const q of this.targets) { const m = this.me, x = m.x - q.x, z = m.z - q.z, D = Math.hypot(x, z); if (q.up > 0.5 && Math.abs(q.y - m.y) < 0.5 && D < 0.36 && D > 0.001) this.sp.walk(m, (x / D) * (0.36 - D), (z / D) * (0.36 - D), 0.22, 1.6, 0); } // 세워 둔 표적은 비켜 간다
    const l = this.actors.filter((a) => a.hp > 0 && !a.climb && !a.rope && a.rung === undefined && !a.seat && !a.nest && !this.hauled(a.id));
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j], x = b.x - a.x, z = b.z - a.z, d = Math.hypot(x, z), R = a.pose !== "stand" || b.pose !== "stand" ? 0.38 : 0.46;
      if (a.grab === b.id || b.grab === a.id) continue; if (d >= R || Math.abs(a.y - b.y) > 1.2) continue;
      const heavy = (q: Actor) => (q === this.me ? 0.12 : q.man ? 0 : q.held >= 0 || q.pose === "down" ? 0 : q.pose !== "stand" ? 0.1 : q.grab >= 0 ? 0.3 : 1), wa = heavy(a), wb = heavy(b), w = wa + wb; if (!w) continue;
      const nx = d > 0.01 ? x / d : 1, nz = d > 0.01 ? z / d : 0, p = Math.min(0.08, (R - d) * 0.5); /* 서로를 향해 걷는 빠르기는 던다: 밀어내기만 하면 한 몸이 되어 걷는다 */ for (const [q, s] of [[a, 1], [b, -1]] as const) if (!q.man && q.pose === "stand") { const v = (q.vx * nx + q.vz * nz) * s; if (v > 0) { q.vx -= nx * v * s * 0.7; q.vz -= nz * v * s * 0.7; } }
      if (wa) this.sp.walk(a, (-nx * p * wa) / w, (-nz * p * wa) / w, a === this.me ? 0.22 : 0.17, 1.6, 0); if (wb) this.sp.walk(b, (nx * p * wb) / w, (nz * p * wb) / w, b === this.me ? 0.22 : 0.17, 1.6, 0);
    }
  }
  // ---- AI의 걸음과 겨누기
  /** 그 자리로 걸어간다. 닿으면 참. */
  /** 길을 낸 뒤에 가까운 문이 여닫혔는가. 그러면 문짝을 피해 다시 찾는다. */
  private turned(a: Actor): boolean { const n = a.nav; if (!n.path.length || this.turnT <= n.t) return false; return this.sp.doors.some((d) => (d.turn ?? -9) > n.t && Math.abs(d.def.y - a.y) < 1 && dist2(a, d.def) < 2.6); }
  go(a: Actor, to: V3, speed: number, reach = 0.25, face = true): boolean { if (a.stride) speed *= a.stride; if (a.gas > 0) speed *= 1 - Math.min(0.35, a.gas * 0.25);
    const n = a.nav, far = dist2(a, to), dy = Math.abs(a.y - to.y);
    if (far < reach && dy < 0.6) { a.vx = damp(a.vx, 0, 14, DT); a.vz = damp(a.vz, 0, 14, DT); n.stuck = 0; return true; }
    if (Math.hypot(n.gx - to.x, n.gy - to.y, n.gz - to.z) > 0.45 || (this.t - n.t > 2.5 && !n.path.length) || n.stuck > 0.9 || this.turned(a)) {
      // 한 틱에 길은 하나만 찾는다. 여럿이 한꺼번에 찾으면 화면이 멈칫한다
      if (this.t - n.t > (n.stuck > 0.9 ? 0.5 : 0.25) && this.pathT !== this.t) {
        this.pathT = this.t;
        const cop = a.side === "cop", own = a.side === "sus" ? this.deal?.keys : null;
        // 열린 문짝에 걸려 있으면 밀어 닫고, 다시 열고 지난다
        if (n.stuck > 0.9) for (const D of this.sp.doors) if (!D.broken && !D.wedged && Math.abs(D.to) > 0.5 && Math.abs(D.def.y - a.y) < 1 && this.sp.toLeaf(D, a.x, a.z).l < 0.34 && !this.inFrame(D)) { const q = this.sp.toLeaf(D, a.x, a.z), e = this.sp.leaf(D, D.open * 0.9); /* 닫히는 문짝이 나에게서 멀어질 때만. 나를 쓸고 가면 문틀로 밀려나 되풀이된다 */ if (Math.hypot(a.x - D.hx - (e.x - D.hx) * q.k, a.z - D.hz - (e.z - D.hz) * q.k) > q.l + 0.02) { D.to = 0; D.speed = 2.2; D.rest = this.t + 0.7; a.busy = 0.7; } else n.slip = this.t + 1; }
        const p = this.nav.path(a, to, (d, side) => { const q = this.sp.doors[d]; return Math.abs(q.to) > 0.5 || q.broken ? 0 : (q.wedged && side !== q.wedge) || (q.locked && side !== q.inner && !own?.has(d)) ? -1 : cop ? 5 : 1.5; }, undefined, cop, n.stuck > 0.9);
        n.path = p ?? []; n.fail = !p; n.i = 0; n.gx = to.x; n.gy = to.y; n.gz = to.z; n.t = this.t;
        // 문짝을 닫지도 돌아가지도 못하고 거듭 걸리면 (문틀에 누가 쓰러져 있을 때) 잠깐 문짝을 비집고 지난다. 제자리에서 영영 걷지 않는다
        if (n.stuck > 0.9 && p) { n.jam = (n.jam ?? 0) + 1; if (n.jam > 2) { n.jam = 0; n.slip = this.t + 1.2; } } else n.jam = 0; n.stuck = 0;
      }
    }
    const s = n.path[n.i];
    if (!s) { a.vx = damp(a.vx, 0, 10, DT); a.vz = damp(a.vz, 0, 10, DT); return false; }
    // 창을 넘어야 하는 자리: 앞사람이 비킬 때까지 기다렸다가 넘는다
    if (s.hop !== undefined && s.hop >= 0) { const L = this.nav.hops[s.hop].rung; if (L) { if (!L.on) { n.path = []; return false; } if (takeHop(this, a, L.i, L.up)) n.i++; else { a.vx *= 0.8; a.vz *= 0.8; n.stuck = 0; } return false; } const h = this.nav.hops[s.hop].leap; if (this.actors.some((b) => b !== a && b.hp > 0 && (b.climb?.to.pane === h.pane && b.climb || dist2(b, { x: h.x1, z: h.z1 }) < 0.4 && Math.abs(b.y - h.y1) < 1))) { a.vx *= 0.8; a.vz *= 0.8; n.stuck = 0; return false; } this.climb(a, { ...h, pane: -1 }); n.i++; return false; }
    // 닫힌 문은 열고 지난다
    for (let q = n.i; q < Math.min(n.path.length, n.i + 3); q++) { const w = n.path[q]; if (w.door >= 0 && dist2(a, w) < 1.0) { const D = this.sp.doors[w.door]; if (Math.abs(D.to) < 0.5 && !D.broken) { if (a.busy <= 0 && this.t > (D.rest ?? 0)) { if (D.locked && a.side === "sus" && this.deal?.keys.has(D.i)) D.locked = false; this.openDoor(D, a, "open"); a.busy = 0.5; if (D.locked || D.wedged) { n.path = []; n.t = this.t; } } a.vx *= 0.8; a.vz *= 0.8; return false; } } }
    const dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz);
    if (d < (n.i === n.path.length - 1 ? 0.12 : 0.2)) { n.i++; if (n.i >= n.path.length) { n.path = []; n.t = this.t - 1; } return far < reach + 0.15; }
    // 열린 문짝을 알고도 그리로 길이 났으면 비켜 갈 데가 없는 것이다. 멈추지 말고 문짝 끝을 스쳐 지난다
    if (this.t > (n.slip ?? 0)) for (const D of this.sp.doors) { if (D.broken || Math.abs(D.to) < 0.5 || D.open !== D.to || Math.abs(D.def.y - a.y) > 1 || dist2(a, D.def) > 1.6 || this.sp.toLeaf(D, a.x, a.z).l > 0.3) continue; const L = Math.min(d, 0.5), E = this.sp.leaf(D), ex = (E.x - D.hx) * 1.12, ez = (E.z - D.hz) * 1.12, ux = (dx / d) * L, uz = (dz / d) * L, c = ux * ez - uz * ex; if (Math.abs(c) < 1e-6) continue; const px = D.hx - a.x, pz = D.hz - a.z, k = (px * ez - pz * ex) / c, q = (px * uz - pz * ux) / c; if (k >= 0 && k <= 1 && q > 0.12 && q <= 1) { n.slip = this.t + 0.55; break; } }
    const v = Math.min(speed * (1 - a.legs * 0.68), 0.6 + far * 4);
    a.vx = damp(a.vx, (dx / d) * v, 12, DT); a.vz = damp(a.vz, (dz / d) * v, 12, DT); a.run = speed > 3.2;
    if (this.t - n.at > 0.35) { n.stuck = this.t - n.at < 0.5 && Math.hypot(a.x - n.ax, a.z - n.az) < 0.06 ? n.stuck + 0.36 : 0; n.ax = a.x; n.az = a.z; n.at = this.t; }
    if (face) { a.yaw = turnTo(a.yaw, yawTo(0, 0, dx, dz), DT * 7); a.pitch = damp(a.pitch, 0, 6, DT); }
    return false;
  }
  halt(a: Actor): void { a.vx = damp(a.vx, 0, 14, DT); a.vz = damp(a.vz, 0, 14, DT); a.run = false; }
  aimAt(a: Actor, p: V3, rate = 7): number {
    const e = this.eye(a), y = yawTo(e.x, e.z, p.x, p.z), q = Math.atan2(p.y - e.y, dist2(e, p)); a.yaw = turnTo(a.yaw, y, rate * DT); a.pitch = near(a.pitch, clamp(q, -1.2, 1.2), rate * DT);
    return Math.abs(wrap(y - a.yaw)) + Math.abs(q - a.pitch);
  }
  pull(a: Actor, at: V3, err: number): boolean { err *= 1 + a.gas;
    const g = this.gunOf(a); if (g && this.fumes && !a.man && sparks(g.id) && (fumy(this, a) || fumy(this, at))) return false; /* 증기 속에서는 아무도 쏘지 않는다 */ if (!g || a.cool > 0 || a.reload > 0 || a.swap > 0) return false;
    if (g.load <= 0) { if (g.twin && g.twin.load > 0) this.swapTube(a); else this.startReload(a); return false; }
    const e = this.eye(a), d = dist3(e, at), j = () => this.rng.bell() * (err + a.arms * 0.045);
    this.shoot(a, v3((at.x - e.x) / d + j(), (at.y - e.y) / d + j() * 0.8, (at.z - e.z) / d + j())); a.kickP += 0.02;
    return true;
  }
}
