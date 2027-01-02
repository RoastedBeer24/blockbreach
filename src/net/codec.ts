// 세계의 모습을 글로 옮긴다. 방장은 지난번과 달라진 것만 보내고, 손님은 받은 것을 제 세계에 덮어쓴다.
import type { Breach } from "../sim/squad";
import type { Door } from "../sim/space";
import type { Actor, World } from "../sim/world";

type J = null | boolean | number | string | J[] | { [k: string]: J };
type O = { [k: string]: J };
const r3 = (v: number) => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0), r2 = (v: number) => Math.round(v * 100) / 100;
/** 숫자를 줄이고, 바뀌지 않는 것(고리)은 번호로 적는다. */
export const plain = (v: unknown): J => { if (v === null || v === undefined) return null; if (typeof v === "number") return r3(v); if (typeof v !== "object") return v as J; if (ArrayBuffer.isView(v)) return Array.from(v as unknown as ArrayLike<number>, r3); if (Array.isArray(v)) return v.map(plain); const o: O = {}; for (const [k, q] of Object.entries(v)) if (q !== undefined) o[k] = plain(q); return o; };

/** 손님이 스스로 정하는 제 몸의 것. */
export const OWN = ["x", "y", "z", "yaw", "pitch", "lean", "crouch", "vx", "vz", "run", "slot", "swap", "reload", "dry", "ads", "pt", "torch", "laser", "nv", "masked", "aiming", "dist", "swing", "guard", "air", "tool", "lastShot", "tend", "rung"] as const;
/** 방장이 정하는 것. */
const HOST = ["hp", "bleed", "plate", "helmet", "helm", "vest", "pose", "stun", "blind", "hit", "hitDir", "safe", "deadT", "fall", "hands", "pain", "painZone", "painK", "grab", "held", "gear", "gearN", "gas", "mask", "legs", "arms", "leak", "gone", "guise", "name", "threat", "cuffer", "man", "team", "load", "stoop", "wrap", "visor", "saved", "burn"] as const;
/** 천천히 흐르는 시간은 자주 보내지 않는다: 손님도 스스로 줄인다. */
const COARSE = new Set(["burn", "wrap", "hit", "stun", "blind", "pain", "hands", "threat", "reload", "swap", "swing"]);
const order = (a: Actor): J => { const o = a.order as { k: string; what?: string; id?: number; g?: Partial<Breach> } | undefined; return o ? { k: o.k, ...(o.what ? { what: o.what } : {}), ...(o.g ? { g: { set: !!o.g.set, stage: o.g.stage ?? "", hold: !!o.g.hold, worker: o.g.worker ?? -1 } } : {}) } : null; };
const rope = (a: Actor): J => { const r = a.rope; return r ? { ...(plain({ ...r, a: 0, to: undefined }) as O), a: r.a.i, to: r.to ? r.a.holes.indexOf(r.to) : -1 } : null; };

