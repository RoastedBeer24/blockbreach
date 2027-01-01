// 본부에서 서로 보기. 본부는 저마다의 컴퓨터에서 따로 돌고, 여기서는 몸짓과 차림과 문을 주고받아 서로의 본부에 세워 준다.
// 지하 훈련장에서는 쏜 것과 던진 것, 맞은 것도 오간다. 맞았는지는 쏜 쪽이 가리고, 다친 만큼은 맞은 쪽이 셈한다 (sim/drill.ts).
import { nearDoor, suffer, type Harm } from "../sim/drill";
import { makeRag, shoveRag } from "../sim/ragdoll";
import type { Door } from "../sim/space";
import { gust } from "../sim/tools";
import type { Actor, Bang, Ev, World } from "../sim/world";
import { diff, doorOf, patch, plain, putDoor, self, wear } from "./codec";

type O = ReturnType<typeof self>; type Glass = [boolean, { u: number; v: number }[]];
/** 본부에서 오가는 글. from은 보낸 사람의 번호 (방장이 0). */
export interface Here { k: "p"; from?: number; name?: string; model?: string; d?: O; e?: Ev[]; /** 바뀐 문과 유리 */ q?: [number, O][]; g?: [number, Glass][]; /** 내가 맞힌 사람들 */ h?: [number, Harm][]; /** 새로 던진 것 */ b?: Bang[]; /** 내가 붙여 둔 폭약 */ c?: [number, number][]; /** 내가 굴리는 로봇 */ r?: O | null; /** 훈련장의 불 */ l?: 0 | 1 | 2 }
interface Seen { name: string; model: string; all: O; fresh: O; doors: Map<number, O>; glass: Map<number, Glass>; charges: [number, number][]; a: Actor | null; /** 마지막 소식의 때 */ at: number; /** 마지막에 맞은 쪽 */ push: { x: number; y: number; z: number } | null }
const MODELS = ["officer", "officer_b", "officer_c"], LOOK = ["vest", "helm", "mask", "visor", "gear", "gearN"] as const;
/** 내 몸에서 벌어진 일과, 내가 둘레에 한 일. 나머지는 저마다의 세계에서 스스로 벌어진다. */
const BODY = /^(step|climb|land|blow|shot|throw|body|drip|cough|mask|mist|plate|ping|down|back|say|zap|bola)$/, AROUND = /^(door|hole|glass|blast|powder|hum)$/;
const doorNow = (d: Door): O => ({ ...doorOf(d), hp: Math.round(d.hp), lock: Math.round(d.lock), hinge: (d.hinge as number[]).map(Math.round) });
export class Hall {
  /** 내 번호 (방장은 0) */ no = 0;
  private w: World | null = null; private sent: O = {}; private doors: string[] = []; private glass: string[] = []; private charges = "[]"; private lamp = 0; private bot = false; private thrown = new WeakSet<Bang>(); private beat = 0; private ev: Ev[] = []; private hits: [number, Harm][] = []; readonly seen = new Map<number, Seen>();
  constructor(private send: (m: Here) => void) {}
  /** 한 틱이 끝날 때마다. 본부가 새로 지어졌으면 처음부터 다시 알린다. item은 손에 든 마실 것. */
  tick(w: World, item = ""): void {
    if (this.w !== w) { this.w = w; this.sent = {}; this.ev = []; this.hits = []; this.fresh(w); for (const s of this.seen.values()) { s.a = null; s.fresh = {}; for (const [i, q] of s.doors) this.swing(w, i, q); for (const [i, q] of s.glass) this.pane(w, i, q); this.stand(w, s, s.all); this.plant(w, s); } }
    for (const s of this.seen.values()) if (!s.a) this.stand(w, s, s.all); else if (Object.keys(s.fresh).length) { this.stand(w, s, s.fresh); s.fresh = {}; } for (const s of this.seen.values()) if (s.a && w.t - s.at > 0.35) { s.a.vx = s.a.vz = 0; this.pin(s); } // 소식이 끊긴 사람이 걷던 대로 미끄러져 가지 않게
    for (const e of w.ev) { if (e.relay) continue; if (e.t === "harm") { const n = this.noOf(w, e.to); if (n >= 0) this.hits.push([n, e.h]); } else if (this.mine(w, e)) this.ev.push(this.pack(w, e)); else if (e.t === "target" && !e.far) this.ev.push(e); } if (++this.beat % 3 && !this.hits.length) return;
    const a = w.me, o: O = { ...self(w), seat: a.seat ? JSON.parse(JSON.stringify(a.seat)) : null, item, out: a.hp <= 0, fall: a.fall, wrap: a.wrap > 0 ? 1 : 0, zap: a.zap ? { ...(plain({ ...a.zap, t: Math.round(a.zap.t * 2) / 2, lie: 0 }) as O), by: this.noOf(w, a.zap.by) } : null, look: Object.fromEntries(LOOK.map((k) => [k, a[k] as never])) as O }; delete o.stick;
    const m: Here = { k: "p" }, d = diff(this.sent, o) as O | undefined, q: [number, O][] = [], g: [number, Glass][] = [], c = w.charges.filter((k) => k.by === a.id).map((k) => [k.door, k.side] as [number, number]), cs = JSON.stringify(c), b = w.bangs.filter((k) => k.by === a.id && (k.kind !== "can" || k.big) && !this.thrown.has(k));
    w.sp.doors.forEach((s, i) => { const v = doorNow(s), t = JSON.stringify(v); if (t !== this.doors[i]) { this.doors[i] = t; q.push([i, v]); } }); w.sp.glass.forEach((s, i) => { const t = JSON.stringify([s.broken, s.hits]); if (t !== this.glass[i]) { this.glass[i] = t; g.push([i, JSON.parse(t) as Glass]); } });
    if (d) m.d = d; if (q.length) m.q = q; if (g.length) m.g = g; if (this.ev.length) m.e = this.ev; if (this.hits.length) m.h = this.hits; if (b.length) m.b = b.map((k) => { this.thrown.add(k); return { ...k, ...(k.puff === undefined ? {} : { puff: k.puff - w.t }) }; }); if (cs !== this.charges) { m.c = c; this.charges = cs; } if (w.lamp !== this.lamp) m.l = this.lamp = w.lamp; if (w.bot || this.bot) m.r = w.bot ? (plain(w.bot) as O) : null; this.bot = !!w.bot;
    if (Object.keys(m).length > 1) this.send(m); this.sent = o; this.ev = []; this.hits = [];
  }
  private mine(w: World, e: Ev): boolean { const me = w.me.id; return AROUND.test(e.t) || (BODY.test(e.t) && "id" in e && (e.id === me || (e.t === "zap" && e.id < 0 && e.by === me))); }
  /** 사람의 번호를 이어진 사람들이 함께 쓰는 번호로, 그리고 거꾸로. */
  private noOf(w: World, id: number): number { if (id === w.me.id) return this.no; for (const [n, s] of this.seen) if (s.a?.id === id) return n; return -1; }
  private idOf(w: World, n: number): number { return n === this.no ? w.me.id : this.seen.get(n)?.a?.id ?? -1; }
  private pack(w: World, e: Ev): Ev { return e.t === "zap" || e.t === "down" ? { ...e, by: this.noOf(w, e.by) } : e.t === "bola" ? { ...e, to: this.noOf(w, e.to) } : e; }
  /** 모든 문과 유리가 처음 그대로라고 보고, 달라진 것만 알린다. */
  private fresh(w: World): void { this.doors = w.sp.doors.map((d) => { const c = { ...d, cells: d.cells.slice() }; w.sp.mend(c); return JSON.stringify(doorNow(c)); }); this.glass = w.sp.glass.map(() => "[false,[]]"); this.charges = "[]"; this.lamp = 0; }
  /** 다음 틱에 내 모습을 온전히 다시 알린다 (누가 새로 들어왔을 때). */
  again(): void { this.sent = {}; if (this.w) this.fresh(this.w); }
  /** 남의 소식을 받았다. */
  take(m: Here): void {
    const k = m.from ?? 0, s = this.seen.get(k) ?? { name: "", model: "officer", all: {}, fresh: {}, doors: new Map(), glass: new Map(), charges: [], a: null, at: 0, push: null }; s.at = this.w?.t ?? 0; this.seen.set(k, s); if (m.name) s.name = String(m.name).slice(0, 10); if (m.model && MODELS.includes(m.model) && s.model !== m.model) { s.model = m.model; if (s.a && this.w) this.w.unvisit(s.a); s.a = null; } if (s.a && s.name) s.a.name = s.name;
    const w = this.w; for (const [i, q] of m.q ?? []) { s.doors.set(i, q); if (w) this.swing(w, i, q); } for (const [i, q] of m.g ?? []) { s.glass.set(i, q); if (w) this.pane(w, i, q); }
    if (w && m.l !== undefined && [0, 1, 2].includes(m.l)) w.lamp = this.lamp = m.l;
    if (w && s.a && w.ev.length < 240) for (const e of m.e ?? []) this.hear(w, s, s.a, e);
    if (m.d) { s.all = patch(s.all, m.d) as O; s.fresh = patch(s.fresh, m.d) as O; } if (m.c) { s.charges = m.c; if (w) this.plant(w, s); }
    if (!w || !s.a) return; for (const b of m.b ?? []) if (w.bangs.length < 40) w.bangs.push({ ...b, by: s.a.id, ...(b.puff === undefined ? {} : { puff: b.puff + w.t }) }); if (m.r !== undefined) w.wild = m.r as unknown as World["wild"];
    for (const [to, h] of m.h ?? []) if (to === this.no) suffer(w, s.a, h);
  }
  private hear(w: World, s: Seen, a: Actor, e: Ev): void {
    if (e.t === "target") { const t = w.targets[e.i]; if (t) { t.hit = 1.4; t.up = 0; w.ev.push({ ...e, far: true }); } return; }
    if (AROUND.test(e.t)) {
      w.ev.push({ ...e, ...("id" in e ? { id: a.id } : {}), relay: true } as Ev); if (e.t === "blast") { const d = w.sp.doors[e.door]; if (d) gust(w, d, e.side, e.p, e.ajar, a); }
      if (e.t === "door" && e.how === "burst" && nearDoor(w, e.door, 1.3) && w.sp.side(w.sp.doors[e.door], w.me.x, w.me.z) !== w.sp.side(w.sp.doors[e.door], a.x, a.z)) w.stun(w.me, 1.2); return;
    }
    if (!BODY.test(e.t) || !("id" in e)) return; if (e.t === "body") s.push = e.d; const id = e.id === undefined || e.id < 0 ? -1 : a.id;
    w.ev.push({ ...(e.t === "zap" || e.t === "down" ? { ...e, by: this.idOf(w, e.by) } : e.t === "bola" ? { ...e, to: this.idOf(w, e.to) } : e), id, relay: true } as Ev);
  }
  /** 나갔거나 출동했다. */
  drop(k: number): void { const s = this.seen.get(k), w = this.w; if (s?.a && w) { const id = s.a.id; w.charges = w.charges.filter((c) => c.by !== id); w.wild = null; s.a.rag = null; w.unvisit(s.a); } this.seen.delete(k); }
  clear(): void { for (const k of [...this.seen.keys()]) this.drop(k); this.w = null; }
  /** 새로 온 사람에게 알려 줄, 지금 있는 사람들의 온전한 모습. */
  list(): Here[] { return [...this.seen].filter(([, s]) => Object.keys(s.all).length).map(([from, s]) => ({ k: "p", from, name: s.name, model: s.model, d: s.all, c: s.charges })); }
  private swing(w: World, i: number, q: O): void { const d = w.sp.doors[i]; if (!d || !q || typeof q.to !== "number" || Math.abs(q.to) > 2) return; if (q.cells === "") d.cells.fill(Math.max(...d.cells, 1)); putDoor(d, q); if (!d.broken && !d.fallen) d.holed = !!q.holed; this.doors[i] = JSON.stringify(doorNow(d)); }
  private pane(w: World, i: number, q: Glass): void { const g = w.sp.glass[i]; if (!g || !Array.isArray(q)) return; g.broken = q[0]; g.hits = q[1]; this.glass[i] = JSON.stringify([g.broken, g.hits]); }
  private plant(w: World, s: Seen): void { if (!s.a) return; const id = s.a.id; w.charges = [...w.charges.filter((c) => c.by !== id), ...s.charges.map(([door, side]) => ({ door, side, by: id }))]; }
  /** 앞질러 어림한 자리를 알려 온 자리로 되돌린다. */
  private pin(s: Seen): void { const f = s.a?.far; if (f) { f.x = s.all.x as number; f.y = s.all.y as number; f.z = s.all.z as number; } }
  private stand(w: World, s: Seen, d: O): void {
    if (typeof s.all.x !== "number") return; if (!s.a) { const a = (s.a = w.visit(s.name || "손님", s.model)); a.x = a.px = s.all.x; a.y = a.py = (s.all.y as number) ?? 0; a.z = a.pz = (s.all.z as number) ?? 0; a.yaw = (s.all.yaw as number) ?? 0; d = s.all; }
    const a = s.a, out = !!s.all.out; if (!out && a.hp <= 0) { a.hp = 100; a.pose = "stand"; a.rag = null; a.leak = 0; a.x = a.px = s.all.x; a.y = a.py = s.all.y as number; a.z = a.pz = s.all.z as number; d = s.all; } // 준비실에서 다시 일어났다
    if (!out) a.hp = 100; wear(w, a, s.all, d); this.pin(s);
    if (out && a.hp > 0) { a.hp = 0; a.pose = "dead"; a.deadT = w.t; a.fall = (s.all.fall as number) ?? 0; a.aiming = false; a.leak = 1; a.zap = undefined; a.climb = null; a.vx = a.vz = 0; a.rag = makeRag(w.sp, a, 0); if (s.push) shoveRag(a.rag, { x: a.x, y: a.y + 1.2, z: a.z }, s.push, 2.4); }
    if ("zap" in d) { const z = s.all.zap as unknown as Actor["zap"] | null; a.zap = z && !out ? { ...z, by: this.idOf(w, z.by), t: a.zap && Math.abs(a.zap.t - z.t) < 0.8 ? a.zap.t : z.t } : undefined; } if ("wrap" in d) a.wrap = s.all.wrap ? 15 : 0;
    if ("seat" in d) a.seat = (structuredClone(s.all.seat) as unknown as Actor["seat"]) ?? null; if ("item" in d || "tool" in d) a.tool = (s.all.item as string) || (s.all.tool as string) || ""; if (d.look) { const l = s.all.look as unknown as Partial<Actor>; for (const k of LOOK) if (k in l) (a as unknown as Record<string, unknown>)[k] = l[k]; }
  }
}
