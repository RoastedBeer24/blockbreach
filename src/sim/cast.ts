// 더빙의 배역: 누가 어느 목소리로 어떤 갈래를 말하는가.
import type { Line } from "./talk";
export const COP: Line[] = ["gear", "shout", "calm", "cuffed", "secured", "talk", "zapped", "ffHit", "ffStop", "ffCiv", "ffZap", "muzzle", "refuse", "pain", "scream", "groan", "cover", "noShot", "snipe", "yes", "follow", "stack", "ready", "open", "ram", "locked", "pick", "pry", "slug", "charge", "blast", "aside", "bang", "gas", "smoke", "enter", "clear", "notClear", "standoff", "contact", "reload", "cant", "down", "clearAll", "bind", "care", "mend", "unseen", "ajar", "rope", "hang", "trap", "task", "wait", "manDown", "hurtYou", "dark", "quiet", "nice", "freed", "gives", "ack", "proof", "peekArmed", "peekSus", "peekCiv", "peekNone", "peekTrap", "wedged", "noWedge", "defused", "noTrap", "noBang", "foundIt", "foundNo"];
/** 내가 조종하는 사람이 스스로 하는 말. */
export const ME: Line[] = ["shout", "calm", "cuffed", "secured", "talk", "zapped", "ffHit", "pain", "groan", "proof", "ffZap"];
export const SUS: Line[] = ["yield", "defy", "spot", "chat", "hear", "burn", "gather", "zapped", "wrapped", "zapFail", "flee", "fake", "pain", "scream", "groan", "demand", "back", "hurry", "last", "tired", "flank", "dazzle", "waver", "release", "choke", "ambush", "block", "mateDown", "taunt", "loading", "flashed", "lightsOut", "cuffMe", "chatHouse", "chatMotel", "chatCold", "chatBank", "chatDye", "drone", "shrug"];
export const CIV: Line[] = ["civ", "runTo", "bolt", "pain", "scream", "groan", "zapped", "wrapped", "choke", "thanks", "freedCiv", "waitCiv", "gunUp", "gunDown", "gunHere", "gunNone"];
/** 목소리의 이름과 말하는 갈래. */
export const CAST = { me: ME, morgan: COP, carter: COP, beck: COP, reyes: COP, s1: SUS, s2: SUS, s3: SUS, s4: SUS, man: CIV, woman: CIV, elder: CIV } as const;
export type Voice = keyof typeof CAST;
/** 세 가지가 넘는 말은 둘로 나눠 맡는다: 0은 짝수 번째, 1은 홀수 번째. 없으면 다 한다. 저마다 말버릇이 달라진다. */
const HALF: Partial<Record<Voice, 0 | 1>> = { morgan: 0, carter: 1, beck: 0, reyes: 1, s1: 0, s2: 1, s3: 0, s4: 1 };
export const says = (v: Voice, i: number, n: number): boolean => n < 3 || HALF[v] === undefined || i % 2 === HALF[v];
/** 그 목소리가 없는 말을 대신할 목소리의 차례. */
export const STAND: Record<"cop" | "sus" | "civ", Voice[]> = { cop: ["carter", "morgan", "reyes", "beck"], sus: ["s1", "s2", "s3", "s4"], civ: ["man", "woman", "elder"] };
const MATE: Record<string, Voice> = { 모건: "morgan", 카터: "carter", 베크: "beck", 레이스: "reyes" };
/** 몸마다의 목소리. 함께하는 사람은 내가 아니면 입은 몸에 맞춘다. */
export function voiceOf(a: { id: number; side: string; name: string; model: string }, mine: boolean): Voice {
  if (a.side === "cop") return mine ? "me" : MATE[a.name] ?? ({ officer_b: "morgan", officer_c: "beck" } as Record<string, Voice>)[a.model] ?? "carter";
  if (a.side === "sus") return a.model === "sus_dealer" || a.model === "sus_heavy" ? "s3" : a.model === "sus_tank" ? "s4" : (["s1", "s2", "s4"] as const)[a.id % 3];
  return /elder/.test(a.model) ? "elder" : /woman/.test(a.model) ? "woman" : "man";
}
