// 본부 상황실의 무전. 현장에서 벌어진 일을 한 번씩 확인해 주고, 말이 끊기면 안부를 묻는다. 본부에서는 상황실의 무전기와 국장, 요원이 말한다.
import { dist3, v3, type Rng, type V3 } from "./math";
import { lasts, RADIO, type Call } from "./talk";
import type { World } from "./world";

/** 진압 모드의 첫 무전 */
export const CRUSH: Record<string, Call> = { house: "crushHouse", motel: "crushMotel", cold: "crushCold", bank: "crushBank", dye: "crushDye" };
export class Dispatch {
  private done = new Set<Call>(); private wait: { k: Call; at: number; by: number }[] = []; private lastT = 0; private moved = { x: 0, z: 0, t: 0 }; private arrests = 0; private calls = 0; private power = true; private turn = 0; private next = 6; private near: Record<string, number> = {};
  constructor(private rng: Rng) {}
  /** 한 번만 하는 말을 줄에 세운다. 팀의 무전이 비어야 나가고, 늦으면 버린다. */
  private ask(w: World, k: Call, after = 1.2, hold = 9): void { if (this.done.has(k)) return; this.done.add(k); this.wait.push({ k, at: w.t + after, by: w.t + after + hold }); }
  private emit(w: World, k: Call, p?: V3): number { const l = RADIO[k] as readonly string[], i = Math.floor(this.rng.next() * l.length); w.ev.push({ t: "radio", k, i, ...(p ? { p } : {}) }); return lasts(l[i], `${k}.${i}`, true) + 0.2; }
  /** 오는 차 안에서 이미 들은 말은 다시 하지 않는다. */
  heard(k: Call): void { this.done.add(k); }
  /** 벌어질 일을 알린다 (bank.ts). */
  call(w: World, k: Call): void { this.ask(w, k, 0, 20); }
  step(w: World): void { w.mission ? this.field(w) : this.station(w); }
  private field(w: World): void {
    const S = w.stats, cops = w.actors.filter((a) => a.side === "cop"), D = w.deal; if (w.t > 1.4 && !(["startHouse", "startMotel", "startRoof", "startCold", "crushHouse", "crushMotel", "crushCold", "startBank", "crushBank", "startDye", "crushDye"] as Call[]).some((k) => this.done.has(k))) this.ask(w, w.crush ? CRUSH[w.map.def.id] : w.map.def.id === "house" ? "startHouse" : w.map.def.id === "cold" ? "startCold" : w.map.def.id === "bank" ? "startBank" : w.map.def.id === "dye" ? "startDye" : w.from === "roof" ? "startRoof" : "startMotel", 0.4, 30);
    for (const e of w.ev) if (e.t === "shot" && !e.quiet && e.gun !== "taser7" && e.gun !== "bola") this.ask(w, "shots", 3.5, 14); else if (e.t === "blast") this.ask(w, "blast", 2.5); else if (e.t === "alarm") this.ask(w, "alarm", 1.5); else if (e.t === "ui" && e.k === "clue") this.ask(w, "clue", 2);
    if (S.arrests > this.arrests) { if (this.arrests === 0 || S.arrests === 4) { this.done.delete("arrest"); this.ask(w, "arrest", 2.4, 10); } this.arrests = S.arrests; } if (S.civSafe) this.ask(w, "civ", 3.2, 14);
    const held = w.actors.some((a) => a.grab >= 0 && a.hp > 0); if (held) this.ask(w, "hostage", 3.5, 10); else if (this.done.has("hostage") && S.freed) this.ask(w, "freed", 2.4); if (cops.some((a) => a !== w.me && a.hp <= 0)) this.ask(w, "officer", 3, 12); if (S.civHurt || S.civDead) this.ask(w, "civHurt", 3, 12); if (S.friendly) this.ask(w, "friendly", 3.4, 12);
    if (w.power !== this.power) { this.power = w.power; this.ask(w, w.power ? "powerOn" : "powerOff", 2.6); }
    if (D) { if (D.known && D.stays.length) this.ask(w, "book", 1.8); const got = D.proofs.filter((p) => p.state === "got").length; if (got === D.proofs.length) this.ask(w, "proofs", 2.4); else if (got) this.ask(w, "proof", 2.2); if (w.actors.some((a) => a.hp > 0 && a.brain?.job?.k === "burn" && a.brain.job.stage > 0 && cops.some((c) => dist3(c, a) < 14))) this.ask(w, "burning", 1); }
    if (w.phase !== "play") { this.wait = this.wait.filter((q) => q.k === "clear" || q.k === "fail"); this.ask(w, w.phase === "clear" ? "clear" : "fail", w.phase === "clear" ? 2.6 : 1.2, 12); }
    else { const m = w.me; if (Math.hypot(m.x - this.moved.x, m.z - this.moved.z) > 1.5 || w.actors.some((a) => w.t - a.lastShot < 1)) this.moved = { x: m.x, z: m.z, t: w.t }; if (w.t - this.moved.t > 75 * (1 + this.calls) && w.t - this.lastT > 75 * (1 + this.calls) && !held) { this.calls++; this.done.delete("check"); this.ask(w, "check", 0); this.moved.t = w.t; } if (w.t > 480) this.ask(w, "long", 0, 30); }
    if (!this.wait.length || w.t < w.radio.till + 0.35) return; this.wait = this.wait.filter((q) => q.by > w.t); const q = this.wait.filter((o) => o.at <= w.t).sort((a, b) => a.at - b.at)[0]; if (!q) return; this.wait.splice(this.wait.indexOf(q), 1);
    const len = this.emit(w, q.k); this.lastT = w.t; w.radio = { k: "", rank: 2, at: w.t, till: w.t + len }; if (w.phase === "play" && q.k !== "friendly" && !w.stats.revolt.length && this.rng.chance(0.55)) { const l = cops.filter((a) => !a.man && a.hp > 0); if (l.length) w.reply(this.rng.pick(l), "ack", len + 2.5); }
  }
  private station(w: World): void {
    const m = w.me, who = (model: string) => w.actors.find((a) => a.model === model), box = v3(2.6, 1.3, 5.2), free = w.t > w.radio.till + 0.8; if (!free) return; const go = (k: Call, p: V3) => { w.radio = { k: "", rank: 1, at: w.t, till: w.t + this.emit(w, k, p) }; };
    for (const k of ["chief", "clerk"] as const) { const a = who(k); if (a && dist3(a, m) < 2.5) { if (w.t - (this.near[k] ?? -99) > 30) { this.near[k] = w.t; a.talkT = w.t; return go(k, w.eye(a)); } } }
    if (w.t > this.next) { this.next = w.t + this.rng.range(13, 24); this.turn = (this.turn % 8) + 1; if (this.turn === 1 && w.t < 20) this.turn = 1 + Math.floor(this.rng.next() * 8); go(`st${this.turn}` as Call, box); }
  }
}
