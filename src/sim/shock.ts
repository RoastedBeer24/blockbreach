// 감전: 테이저의 두 침이 꽂히면 온몸이 굳어 떨리다가 뻣뻣하게 쓰러진다. 전선이 이어져 있는 동안은 다시 흘릴 수 있다.
import { free } from "./hostage";
import { clamp, dist3, fwd, near, turnTo, v3, type V3 } from "./math";
import { rise } from "./habits";
import { harm } from "./drill";
import { DT, type Actor, type World } from "./world";

export interface Zap { /** 쏜 사람 */ by: number; /** 맞은 뒤의 시간 */ t: number; /** 전기가 끊기는 때 */ len: number; /** 다 일어나는 때 */ end: number; /** 누운 정도 0..1 */ lie: number; /** front, back 쓰러지는 쪽. sink는 누울 데가 없어 무릎부터 주저앉는다. stay는 그 자세 그대로 굳는다 */ how: "front" | "back" | "sink" | "stay"; /** 쓰러질 자리를 찾아 돌아서는 쪽 */ yaw: number; /** 전선이 이어져 있다 */ wire: boolean; /** 그만두라는 말을 들었다 */ give?: boolean; /** 전기가 아니라 누웠다 일어나는 중 (medic.ts) */ up?: boolean }
const CYCLE = 5, REST = 2.4, RISE = 1.2, REACH = 8.6, LONG = 0.8;
/** 전기가 흐르는 중인가. */
export const live = (a: Actor): boolean => !!a.zap && a.zap.t < a.zap.len;
/** 바닥에 누웠는가. */
export const lain = (a: Actor): boolean => (a.zap?.lie ?? 0) > 0.5;

export function zapOn(w: World, by: Actor, b: Actor): void {
  const long = b.man ? 3 : CYCLE, room = (s: number, yaw: number) => { const f = fwd(yaw); return [0.25, 0.7].every((h) => w.sp.clear(v3(b.x, b.y + h, b.z), v3(b.x + f.x * s * 1.75, b.y + h, b.z + f.z * s * 1.75))) && Math.abs(w.sp.ground(b.x + f.x * s * LONG, b.y, b.z + f.z * s * LONG, 0.15) - b.y) < 0.12; };
  const up = b.pose === "stand" && !b.man && !b.rope && b.rung === undefined && !b.climb && b.held < 0, ahead = w.rng.chance(0.6) ? 1 : -1; let s = 0, yaw = b.yaw; if (up) for (const o of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) { const q = [ahead, -ahead].find((n) => room(n, b.yaw + o)); if (q) { s = q; yaw = b.yaw + o; break; } }
  if (b.grab >= 0) { const c = w.actors[b.grab]; b.grab = -1; b.lean = 0; free(w, c); } if (b.man) b.seat = null; else rise(b); b.reload = 0; b.aiming = false; b.nav.path = [];
  b.zap = { by: by.id, t: 0, len: long, end: long + (b.man ? 0.5 : up ? REST + RISE : 1.4), lie: 0, yaw, how: s > 0 ? "front" : s < 0 ? "back" : up ? "sink" : "stay", wire: true }; b.stun = Math.max(b.stun, b.zap.end);
  w.ev.push({ t: "zap", id: b.id, by: by.id, k: "hit", p: w.chest(b) }); if (b.side !== "cop" && w.gunOf(b) && w.rng.chance(0.82)) w.disarm(b); if (!b.man) { b.talkT = -9; w.say(b, "zapped", true); }
}
/** 방아쇠를 다시 당겼다: 꽂힌 채로 한 번 더 흘린다. */
export function zapAgain(w: World, by: Actor, b: Actor): boolean {
  const z = b.zap; if (!z || !z.wire || z.by !== by.id || b.hp <= 0) return false; if (w.link) { w.link("zap", [b.id]); return true; } if (!w.mission && b !== w.me) { harm(w, b, { ammo: "zap", zone: "chest", front: true, k: 1, p: w.chest(b), d: v3(0, 0, 1) }); return true; }
  const tail = z.end - z.len; z.len = Math.max(z.len, z.t + (b.man ? 3 : CYCLE)); z.end = z.len + tail; b.stun = Math.max(b.stun, z.end - z.t); w.ev.push({ t: "zap", id: b.id, by: by.id, k: "again", p: w.chest(b) }); if (!b.man) { b.talkT = -9; w.say(b, "zapped", true); } return true;
}
/** 내 전선에 꽂혀 있는 사람. */
export const wired = (w: World, a: Actor): Actor | undefined => w.actors.find((b) => b.zap?.wire && b.zap.by === a.id && b.hp > 0);

