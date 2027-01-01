// 벌어진 일을 보고 하는 말. 세계를 바꾸지 않고 앞뒤의 모습만 견준다. 주사위도 따로 굴려, 말이 늘어도 싸움의 흐름이 달라지지 않는다.
import { dist3, type Rng } from "./math";
import type { Line } from "./talk";
import type { Actor, World } from "./world";

interface Was { up: boolean; pose: string; grab: number; blind: number; reload: number; safe: boolean; flee: boolean }
export class Banter {
  private was = new Map<number, Was>(); private later: { at: number; f: () => void }[] = []; private power = true; private next = 40; private fightT = 0; private told: Record<string, number> = {}; private got = 0; private bad = 0; private beat = 0;
  constructor(private rng: Rng) {}
  /** 몇 초에 한 번만 하는 말. */
  private once(k: string, t: number, gap: number): boolean { if (t - (this.told[k] ?? -999) < gap) return false; this.told[k] = t; return true; }
  private soon(w: World, s: number, f: () => void): void { this.later.push({ at: w.t + s, f }); }
  step(w: World): void {
    if (++this.beat % 6) return; const R = this.rng, t = w.t, ok = (a: Actor) => a.hp > 0 && !a.stun && !a.zap && a.pose !== "down", mates = w.actors.filter((a) => a.side === "cop" && !a.man && ok(a)), near = (p: Actor, l: Actor[], d: number) => l.filter((a) => a !== p && dist3(a, p) < d).sort((a, b) => dist3(a, p) - dist3(b, p))[0] as Actor | undefined, say = (a: Actor | undefined, k: Line, force = false) => { if (a && a.hp > 0) w.say(a, k, force); };
    for (const q of this.later) if (t >= q.at) q.f(); this.later = this.later.filter((q) => t < q.at);
    const foes = w.actors.filter((a) => a.side === "sus" && !a.safe && a.pose === "stand" && ok(a) && !!w.gunOf(a)); if (w.actors.some((a) => t - a.lastShot < 0.2)) this.fightT = t;
    for (const a of w.actors) {
      const n: Was = { up: a.hp > 0, pose: a.pose, grab: a.grab, blind: a.blind, reload: a.reload, safe: a.safe, flee: a.brain?.mode === "flee" || a.brain?.job?.k === "run" }, b = this.was.get(a.id); this.was.set(a.id, n); if (!b) continue;
      if (a.side === "cop") { if (b.up && !n.up) { const m = near(a, mates, 30); this.soon(w, 0.7, () => say(m, "manDown", true)); } else if (a.man && a.hp > 0 && a.hp < 45 && a.bleed > 0.3 && this.once("hurtYou", t, 40)) say(near(a, mates, 9), "hurtYou"); }
      else if (a.side === "sus") {
        if (b.up && !n.up) { const f = near(a, foes, 9); if (f && R.chance(0.7) && this.once("mateDown", t, 8)) this.soon(w, 0.6, () => say(f, "mateDown")); if (a.hp <= 0 && w.stats.bad === this.bad && R.chance(0.35) && this.once("nice", t, 45)) { const m = near(w.me, mates, 9); this.soon(w, 2.6, () => { if (w.t - this.fightT > 1.5) say(m, "nice"); }); } }
        if (!n.up) continue; if (b.pose === "stand" && n.pose === "hands" && R.chance(0.5)) { const m = near(a, mates, 10); if (m && w.sees(m, a, 1.6)) this.soon(w, 0.9, () => say(m, "gives")); }
        if (!b.flee && n.flee) { const m = mates.find((c) => dist3(c, a) < 13 && w.sees(c, a, 1.3)); if (m && this.once("runs", t, 20)) say(m, "runs", true); }
        if (b.pose !== "cuffed" && n.pose === "cuffed" && R.chance(0.55)) this.soon(w, R.range(2.5, 4.5), () => say(a, "cuffMe")); if (!b.reload && n.reload && R.chance(0.6)) say(a, "loading"); if (b.blind < 0.3 && n.blind > 0.8 && R.chance(0.7)) this.soon(w, 0.5, () => say(a, "flashed"));
        if (a.brain?.mode === "fight" && a.brain.seen && a.grab < 0 && t - this.fightT < 10 && t - a.talkT > 7 && R.chance(0.025)) say(a, "taunt");
      } else { if (!b.safe && n.safe && a.hp > 0) this.soon(w, 1.8, () => say(a, "thanks")); else if (n.safe && a.hp > 0 && a.pose !== "down" && dist3(a, w.me) < 5 && t - a.talkT > 30 && R.chance(0.01) && this.once(`wait${a.id}`, t, 150)) say(a, "waitCiv"); }
      if (b.grab >= 0 && n.grab < 0) { const c = w.actors[b.grab]; if (c?.hp > 0) { this.soon(w, 0.6, () => say(near(c, mates, 14), "freed", true)); this.soon(w, 2.4, () => say(c, "freedCiv")); } }
    }
    this.bad = w.stats.bad;
    if (w.power !== this.power) { this.power = w.power; if (!w.power) { this.soon(w, 1, () => say(near(w.me, mates, 20), "dark")); const f = foes.length ? R.pick(foes) : undefined; this.soon(w, 1.4, () => say(f, "lightsOut")); } }
    const got = w.deal?.proofs.filter((p) => p.state === "got").length ?? 0; if (got > this.got) { const p = w.deal!.proofs.filter((q) => q.state === "got").pop()!; say(w.actors[p.by] ?? w.me, "proof"); } this.got = got;
    if (t > this.next) { this.next = t + R.range(35, 75); if (t - this.fightT > 25 && w.phase === "play" && mates.length && !w.actors.some((a) => a.grab >= 0)) say(R.pick(mates), "quiet"); }
  }
}
