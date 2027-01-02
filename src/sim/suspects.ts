// 용의자의 머리. 보거나 들은 것만 안다. 겁(press)이 배짱(nerve)을 넘으면 손을 들거나 달아난다.
import { airOut } from "./gas";
import { GUNS } from "./arms";
import { setWedge } from "./tools";
import { crawl, nestNear } from "./duty";
import { stays } from "./bank";
import { gawk } from "./drone";
import { hush } from "./fumes";
import { rouse, stepJob, type Job } from "./deal";
import { parley, prey, seize, stepHostage } from "./hostage";
import { nook, plight, rise, stepCalm, stepNook, type Habit, type Nook } from "./habits";
import { aid, ALARM, giveGround, plan, sightOf } from "./plot";
import { clamp, damp, dist2, dist3, turnTo, v3, wrap, yawTo, type V3 } from "./math";
import { DT, type Actor, type World } from "./world";

export interface Brain {
  mode: "calm" | "alert" | "look" | "fight" | "hide" | "flee" | "take" | "hostage"; nerve: number; t: number; think: number; notice: number; react: number; err: number; burst: number; press: number; home: V3; last: V3 | null; lastT: number; target: number; seen: boolean; fake: boolean; fakeT: number; cops: number; moved: number; /** 드론을 본 지 얼마나 되었는가 */ bug?: number; shotAt: number; goal: V3 | null; /** 집 안을 돌아다니는가 */ rover: boolean; /** 매복할 자리로 가는 중 */ post: boolean; /** 벽이나 문 너머로 더 쏠 발 */ spray: number; wait: number; /** 인질을 잡을 생각이 있는가 */ taker: boolean; /** 인질극의 긴장 0..1 */ grip: number; trust: number; talkAt: number; warned: boolean; /** 방패에 막힌 발 */ foiled?: number; /** 쏟아지는 총알에 고개를 숙이고 있는 때까지 */ pin?: number; /** 머리를 내밀고 있는가 */ peek: boolean; /** 붙잡은 때 */ since: number; /** 물러서 준 덕에 늘어난 시간 */ more?: number; /** 시간이 다 되어 간다고 알린 횟수 */ told?: number; /** 옆으로 돌아가는 중 */ flank?: boolean; /** 다음에 놀랄 수 있는 때 */ jolt: number; /** 맞고 난 뒤 아직 마음을 정하지 않았다 */ hurtT: number; /** 모텔: 소리를 듣고 하는 일 */ job?: Job; /** 평온할 때 하는 일 */ habit?: Habit; /** 숨으러 가는 가구 */ den?: { prop: number; k: "closet" | "bed"; at: V3 } | null; /** 막으러 가는 문과 하고 있는 때 */ bar?: { door: number; t: number } | null; barred?: boolean; /** 붙어 싸우는 엄폐물과, 다시 찾아볼 때 */ nook?: Nook | null; nookT?: number; /** 처지가 이보다 나빠지면 손을 든다 */ grit?: number; /** 항복을 거절한 때의 처지 */ held?: number; /** 놀란 정도: 2면 끝까지 마음을 놓지 않는다 */ wary?: number; /** 도우러 가거나 물러날지 다시 살피는 때 */ helpT?: number; backT?: number; /** 뛰어서 간다 */ rush?: boolean }
const up = (w: World, a: Actor) => !!w.gunOf(a);