const actor = (a: Actor, w: World): O => {
  const o: O = {}, q = a as unknown as O; for (const k of OWN) o[k] = typeof q[k] === "number" ? (COARSE.has(k) ? r2(q[k] as number) : r3(q[k] as number)) : q[k] ?? null; for (const k of HOST) o[k] = typeof q[k] === "number" ? (COARSE.has(k) ? (k === "hands" || (q[k] as number) > 1 ? Math.round((q[k] as number) * 4) / 4 : r2(q[k] as number)) : r2(q[k] as number)) : q[k] ?? null;
  o.guns = plain(a.guns); o.climb = a.climb ? plain({ ...a.climb, t: r2(Math.min(0, a.climb.t)) }) : null; o.rope = rope(a); o.seat = plain(a.seat); o.nest = plain(a.nest && { ...a.nest, t: 0 }); o.zap = a.zap ? plain({ ...a.zap, t: Math.round(a.zap.t * 2) / 2, lie: 0 }) : null; o.dents = plain(a.dents); o.order = order(a); o.fight = (w.squad.mem.get(a.id)?.target ?? -1) >= 0; o.rag = a.rag ? { p: Array.from(a.rag.p, r2), tied: !!a.rag.tied, size: a.rag.size, asleep: a.rag.asleep } : null; o.brain = a.brain ? { grip: r2(a.brain.grip), trust: r2(a.brain.trust), nerve: r2(a.brain.nerve), more: a.brain.more ?? 0, since: r2(a.brain.since) } : null; return o;
};
/** 문 하나의 모습. */
export const doorOf = (d: Door): O => ({ to: r2(d.to), speed: d.speed, locked: d.locked, wedged: d.wedged, wedge: d.wedge, broken: d.broken, fallen: !!d.fallen, fallTo: d.fallTo ?? 0, tried: d.tried, holed: !!d.holed, trap: plain(d.trap ? { ...d.trap, ring: d.trap.ring > 0 ? 1 : 0 } : null), cells: d.holed ? Array.from(d.cells, (c) => (c > 0 ? 1 : 0)).join("") : "" });
export function putDoor(q: Door, c: O): void { const { open, cells, trap, ...rest } = c; Object.assign(q, rest); if (typeof open === "number" && Math.abs(q.open - open) > 0.25 && Math.abs(q.to - open) < 0.01) q.open = open; if (trap !== undefined) q.trap = (trap as unknown as typeof q.trap) ?? undefined; if (typeof cells === "string") for (let k = 0; k < cells.length; k++) if (cells[k] === "0") q.cells[k] = 0; }
/** 온 세계. slow는 자주 보내지 않아도 되는 것까지 담는다. */
export function state(w: World, slow: boolean, was: O | null): O {
  const g = w.squad.groups, D = w.deal; return {
    t: r2(w.t), phase: w.phase, why: w.failWhy, power: w.power, stats: { ...w.stats, log: plain(w.stats.log), revolt: [...w.stats.revolt], time: Math.round(w.stats.time) } as unknown as O, actors: w.actors.map((a) => actor(a, w)),
    doors: w.sp.doors.map((d) => ({ ...doorOf(d), open: Math.abs(d.open - d.to) < 0.01 ? r2(d.open) : null })),
    glass: w.sp.glass.map((q) => [q.broken, plain(q.hits)]), bangs: plain(w.bangs), glows: plain(w.glows), charges: plain(w.charges), ladders: [...w.ladders], bot: plain(w.bot ?? w.seats.find((s) => s.bot)?.bot ?? null), botBy: w.bot ? w.me.id : w.seats.find((s) => s.bot)?.me.id ?? -1,
    clues: w.clues.map((c) => c.read), searched: [...w.searched], deal: D ? { known: D.known, hint: [...D.hint], proofs: plain(D.proofs) } : null, fumes: w.fumes ? { level: r2(w.fumes.level), fan: w.fumes.fan, lit: r2(w.fumes.lit), from: plain(w.fumes.from) } : null,
    seen: [...w.squad.seen], groups: g.map((q) => ({ d: q.door.i, side: q.side, hold: q.hold, stage: q.stage, set: !!q.set, ids: [...q.ids], worker: q.worker ?? -1 })), drops: w.drops.map((q) => ({ a: q.a.i, to: q.a.holes.indexOf(q.to), hold: q.hold, stage: q.stage, ids: [...q.ids], how: q.how })),
    puffs: slow || !was ? w.gas.puffs.map((p) => [r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vz), r2(p.t), r2(p.life), r2(p.r), p.room, p.seed, r2(p.k), r2(p.low), p.s ? 1 : 0]) : was.puffs,
  };
}
/** 그 손님만의 것. */
export const purse = (w: World, id: number): O => { const s = w.seats.find((q) => q.me.id === id)!; return { left: { ...s.left }, kits: s.kits, haul: s.haul ? { id: s.haul.id, t: r2(s.haul.t), to: plain(s.haul.to), yaw: r2(s.haul.yaw), from: [] } : null }; };

const flat = (v: J): v is O => typeof v === "object" && v !== null && !Array.isArray(v);
/** 달라진 것만 고른다. 없으면 undefined. 길이가 같은 물건들의 줄은 번호마다 견준다. */
export function diff(a: J | undefined, b: J): J | undefined {
  if (a === b) return undefined; if (flat(b) && flat(a ?? null)) { let o: O | undefined; for (const k in b) { const d = diff((a as O)[k], b[k]); if (d !== undefined) (o ??= {})[k] = d; } return o; }
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length && b.length && flat(b[0])) { let o: O | undefined; b.forEach((q, i) => { const d = diff(a[i], q); if (d !== undefined) (o ??= {})[`#${i}`] = d; }); return o; }
  if (typeof a === "object" && typeof b === "object" && a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b)) return undefined; return b;
}
/** 달라진 것을 옛것에 얹는다. */
export function patch(a: J | undefined, d: J): J { if (Array.isArray(a) && flat(d) && Object.keys(d).every((k) => k[0] === "#")) { const o = [...a]; for (const k in d) o[+k.slice(1)] = patch(o[+k.slice(1)], d[k]); return o; } if (flat(a ?? null) && flat(d)) { const o = { ...(a as O) }; for (const k in d) o[k] = patch(o[k], d[k]); return o; } return d; }

