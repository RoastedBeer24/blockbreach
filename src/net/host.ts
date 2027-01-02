// 방장: 세계를 돌리고, 손님마다 달라진 것을 알리고, 손님이 부탁한 일을 그 사람이 되어 한다.
import type { Kit } from "../sim/arms";
import { rummage, disarm, spot } from "../sim/duty";
import { readClue } from "../sim/clues";
import { readBook, takeProof } from "../sim/deal";
import { setFan } from "../sim/fumes";
import { lay, lift } from "../sim/haul";
import { command, type Cmd } from "../sim/squad";
import { zapAgain } from "../sim/shock";
import { treat } from "../sim/medic";
import { fold, raise } from "../sim/ladder";
import { blow, force, plant, setWedge, takeBot, throwBot } from "../sim/tools";
import type { Mode } from "../sim/crush";
import type { Level } from "../sim/habits";
import type { Actor, Ev, From, World } from "../sim/world";
import { diff, patch, purse, state, wear } from "./codec";
import { Hall, type Here } from "./hall";
import { BUILD, joiner, type Wire } from "./wire";

export interface Start { k: "start"; id: string; from: From; level: Level; mode: Mode; seed: number; host: { name: string; kit: Kit }; guests: { name: string; kit: Kit }[]; you: number }
interface Peer { /** 본부에서의 번호 */ no: number; wire: Wire; name: string; kit: Kit | null; id: number; ready: boolean; last: ReturnType<typeof state> | null; purse: ReturnType<typeof purse> | null; ev: Ev[]; /** 손님이 알려 온 제 몸 */ self: Parameters<typeof wear>[2] }
export const MAX = 4;
type A = unknown[]; const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0), p3 = (v: unknown) => { const q = v as { x: number; y: number; z: number }; return { x: n(q?.x), y: n(q?.y), z: n(q?.z) }; };
/** 손님이 부탁하는 일들. 그 사람이 되어(as) 한다. */
const DO: Record<string, (w: World, a: Actor, q: A) => void> = {
  door: (w, a, [i, how]) => void w.openDoor(w.sp.doors[n(i)], a, how as "open"), push: (w, a, [i, s]) => { const d = w.sp.doors[n(i)]; d.to = Math.sign(n(s)); d.speed = 1.7; w.noise({ x: d.def.x, y: d.def.y + 1, z: d.def.z }, 2.4, a); },
  shoot: (w, a, [d, o]) => { const g = w.gunOf(a); if (!g) return; g.load++; w.shoot(a, p3(d), p3(o)); }, blow: (w, a, [k, yaw, pitch]) => { a.yaw = n(yaw); a.pitch = n(pitch); w.land(a, k as "butt"); },
  glass: (w, a, [i, p, d, h]) => w.hitGlass(n(i), p3(p), p3(d), n(h), a), noise: (w, a, [p, r]) => w.noise(p3(p), Math.min(60, n(r)), a), stun: (w, _a, [i, s]) => { const b = w.actors[n(i)]; if (b) w.stun(b, Math.min(8, n(s))); }, zap: (w, a, [i]) => { const b = w.actors[n(i)]; if (b) zapAgain(w, a, b); }, say: (w, a, [k]) => w.say(a, k as "yes", true),
  cuff: (w, a, [i]) => { const b = w.actors[n(i)]; if (b && w.canCuff(b)) w.cuff(b, a); }, shout: (w, a) => void w.shout(a), power: (w, _a, [on]) => w.setPower(!!on), bandage: (w) => w.bandage(),
  toss: (w, a, [d, s, k]) => { const t = k as "bang"; if (!(w.left[t] > 0)) return; w.left[t]--; w.toss(a, p3(d), Math.min(12, n(s)), t); }, command: (w, _a, [c, pick]) => { w.squad.pick = n(pick); command(w, c as Cmd); },
  force: (w, a, [i, how]) => void force(w, w.sp.doors[n(i)], a, how as "pick"), plant: (w, a, [i]) => void plant(w, w.sp.doors[n(i)], a), detonate: (w, a, [i]) => { const c = w.charges.find((q) => q.door === n(i) && q.by === a.id); if (c) blow(w, c); }, ladder: (w, a, [i, on]) => void (on ? raise : fold)(w, a, n(i)), robot: (w, a, [d, s]) => throwBot(w, a, p3(d), Math.min(9, n(s))), takeBot: (w) => takeBot(w),
  lift: (w, _a, [i]) => lift(w, w.actors[n(i)]), lay: (w) => void lay(w), spot: (w, _a, [i]) => spot(w, w.sp.doors[n(i)]), disarm: (w, _a, [i]) => void disarm(w, w.sp.doors[n(i)]), treat: (w, a, [i]) => void treat(w, a, w.actors[n(i)]), wedge: (w, a, [i, on]) => void setWedge(w, w.sp.doors[n(i)], a, !!on, a.id),
  rummage: (w, _a, [i]) => { if (!rummage(w, n(i))) w.ev.push({ t: "ui", k: "note", text: "아무도 없다" }); }, clue: (w, _a, [i]) => readClue(w, n(i)), book: (w) => void readBook(w), fan: (w, _a, [on]) => setFan(w, !!on), proof: (w, _a, [i]) => { if (w.deal?.proofs[n(i)]?.state === "there") takeProof(w, n(i)); },
};
export class Host {
  peers: Peer[] = []; private w: World | null = null; private beat = 0; /** 명단이 바뀌면 */ onList: (() => void) | null = null; onNote: ((t: string) => void) | null = null; private began = 0;
  constructor(private me: () => { name: string; kit: Kit }, /** 받은 장비를 쓸 수 있는 것으로 고친다 */ private fix: (k: Kit) => Kit = (k) => k) {}
  /** 본부에서 서로 보기 */ readonly hall = new Hall((m) => this.spread({ ...m, from: 0, name: this.me().name, model: "officer" })); private count = 0;
  private spread(m: object, but?: Peer): void { const t = JSON.stringify(m); for (const q of this.peers) if (q !== but && q.kit && q.wire.behind < 200_000) q.wire.send(t); }
  add(wire: Wire): void {
    const p: Peer = { no: ++this.count, wire, name: "손님", kit: null, id: -1, ready: false, last: null, purse: null, ev: [], self: {} }; if (this.peers.length >= MAX) return wire.close(); this.peers.push(p);
    wire.hear = joiner((t) => { try { this.hear(p, JSON.parse(t) as Record<string, unknown>); } catch (e) { console.warn("알 수 없는 글", e); } }); wire.gone = () => this.leave(p); wire.send(JSON.stringify({ k: "hi", name: this.me().name, v: BUILD, no: p.no })); this.onList?.();
  }
  private leave(p: Peer): void { if (!this.peers.includes(p)) return; this.peers = this.peers.filter((q) => q !== p); this.hall.drop(p.no); this.spread({ k: "pout", from: p.no }); if (this.w && p.id >= 0) this.w.vacate(this.w.actors[p.id]); this.onNote?.(`${p.name} 나감`); this.onList?.(); }
  private hear(p: Peer, m: Record<string, unknown>): void {
    const w = this.w, a = w && p.id >= 0 ? w.actors[p.id] : null;
    if (m.k === "hello" && m.v !== BUILD) { this.onNote?.("게임의 판이 서로 달라 이을 수 없다. 둘 다 새로 켜세요"); this.peers = this.peers.filter((q) => q !== p); setTimeout(() => p.wire.close(), 500); this.onList?.(); } else if (m.k === "hello") { const was = p.kit; p.name = String(m.name ?? "손님").slice(0, 10) || "손님"; p.kit = this.fix(m.kit as Kit); if (!was) { this.onNote?.(`${p.name} 들어옴`); for (const q of this.hall.list()) if (q.from !== p.no) p.wire.send(JSON.stringify(q)); this.hall.again(); } this.onList?.(); } else if (m.k === "ready") { p.ready = true; p.last = null; p.purse = null; p.ev = []; p.self = {}; } else if (m.k === "p") { const q = { ...(m as unknown as Here), from: p.no, name: p.name, model: ["officer_b", "officer_c", "officer", "officer_b"][this.peers.indexOf(p)] }; this.hall.take(q); this.spread(q, p); } else if (m.k === "bye") { if (w && p.id >= 0) w.vacate(w.actors[p.id]); p.id = -1; p.ready = false; }
    else if (!w || !a) return; else if (m.k === "u") { p.self = patch(p.self, m.d as never) as typeof p.self; wear(w, a, p.self, m.d as never); }
    else if (m.k === "c") { const f = DO[m.n as string]; if (f && (a.hp > 0 || m.n === "say") && w.phase === "play") try { w.as(a, () => f(w, a, (m.a as A) ?? [])); } catch (e) { console.warn("하지 못한 일", m.n, e); } }
    else if (m.k === "e") for (const e of m.e as Ev[]) if (/^(step|climb|land|rope|ladder|mask|drip|blow)$/.test(e.t)) w.ev.push({ ...e, but: a.id });
  }
  /** 임무를 시작한다. 준비된 손님만 데려간다. */
  start(id: string, from: Start["from"], level: Level, seed: number, mode: Mode = "normal"): Start { const me = this.me(), l = this.peers.filter((p) => p.kit); this.w = null; this.hall.clear(); const s: Start = { k: "start", id, from, level, mode, seed, host: me, guests: l.map((p) => ({ name: p.name, kit: p.kit! })), you: -1 }; for (const p of this.peers) p.id = -1; l.forEach((p, i) => { p.ready = false; p.wire.send(JSON.stringify({ ...s, you: i })); }); this.waitFor = l; return s; }
  private waitFor: Peer[] = [];
  /** 세계가 만들어졌다. 손님마다 제 몸을 맡긴다. */
  enter(w: World): void { this.w = w; this.began = performance.now(); w.seats.forEach((s, i) => { const p = this.waitFor[i]; if (p && this.peers.includes(p)) p.id = s.me.id; else w.vacate(s.me); }); }
  /** 아직 불러오는 손님의 수. 오래 걸리면 기다리지 않는다. */
  get waiting(): number { return this.w && performance.now() - this.began < 45000 ? this.peers.filter((p) => p.id >= 0 && !p.ready).length : 0; }
  hq(): void { this.w = null; for (const p of this.peers) { p.id = -1; p.wire.send(JSON.stringify({ k: "hq" })); } }
  /** 한 틱이 끝날 때마다: 일어난 일을 모으고, 두 틱에 한 번 보낸다. */
  tick(w: World): void {
    if (this.w !== w) return; for (const p of this.peers) if (p.ready && p.id >= 0) for (const e of w.ev) if ((e.only === undefined || e.only === p.id) && e.but !== p.id && !((e.t === "shot" || e.t === "mist" || e.t === "ping") && e.id === p.id)) p.ev.push(e); if (++this.beat % 2) return;
    let made: ReturnType<typeof state> | null = null; const memo = new Map<unknown, ReturnType<typeof diff>>();
    for (const p of this.peers) {
      if (!p.ready || p.id < 0 || p.wire.behind > 400_000) continue; made ??= state(w, this.beat % 12 === 0, this.peers.find((q) => q.last)?.last ?? null); if (!memo.has(p.last)) memo.set(p.last, diff(p.last ?? {}, made)); const d = memo.get(p.last), u = purse(w, p.id), e = diff(p.purse ?? {}, u); p.last = made; p.purse = u;
      p.wire.send(JSON.stringify({ k: "s", d: d ?? {}, ...(e ? { u: e } : {}), ...(p.ev.length ? { e: p.ev } : {}) }, (_k, v: unknown) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v))); p.ev = [];
    }
  }
  close(): void { for (const p of this.peers) p.wire.close(); this.peers = []; this.w = null; this.hall.clear(); }
}