export function hearSuspect(w: World, a: Actor, p: V3, radius: number, by: Actor | null): void {
  const b = a.brain!; if (a.pose !== "stand") return;
  if (b.mode === "calm" && radius > 2) { rise(a); b.habit = undefined; }
  b.last = v3(p.x, p.y, p.z); if (b.mode === "fight" && b.seen) return;
  b.lastT = w.t;
  if (w.deal && b.mode !== "hostage" && b.mode !== "take" && !b.seen && rouse(w, a, p, radius)) return;
  b.wary = Math.max(b.wary ?? 0, radius >= ALARM ? 2 : 1);
  if (b.mode === "calm") {
    w.say(a, "hear");
    // 보러 가는 것은 하나뿐이다. 나머지는 문을 겨누고 기다린다
    const out = w.actors.filter((o) => o.brain && o.brain.mode === "look" && o.hp > 0).length;
    if (radius < 16 && !out && w.rng.chance(0.55)) { b.mode = "look"; b.goal = v3(p.x, p.y, p.z); b.t = 9; }
    else if (radius >= 16 && out < 2 && b.nerve > 0.62 && dist3(a, p) > 5 && w.rng.chance(0.4)) { b.mode = "look"; b.goal = v3(p.x, p.y, p.z); b.t = 14; b.wait = w.rng.range(1.5, 4); } // 총소리 난 데로 돌아 들어간다
    else { b.mode = "alert"; b.t = radius >= ALARM ? w.rng.range(7, 15) * (0.8 + w.ease * 0.6) : w.rng.range(16, 30); if (b.nerve < 0.3 && w.rng.chance(0.4)) hide(w, a); else ambush(w, a); }
  } else if (b.mode === "alert" && b.wary < 2) b.t = Math.max(b.t, 12);
  void by;
}
/** 개런드의 클립이 튀는 소리: 가까이 숨어 버티던 사람이 빈 총이라 여기고 달려 나온다. */
export function pinged(w: World, by: Actor): void {
  let n = 0; for (const a of w.actors) { const b = a.brain; if (!b || a.hp <= 0 || a.pose !== "stand" || a.stun > 0 || a.pain > 0.3 || a.grab >= 0 || a.reload > 0 || b.seen || !up(w, a) || (b.mode !== "fight" && b.mode !== "alert") || Math.abs(a.y - by.y) > 1.5) continue; const d = dist3(a, by); if (d > 13 || n >= 2 || b.nerve < 0.4 || !w.rng.chance(0.3 + b.nerve * 0.5)) continue; n++; b.mode = "look"; b.flank = true; b.goal = v3(by.x, by.y, by.z); b.t = 6; b.post = false; b.wait = 0; b.last = v3(by.x, by.y, by.z); b.lastT = w.t; a.nav.fail = false; if (n === 1) w.say(a, "taunt"); }
}
/** 외침을 들었을 때 무기를 버리는가. */
export function complySuspect(w: World, a: Actor, by: Actor): void {
  const b = a.brain!; if (a.pose !== "stand") return; if (a.zap) { a.zap.give = a.zap.give || w.rng.chance(0.5); return; }
  if (a.grab >= 0) return parley(w, a, by);
  const lit = by.laser === "vis" && w.inFov(by, a.x, a.z, 0.09) ? 0.14 : 0, surprised = b.mode === "calm" || b.react > 0.3, aimed = w.cops().filter((c) => w.inFov(c, a.x, a.z, 0.25) && w.sees(c, a, 0.4)).length;
  // 외칠 때마다 새로 정하지 않는다. 저마다 견디는 선이 있고, 처지가 그 선을 넘어야 손을 든다
  b.grit ??= w.rng.next(); const p = plight(w, a, surprised) + lit * 0.4; if (!w.crush && (a.stun > 0 ? p > b.grit * 0.95 : p > b.grit && p > (b.held ?? -1) + 0.04)) { rise(a); w.yieldTo(a); b.fakeT = w.rng.range(4, 8); return; }
  b.held = Math.max(b.held ?? 0, p); rise(a); b.habit = undefined;
  if (w.sees(a, by, 3.2)) { b.last = v3(by.x, by.y, by.z); b.lastT = w.t; if (b.mode !== "fight" && b.mode !== "take") { b.mode = "fight"; b.react = Math.max(b.react, w.rng.range(0.3, 0.6) * (0.6 + w.ease)); } }
  if (w.rng.chance(0.4)) w.say(a, "defy");
}
/** 매복: 방의 문들에서 비스듬히 비켜선 자리, 가구를 낀 자리를 고른다. 문 앞에 멀뚱히 서 있지 않는다. */
function ambush(w: World, a: Actor): void {
  const b = a.brain!, l = w.nav.inRoom(w.roomOf(a)); b.rush = false; if (l.length < 12) return; const D = w.sp.doors.filter((d) => Math.abs(d.def.y - a.y) < 1 && dist3(a, v3(d.def.x, d.def.y, d.def.z)) < 9), key = b.last ? door(w, a, b.last) : D[0] ? v3(D[0].def.x, D[0].def.y + 1.2, D[0].def.z) : null; if (!key) return;
  let best = -1, bs = -1e9; for (let i = 0; i < 46; i++) {
    const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(p, key), e = v3(p.x, p.y + 1.55, p.z), k = v3(p.x, p.y + 0.7, p.z); if (!w.sp.clear(e, key)) continue; let s = -Math.abs(d - 4) * 0.35 - dist2(a, p) * 0.12 - ((b.wary ?? 0) > 1 && dist2(a, p) < 1.6 ? 1.3 : 0) + (w.sp.clear(k, v3(key.x, key.y - 0.5, key.z)) ? 0 : 1.5);
    for (const q of D) { const lat = q.def.axis === "x" ? Math.abs(p.x - q.def.x) : Math.abs(p.z - q.def.z), dep = q.def.axis === "x" ? Math.abs(p.z - q.def.z) : Math.abs(p.x - q.def.x); if (dep < 7 && lat < 0.7) s -= 1.8; else s += Math.min(1, lat * 0.3); }
    for (const o of w.actors) if (o !== a && o.brain && o.hp > 0 && dist2(o, p) < 1.4) s -= 1.5; if (s > bs) (bs = s), (best = n);
  }
  if (best >= 0) { b.goal = v3(w.nav.x[best], w.nav.y[best], w.nav.z[best]); b.post = true; }
}
function hide(w: World, a: Actor): void {
  const b = a.brain!, r = w.roomOf(a), l = w.nav.inRoom(r); if (!l.length) return;
  if (w.rng.chance(0.62) && !w.cops().some((c) => w.sees(c, a, 1.2))) { const n = nestNear(w, a, 5.5); if (n && !w.actors.some((o) => o.nest?.prop === n.prop || o.brain?.den?.prop === n.prop)) { b.mode = "hide"; b.den = n; b.goal = n.at; b.t = 60; w.searched.delete(n.prop); return; } }
  // 문에서 보이지 않는 구석
  let best = l[0], bs = -1e9;
  for (let i = 0; i < 40; i++) { const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]); let s = -dist2(a, p) * 0.1; for (const d of w.sp.doors) if (dist3(p, v3(d.def.x, d.def.y, d.def.z)) < 9 && !w.sp.clear(v3(p.x, p.y + 1.1, p.z), v3(d.def.x, d.def.y + 1.4, d.def.z))) s += 1.5; if (s > bs) (bs = s), (best = n); }
  b.mode = "hide"; b.goal = v3(w.nav.x[best], w.nav.y[best], w.nav.z[best]); b.t = (b.wary ?? 0) > 1 ? w.rng.range(8, 18) : w.rng.range(20, 50);
}
export function flee(w: World, a: Actor): void {
  const b = a.brain!, foes = w.cops(), rs = w.map.def.rooms.map((_, i) => i).filter((i) => i !== w.roomOf(a)); let best: V3 | null = null, bs = -1e9;
  for (let i = 0; i < 8; i++) { const l = w.nav.inRoom(w.rng.pick(rs)); if (!l.length) continue; const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), s = Math.min(...foes.map((c) => dist3(c, p)), 14) - dist3(a, p) * 0.35; if (s > bs) (bs = s), (best = p); }
  if (best) { b.mode = "flee"; b.goal = best; b.t = 9; w.say(a, "flee"); }
}
function look(w: World, a: Actor, b: Brain): void {
  // 보이는 경찰을 찾는다. 어두우면 가까이만, 손전등은 멀리서도 보인다
  const out = w.roomOf(a) < 0; let who: Actor | null = null, d0 = 1e9; b.cops = 0;
  for (const c of w.cops()) { const d = dist3(a, c); if (d > 20) continue; const far = out || w.roomOf(c) < 0 ? 20 : sightOf(w, c), dark = w.power && !w.map.def.day && w.roomOf(a) >= 0 && w.roomOf(c) < 0 && !w.sp.doors.some((q) => dist3(c, v3(q.def.x, q.def.y, q.def.z)) < 1); if (d > (dark ? (w.lit(c) ? 6 : 3.5) : w.lit(c) || w.aglow(c) ? Math.max(far, 13) : c.laser === "vis" ? Math.max(far, 8) : far)) continue; /* 밝은 안에서는 어두운 바깥이 잘 보이지 않는다 */ if (!w.sees(a, c, b.mode === "calm" ? 0.95 : 1.35, 20)) continue; b.cops++; if (d < d0) (d0 = d), (who = c); if (d < 9 && w.lit(c) && w.inFov(c, a.x, a.z, 0.13)) { b.err = Math.min(0.13, b.err + (w.power ? 0.006 : 0.016)); if (w.rng.chance(w.power ? 0.01 : 0.05)) w.say(a, "dazzle"); } if (c.laser === "vis" && w.inFov(c, a.x, a.z, 0.045)) b.press += 0.012; }
  if (b.mode === "calm") { const o = w.actors.find((q) => q !== a && (q.side === "sus" || q.side === "cop") && q.hp <= 0 && Math.abs(q.y - a.y) < 1 && dist2(q, a) < 9 && w.sees(a, q, 1.1)); if (o) hearSuspect(w, a, o, 15, null); }
  if (!who) { b.seen = false; b.notice = Math.max(0, b.notice - 0.06); return; }
  b.notice += 0.1 * (b.mode === "calm" ? 2.6 + (1 - w.ease) * 1.2 : 8) * clamp(6 / (d0 + 1.5), 0.35, 2.4) * (who.crouch > 0.5 ? 0.75 : 1);
  if (b.notice < 1) return;
  if (!b.seen && b.mode !== "fight") { cry(w, a, who); rise(a); b.habit = undefined; b.react = (b.mode === "calm" ? w.rng.range(0.6, 1) : w.rng.range(0.12, 0.3)) * (0.5 + w.ease * 0.95); b.shotAt = -9; b.burst = 0; if (d0 < 7 && w.rng.chance(0.9 - w.ease * 0.65)) b.nookT = w.t + b.react + w.rng.range(0.5, 1); /* 코앞이면 숨기 전에 먼저 쏜다 */ w.say(a, "spot"); const g = w.gunOf(a); const slow = g?.ammo === "buck" ? w.rng.range(0.2, 0.3) : g && GUNS[g.id].belt ? w.rng.range(0.22, 0.38) : 0; b.react += slow; if (slow) b.nookT = Math.max(b.nookT ?? 0, w.t + b.react + 0.15); if (g?.ammo === "buck") w.ev.push({ t: "cock", id: a.id, p: w.chest(a) }); /* 산탄총은 철컥 소리로 먼저 알린다 */ }
  else if (!b.seen) { b.react = Math.max(b.react, w.rng.range(0.14, 0.32)); b.err = Math.max(b.err, 0.05); if (w.gunOf(a)?.ammo === "buck") b.react += 0.12; }
  b.seen = true; b.wary = 2; b.target = who.id; b.last = v3(who.x, who.y, who.z); b.lastT = w.t; b.notice = 1.5;
  if (b.mode !== "fight" && b.mode !== "flee" && b.mode !== "take" && b.mode !== "hostage") { b.mode = b.nerve + 0.15 < b.press && w.rng.chance(0.3) ? "flee" : "fight"; if (b.mode === "flee") flee(w, a); }
}
/** 경찰을 본 이가 지르는 소리: 같은 층의 가까운 한패가 그 자리를 안다. */
function cry(w: World, a: Actor, who: Actor): void {
  for (const o of w.actors) { const b = o.brain; if (!b || o === a || !w.able(o) || o.grab >= 0 || Math.abs(o.y - a.y) > 1.5 || dist2(o, a) > 10) continue; b.last = v3(who.x, who.y, who.z); b.lastT = w.t; b.wary = 2; if (b.mode === "calm") { b.mode = "alert"; b.t = w.rng.range(16, 30); b.goal = null; ambush(w, o); } }
}
export function stepSuspect(w: World, a: Actor): void {
  const b = a.brain!; b.press = Math.max(0, b.press - DT * 0.012);
  if (a.pose !== "stand") {
    w.halt(a); a.aiming = false;
    // 거짓 항복: 아무도 보지 않을 때 숨긴 권총을 꺼낸다
    if ((b.fake || a.guise) && !a.safe && (a.pose === "kneel" || a.guise) && a.stun <= 0 && (!a.guise || w.cops().some((c) => dist3(c, a) < 7))) { const eyes = w.cops().some((c) => c.cuffer === a.id || w.sees(c, a, 0.75, 12)) || (w.hold.k === "cuff" && w.hold.id === a.id); /* 손이 잡혀 있으면 꺼내지 못한다 */ b.fakeT -= eyes ? 0 : DT; if (b.fakeT <= 0) { b.fake = false; if (a.guise) { a.guise = false; a.name = "용의자"; } a.pose = "stand"; a.guns[0] = { id: "glock17", ammo: "9fmj", load: 9, chamber: true, mags: [] }; b.mode = "fight"; b.react = 0.5; b.nerve = 0.9; b.press = 0; a.threat = w.t; w.say(a, "fake", true); } }
    return;
  }
  if (a.stun > 0) { w.halt(a); a.aiming = false; b.react = Math.max(b.react, 0.5); b.err = 0.14; return; }
  if (a.gas > 0.28 && a.grab < 0 && b.think <= 0.02 && (b.mode !== "flee" || !b.goal)) { const p = airOut(w, a); if (p) { b.mode = "flee"; b.goal = p; b.t = 7; a.nav.fail = false; b.seen = false; } } // 매운 방에서는 버티지 못하고 나온다
  b.t -= DT; b.think -= DT; b.react = Math.max(0, b.react - DT);
  if (b.think <= 0) { b.think = 0.1; look(w, a, b); }
  // 맞고 난 뒤: 버리고 항복하거나, 피하거나, 이를 악물고 싸운다
  if (b.hurtT > 0 && a.grab < 0) {
    b.hurtT = 0; b.wary = 2; b.seen = false; b.goal = null; const armed = up(w, a), p = plight(w, a, false) + a.arms * 0.15 + 0.08; b.grit ??= w.rng.next();
    if (!w.crush && p > b.grit) { w.yieldTo(a); b.fakeT = w.rng.range(4, 8); return; }
    if (!armed || w.rng.chance(0.3 + (100 - a.hp) * 0.004)) { if (a.legs < 0.6) flee(w, a); else hide(w, a); } else { b.mode = "fight"; b.react = w.rng.range(0.25, 0.6); b.err = 0.1; }
  }
  if (a.seat && b.mode !== "calm") rise(a);
  if (w.crush && !up(w, a) && a.reload <= 0 && a.grab < 0) { a.guns = [{ id: "knife", ammo: GUNS.knife.ammo[0], load: 1, chamber: false, mags: [] }, null, null]; a.slot = 0; if (b.mode !== "calm") b.mode = "fight"; } // 진압: 총을 잃어도 항복하지 않고 칼을 뽑는다
  if (!up(w, a) && a.reload <= 0) { if (w.cops().some((c) => dist3(c, a) < 9 && w.sees(c, a, 1.2))) { w.yieldTo(a); return; } if (b.mode === "fight" || b.mode === "look") hide(w, a); }
  if (b.mode === "hostage") { if (a.grab >= 0) return stepHostage(w, a); b.mode = "fight"; }
  // 들켰다 싶으면 곁의 민간인을 붙잡으러 간다
  if (b.think === 0.1 && b.mode !== "calm" && b.mode !== "take" && b.mode !== "flee" && a.reload <= 0 && (b.taker || (b.press > 0.25 && w.rng.chance(0.01)))) { const c = prey(w, a); if (c && !w.cops().some((q) => dist3(q, c) < dist3(a, c))) { b.mode = "take"; b.target = c.id; b.t = 6; b.goal = null; b.post = false; } }
  if (b.job && stepJob(w, a)) return;
  const g = w.gunOf(a), knife = g?.id === "knife"; if (g && g.load <= 0 && a.reload <= 0) w.startReload(a); if ((w.bot?.air || w.seats.length) && gawk(w, a)) return;
  a.crouch = damp(a.crouch, (b.mode === "hide" || (b.mode === "alert" && !b.post && b.nerve < 0.75)) && !b.seen ? 1 : a.reload > 0 && b.mode === "fight" ? 1 : 0, 5, DT);
  switch (b.mode) {
    case "calm": {
      b.t += DT; stepCalm(w, a);
      return;
    }
    case "look": {
      if (b.flank) { a.aiming = true; if (!b.goal || w.go(a, b.goal, 3.1, 0.4) || a.nav.fail || b.t <= 0 || b.seen) { b.flank = false; b.mode = "fight"; b.goal = null; b.react = 0.15; } return; }
      a.aiming = true; if (b.wait > 0) { b.wait -= DT; w.halt(a); const p = b.last ? door(w, a, b.last) : null; if (p) w.aimAt(a, p, 3); return; }
      const next = a.nav.path[a.nav.i]; if (next && next.door >= 0 && dist2(a, next) < 1.2 && b.goal && !b.post && !b.rush) { b.post = true; b.wait = w.rng.range(0.5, 1.3); return; }
      if (b.goal && stays(w, a, b.goal)) b.goal = null; // 금고의 일당은 챙기기 전에는 위로 나서지 않는다
      if (!b.goal || w.go(a, b.goal, b.rush ? 3.2 : 1.9, 0.8) || a.nav.fail || b.t <= 0) { b.mode = "alert"; b.t = w.rng.range(10, 18); b.goal = null; b.post = false; ambush(w, a); }
      return;
    }
    case "alert": {
      if (!b.barred && !b.bar && w.t - b.lastT > 1.2) { b.barred = true; if (b.nerve > 0.3 && w.rng.chance(0.2 + (1 - w.ease) * 0.35)) { const r = w.roomOf(a), D = w.sp.doors.filter((q) => !q.broken && !q.wedged && q.inner && Math.abs(q.open) < 0.1 && Math.abs(q.def.y - a.y) < 1 && dist2(q.def, a) < 6 && w.sp.room(q.def.x + (q.def.axis === "x" ? 0 : -q.inner * 0.6), q.def.y, q.def.z + (q.def.axis === "x" ? q.inner * 0.6 : 0)) === r)[0]; if (D) { b.bar = { door: D.i, t: 0 }; w.say(a, "block"); } } }
      if (b.bar) { const D = w.sp.doors[b.bar.door], n = D.inner * 0.6, p = D.def.axis === "x" ? v3(D.def.x + 0.2, D.def.y, D.def.z + n) : v3(D.def.x - n, D.def.y, D.def.z + 0.2); a.aiming = false; if (b.seen || D.broken || Math.abs(D.open) > 0.1 || a.nav.fail) { b.bar = null; a.nav.fail = false; return; } if (b.bar.t <= 0 && !w.go(a, p, 2.6, 0.35)) return; w.halt(a); a.yaw = turnTo(a.yaw, yawTo(a.x, a.z, D.def.x, D.def.z), DT * 6); a.crouch = damp(a.crouch, 1, 6, DT); if ((b.bar.t += DT) > 2.2) { D.locked = true; setWedge(w, D, a, true); b.bar = null; b.post = false; ambush(w, a); } return; }
      if (b.post && b.goal) { a.aiming = up(w, a); if (!w.go(a, b.goal, 2.5, 0.3) && !a.nav.fail) { if (b.t <= 0) b.post = false; return; } b.post = false; b.goal = null; }
      if (b.think === 0.1 && up(w, a)) { const o = w.actors.find((q) => q !== a && q.brain?.mode === "fight" && q.hp > 0 && w.t - q.brain.lastT < 1.5 && Math.abs(q.y - a.y) < 1 && dist3(q, a) < 13), T = o && w.actors[o.brain!.target]; if (T && T.hp > 0) { flank(w, a, T); if (b.flank) return; } if (aid(w, a)) return; }
      w.halt(a); shutNear(w, a); a.aiming = up(w, a); if (up(w, a)) a.threat = Math.max(a.threat, w.t - 3);
      // 소리가 난 쪽의 문을 겨눈다
      const p = b.last ? door(w, a, b.last) : null; if (p) w.aimAt(a, p, 3.5);
      if (b.t <= 0 && (b.wary ?? 0) > 1) { if (!plan(w, a)) ambush(w, a); return; } // 총소리를 들은 사람은 끝까지 마음을 놓지 않는다
      if (b.t <= 0) { b.mode = "calm"; b.goal = v3(b.home.x, b.home.y, b.home.z); }
      return;
    }
    case "hide": { a.aiming = up(w, a) && !b.den; if (b.den && (b.seen || w.t - a.painT < 1)) b.den = null; if (b.den && dist2(a, b.den.at) < 0.45) { const n = b.den; b.den = null; b.goal = null; b.wait = 0; return crawl(w, a, n); } if (b.goal && !w.go(a, b.goal, 2.4)) { if (a.nav.fail) b.goal = null; return; } b.goal = null; w.halt(a); const p = b.last ? door(w, a, b.last) : null; if (p) w.aimAt(a, p, 3); if (b.t <= 0) b.mode = "alert", (b.t = (b.wary ?? 0) > 1 ? 0 : 12); return; }
    case "flee": { a.aiming = false; if (!b.goal || w.go(a, b.goal, 3.9) || a.nav.fail || b.t <= 0) { b.mode = "alert"; b.t = w.rng.range(9, 16); b.goal = null; b.press *= 0.6; ambush(w, a); } return; }
    case "take": {
      const c = w.actors[b.target]; a.aiming = up(w, a); if (!c || c.side !== "civ" || c.hp <= 0 || c.safe || c.held >= 0 || b.t <= 0 || a.nav.fail) { b.mode = "alert"; b.t = 12; b.taker = false; return; }
      if (b.seen) a.threat = w.t; if (w.go(a, c, 3.4, w.handy(a, c) ? 0.6 : 0.2)) seize(w, a, c); return;
    }
    case "fight": break;
  }
  // ---- 싸움
  const T = w.actors[b.target]; const still = !knife && hush(w, a, T), blunt = still && hush(w, a); a.aiming = !knife;
  if (T && T.hp > 0 && b.seen) {
    a.threat = w.t;
    if (knife || (blunt && dist3(a, T) < 7)) { /* 증기 속에서는 쏘지 못하니 개머리판으로 달려든다 */ if (b.react > 0) { w.halt(a); w.aimAt(a, w.chest(T)); return; } w.go(a, T, 3.8, 0.75); w.aimAt(a, w.chest(T), 8); if (dist2(a, T) < 1.05 && a.cool <= 0 && w.strike(a)) a.cool = 0.95; return; }
    if (b.think === 0.1) flank(w, a, T);
    if (a.reload > 0 && !b.goal && b.moved > 0.2) { b.moved = 0; cover(w, a, T, true); }
    b.spray = 0; const off = w.aimAt(a, v3(T.x, T.y + w.eyeH(T) * 0.8, T.z), 5.5 + (1 - w.ease) * 3); b.err = damp(b.err, 0.033 + w.ease * 0.014 + a.arms * 0.03 + dist3(a, T) * 0.0014 + Math.max(0, dist3(a, T) - 9) * 0.007 + /* 먼 데서는 눈에 띄게 빗나간다 */ a.gas * 0.06 + a.bloom + (w.power ? 0 : 0.02), 0.9, DT);
    // 엄폐물이 있으면 붙어서 내다보며 쏘고, 없으면 멈추지 않고 옆으로 비키며 쏜다
    if (b.nook && (b.nook.foe !== T.id || (b.nook.at !== "go" && w.sp.clear(v3(a.x, a.y + 0.75, a.z), w.eye(T)) && b.nook.at === "hide" && b.nook.t < 0.2))) b.nook = null;
    if (!b.nook && w.t > (b.nookT ?? 0)) { b.nookT = w.t + w.rng.range(1.2, 2.2); b.nook = w.rng.chance(0.72 + (1 - w.ease) * 0.26) ? nook(w, a, T) : null; if (b.nook) b.goal = null; }
    if (b.think === 0.1 && giveGround(w, a)) return;
    let can = true; if (b.nook) can = stepNook(w, a, b.nook); else if (b.goal) { if (w.go(a, b.goal, 2.3, 0.3, false) || a.nav.fail) b.goal = null; } else { w.halt(a); if (b.moved <= 0) { b.moved = w.rng.range(0.7, 1.7) + w.ease * 0.7; cover(w, a, T); } b.moved -= DT; }
    if (b.press > b.nerve + 0.35 && w.rng.chance(DT * 0.7)) { if (w.crush || w.rng.chance(0.5)) { flee(w, a); b.press = w.crush ? 0 : b.press; } else w.yieldTo(a); return; }
    if (b.react <= 0 && off < 0.16 && can) {
      if (b.burst <= 0) { b.burst = g && GUNS[g.id].belt ? w.rng.int(7, 16) : g && GUNS[g.id].auto ? w.rng.int(2, 5) : w.rng.int(1, 3); b.shotAt = w.t + (b.shotAt < 0 ? w.rng.range(0.02, 0.12) : w.rng.range(0.16, 0.42)) * (0.6 + w.ease * 0.7); }
      if (w.t >= b.shotAt && w.pull(a, w.rng.chance(0.12) ? w.eye(T) : (b.foiled ?? 0) > 2 && T.guard > 0.5 && T.crouch < 0.5 ? v3(T.x, T.y + 0.45, T.z) : w.sp.clear(w.eye(a), w.chest(T)) ? w.chest(T) : w.eye(T), b.err * (Math.hypot(a.vx, a.vz) > 1.2 ? 1.5 : 1) * (g && GUNS[g.id].belt ? 1.35 : 1) + (w.t < (b.pin ?? 0) ? 0.035 : 0))) { b.burst--; if (g?.ammo === "buck") b.shotAt = w.t + w.rng.range(0.5, 0.75); a.bloom = Math.min(0.05, a.bloom + (g && GUNS[g.id].auto ? 0.013 : 0.004)); }
    }
    return;
  }
  // 잠깐 숨었거나 상대가 가렸다: 엄폐물에서 마저 싸운다
  if (b.nook && T && T.hp > 0 && w.t - b.lastT < 5) { stepNook(w, a, b.nook); if (b.last) w.aimAt(a, v3(b.last.x, b.last.y + 1.25, b.last.z), 5); if (b.nook.at === "peek" && b.nook.t < 0.05 && w.t - b.lastT > 2.5) b.nook = null; return; }
  b.nook = null;
  // 방금 놓쳤다: 배짱이 있으면 사라진 자리로 몇 발 더 쏜다 (얇은 벽과 문은 뚫린다)
  if (b.last && T && T.hp > 0 && w.t - b.lastT < 2.6 && g && g.load > 0 && b.nerve > 0.35) { if (!b.spray) b.spray = w.rng.chance(GUNS[g.id].auto ? 0.75 : 0.45) ? w.rng.int(2, 5) : -1; if (b.spray > 0) { w.halt(a); const p = v3(b.last.x, b.last.y + 1.1, b.last.z), civ = w.actors.some((o) => o.side === "civ" && o.hp > 0 && dist2(o, p) < 1.6); if (w.aimAt(a, p, 5) < 0.14 && !civ && w.t >= b.shotAt && w.pull(a, p, 0.07)) { b.spray--; if (!b.spray) b.spray = -1; b.shotAt = w.t + w.rng.range(0.16, 0.34); } return; } }
  // 놓쳤다: 마지막으로 본 자리를 겨누다가, 배짱이 있으면 쫓고 없으면 숨는다
  w.halt(a); if (b.last) w.aimAt(a, v3(b.last.x, b.last.y + 1.25, b.last.z), 4);
  if (w.t - b.lastT > 3.2 + w.ease * 1.3) { b.err = 0.08; b.burst = 0; b.mode = "alert"; if (plan(w, a)) return; if (b.nerve < 0.3) hide(w, a); else ambush(w, a); }
}
/** 한 사람이 쏘아 붙잡아 두는 동안, 다른 한 사람은 옆으로 돌아 들어간다. 쉬운 임무에서는 드물다. */
function flank(w: World, a: Actor, T: Actor): void {
  const b = a.brain!; if (b.nerve < 0.4 || a.reload > 0 || a.legs > 0.5 || w.actors.some((o) => o !== a && o.brain?.flank && o.hp > 0) || !w.rng.chance(0.26 * (1 - w.ease * 0.8))) return; const mate = w.actors.find((o) => o !== a && o.brain && w.able(o) && o.brain.mode === "fight" && o.brain.target === T.id && w.t - o.brain.lastT < 2 && Math.abs(o.y - a.y) < 1 && dist3(o, a) < 13); if (!mate) return;
  let best: V3 | null = null, bs = 0; const m = yawTo(T.x, T.z, mate.x, mate.z); for (let i = 0; i < 30; i++) { const n = w.rng.int(0, w.nav.x.length - 1), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(p, T); if (Math.abs(p.y - T.y) > 0.6 || d < 2 || d > 7 || dist2(p, a) > 12 || w.nav.door[n] >= 0) continue; const turn = Math.abs(wrap(yawTo(T.x, T.z, p.x, p.z) - m)); if (turn < 1 || !w.sp.clear(v3(p.x, p.y + 1.55, p.z), w.chest(T))) continue; const s = turn - dist2(p, a) * 0.12; if (s > bs) (bs = s), (best = p); }
  if (!best) return; b.mode = "look"; b.flank = true; b.goal = best; b.t = 7; b.wait = 0; b.post = true; b.seen = false; b.notice = 0; mate.brain!.spray = 4; w.say(mate, "flank", true);
}
/** 경계하는 동안 곁의 열린 문을 닫는다. */
function shutNear(w: World, a: Actor): void { if (a.busy > 0 || w.cops().some((c) => dist2(c, a) < 6)) return; for (const d of w.sp.doors) if (!d.broken && Math.abs(d.to) > 0.5 && dist2(a, d.def) < 1.5 && Math.abs(d.def.y - a.y) < 1) { w.openDoor(d, a, "close"); a.busy = 2; return; } }
/** 소리 난 쪽으로 가는 길의 첫 문. 같은 방이면 그 자리. */
function door(w: World, a: Actor, p: V3): V3 {
  const r = w.roomOf(a); if (r === w.sp.room(p.x, p.y, p.z)) return v3(p.x, p.y + 1.2, p.z);
  let best = v3(p.x, p.y + 1.2, p.z), bd = 1e9;
  for (const d of w.sp.doors) { if (Math.abs(d.def.y - a.y) > 1) continue; const q = v3(d.def.x, d.def.y + 1.2, d.def.z), l = dist3(a, q); if (l < 7 && l + dist3(q, p) * 0.7 < bd && w.sp.clear(w.eye(a), v3(q.x + (a.x - q.x) * 0.12, q.y, q.z + (a.z - q.z) * 0.12))) (bd = l + dist3(q, p) * 0.7), (best = q); }
  return best;
}
function cover(w: World, a: Actor, T: Actor, low = false): void {
  const l = w.nav.inRoom(w.roomOf(a)); if (!l.length) return; let bs = -1e9, best: V3 | null = null;
  for (let i = 0; i < 14; i++) { const n = w.rng.pick(l), p = v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), d = dist2(a, p); if (d > 3.4) continue; const e = v3(p.x, p.y + 1.6, p.z), c = v3(p.x, p.y + 0.7, p.z), t = w.eye(T); const s = (w.sp.clear(e, t) === !low ? 1.2 : 0) + (w.sp.clear(c, t) ? 0 : 1.6) + Math.min(2, dist2(p, T) * 0.2) - d * 0.2; if (s > bs) (bs = s), (best = p); }
  a.brain!.goal = best && dist2(best, a) > 0.5 ? best : null; void yawTo;
}
