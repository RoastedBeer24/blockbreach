// 게임의 규칙. 화면도 시계도 모른다. 같은 입력과 씨앗이면 같은 결과가 나온다 (나중에 여럿이 접속할 때를 위해).
import { builtMap, type Built } from "../maps";
import type { Spot } from "../maps/types";
import { AMMO, GUNS, KIT, VESTS, weightOf, ZONE, type AmmoId, type GunId, type Kit, type VestId, type Zone } from "./arms";
import { stepCiv } from "./civs";
import { clamp, damp, dist2, dist3, fwd, lerp, near, Rng, turnTo, v3, wrap, yawTo, type V3 } from "./math";
import { Nav, type Step } from "./nav";
import { Space, type Door, type Leap } from "./space";
import { makeSquad, stepOfficer, stepSquad, type Order, type Squad } from "./squad";
import { complySuspect, hearSuspect, stepSuspect, type Brain } from "./suspects";
import { LINES, type Line } from "./talk";

export const DT = 1 / 60;
export interface GunState { id: GunId; ammo: AmmoId; load: number; chamber: boolean; mags: number[] }
/** 턱을 넘는 중. t는 0..1, 유리를 먼저 깨면 음수에서 시작한다. */
export interface Climb { x0: number; y0: number; z0: number; to: Leap; t: number; len: number; smash: boolean }
export type Pose = "stand" | "hands" | "kneel" | "cuffed" | "cower" | "down" | "dead";
export interface Actor {
  id: number; side: "cop" | "sus" | "civ"; model: string; name: string; team: 0 | 1 | 2;
  x: number; y: number; z: number; vy: number; px: number; py: number; pz: number; vx: number; vz: number; yaw: number; pitch: number; lean: number; crouch: number;
  hp: number; bleed: number; vest: VestId; plate: number; helmet: number; pose: Pose; stun: number; blind: number; hit: number; hitDir: number;
  guns: (GunState | null)[]; slot: number; swap: number; cool: number; reload: number; dry: boolean; ads: number; kickP: number; kickY: number; bloom: number; lastShot: number; torch: boolean; run: boolean; aiming: boolean;
  threat: number; warned: number; cuffer: number; busy: number; safe: boolean; dist: number; talkT: number; deadT: number; fall: number; hands: number; /** 총 대신 든 것 */ tool: string;
  /** 뛰어올라 땅에서 떨어져 있다 */ air?: boolean; climb: Climb | null; /** 저항하지 못하는데 맞았다 */ wronged?: boolean;
  brain?: Brain; order?: Order; nav: { path: Step[]; i: number; gx: number; gy: number; gz: number; t: number; stuck: number; fail: boolean };
  eye?: { x: number; y: number; z: number };
}
export interface Input { mx: number; mz: number; run: boolean; crouch: boolean; lean: number; yaw: number; pitch: number; fire: boolean; ads: boolean; /** 뛰어넘기 */ jump?: boolean }
export const IDLE: Input = { mx: 0, mz: 0, run: false, crouch: false, lean: 0, yaw: 0, pitch: 0, fire: false, ads: false };
export type Ev =
  | { t: "shot"; id: number; gun: GunId; from: V3; to: V3; ends: { p: V3; n: V3; stuff: string }[] }
  | { t: "body"; id: number; p: V3; d: V3; armor: boolean }
  | { t: "say"; id: number; text: string; loud: boolean }
  | { t: "door"; door: number; how: "open" | "close" | "kick" | "burst" | "locked" | "peek" | "wedge" | "ram"; p: V3 }
  | { t: "bang"; p: V3 } | { t: "bounce"; p: V3; v: number } | { t: "throw"; id: number } | { t: "glass"; i: number; p: V3; d: V3; whole: boolean } | { t: "climb"; id: number; over: boolean; p: V3 } | { t: "land"; id: number; p: V3; v: number } | { t: "drop"; gun: GunId; p: V3; yaw: number } | { t: "step"; id: number; p: V3; run: boolean; stuff: string } | { t: "hurt"; dir: number; dmg: number; armor: boolean }
  | { t: "ui"; k: "empty" | "reload" | "swap" | "note" | "mode" | "cuff" | "clear" | "fail" | "order" | "power" | "bandage" | "rack"; text?: string; id?: number } | { t: "target"; i: number; p: V3; score: number };
export interface Bang { x: number; y: number; z: number; vx: number; vy: number; vz: number; fuse: number; by: number; spin: number }
export interface Stats { shots: number; hits: number; kills: number; bad: number; arrests: number; downs: number; civSafe: number; civHurt: number; civDead: number; mates: number; time: number; bangs: number; friendly: number }

const gun = (id: GunId, ammo: AmmoId, mags = GUNS[id].mags): GunState => ({ id, ammo, load: GUNS[id].mag, chamber: true, mags: GUNS[id].single ? [GUNS[id].mag * mags] : Array(mags).fill(GUNS[id].mag) });
export const MATES = [
  { name: "모건", model: "officer_b", team: 1 as const, gun: "mp5a5" as GunId }, { name: "카터", model: "officer", team: 1 as const, gun: "m4a1" as GunId },
  { name: "베크", model: "officer_c", team: 2 as const, gun: "mp5a5" as GunId }, { name: "레이스", model: "officer", team: 2 as const, gun: "r870" as GunId },
];

export class World {
  readonly map: Built; readonly sp: Space; readonly nav: Nav; readonly rng: Rng;
  t = 0; actors: Actor[] = []; me: Actor; ev: Ev[] = []; bangs: Bang[] = []; power = true; squad: Squad; stats: Stats = { shots: 0, hits: 0, kills: 0, bad: 0, arrests: 0, downs: 0, civSafe: 0, civHurt: 0, civDead: 0, mates: 0, time: 0, bangs: 0, friendly: 0 };
  phase: "play" | "clear" | "fail" = "play"; private warnT = -9; bangsLeft: number; kits = 2; semi = false; mission: boolean; trail: V3[] = []; speedK: number; private prevFire = false; private prevJump = false; failT = 0; failWhy = ""; private shoutT = -9; private pathT = -1; god = false;
  targets: { x: number; z: number; up: number; hit: number }[] = [];
  hold = { k: "", id: -1, t: 0, need: 1 };