/** 받은 모습을 제 세계에 덮어쓴다. d는 이번에 달라진 것 (바뀌지 않은 것은 손대지 않는다). */
export function apply(w: World, s: O, d: O): void {
  const has = (k: string) => k in d, me = w.me; if (Math.abs(w.t - (s.t as number)) > 0.25) w.t = s.t as number; else w.t += ((s.t as number) - w.t) * 0.1;
  if (has("phase")) { w.phase = s.phase as World["phase"]; if (s.phase === "fail") w.failT = w.t; } if (has("why")) w.failWhy = s.why as string; if (has("power")) w.power = s.power as boolean; if (has("stats")) Object.assign(w.stats, structuredClone(s.stats));
  const S = s.actors as O[], da = (d.actors ?? {}) as O | O[]; for (let i = 0; i < w.actors.length; i++) { const c = (Array.isArray(da) ? da[i] : da[`#${i}`]) as O | undefined; if (c) body(w, w.actors[i], S[i], c, w.actors[i] === me); }
  const dd = d.doors as O | O[] | undefined; if (dd) w.sp.doors.forEach((q, i) => { const c = (Array.isArray(dd) ? dd[i] : dd[`#${i}`]) as O | undefined; if (c) putDoor(q, c); });
  if (has("glass")) (s.glass as [boolean, { u: number; v: number }[]][]).forEach(([b, h], i) => { w.sp.glass[i].broken = b; w.sp.glass[i].hits = h; });
  if (has("bangs")) w.bangs = structuredClone(s.bangs) as unknown as typeof w.bangs; if (has("glows")) w.glows = structuredClone(s.glows) as unknown as typeof w.glows; if (has("ladders")) w.ladders = [...(s.ladders as number[])]; if (has("charges")) w.charges = structuredClone(s.charges) as unknown as typeof w.charges;
  if (has("bot") || has("botBy")) { const b = s.bot as unknown as typeof w.bot; if (s.botBy === me.id) { w.wild = null; if (b && w.bot) { const yaw = w.bot.yaw; Object.assign(w.bot, b); w.bot.yaw = yaw; } else w.bot = b && { ...b }; } else { w.bot = null; w.wild = b && { ...b }; } }
  if (has("clues")) (s.clues as boolean[]).forEach((r, i) => (w.clues[i].read = r)); if (has("searched")) for (const i of s.searched as number[]) w.searched.add(i);
  if (has("deal") && w.deal) { const q = s.deal as O; w.deal.known = q.known as boolean; w.deal.hint = new Set(q.hint as string[]); (q.proofs as O[]).forEach((p, i) => Object.assign(w.deal!.proofs[i], p)); }
  if (has("fumes") && w.fumes && s.fumes) Object.assign(w.fumes, structuredClone(s.fumes)); if (has("seen")) w.squad.seen = new Set(s.seen as number[]); if (has("groups")) w.squad.groups = (s.groups as O[]).map((q) => ({ ...q, door: w.sp.doors[q.d as number], how: "open", t: 0, room: 0, tries: 0 })) as unknown as typeof w.squad.groups; if (has("drops")) w.drops = (s.drops as O[]).map((q) => { const A = w.anchors[q.a as number]; return { ...q, a: A, to: A.holes[q.to as number], t: 0 }; }) as unknown as typeof w.drops;
  if (has("puffs")) { w.gas.puffs.length = 0; for (const p of s.puffs as number[][]) w.gas.puffs.push({ x: p[0], y: p[1], z: p[2], vx: p[3], vz: p[4], t: p[5], life: p[6], r: p[7], room: p[8], seed: p[9], k: p[10], low: p[11], ...(p[11 + 1] ? { s: true } : {}) }); }
}
function body(w: World, a: Actor, s: O, c: O, mine: boolean): void {
  const q = a as unknown as O; for (const k of HOST) if (k in c) q[k] = c[k] === null ? (undefined as unknown as J) : c[k];
  if ("seat" in c && !mine) a.seat = (structuredClone(s.seat) as unknown as Actor["seat"]) ?? null; if ("nest" in c) a.nest = (c.nest as unknown as Actor["nest"]) ?? undefined; if ("zap" in c) { const z = s.zap as unknown as Actor["zap"] | null; if (!z) a.zap = undefined; else if (a.zap && a.zap.by === z.by && Math.abs(a.zap.t - z.t) < 0.8) { const { t, lie } = a.zap; a.zap = { ...z, t, lie }; } else a.zap = { ...z, lie: (z.how === "front" || z.how === "back") && z.t > 0.9 ? 1 : 0 }; } if ("dents" in c) a.dents = c.dents as unknown as Actor["dents"]; if ("brain" in c && a.brain && s.brain) Object.assign(a.brain, s.brain);
  if ("rag" in c) { const r = s.rag as O | null; if (!r) { a.rag = null; if (a.far) a.far.rag = undefined; } else { const p = r.p as number[]; if (!a.rag) a.rag = { p: Float64Array.from(p), q: Float64Array.from(p), size: r.size as number, still: 0, t: 3, asleep: r.asleep as boolean, dx: 0, dz: 0 }; a.rag.tied = r.tied as boolean; a.rag.asleep = r.asleep as boolean; (a.far ??= { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: 0 }).rag = p; } }
  if (mine && "rag" in c && !s.rag && a.hp > 0) { a.x = a.px = s.x as number; a.y = a.py = s.y as number; a.z = a.pz = s.z as number; } // 살아나면 업혀 온 자리에서 일어난다
  if (mine) { if ("guns" in c && a.guns.every((g) => !g) !== (s.guns as J[]).every((g) => !g)) a.guns = structuredClone(s.guns) as unknown as Actor["guns"]; return; }
  a.far = { x: s.x as number, y: s.y as number, z: s.z as number, yaw: s.yaw as number, pitch: s.pitch as number, rag: a.far?.rag };
  for (const k of OWN) if (k in c && k !== "x" && k !== "y" && k !== "z" && k !== "yaw" && k !== "pitch") q[k] = c[k] === null ? (undefined as unknown as J) : c[k];
  if ("guns" in c) a.guns = structuredClone(s.guns) as unknown as Actor["guns"]; if ("climb" in c) a.climb = (structuredClone(s.climb) as unknown as Actor["climb"]) ?? null;
  if ("rope" in c) { const r = s.rope as O | null; if (!r) a.rope = undefined; else { const A = w.anchors[r.a as number]; a.rope = { ...(r as unknown as NonNullable<Actor["rope"]>), a: A, to: (r.to as number) >= 0 ? A.holes[r.to as number] : undefined }; } }
  if ("order" in c) a.order = (s.order as unknown as Actor["order"]) ?? undefined; if ("fight" in c) w.squad.mem.set(a.id, { target: s.fight ? 0 : -1 } as never);
}
export function applyPurse(w: World, p: O): void { if (p.left) w.left = { ...(p.left as unknown as World["left"]) }; if (typeof p.kits === "number") w.kits = p.kits; if ("haul" in p) { const h = p.haul as O | null; if (!h) w.haul = null; else if (w.haul && w.haul.id === h.id && !w.haul.to === !h.to) w.haul.t = Math.max(w.haul.t, h.t as number); else w.haul = h as unknown as World["haul"]; } }

