// 현장으로 가는 길: 차 안에서 마주 앉아 상황실의 말을 듣는다. 언제든 건너뛸 수 있다.
import { bystander } from "../render/outside";
import { RIDE_AT } from "../render/stage";
import type { Actor, World } from "../sim/world";
import { lasts, LINES, RADIO, type Call } from "../sim/talk";
import { CRUSH } from "../sim/dispatch";
import type { Sound } from "./sound";
import type { Hud } from "./hud";

const SEATS: [number, number][] = [[1, 0.75], [-1, -0.95], [-1, 0.0], [-1, 0.95], [1, -0.55]];
/** 상황실이 알려 줄 만한 참말 하나. */
export function intel(w: World): Call { const l = w.actors.filter((a) => a.side === "sus" && a.hp > 0), up = l.filter((a) => a.y > 2).length, c: Call[] = []; if (l.some((a) => a.guns.some((g) => g && (g.id === "wasr10" || g.id === "m4a1" || g.id === "pkm")))) c.push("rideLong"); if (!up && l.every((a) => a.y > -1)) c.push("rideDown"); else if (up * 2 >= l.length) c.push("rideUp"); return c.length ? c[(w.seed >>> 3) % c.length] : "rideNear"; }
export const START: Record<string, Call> = { house: "startHouse", motel: "startMotel", cold: "startCold", bank: "startBank", dye: "startDye" };
export class Ride {
  t = 0; yaw: number; pitch = -0.08; readonly crew: Actor[]; private cues: { at: number; f: () => void }[] = []; readonly len: number; private out = 0; done = false;
  constructor(w: World, private snd: Sound, hud: Hud, rain: boolean) {
    const mates = [w.me, ...w.actors.filter((a) => a.side === "cop" && a !== w.me)].slice(0, 5);
    this.crew = mates.map((m, i) => { const [s, z] = SEATS[i], x = RIDE_AT[0] + s * 0.7, a = bystander(w, m.id, m.model, x, RIDE_AT[1], RIDE_AT[2] + z, (s * Math.PI) / 2); return Object.assign(a, { name: m.name, vest: m.vest, helm: m.helm, helmet: m.helmet, visor: m.visor, guns: m.guns, slot: 0, side: "cop", seat: { x, y: 0.47, z: RIDE_AT[2] + z, yaw: (s * Math.PI) / 2, go: 1, k: 1, up: false, x0: x, y0: RIDE_AT[1], z0: RIDE_AT[2] + z, fx: x, fz: RIDE_AT[2] + z, len: 1 } }); });
    this.yaw = Math.PI / 2; let t = 0.5; const mate = mates.slice(1).filter((m) => !m.man), by = mate.length ? mate[w.seed % mate.length] : null, V: Record<string, [string, number]> = { 모건: ["morgan", 0], 카터: ["carter", 1], 베크: ["beck", 2], 레이스: ["reyes", 3] };
    const gear = (m: Actor, at: number) => { const v = V[m.name]; if (!v) return 0; this.cues.push({ at, f: () => { snd.small("gearup", { gain: 0.7 }); } }, { at: at + 0.35, f: () => { const c = this.crew.find((a) => a.name === m.name); if (c) c.talkT = w.t; snd.talk(v[0] as never, `gear.${v[1]}`, false, { gain: 0.75 }); hud.say(m.name, "#9fc4e8", LINES.gear[v[1]]); } }); return 0.35 + lasts(LINES.gear[v[1]], `gear.${v[1]}`); };
    const call = (k: Call, at: number) => { this.cues.push({ at, f: () => { snd.talk("hq", `${k}.0`, true, { gain: 0.8 }); hud.say("상황실", "#8fb8d8", RADIO[k][0]); } }); return lasts(RADIO[k][0], `${k}.0`, true) + 0.35; };
    if (!w.crew) { const s = (w.crush ? CRUSH : START)[w.map.def.id]; if (by) t += gear(by, 0.1) - 0.3; t += call(s, t); w.told(s); } else if (by) t += gear(by, 0.1) - 0.3; t += call(intel(w), t); this.cues.push({ at: t - 0.3, f: () => snd.small("vandoor", { gain: 0.9 }) }); this.len = t + 1.5; void rain; this.cues.sort((a, b) => a.at - b.at);
  }
  look(dx: number, dy: number): void { const c = Math.PI / 2; this.yaw = Math.max(c - 1.5, Math.min(c + 1.5, this.yaw - dx)); this.pitch = Math.max(-0.9, Math.min(0.7, this.pitch - dy)); }
  skip(): void { if (this.t < this.len - 0.4) { this.t = this.len - 0.4; this.cues = []; this.snd.hush(); } }
  /** 달리는 정도: 끝에서 멈춰 선다. */
  get speed(): number { return Math.max(0, Math.min(1, (this.len - 1.6 - this.t) / 1.4)); }
  /** 까맣게 덮는 정도. */
  get dark(): number { return Math.max(0, 1 - this.t / 0.6, 1 - (this.len - this.t) / 0.4); }
  step(dt: number): void { this.t += dt; while (this.cues.length && this.cues[0].at <= this.t) this.cues.shift()!.f(); if (this.t >= this.len) this.done = true; void this.out; }
}