  constructor(id: string, readonly kit: Kit = KIT, seed = 1) {
    this.map = builtMap(id); this.sp = new Space(this.map); this.nav = new Nav(this.sp); this.rng = new Rng(seed);
    this.mission = id !== "hq"; this.bangsLeft = kit.bangs; this.speedK = 1.06 - weightOf(kit) * 0.0095;
    const S = this.map.def.spawn;
    this.me = this.add({ side: "cop", model: "officer", name: "나", ...S[0] });
    this.me.guns = [gun(kit.main, kit.ammo), gun("glock17", kit.sideAmmo), gun("taser7", "taser")];
    this.me.torch = this.mission; this.me.vest = kit.vest; this.me.plate = 100; this.me.helmet = kit.helmet ? 100 : 0;
    MATES.slice(0, id === "hq" ? 4 : kit.mates).forEach((m, i) => {
      const s = S[1 + i], a = this.add({ side: "cop", model: m.model, name: m.name, ...s });
      a.team = m.team; a.guns = [gun(m.gun, m.gun === "m4a1" ? "556jhp" : m.gun === "r870" ? "buck" : "9jhp", 8), gun("glock17", "9jhp"), null]; a.vest = "plate"; a.plate = 100; a.helmet = 100;
    });
    this.squad = makeSquad(this);
    if (this.mission) this.populate(); else { this.add({ side: "civ", model: "chief", name: "국장", x: 6.6, y: 0, z: 1.7, yaw: Math.PI * 0.8 }).safe = true; this.add({ side: "civ", model: "clerk", name: "상황 요원", x: 2.1, y: 0, z: 5.5, yaw: 2.4 }).safe = true; for (const a of this.actors) if (a !== this.me) a.order = { k: "idle", yaw: a.yaw }; }
    if (id === "hq") for (const z of [-2, -6, -11]) for (const x of [18.8, 21.1, 23.4]) this.targets.push({ x: x + (z === -6 ? 0.5 : z === -11 ? -0.4 : 0), z, up: 1, hit: 0 });
  }
  private populate(): void {
    const R = this.rng, D = this.map.def, taken = new Map<string, number>(), pick = (l: Spot[], cap: number) => { const s = l.find((q) => (taken.get(q.room) ?? 0) < cap) ?? l[0]; l.splice(l.indexOf(s), 1); taken.set(s.room, (taken.get(s.room) ?? 0) + 1); return s; };
    const spots = R.shuffle([...D.sus]), n = R.int(4, 6), kinds = ["sus_heavy", ...R.shuffle(["sus_hood", "sus_jacket", "sus_red", "sus_hood", "sus_jacket"])];
    for (let i = 0; i < n; i++) {
      const s = pick(spots, 1), k = kinds[i], a = this.add({ side: "sus", model: k, name: "용의자", x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) });
      const g: GunId = k === "sus_heavy" ? "wasr10" : k === "sus_red" ? (R.chance(0.7) ? "m500" : "knife") : k === "sus_jacket" ? (R.chance(0.7) ? "m10" : "glock17") : "glock17";
      a.guns = [gun(g, GUNS[g].ammo[0]), null, null]; a.vest = k === "sus_heavy" ? "plate" : "none"; a.plate = 60; a.torch = false;
      a.brain = { mode: "calm", nerve: k === "sus_heavy" ? R.range(0.55, 0.95) : R.range(0.1, 0.8), t: R.range(1, 6), think: R.next() * 0.1, notice: 0, react: 0, err: 0.09, burst: 0, press: 0, home: v3(s.x, s.y, s.z), last: null, lastT: -99, target: -1, seen: false, fake: R.chance(0.14), fakeT: 0, cops: 0, moved: 0, shotAt: -9, goal: null };
    }
    taken.clear();
    const cs = R.shuffle([...D.civ]), m = R.int(2, 3), who = R.shuffle(["civ_woman", "civ_man", "civ_elder"]);
    for (let i = 0; i < m; i++) { const s = pick(cs, 1), a = this.add({ side: "civ", model: who[i], name: "민간인", x: s.x, y: s.y, z: s.z, yaw: R.range(-3, 3) }); a.pose = R.chance(0.6) ? "cower" : "stand"; a.torch = false; }
  }
  add(o: { side: Actor["side"]; model: string; name: string; x: number; y: number; z: number; yaw: number }): Actor {
    const a: Actor = { id: this.actors.length, team: 0, vy: 0, px: o.x, py: o.y, pz: o.z, vx: 0, vz: 0, pitch: 0, lean: 0, crouch: 0, hp: 100, bleed: 0, vest: "none", plate: 0, helmet: 0, pose: "stand", stun: 0, blind: 0, hit: 0, hitDir: 0, guns: [null, null, null], slot: 0, swap: 0, cool: 0, reload: 0, dry: false, ads: 0, kickP: 0, kickY: 0, bloom: 0, lastShot: -9, torch: o.side === "cop", run: false, aiming: false, threat: -99, warned: -99, cuffer: -1, busy: 0, safe: false, dist: 0, talkT: -9, deadT: 0, fall: 0, hands: 0, tool: "", climb: null, nav: { path: [], i: 0, gx: 0, gy: -99, gz: 0, t: -9, stuck: 0, fail: false }, ...o };
    const g = this.sp.ground(a.x, a.y, a.z, 0.2); if (g > -5) a.y = a.py = g;
    this.actors.push(a);
    return a;
  }
  // ---- 자리
  eyeH(a: Actor): number { return a.pose === "dead" || a.pose === "down" ? 0.25 : a.pose === "kneel" || a.pose === "cuffed" || a.pose === "cower" ? 1.05 : lerp(1.64, 1.06, a.crouch); }
  eye(a: Actor): V3 { const s = a.lean * 0.36; return v3(a.x + Math.cos(a.yaw) * s, a.y + this.eyeH(a) - Math.abs(a.lean) * 0.05, a.z - Math.sin(a.yaw) * s); }
  chest(a: Actor): V3 { return v3(a.x, a.y + this.eyeH(a) * 0.76, a.z); }
  gunOf(a: Actor): GunState | null { return a.guns[a.slot]; }
  able(a: Actor): boolean { return a.pose === "stand" && a.hp > 0 && a.stun <= 0; }
  armed(a: Actor): boolean { return !!this.gunOf(a); }
  roomOf(a: { x: number; y: number; z: number }): number { return this.sp.room(a.x, a.y, a.z); }
  roomName(r: number): string { return r < 0 ? "바깥" : this.map.def.rooms[r].name; }
  inFov(a: Actor, x: number, z: number, half: number): boolean { return Math.abs(wrap(yawTo(a.x, a.z, x, z) - a.yaw)) < half; }
  sees(a: Actor, b: Actor, half = 1.1, far = 22): boolean {
    if (a.blind > 0.4 || dist2(a, b) > far || !this.inFov(a, b.x, b.z, half)) return false;
    const e = this.eye(a);
    return this.sp.clear(e, this.eye(b)) || this.sp.clear(e, this.chest(b));
  }
  cops(): Actor[] { return this.actors.filter((a) => a.side === "cop" && a.hp > 0 && a.pose === "stand"); }

  // ---- 말과 소리
  say(a: Actor, k: Line, force = false): void {
    if (a.hp <= 0 || (!force && this.t - a.talkT < 2.2)) return;
    a.talkT = this.t;
    this.ev.push({ t: "say", id: a.id, text: this.rng.pick(LINES[k]), loud: a.side !== "civ" });
  }
  noise(p: V3, radius: number, by: Actor | null): void {
    for (const a of this.actors) {
      if (a.side !== "sus" || !a.brain || !this.able(a) || a === by || (by && by.side === "sus" && radius < 20)) continue;
      const d = dist3(a, p);
      if (d > radius) continue;
      const open = d < 3 || this.sp.clear(this.eye(a), v3(p.x, p.y + 0.6, p.z));
      if (d < radius * (open ? 1 : 0.55)) hearSuspect(this, a, p, radius, by);
    }
  }
  // ---- 문
  openDoor(d: Door, by: Actor | null, how: "open" | "close" | "peek" | "kick" | "ram", from?: { x: number; z: number }): boolean {
    const p = v3(d.def.x, d.def.y + 1, d.def.z), src = from ?? by ?? { x: p.x, z: p.z + 1 }, side = this.sp.side(d, src.x, src.z);
    if (d.broken && how !== "open" && how !== "close") return true;
    if (how === "close") { if (d.broken) return false; if (this.inFrame(d)) { if (by === this.me) this.ev.push({ t: "ui", k: "note", text: "문틀에 사람이 있어 닫을 수 없다" }); return false; } d.to = 0; d.speed = 2.6; this.ev.push({ t: "door", door: d.i, how: "close", p }); this.noise(p, 3.5, by); return true; }
    if (how === "open" || how === "peek") {
      d.tried = true;
      if (d.locked) { this.ev.push({ t: "door", door: d.i, how: "locked", p }); this.noise(p, 3, by); return false; }
      if (d.wedged) { this.ev.push({ t: "door", door: d.i, how: "locked", p }); return false; }
      const s = Math.abs(d.open) > 0.05 ? Math.sign(d.open) : side;
      d.to = s * (how === "peek" ? 0.2 : 1); d.speed = how === "peek" ? 0.7 : 2.4;
      this.ev.push({ t: "door", door: d.i, how, p }); this.noise(p, how === "peek" ? 1.6 : 4.5, by);
      return true;
    }
    // 차거나 부순다: 발로는 두 번에 한 번쯤, 파성추는 한 번에
    this.ev.push({ t: "door", door: d.i, how, p }); this.noise(p, 15, by);
    d.hp -= how === "ram" ? 100 : d.def.model === "door_steel" ? 26 : d.locked ? 45 : 100;
    if (d.hp > 0) return false;
    this.burst(d, side, p, by);
    return true;
  }
  /** 문짝이 지나갈 자리에 사람이 서 있는가. */
  private inFrame(d: Door): boolean { return this.actors.some((a) => { const ax = d.def.axis === "x", u = Math.abs(ax ? a.x - d.def.x : a.z - d.def.z), v = Math.abs(ax ? a.z - d.def.z : a.x - d.def.x); return Math.abs(a.y - d.def.y) < 1 && u < d.w / 2 + 0.12 && v < 0.27; }); }
  burst(d: Door, side: number, p: V3, by: Actor | null): void {
    d.locked = d.wedged = false; d.to = side; d.speed = 9; d.hp = 0; d.tried = true;
    this.ev.push({ t: "door", door: d.i, how: "burst", p });
    // 문짝 바로 뒤에 있던 사람은 휘청인다
    for (const a of this.actors) if (a !== by && a.hp > 0 && dist2(a, d.def) < 1.15 && Math.abs(a.y - d.def.y) < 1 && this.sp.side(d, a.x, a.z) !== side) this.stun(a, 1.6);
  }
  stun(a: Actor, s: number): void { if (a.hp > 0) a.stun = Math.max(a.stun, s); }

  // ---- 쏘기
  shoot(a: Actor, dir: V3, from?: V3): void {
    const g = this.gunOf(a); if (!g) return;
    const G = GUNS[g.id], A = AMMO[g.ammo], o = from ?? this.eye(a), ends: { p: V3; n: V3; stuff: string }[] = [];
    g.load--; a.cool = 60 / G.rpm; a.lastShot = this.t; if (a.side === "sus") a.threat = this.t;
    if (a === this.me && g.id !== "taser7") this.stats.shots++;
    let first: V3 | null = null, landed = false;
    for (let i = 0; i < A.pellets; i++) {
      let d = dir;
      if (G.spread) { const u = this.rng.next() * 6.283, r = Math.sqrt(this.rng.next()) * G.spread, rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw); d = v3(dir.x + rx * Math.cos(u) * r, dir.y + Math.sin(u) * r, dir.z + rz * Math.cos(u) * r); }
      const l = Math.hypot(d.x, d.y, d.z), h = this.trace(a, o, v3(d.x / l, d.y / l, d.z / l), g.ammo, ends);
      first ??= h.p; landed ||= h.hit;
    }
    if (landed && a === this.me) this.stats.hits++;
    this.ev.push({ t: "shot", id: a.id, gun: g.id, from: o, to: first ?? o, ends });
    this.noise(o, G.loud > 0.3 ? 30 + G.loud * 8 : 5, a);
    // 가까이 스친 총알은 겁을 준다
    if (a.side === "cop") for (const b of this.actors) if (b.brain && this.able(b) && first && dist3(b, first) < 2.2) b.brain.press += 0.05;
  }
  private trace(a: Actor, o: V3, d: V3, ammo: AmmoId, ends: { p: V3; n: V3; stuff: string }[]): { p: V3; hit: boolean } {
    const A = AMMO[ammo]; let pow = A.pen, k = 1, from = o, left = ammo === "taser" ? 7.6 : 60, p = v3(o.x + d.x * left, o.y + d.y * left, o.z + d.z * left), hit = false; const skip = new Set<number>([a.id]);
    for (let n = 0; n < 6; n++) {
      const w = this.sp.ray(from, d, left, true), lim = w ? w.t : left;
      let who: Actor | null = null, zone: Zone = "chest", T = lim, front = true;
      for (const b of this.actors) { if (skip.has(b.id)) continue; const h = this.hitBody(b, from, d, T); if (h) { who = b; T = h.t; zone = h.zone; front = h.front; } }
      for (let i = 0; i < this.targets.length; i++) { const q = this.targets[i]; if (q.up < 0.9 || Math.abs(d.z) < 0.01) continue; const t = (q.z - from.z) / d.z, x = from.x + d.x * t, y = from.y + d.y * t; if (t > 0 && t < T && Math.abs(x - q.x) < 0.26 && y > 0.74 && y < 1.86 && (y < 1.56 || Math.abs(x - q.x) < 0.13)) { const r = Math.hypot(x - q.x, (y - 1.18) * 0.8), s = y > 1.56 ? 10 : r < 0.07 ? 10 : r < 0.15 ? 8 : 6; this.ev.push({ t: "target", i, p: v3(x, y, q.z), score: s }); q.hit = 1.4; q.up = 0; p = v3(x, y, q.z); return { p, hit: true }; } }
      if (who) {
        p = v3(from.x + d.x * T, from.y + d.y * T, from.z + d.z * T);
        this.wound(who, a, ammo, zone, front, k, p, d); hit = true; skip.add(who.id);
        pow -= 14; k *= 0.55; if (pow <= 0 || ammo === "taser") return { p, hit };
        from = p; left -= T; continue;
      }
      if (!w) return { p: v3(from.x + d.x * left, from.y + d.y * left, from.z + d.z * left), hit };
      p = v3(w.x, w.y, w.z); ends.push({ p, n: w.n, stuff: w.stuff });
      if (w.glass !== undefined) { if (ammo === "taser") return { p, hit }; this.hitGlass(w.glass, p, d, ammo === "buck" ? 2 : 1, a); from = v3(p.x + d.x * 0.05, p.y + d.y * 0.05, p.z + d.z * 0.05); left -= w.t + 0.05; continue; }
      if (w.door && ammo === "buck" && w.t < 3 && !w.door.broken) { w.door.hp -= 13; if (w.door.hp <= 0 && Math.abs(w.door.to) < 0.5) this.burst(w.door, this.sp.side(w.door, a.x, a.z), p, a); }
      const thick = Math.max(0.01, Math.min(w.out, 9) - w.t) * 100, cost = thick * { brick: 9, stone: 9, soil: 5, metal: 6, wood: 1, plaster: 0.95, cloth: 0.35, ceramic: 2, glass: 0.3 }[w.stuff];
      if (cost >= pow || ammo === "taser") return { p, hit };
      k *= 1 - (cost / pow) * 0.7; pow -= cost;
      const go = w.out + 0.01; from = v3(from.x + d.x * go, from.y + d.y * go, from.z + d.z * go); left -= go;
      if (left <= 0) return { p, hit };
      ends.push({ p: from, n: d, stuff: w.stuff });
    }
    return { p, hit };
  }
  /** 유리: 총알 한두 발은 구멍과 금만 남기고, 더 맞거나 세게 치면 무너진다. */
  hitGlass(i: number, p: V3, d: V3, hard: number, by: Actor | null): void {
    const g = this.sp.glass[i], ax = g.b.x1 - g.b.x0 > g.b.z1 - g.b.z0; if (g.broken) return;
    for (let k = 0; k < Math.min(hard, 2); k++) if (g.hits.length < 4) g.hits.push({ u: (ax ? p.x - g.b.x0 : p.z - g.b.z0) + (k ? 0.07 : 0), v: p.y - g.b.y0 + (k ? 0.05 : 0) });
    g.broken = hard > 2 || g.hits.length > 3; this.ev.push({ t: "glass", i, p, d, whole: g.broken }); this.noise(p, g.broken ? 12 : 7, by);
  }
  /** 몸에 맞는 자리. 몸은 앞을 보는 상자 몇 개로 본다. */
  private hitBody(b: Actor, o: V3, d: V3, max: number): { t: number; zone: Zone; front: boolean } | null {
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), ox = o.x - b.x, oz = o.z - b.z;
    // 몸의 방향으로 돌린다: x 오른쪽, z 뒤쪽
    const X = ox * c - oz * s, Z = ox * s + oz * c, dx = d.x * c - d.z * s, dz = d.x * s + d.z * c, Y = o.y - b.y;
    let best: { t: number; zone: Zone; front: boolean } | null = null;
    const test = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, zone: Zone) => {
      let t0 = 0, t1 = best ? best.t : max;
      for (const [q, v, lo, hi] of [[X, dx, x0, x1], [Y, d.y, y0, y1], [Z, dz, z0, z1]]) { if (Math.abs(v) < 1e-9) { if (q < lo || q > hi) return; continue; } let a = (lo - q) / v, e = (hi - q) / v; if (a > e) [a, e] = [e, a]; if (a > t0) t0 = a; if (e < t1) t1 = e; if (t0 > t1) return; }
      best = { t: t0, zone, front: Math.abs(dz) > Math.abs(dx) * 0.8 };
    };
    if (b.pose === "dead" || b.pose === "down") { test(-0.28, 0, -0.85, 0.28, 0.3, 0.85, "belly"); return best; }
    const e = this.eyeH(b), L = b.lean * 0.34, k = e / 1.64;
    test(-0.13 + L, e - 0.11, -0.16, 0.13 + L, e + 0.17, 0.15, "head");
    test(-0.21 + L, 1.18 * k, -0.17, 0.21 + L, 1.48 * k, 0.17, "chest"); test(-0.2 + L * 0.6, 0.86 * k, -0.15, 0.2 + L * 0.6, 1.18 * k, 0.15, "belly");
    test(-0.33 + L, 0.86 * k, -0.12, -0.21 + L, 1.46 * k, 0.12, "arm"); test(0.21 + L, 0.86 * k, -0.12, 0.33 + L, 1.46 * k, 0.12, "arm"); test(-0.2, 0, -0.13, 0.2, 0.86 * k, 0.13, "leg");
    return best;
  }
  wound(b: Actor, a: Actor, ammo: AmmoId, zone: Zone, front: boolean, k: number, p: V3, d: V3): void {
    if (b.hp <= 0 && b.pose === "dead") return;
    const A = AMMO[ammo];
    if (ammo === "taser") {
      const ok = zone === "head" || (b.vest === "plate" && zone === "chest" && front ? this.rng.chance(0.25) : b.vest === "plate" ? this.rng.chance(0.7) : this.rng.chance(0.96));
      this.ev.push({ t: "body", id: b.id, p, d, armor: !ok }); if (ok) { this.stun(b, 6.5); if (b.brain) b.brain.press += 0.5; } return;
    }
    let dmg = A.dmg * k * ZONE[zone], armor = false;
    if ((zone === "chest" || zone === "belly") && b.vest !== "none") {
      if (b.vest === "plate" && zone === "chest" && front && b.plate > 0) { armor = true; dmg *= 0.1; b.plate -= A.rifle ? 26 : 9 / Math.sqrt(A.pellets); }
      else if (b.vest === "soft" || b.vest === "plate") { armor = !A.rifle; dmg *= A.soft; }
    }
    if (zone === "head" && b.helmet > 0 && p.y > b.y + this.eyeH(b) + 0.02) { armor = !A.rifle; dmg *= A.rifle ? 0.8 : 0.22; b.helmet -= A.rifle ? 100 : 40; }
    if (b.side === "cop") dmg *= 0.62;
    if (b === this.me && this.god) dmg = 0;
    const was = b.pose, hostile = this.t - b.threat < 3.5 || this.t - b.warned < 6;
    const helpless = b.side === "sus" && (was === "hands" || was === "kneel" || was === "cuffed" || was === "down");
    b.hp -= dmg; b.hit = 1; b.hitDir = Math.atan2(-d.x, -d.z); if (dmg > 14 && b.side === "cop") b.bleed = Math.min(3, b.bleed + 0.8);
    this.ev.push({ t: "body", id: b.id, p, d, armor });
    if (b === this.me) { this.ev.push({ t: "hurt", dir: wrap(Math.atan2(d.x, d.z) - b.yaw), dmg, armor }); b.kickP += 0.03; b.kickY += (this.rng.next() - 0.5) * 0.05; }
    if (b.brain) { b.brain.press += dmg / 90; if (b.pose !== "stand" && was !== "down") { b.brain.fake = false; } hearSuspect(this, b, a, 99, a); }
    if (b.side === "civ" && a.side === "cop") { this.stats.civHurt++; this.ev.push({ t: "ui", k: "note", text: "민간인이 총에 맞았다" }); }
    if (a.side === "cop" && !b.wronged && (helpless || (b.side === "sus" && !hostile && b.hp <= 0))) { b.wronged = true; this.stats.bad++; this.ev.push({ t: "ui", k: "note", text: helpless ? "저항하지 못하는 용의자를 쏘았다" : "경고 없이 쏘았다" }); }
    if (a === this.me && b.side === "cop" && b !== a) { this.stats.friendly++; this.ev.push({ t: "ui", k: "note", text: "동료를 쏘았다" }); }
    if (b.hp <= 0) this.drop(b, zone, d);
  }
  private drop(b: Actor, zone: Zone, d: V3): void {
    const g = this.gunOf(b), first = b.pose !== "down"; if (b.side === "sus" && b.pose === "cuffed") this.stats.arrests--; if (b.side === "sus" && !first) { this.stats.downs--; this.stats.kills++; } b.climb = null;
    b.pose = b === this.me || zone === "head" || b.hp < -35 || !first || this.rng.chance(0.5) ? "dead" : "down";
    b.hp = 0; b.deadT = this.t; b.fall = Math.abs(wrap(Math.atan2(-d.x, -d.z) - b.yaw)) > 1.6 ? 0 : 1; b.aiming = false; b.stun = 0;
    if (g && b !== this.me && first) { this.ev.push({ t: "drop", gun: g.id, p: v3(b.x + Math.cos(b.yaw) * 0.45, b.y, b.z - Math.sin(b.yaw) * 0.45), yaw: b.yaw + 0.7 }); b.guns = [null, null, null]; }
    if (b.side === "sus" && first) { if (b.pose === "dead") this.stats.kills++; else this.stats.downs++; b.safe = true; for (const o of this.actors) if (o.brain && this.able(o) && this.sees(o, b, 3.2)) o.brain.press += 0.18; }
    if (b.side === "civ" && first) { if (!b.safe) { /* 아직 구하지 못했다 */ } this.stats.civDead++; }
    if (b.side === "cop" && b !== this.me) { this.stats.mates++; this.ev.push({ t: "ui", k: "note", text: `${b.name} 쓰러짐` }); }
    if (b === this.me) { this.phase = "fail"; this.failT = this.t; this.failWhy = "내가 쓰러졌다"; this.ev.push({ t: "ui", k: "fail" }); }
  }
  // ---- 섬광탄
  toss(a: Actor, dir: V3, speed = 9): void {
    const e = this.eye(a), s = fwd(a.yaw); this.stats.bangs += a === this.me ? 1 : 0;
    const r = { x: Math.cos(a.yaw) * 0.16, z: -Math.sin(a.yaw) * 0.16 }, st = v3(e.x + r.x + s.x * 0.1, e.y - 0.08, e.z + r.z + s.z * 0.1);
    this.bangs.push({ ...st, vx: dir.x * speed, vy: dir.y * speed + 1.4, vz: dir.z * speed, fuse: 1.55, by: a.id, spin: 0 });
    this.ev.push({ t: "throw", id: a.id });
  }
  private stepBangs(): void {
    for (let i = this.bangs.length - 1; i >= 0; i--) {
      const b = this.bangs[i]; b.fuse -= DT; b.vy -= 12 * DT; b.spin += Math.hypot(b.vx, b.vy, b.vz) * DT * 4;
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
      if (b.fuse > 0) continue;
      this.bangs.splice(i, 1); this.ev.push({ t: "bang", p: v3(b.x, b.y, b.z) }); this.noise(b, 32, null);
      const c = v3(b.x, b.y + 0.12, b.z);
      for (const a of this.actors) {
        if (a.hp <= 0) continue;
        const d = dist3(c, this.eye(a)); if (d > 9 || !(this.sp.clear(c, this.eye(a)) || this.sp.clear(c, this.chest(a)))) continue;
        const face = this.inFov(a, b.x, b.z, 1.2) ? 1 : 0.55, s = clamp((9.5 - d) / 6, 0.25, 1) * face;
        a.blind = Math.max(a.blind, (a.side === "cop" && a !== this.me ? 0.5 : 4.2) * s);
        if (a.side !== "cop") { this.stun(a, 5.6 * s); if (a.brain) a.brain.press += 0.45 * s; }
      }
    }
  }
  // ---- 사람에게 하는 일
  /** 무기를 버리고 손을 든다. */
  yieldTo(a: Actor): void {
    const g = this.gunOf(a);
    if (g) this.ev.push({ t: "drop", gun: g.id, p: v3(a.x - Math.sin(a.yaw) * 0.5, a.y, a.z - Math.cos(a.yaw) * 0.5), yaw: a.yaw + 1 });
    a.guns = [null, null, null]; a.pose = "hands"; a.aiming = false; a.hands = 0; a.nav.path = []; a.vx = a.vz = 0; this.say(a, "yield", true);
  }
  canCuff(b: Actor): boolean { return b.hp > 0 && !b.safe && (b.side === "civ" || (b.side === "sus" && (b.pose === "hands" || b.pose === "kneel" || b.stun > 0.4))); }
  cuff(b: Actor, by: Actor): void {
    if (b.side === "sus") { const g = this.gunOf(b); if (g) this.ev.push({ t: "drop", gun: g.id, p: v3(b.x + 0.4, b.y, b.z), yaw: b.yaw }); b.guns = [null, null, null]; b.pose = "cuffed"; b.stun = 0; b.safe = true; this.stats.arrests++; this.say(by, "cuffed", true); this.ev.push({ t: "ui", k: "cuff", id: b.id }); }
    else { b.pose = "cower"; b.safe = true; this.stats.civSafe++; this.say(by, "secured", true); this.ev.push({ t: "ui", k: "cuff", id: b.id }); }
    b.vx = b.vz = 0; b.aiming = false;
  }
  shout(a: Actor): boolean {
    if (this.t - this.shoutT < 0.9 && a === this.me) return false;
    if (a === this.me) this.shoutT = this.t;
    const l = this.actors.filter((b) => b.side !== "cop" && b.hp > 0 && !b.safe && b.pose !== "cuffed" && dist3(a, b) < 14 && (this.sees(a, b, 1.35, 14) || (dist3(a, b) < 7 && this.roomOf(a) === this.roomOf(b))));
    this.say(a, l.some((b) => b.side === "sus" && b.pose === "stand") || !l.length ? "shout" : "calm", true);
    // 들이닥친 순간의 놀람이 먼저다. 소리를 듣고 경계하는 것은 그다음
    for (const b of l) { b.warned = this.t; if (b.brain) complySuspect(this, b, a); else if (b.pose === "stand") { b.pose = "cower"; this.say(b, "civ"); } }
    this.noise(this.eye(a), 13, a);
    return true;
  }
  /** 지금 바라보며 할 수 있는 일. */
  focus(): { k: "door" | "cuff" | "use" | "none"; id: number; label: string } {
    const m = this.me, e = this.eye(m), d = fwd(m.yaw, m.pitch); let best = { k: "none" as "door" | "cuff" | "use" | "none", id: -1, label: "" }, bs = 1e9;
    for (const b of this.actors) if (b !== m && this.canCuff(b)) { const c = this.chest(b), L = dist3(e, c); if (L > 2.1) continue; const q = ((c.x - e.x) * d.x + (c.y - e.y) * d.y + (c.z - e.z) * d.z) / L; if (q > 0.72 && L - q < bs) (bs = L - q), (best = { k: "cuff", id: b.id, label: b.side === "sus" ? "수갑 채우기" : "안심시키기" }); }
    if (best.k !== "none") return best;
    for (const q of this.sp.doors) { const w = v3(q.def.x, q.def.y + 1.1, q.def.z), L = dist3(e, w); if (L > 2.3 || q.broken) continue; const l = Math.hypot(w.x - e.x, w.z - e.z) || 1, dot = ((w.x - e.x) * d.x + (w.z - e.z) * d.z) / (l * Math.max(0.2, Math.hypot(d.x, d.z))); if (dot > 0.62 && L < bs) (bs = L), (best = { k: "door", id: q.i, label: Math.abs(q.to) > 0.5 ? "문 닫기" : q.locked && q.tried ? "잠겨 있다" : "문 열기" }); }
    this.map.def.uses.forEach((u, i) => { const w = v3(u.x, u.y, u.z), L = dist3(e, w); if (L > u.r + 1.3) return; const dot = ((w.x - e.x) * d.x + (w.y - e.y) * d.y + (w.z - e.z) * d.z) / L; if (dot > (u.r > 1 ? 0.55 : 0.8) && L < bs + 0.2) (bs = L), (best = { k: "use", id: i, label: u.k === "power" ? (this.power ? "전기 내리기" : "전기 올리기") : u.label }); });
    return best;
  }
  setPower(on: boolean): void { this.power = on; this.ev.push({ t: "ui", k: "power" }); for (const a of this.actors) if (a.brain && this.able(a) && !on) hearSuspect(this, a, v3(5.9, 1, 8.9), 50, null); }

  // ---- 재장전과 바꿔 들기
  startReload(a: Actor): boolean {
    const g = this.gunOf(a); if (!g || a.reload > 0 || a.swap > 0) return false;
    const G = GUNS[g.id]; if (g.load >= G.mag || !g.mags.some((m) => m > 0)) return false;
    a.dry = g.load <= 0; a.reload = (a.dry ? G.dry ?? G.reload : G.reload) * (a.side === "cop" ? 1 : 1.2); if (a === this.me) this.ev.push({ t: "ui", k: "reload" }); else if (a.side === "cop") this.say(a, "reload");
    return true;
  }
  private stepGun(a: Actor): void {
    a.cool = Math.max(0, a.cool - DT); a.swap = Math.max(0, a.swap - DT);
    const g = this.gunOf(a);
    if (a.reload > 0 && g) {
      a.reload -= DT;
      if (a.reload <= 0) {
        a.reload = 0; const G = GUNS[g.id];
        if (G.single) { g.load++; g.mags[0]--; if (g.load < G.mag && g.mags[0] > 0) { a.reload = G.reload; if (a === this.me) this.ev.push({ t: "ui", k: "reload" }); } }
        else { const old = g.load; g.mags.sort((x, y) => y - x); g.load = g.mags.shift()!; if (old > 0) g.mags.push(old); if (a.side !== "cop") { /* 적의 탄창은 버린다 */ } }
      }
    }
    const back = a === this.me ? 7 : 5;
    a.kickP = damp(a.kickP, 0, back, DT); a.kickY = damp(a.kickY, 0, back, DT); a.bloom = damp(a.bloom, 0, 6, DT);
  }

  // ---- 한 틱
  step(i: Input): void {
    this.t += DT; for (const a of this.actors) { a.px = a.x; a.py = a.y; a.pz = a.z; }
    if (this.phase === "play") this.stats.time = this.t;
    for (const d of this.sp.doors) if (!d.to && Math.abs(d.open) > 0.05 && Math.abs(d.open) < 0.8 && this.inFrame(d)) { d.to = Math.sign(d.open); d.speed = 2.4; } // 문짝이 몸에 걸리면 도로 열린다
    this.sp.step(DT); this.stepMe(i); if (this.mission) stepSquad(this);
    for (const a of this.actors) {
      this.stepGun(a);
      a.hit = Math.max(0, a.hit - DT * 4); a.stun = Math.max(0, a.stun - DT); a.blind = Math.max(0, a.blind - DT); a.busy = Math.max(0, a.busy - DT);
      if (a.pose === "hands") { a.hands += DT; if (a.hands > 2.2) a.pose = "kneel"; }
      if (a.bleed > 0 && a.hp > 0) { a.hp -= a.bleed * 0.55 * DT; if (a.hp <= 0) this.drop(a, "belly", v3(0, 0, 1)); if (a !== this.me) a.bleed = Math.max(0, a.bleed - DT * 0.12); }
      if (a === this.me) continue;
      if (a.hp <= 0) { a.vx = a.vz = 0; continue; }
      if (a.climb) { this.stepClimb(a); continue; }
      if (a.side === "cop") stepOfficer(this, a); else if (a.side === "sus") stepSuspect(this, a); else stepCiv(this, a);
      this.move(a);
    }
    this.stepBangs(); this.crowd();
    for (const q of this.targets) { q.hit = Math.max(0, q.hit - DT); if (!q.hit) q.up = near(q.up, 1, DT * 2.4); }
    if (this.mission && this.phase === "play" && !this.actors.some((a) => (a.side === "sus" && !a.safe) || (a.side === "civ" && a.hp > 0 && !a.safe))) {
      if (this.actors.some((a) => a.side === "civ") && !this.actors.some((a) => a.side === "civ" && a.hp > 0)) { this.phase = "fail"; this.failT = this.t; this.failWhy = "구할 사람이 모두 숨졌다"; this.ev.push({ t: "ui", k: "note", text: this.failWhy }, { t: "ui", k: "fail" }); return; }
      this.phase = "clear"; this.ev.push({ t: "ui", k: "clear" }); const c = this.actors.find((a) => a.side === "cop" && a !== this.me && a.hp > 0); if (c) this.say(c, "clearAll", true); }
  }
  private stepMe(i: Input): void {
    const a = this.me, g = this.gunOf(a), G = g ? GUNS[g.id] : GUNS.glock17;
    if (a.hp <= 0) { a.vx = a.vz = 0; return; }
    const hop = !!i.jump && !this.prevJump; this.prevJump = !!i.jump;
    if (a.climb) { a.yaw = i.yaw; a.pitch = i.pitch; a.run = false; a.ads = near(a.ads, 0, DT * 8); a.lean = near(a.lean, 0, DT * 5); this.prevFire = i.fire; this.stepClimb(a); return; }
    if (hop && !a.air && !this.hold.k) { const l = this.sp.leap(a, i.yaw); if (l === "high") this.ev.push({ t: "ui", k: "note", text: "너무 높다" }); else if (l) { this.climb(a, l); return; } else if (a.stun <= 0) { a.vy = 3.1; a.air = true; } }
    a.yaw = i.yaw; a.pitch = i.pitch; a.run = i.run && i.mz < -0.3 && !i.crouch && a.ads < 0.5 && !this.hold.k; a.crouch = near(a.crouch, i.crouch ? 1 : 0, DT * 4.2); a.lean = near(a.lean, a.run ? 0 : i.lean, DT * 5.5);
    // 벽에 대고는 기울이지 못한다
    if (a.lean) { const e = v3(a.x, a.y + this.eyeH(a), a.z), s = Math.sign(a.lean), h = this.sp.ray(e, v3(Math.cos(a.yaw) * s, 0, -Math.sin(a.yaw) * s), 0.6); if (h) a.lean = s * Math.min(Math.abs(a.lean), Math.max(0, (h.t - 0.2) / 0.36)); }
    const safe = this.safe, wantAds = i.ads && !safe && !a.run && a.swap <= 0 && (a.reload <= 0 || !!G.single); a.ads = near(a.ads, wantAds ? 1 : 0, DT / G.adsTime); a.aiming = a.ads > 0.5;
    const hurt = a.hp < 35 ? 0.86 : 1, sp = (a.run ? 4.5 : lerp(2.55, 1.35, Math.max(a.crouch, a.ads * 0.72))) * this.speedK * hurt * (a.stun > 0 ? 0.5 : 1) * (this.hold.k ? 0 : 1);
    const l = Math.hypot(i.mx, i.mz) || 1, c = Math.cos(a.yaw), s = Math.sin(a.yaw), mx = (i.mx / l) * Math.min(1, l), mz = (i.mz / l) * Math.min(1, l);
    a.vx = damp(a.vx, (mx * c + mz * s) * sp, 13, DT); a.vz = damp(a.vz, (-mx * s + mz * c) * sp, 13, DT);
    this.move(a);
    const last = this.trail[this.trail.length - 1]; if (!last || dist3(last, a) > 0.35) { this.trail.push(v3(a.x, a.y, a.z)); if (this.trail.length > 60) this.trail.shift(); }
    // 쏘기
    const edge = i.fire && !this.prevFire; this.prevFire = i.fire;
    if (safe && edge) this.refuse();
    if (g && i.fire && !safe && !a.run && a.swap <= 0 && a.cool <= 0 && !this.hold.k && (edge || (G.auto && !this.semi))) {
      if (a.reload > 0 && G.single && g.load > 0) a.reload = 0;
      if (a.reload <= 0) {
        if (g.load <= 0) { if (edge) { this.ev.push({ t: "ui", k: "empty" }); if (!this.startReload(a)) this.ev.push({ t: "ui", k: "note", text: "탄약이 없다" }); } }
        else {
          const mv = Math.hypot(a.vx, a.vz) / 2.5, err = lerp(G.hip, G.ads, a.ads) * (1 + mv * 0.8) * (1 - a.crouch * 0.22) + a.bloom, u = this.rng.next() * 6.283, r = Math.sqrt(this.rng.next()) * err;
          this.shoot(a, fwd(a.yaw + a.kickY + Math.cos(u) * r, a.pitch + a.kickP + Math.sin(u) * r));
          const k = G.kick * (1 - a.crouch * 0.18) * (1 - a.ads * 0.12); a.kickP += k; a.kickY += (this.rng.next() - 0.46) * k * 0.6; a.bloom = Math.min(0.03, a.bloom + G.kick * 0.22);
          if (G.pump) this.ev.push({ t: "ui", k: "rack" });
        }
      }
    }
  }
  /** 총을 내려야 하는 곳인가. 본부에서는 사격장의 사로에서 표적 쪽을 볼 때만 쏠 수 있다. */
  get safe(): boolean {
    if (this.mission) return false; const a = this.me, r = this.roomOf(a);
    return !(r >= 0 && this.map.def.rooms[r].id === "range" && a.z > 5.2 && a.z < 9 && Math.abs(wrap(a.yaw)) < 1.05);
  }
  private refuse(): void { if (this.t - this.warnT < 2.5) return; this.warnT = this.t; this.ev.push({ t: "ui", k: "note", text: "본부 안에서는 사격장 사로에서만 쏠 수 있다" }); }
  /** 누르고 있어야 하는 일 (수갑, 붕대). 다 되면 참. */
  holding(k: string, id: number, need: number): boolean {
    if (this.hold.k !== k || this.hold.id !== id) this.hold = { k, id, t: 0, need };
    this.hold.t += DT;
    if (this.hold.t < need) return false;
    this.hold = { k: "", id: -1, t: 0, need: 1 };
    return true;
  }
  letGo(): void { if (this.hold.k) this.hold = { k: "", id: -1, t: 0, need: 1 }; }
  bandage(): void { this.kits--; this.me.bleed = 0; this.me.hp = Math.min(100, this.me.hp + 30); this.ev.push({ t: "ui", k: "bandage" }); }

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
    if (k >= 1) { a.climb = null; a.x = q.x1; a.z = q.z1; a.y = q.y1; const l = Math.hypot(q.x1 - q.x, q.z1 - q.z) || 1; a.vx = ((q.x1 - q.x) / l) * 1.6; a.vz = ((q.z1 - q.z) / l) * 1.6; this.ev.push({ t: "land", id: a.id, p: v3(a.x, a.y, a.z), v: q.top - q.y1 }); this.noise(a, 4.5, a); if (a === this.me) this.trail.push(v3(a.x, a.y, a.z)); }
  }
  /** 깨진 창 밑의 유리 조각을 밟는가. */
  private onShards(a: Actor): boolean { return this.sp.glass.some(({ b, broken }) => broken && Math.abs(a.x - (b.x0 + b.x1) / 2) < (b.x1 - b.x0) / 2 + 0.75 && Math.abs(a.z - (b.z0 + b.z1) / 2) < (b.z1 - b.z0) / 2 + 0.75 && a.y < b.y0 && a.y > b.y0 - 2); }

  move(a: Actor): void {
    const x = a.x, z = a.z, vy = a.vy, air = a.air;
    this.sp.walk(a, a.vx * DT, a.vz * DT, a === this.me ? 0.22 : 0.17, lerp(1.72, 1.2, a.crouch), DT);
    if (air && !a.air) { this.ev.push({ t: "land", id: a.id, p: v3(a.x, a.y, a.z), v: -vy * 0.2 }); this.noise(a, 4, a); if (vy < -7 && a.hp > 0) { a.hp = Math.max(1, a.hp - (-vy - 6) * 5); a.kickP -= 0.12; } }
    if (a.air) return;
    const d = Math.hypot(a.x - x, a.z - z), k = a.run ? 1.05 : 0.72, was = Math.floor(a.dist / k);
    a.dist += d;
    if (d > 0.004 && Math.floor(a.dist / k) !== was) {
      const q = a.run || Math.hypot(a.vx, a.vz) > 3; let stuff = "wood"; const r = this.roomOf(a);
      stuff = r < 0 ? "soil" : this.map.def.rooms[r].floor.startsWith("carpet") ? "cloth" : /tile|concrete|vinyl/.test(this.map.def.rooms[r].floor) ? "stone" : "wood";
      const crunch = this.onShards(a); if (crunch) stuff = "glass"; this.ev.push({ t: "step", id: a.id, p: v3(a.x, a.y, a.z), run: q, stuff });
      if (a.side === "cop") this.noise(a, (q ? 6.5 : a.crouch > 0.5 ? 1.2 : 2.6) * (stuff === "cloth" ? 0.6 : crunch ? 2.2 : 1), a);
    }
  }
  /** 서로 파고들지 않게 민다. 팀원은 나에게 길을 비켜 준다. */
  private crowd(): void {
    const l = this.actors.filter((a) => a.hp > 0 && !a.climb);
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j], x = b.x - a.x, z = b.z - a.z, d = Math.hypot(x, z), R = a.pose !== "stand" || b.pose !== "stand" ? 0.3 : 0.46;
      if (d >= R || Math.abs(a.y - b.y) > 1.2) continue;
      const fixed = (q: Actor) => q.pose !== "stand", wa = a === this.me ? 0.12 : fixed(a) ? 0 : 1, wb = b === this.me ? 0.12 : fixed(b) ? 0 : 1, w = wa + wb; if (!w) continue;
      const nx = d > 0.01 ? x / d : 1, nz = d > 0.01 ? z / d : 0, p = Math.min(0.05, (R - d) * 0.5);
      if (wa) this.sp.walk(a, (-nx * p * wa) / w, (-nz * p * wa) / w, 0.17, 1.6, 0); if (wb) this.sp.walk(b, (nx * p * wb) / w, (nz * p * wb) / w, 0.17, 1.6, 0);
    }
  }
  // ---- AI의 걸음과 겨누기
  /** 그 자리로 걸어간다. 닿으면 참. */
  go(a: Actor, to: V3, speed: number, reach = 0.25, face = true): boolean {
    const n = a.nav, far = dist2(a, to), dy = Math.abs(a.y - to.y);
    if (far < reach && dy < 0.6) { a.vx = damp(a.vx, 0, 14, DT); a.vz = damp(a.vz, 0, 14, DT); n.stuck = 0; return true; }
    if (Math.hypot(n.gx - to.x, n.gy - to.y, n.gz - to.z) > 0.45 || (this.t - n.t > 2.5 && !n.path.length) || n.stuck > 0.9) {
      // 한 틱에 길은 하나만 찾는다. 여럿이 한꺼번에 찾으면 화면이 멈칫한다
      if (this.t - n.t > (n.stuck > 0.9 ? 0.5 : 0.25) && this.pathT !== this.t) {
        this.pathT = this.t;
        const cop = a.side === "cop";
        const p = this.nav.path(a, to, (d) => { const q = this.sp.doors[d]; return Math.abs(q.to) > 0.5 || q.broken ? 0 : q.locked || q.wedged ? -1 : cop ? 5 : 1.5; }, undefined, cop);
        n.path = p ?? []; n.fail = !p; n.i = 0; n.gx = to.x; n.gy = to.y; n.gz = to.z; n.t = this.t; n.stuck = 0;
      }
    }
    const s = n.path[n.i];
    if (!s) { a.vx = damp(a.vx, 0, 10, DT); a.vz = damp(a.vz, 0, 10, DT); return false; }
    // 창을 넘어야 하는 자리: 앞사람이 비킬 때까지 기다렸다가 넘는다
    if (s.hop !== undefined && s.hop >= 0) { const h = this.nav.hops[s.hop].leap; if (this.actors.some((b) => b !== a && b.hp > 0 && (b.climb?.to.pane === h.pane && b.climb || dist2(b, { x: h.x1, z: h.z1 }) < 0.4 && Math.abs(b.y - h.y1) < 1))) { a.vx *= 0.8; a.vz *= 0.8; n.stuck = 0; return false; } this.climb(a, { ...h, pane: -1 }); n.i++; return false; }
    // 닫힌 문은 열고 지난다
    for (let q = n.i; q < Math.min(n.path.length, n.i + 3); q++) { const w = n.path[q]; if (w.door >= 0 && dist2(a, w) < 1.0) { const D = this.sp.doors[w.door]; if (Math.abs(D.to) < 0.5 && !D.broken) { if (a.busy <= 0) { this.openDoor(D, a, "open"); a.busy = 0.5; if (D.locked || D.wedged) { n.path = []; n.t = this.t; } } a.vx *= 0.8; a.vz *= 0.8; return false; } } }
    const dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz);
    if (d < (n.i === n.path.length - 1 ? 0.12 : 0.2)) { n.i++; if (n.i >= n.path.length) { n.path = []; n.t = this.t - 1; } return far < reach + 0.15; }
    const v = Math.min(speed, 0.6 + far * 4), moved = Math.hypot(a.x - a.px, a.z - a.pz);
    a.vx = damp(a.vx, (dx / d) * v, 12, DT); a.vz = damp(a.vz, (dz / d) * v, 12, DT); a.run = speed > 3.2;
    n.stuck = moved < 0.004 ? n.stuck + DT : Math.max(0, n.stuck - DT * 2);
    if (face) { a.yaw = turnTo(a.yaw, yawTo(0, 0, dx, dz), DT * 7); a.pitch = damp(a.pitch, 0, 6, DT); }
    return false;
  }
  halt(a: Actor): void { a.vx = damp(a.vx, 0, 14, DT); a.vz = damp(a.vz, 0, 14, DT); a.run = false; }
  aimAt(a: Actor, p: V3, rate = 7): number {
    const e = this.eye(a), y = yawTo(e.x, e.z, p.x, p.z), q = Math.atan2(p.y - e.y, dist2(e, p)); a.yaw = turnTo(a.yaw, y, rate * DT); a.pitch = near(a.pitch, clamp(q, -1.2, 1.2), rate * DT);
    return Math.abs(wrap(y - a.yaw)) + Math.abs(q - a.pitch);
  }
  pull(a: Actor, at: V3, err: number): boolean {
    const g = this.gunOf(a); if (!g || a.cool > 0 || a.reload > 0 || a.swap > 0) return false;
    if (g.load <= 0) { this.startReload(a); return false; }
    const e = this.eye(a), d = dist3(e, at), j = () => this.rng.bell() * err;
    this.shoot(a, v3((at.x - e.x) / d + j(), (at.y - e.y) / d + j() * 0.8, (at.z - e.z) / d + j())); a.kickP += 0.02;
    return true;
  }
}