/** 한 틱. 손님의 컴퓨터에서는 모습만 잇는다(mine이 아니면 끝내지 않는다). */
export function stepZap(w: World, a: Actor): void {
  const z = a.zap; if (!z) return; if (a.hp <= 0) { a.zap = undefined; return; } const was = z.t, by = w.actors[z.by]; z.t += DT;
  const flat = z.how === "front" || z.how === "back", down = flat && z.t > 0.35 && z.t < z.end - RISE, old = z.lie; z.lie = near(z.lie, down ? 1 : 0, DT / (down ? 0.48 : RISE * 0.95));
  if (!w.link && flat && z.t < 0.45) a.yaw = turnTo(a.yaw, z.yaw, DT * 4); if (!w.link && flat && z.lie > old) { const f = fwd(a.yaw), k = (z.lie - old) * LONG * (z.how === "front" ? 1 : -1); w.sp.walk(a, f.x * k, f.z * k, 0.17, 0.6, 0); a.fall = z.how === "front" ? 1 : 0; } // 몸의 가운데가 그 자리에 오게, 쓰러지는 만큼 옮긴다
  if (z.t < z.len && Math.floor(z.t / 0.9) !== Math.floor(was / 0.9)) w.ev.push({ t: "zap", id: a.id, by: z.by, k: "tick", p: w.chest(a) }); if (w.link) return;
  if (z.wire && (!by || by.hp <= 0 || by.reload > 0 || w.gunOf(by)?.id !== "taser7" || dist3(by, a) > REACH)) { z.wire = false; if (z.t < z.len) { const tail = z.end - z.len; z.len = z.t; z.end = z.t + tail; } w.ev.push({ t: "zap", id: a.id, by: z.by, k: "snap", p: w.chest(a) }); }
  a.stun = z.end - z.t; if (z.t < z.end) return; a.zap = undefined; a.stun = 0; if (a.man || z.up) return;
  if (a.side === "cop") { a.talkT = -9; w.say(a, by?.side === "cop" ? "ffZap" : "pain", true); return; } const b = a.brain; if (!b) { a.pose = "cower"; return; } if (a.pose !== "stand") return;
  // 일어난 뒤: 대개 그만둔다. 배짱이 좋고 지켜보는 사람이 없으면 다시 덤빈다
  const eyes = w.cops().some((c) => w.sees(c, a, 1.2, 10)); if (!w.crush && (z.give || w.rng.chance(clamp((eyes ? 0.9 : 0.35) - b.nerve * 0.4, 0.1, 0.95)))) { w.yieldTo(a); b.fakeT = w.rng.range(5, 9); return; }
  b.mode = eyes ? "fight" : "alert"; b.t = 20; b.react = Math.max(b.react, 0.5); if (by) { b.last = v3(by.x, by.y, by.z); b.lastT = w.t; }
}
/** 침이 막히거나 빗나갔다. */
export const zapFail = (w: World, by: Actor, b: Actor | null, p: V3): void => { w.ev.push({ t: "zap", id: b?.id ?? -1, by: by.id, k: b ? "fail" : "miss", p }); if (b && !b.man && b.side === "sus" && b.pose === "stand") { b.talkT = -9; w.say(b, "zapFail", true); } };