/** 손님이 방장에게 알리는 제 몸. */
export function self(w: World): O { const a = w.me, q = a as unknown as O, o: O = {}; for (const k of OWN) o[k] = typeof q[k] === "number" ? r3(q[k] as number) : q[k] ?? null; o.guns = plain(a.guns); o.climb = plain(a.climb); o.rope = rope(a); o.hands = w.hands; o.stick = w.bot ? [w.stick.turn, w.stick.go, r3(w.bot.yaw), w.stick.side ?? 0, w.stick.up ?? 0, w.stick.on ? 1 : 0] : null; return o; }
/** 방장이 받은 손님의 몸을 옮겨 적는다. s는 온전한 것, c는 이번에 달라진 것. */
export function wear(w: World, a: Actor, s0: O, c: O): void {
  const d: O = {}; for (const k in c) d[k] = s0[k];
  if (a.hp <= 0) return; const q = a as unknown as O, num = (v: J) => typeof v !== "number" || Number.isFinite(v); const f = (a.far ??= { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: a.pitch }), P = new Set<string>(["x", "y", "z", "yaw", "pitch"]); for (const k of OWN) if (k in d && num(d[k])) { if (P.has(k)) (f as unknown as O)[k] = d[k]; else q[k] = d[k] === null ? (undefined as unknown as J) : d[k]; }
  if ("guns" in d) a.guns = structuredClone(d.guns) as unknown as Actor["guns"]; if ("climb" in d) a.climb = (structuredClone(d.climb) as unknown as Actor["climb"]) ?? null; if ("rope" in d) { const r = d.rope as O | null, A = r && w.anchors[r.a as number]; a.rope = r && A ? { ...(r as unknown as NonNullable<Actor["rope"]>), a: A, to: (r.to as number) >= 0 ? A.holes[r.to as number] : undefined } : undefined; }
  const s = w.seats.find((o) => o.me === a); if (s) { if ("hands" in d) s.hands = !!d.hands; if (Array.isArray(d.stick) && s.bot) { s.stick.turn = d.stick[0] as number; s.stick.go = d.stick[1] as number; s.stick.side = (d.stick[3] as number) ?? 0; s.stick.up = (d.stick[4] as number) ?? 0; s.stick.on = !!d.stick[5]; if (!s.bot.fly) s.bot.yaw = d.stick[2] as number; } const l = s.trail[s.trail.length - 1]; if (!l || Math.hypot(l.x - a.x, l.y - a.y, l.z - a.z) > 0.35) { s.trail.push({ x: a.x, y: a.y, z: a.z }); if (s.trail.length > 60) s.trail.shift(); } }
}
