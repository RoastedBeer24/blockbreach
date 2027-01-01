// 손님: 제 몸은 스스로 움직여 늦지 않게 하고, 나머지는 방장이 알려 온 대로 그린다. 세상을 바꾸는 일은 방장에게 부탁한다.
import type { Kit } from "../sim/arms";
import type { Ev, World } from "../sim/world";
import { apply, applyPurse, diff, patch, self } from "./codec";
import { Hall, type Here } from "./hall";
import type { Start } from "./host";
import { BUILD, joiner, type Wire } from "./wire";

type O = ReturnType<typeof self>;
export class Guest {
  host = "방장"; private w: World | null = null; private all: O = {}; private sent: O = {}; private purse: O = {}; private beat = 0; private calls = 0; private ev: Ev[] = [];
  onStart: ((s: Start) => void) | null = null; onHq: (() => void) | null = null; onGone: (() => void) | null = null; /** 방장과 판이 다르다 */ onOld: (() => void) | null = null; /** 받은 글의 크기 (재어 보는 데 쓴다) */ bytes = 0;
  /** 본부에서 서로 보기 */ readonly hall = new Hall((m) => this.wire.send(JSON.stringify(m)));
  constructor(readonly wire: Wire, private me: () => { name: string; kit: Kit }) { wire.hear = joiner((t) => { this.bytes += t.length; this.hear(JSON.parse(t) as Record<string, unknown>); }); wire.gone = () => this.onGone?.(); this.hello(); }
  /** 이름과 장비를 알린다. 장비를 바꾸면 다시 부른다. */
  hello(): void { this.wire.send(JSON.stringify({ k: "hello", v: BUILD, ...this.me() })); }
  private hear(m: Record<string, unknown>): void {
    if (m.k === "hi" && m.v !== BUILD) this.onOld?.(); else if (m.k === "hi") { this.host = String(m.name ?? "방장").slice(0, 10); this.hall.no = Number(m.no) || -1; } else if (m.k === "p") this.hall.take(m as unknown as Here); else if (m.k === "pout") this.hall.drop(m.from as number); else if (m.k === "start") { this.w = null; this.hall.clear(); this.onStart?.(m as unknown as Start); } else if (m.k === "hq") { this.w = null; this.onHq?.(); }
    else if (m.k === "s" && this.w) { const w = this.w, d = m.d as O; this.all = patch(this.all, d) as O; const died = w.me.hp > 0; apply(w, this.all, d); if (died && w.me.hp <= 0) { w.me.rope = undefined; w.me.climb = null; } if (m.u) { this.purse = patch(this.purse, m.u as O) as O; applyPurse(w, this.purse); } if (m.e) for (const e of m.e as Ev[]) { if (e.t === "shot" && !e.ends) e.ends = []; w.ev.push(e); } }
  }
  /** 세계를 다 불러왔다. */
  enter(w: World): void { this.w = w; this.all = {}; this.sent = {}; this.purse = {}; this.ev = []; w.link = (name, args) => { this.calls++; this.push(w, true); this.wire.send(JSON.stringify({ k: "c", n: name, a: args })); }; this.wire.send(JSON.stringify({ k: "ready" })); }
  private push(w: World, now: boolean): void { const s = self(w), d = diff(this.sent, s); this.sent = s; void now; if (d !== undefined) this.wire.send(JSON.stringify({ k: "u", d })); }
  tick(w: World): void { if (this.w !== w) return; for (const e of w.ev) if ("id" in e && e.id === w.me.id && /^(step|climb|land|rope|mask|drip|blow)$/.test(e.t) && !(e.t === "blow" && e.hit !== "none")) this.ev.push(e); if (this.ev.length) { this.wire.send(JSON.stringify({ k: "e", e: this.ev })); this.ev = []; } if (++this.beat % 2 === 0) this.push(w, false); }
  leave(): void { if (this.w) this.wire.send(JSON.stringify({ k: "bye" })); this.w = null; }
  close(): void { this.wire.close(); this.hall.clear(); }
}
