// 본부에서 서로 보기. 본부는 저마다의 컴퓨터에서 따로 돌고, 여기서는 몸짓과 차림과 문만 주고받아 서로의 본부에 세워 준다.
import type { Actor, Ev, World } from "../sim/world";
import { diff, patch, self, wear } from "./codec";

type O = ReturnType<typeof self>;
/** 본부에서 오가는 글. from은 보낸 사람의 번호 (방장이 0). */
export interface Here { k: "p"; from?: number; name?: string; model?: string; d?: O; e?: Ev[]; /** 바뀐 문 */ q?: [number, number][] }
interface Seen { name: string; model: string; all: O; fresh: O; doors: Map<number, number>; a: Actor | null; /** 마지막 소식의 때 */ at: number }
const MODELS = ["officer", "officer_b", "officer_c"], TELL = /^(step|climb|land|blow|shot|throw)$/, LOOK = ["vest", "helm", "mask", "visor", "gear", "gearN"] as const;
export class Hall {
  private w: World | null = null; private sent: O = {}; private doors: number[] = []; private beat = 0; private ev: Ev[] = []; readonly seen = new Map<number, Seen>();
  constructor(private send: (m: Here) => void) {}
  /** 한 틱이 끝날 때마다. 본부가 새로 지어졌으면 처음부터 다시 알린다. item은 손에 든 마실 것. */
  tick(w: World, item = ""): void {
    if (this.w !== w) { this.w = w; this.sent = {}; this.ev = []; this.doors = w.sp.doors.map(() => 0); for (const s of this.seen.values()) { s.a = null; s.fresh = {}; for (const [i, to] of s.doors) this.swing(w, i, to); this.stand(w, s, s.all); } }
    for (const s of this.seen.values()) if (!s.a) this.stand(w, s, s.all); else if (Object.keys(s.fresh).length) { this.stand(w, s, s.fresh); s.fresh = {}; } for (const s of this.seen.values()) if (s.a && w.t - s.at > 0.35) { s.a.vx = s.a.vz = 0; this.pin(s); } // 소식이 끊긴 사람이 걷던 대로 미끄러져 가지 않게
    for (const e of w.ev) if ("id" in e && e.id === w.me.id && TELL.test(e.t)) this.ev.push(e); else if (e.t === "target" && !e.far) this.ev.push(e); if (++this.beat % 3) return;
    const a = w.me, o: O = { ...self(w), seat: a.seat ? JSON.parse(JSON.stringify(a.seat)) : null, item, look: Object.fromEntries(LOOK.map((k) => [k, a[k] as never])) as O }; delete o.stick; const d = diff(this.sent, o) as O | undefined, q: [number, number][] = []; w.sp.doors.forEach((s, i) => { if (Math.abs(s.to - this.doors[i]) > 0.01) q.push([i, (this.doors[i] = s.to)]); });
    if (d || q.length || this.ev.length) this.send({ k: "p", ...(d ? { d } : {}), ...(q.length ? { q } : {}), ...(this.ev.length ? { e: this.ev } : {}) }); this.sent = o; this.ev = [];
  }
  /** 다음 틱에 내 모습을 온전히 다시 알린다 (누가 새로 들어왔을 때). */
  again(): void { this.sent = {}; this.doors = this.doors.map(() => 0); }
  /** 남의 소식을 받았다. */
  take(m: Here): void {
    const k = m.from ?? 0, s = this.seen.get(k) ?? { name: "", model: "officer", all: {}, fresh: {}, doors: new Map(), a: null, at: 0 }; s.at = this.w?.t ?? 0; this.seen.set(k, s); if (m.name) s.name = String(m.name).slice(0, 10); if (m.model && MODELS.includes(m.model) && s.model !== m.model) { s.model = m.model; if (s.a && this.w) this.w.unvisit(s.a); s.a = null; } if (s.a && s.name) s.a.name = s.name;
    if (m.d) { s.all = patch(s.all, m.d) as O; s.fresh = patch(s.fresh, m.d) as O; } for (const [i, to] of m.q ?? []) { s.doors.set(i, to); if (this.w) this.swing(this.w, i, to); }
    const w = this.w; if (w && s.a && w.ev.length < 80) for (const e of m.e ?? []) { if (e.t === "target") { const t = w.targets[e.i]; if (t) { t.hit = 1.4; t.up = 0; w.ev.push({ ...e, far: true }); } } else if (TELL.test(e.t) && "id" in e) w.ev.push({ ...e, id: s.a.id } as Ev); }
  }
  /** 나갔거나 출동했다. */
  drop(k: number): void { const s = this.seen.get(k); if (s?.a && this.w) this.w.unvisit(s.a); this.seen.delete(k); }
  clear(): void { for (const k of [...this.seen.keys()]) this.drop(k); this.w = null; }
  /** 새로 온 사람에게 알려 줄, 지금 있는 사람들의 온전한 모습. */
  list(): Here[] { return [...this.seen].filter(([, s]) => Object.keys(s.all).length).map(([from, s]) => ({ k: "p", from, name: s.name, model: s.model, d: s.all, q: [...s.doors] })); }
  private swing(w: World, i: number, to: number): void { const d = w.sp.doors[i]; if (!d || typeof to !== "number" || Math.abs(to) > 2) return; this.doors[i] = to; if (Math.abs(d.to - to) < 0.01) return; d.to = to; d.speed = 2.6; w.ev.push({ t: "door", door: i, how: to ? "open" : "close", p: { x: d.def.x, y: d.def.y + 1, z: d.def.z } }); }
  /** 앞질러 어림한 자리를 알려 온 자리로 되돌린다. */
  private pin(s: Seen): void { const f = s.a?.far; if (f) { f.x = s.all.x as number; f.y = s.all.y as number; f.z = s.all.z as number; } }
  private stand(w: World, s: Seen, d: O): void {
    if (typeof s.all.x !== "number") return; if (!s.a) { const a = (s.a = w.visit(s.name || "손님", s.model)); a.x = a.px = s.all.x; a.y = a.py = (s.all.y as number) ?? 0; a.z = a.pz = (s.all.z as number) ?? 0; a.yaw = (s.all.yaw as number) ?? 0; d = s.all; }
    const a = s.a; wear(w, a, s.all, d); this.pin(s); a.hp = 100; if ("seat" in d) a.seat = (structuredClone(s.all.seat) as unknown as Actor["seat"]) ?? null; if ("item" in d || "tool" in d) a.tool = (s.all.item as string) || (s.all.tool as string) || ""; if (d.look) { const l = s.all.look as unknown as Partial<Actor>; for (const k of LOOK) if (k in l) (a as unknown as Record<string, unknown>)[k] = l[k]; }
  }
}
