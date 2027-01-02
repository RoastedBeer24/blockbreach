// 팀원의 눈치: 명령이 없어도 하는 일. 맞으면 그쪽을 보며 숨고, 적이 사라진 자리를 지키고, 방에 들어서면 흩어져 구석을 보고, 열린 옆방을 확인하고, 닫힌 문에 미리 붙는다.
// 닫힌 문은 스스로 열지 않는다. "대기"나 자리를 정해 준 사람은 그 자리를 지킨다.
import { shieldy } from "./arms";
import { clamp, damp, dist2, dist3, turnTo, v3, wrap, yawTo, type V3 } from "./math";
import { beyond, calmAt, relieve, stackSlots, unseen, type Breach } from "./squad";
import { DT, type Actor, type World } from "./world";

export interface Flow { room: number; since: number; at: V3; posts: Map<number, V3>; sweep: number; /** 가만히 선 시간 */ still: number; /** 자리를 다시 나눌 수 있는 때 */ redo: number; /** 옆방을 보고 돌아오는 때 */ back?: number }
const ready = (w: World, a: Actor): boolean => !a.man && a.hp > 0 && a.pose === "stand" && a.order?.k === "follow" && a.stun <= 0 && a.pain <= 0 && (w.squad.mem.get(a.id)?.target ?? -1) < 0;
/** 그 사람을 따르는, 손이 빈 팀원. */
const hands = (w: World, me: Actor): Actor[] => w.actors.filter((a) => a.side === "cop" && ready(w, a) && Math.abs(a.y - me.y) < 1.2 && dist2(a, me) < 9 && (!w.crew || w.men().every((m) => dist2(m, a) >= dist2(me, a) - 0.01)));
const spot = (w: World, n: number): V3 => v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]);

/** 팀원이 적에게 맞았다: 쏜 쪽을 알아챈다. 보이면 바로 맞선다. */
export function struck(w: World, a: Actor, by: Actor): void {
  const m = w.squad.mem.get(a.id); if (!m || a.hp <= 0) return; m.alarm = { p: v3(by.x, by.y, by.z), t: w.t }; w.squad.heat = { p: v3(by.x, by.y, by.z), t: w.t };
  if (m.target < 0 && dist3(a, by) < 20 && w.sp.clear(w.eye(a), w.chest(by)) && w.gunOf(by)) { m.target = by.id; m.react = w.rng.range(0.25, 0.45); m.quiet = 0; m.last = null; }
}
/** 총소리를 들었다: 손이 빈 둘이 그쪽을 본다. */
export function heard(w: World, p: V3): void {
  w.squad.heat = { p: v3(p.x, p.y, p.z), t: w.t }; let n = 0; for (const a of w.actors.filter((q) => q.side === "cop" && !q.man && q.hp > 0 && dist3(q, p) < 18).sort((x, y) => dist3(x, p) - dist3(y, p))) { const m = w.squad.mem.get(a.id); if (!m || m.target >= 0 || n >= 2) continue; n++; m.watch = yawTo(a.x, a.z, p.x, p.z); m.watchT = w.t + 3; }
}
/** 방금 맞은 사람과 적을 놓친 사람이 하는 일. 하고 있으면 참. */
export function stepWits(w: World, a: Actor): boolean {
  const m = w.squad.mem.get(a.id)!, o = a.order?.k; if (o === "cuff" || o === "treat" || o === "chore" || o === "mend" || o === "snipe" || o === "rope" || o === "idle") return false;
  const A = m.alarm; if (A && w.t - A.t < 2.6) { // 쏜 쪽으로 돌아서며 몸을 숨긴다
    a.aiming = true; const e = v3(A.p.x, A.p.y + 1.5, A.p.z); w.aimAt(a, v3(A.p.x, A.p.y + 1.25, A.p.z), 11); a.crouch = damp(a.crouch, 1, 8, DT);
    if (w.t > (m.covT ?? 0)) { m.covT = w.t + 1.6; m.cov = covert(w, a, e); } if (m.cov) { if (w.go(a, m.cov, 3, 0.2, false) || a.nav.fail) m.cov = null; } else w.halt(a); return true;
  }
  const L = m.last; if (L && w.t - L.t < 5.5 && (o === "follow" || o === "hold") && dist2(a, w.me) < 7.5) { // 사라진 자리를 겨눈 채 기다린다
    a.aiming = true; w.halt(a); w.aimAt(a, v3(L.p.x, L.p.y + 1.25, L.p.z), 6); a.crouch = damp(a.crouch, 0.7, 5, DT); if (L.t && w.t - L.t > 0.5 && !m.told) { m.told = true; relieve(w, a, -1); } return true;
  }
  m.told = false; return false;
}
/** 그 눈에서 보이지 않는 가까운 자리. */
function covert(w: World, a: Actor, e: V3): V3 | null {
  let best: V3 | null = null, bs = 0; const l = w.nav.inRoom(w.roomOf(a)); for (let i = 0; i < 26 && l.length; i++) { const p = spot(w, w.rng.pick(l)), d = dist2(a, p); if (d > 3.2 || d < 0.3 || Math.abs(p.y - a.y) > 0.4 || w.actors.some((b) => b !== a && b.hp > 0 && dist2(b, p) < 0.55)) continue; const s = (w.sp.clear(v3(p.x, p.y + 1.1, p.z), e) ? 0 : 1.5) + (w.sp.clear(v3(p.x, p.y + 1.5, p.z), e) ? 0 : 0.5) - d * 0.25; if (s > bs) (bs = s), (best = p); } return best;
}
/** 싸움이 벌어진 쪽이 보이는, 이끄는 사람 곁의 자리. 사선을 막지 않는다. */
export function support(w: World, a: Actor): V3 | null {
  const H = w.squad.heat, me = w.me, m = w.squad.mem.get(a.id)!; if (!H || w.t - H.t > 5 || Math.abs(H.p.y - me.y) > 1.5 || dist2(H.p, me) > 15 || w.roomOf(me) < 0) return null; if (m.supT && w.t < m.supT) return m.sup ?? null; m.supT = w.t + 1.3; m.sup = null;
  const t = v3(H.p.x, H.p.y + 1.3, H.p.z), y = yawTo(me.x, me.z, H.p.x, H.p.z); let bs = -1; for (let i = 0; i < 30; i++) { const n = w.nav.near(me.x + w.rng.range(-3.6, 3.6), me.y, me.z + w.rng.range(-3.6, 3.6), 1); if (n < 0 || w.nav.door[n] >= 0) continue; const p = spot(w, n), d = dist2(p, me); if (d < 0.8 || w.roomOf(p as Actor) !== w.roomOf(me) || !w.sp.clear(v3(me.x, me.y + 1, me.z), v3(p.x, p.y + 1, p.z)) || w.actors.some((b) => b !== a && b.side === "cop" && dist2(b, p) < 0.7)) continue; if (Math.abs(wrap(yawTo(me.x, me.z, p.x, p.z) - y)) < 0.5) continue; const s = (w.sp.clear(v3(p.x, p.y + 1.5, p.z), t) ? 1.2 : 0) + (w.sp.clear(v3(p.x, p.y + 0.6, p.z), t) ? 0 : 0.8) - d * 0.12 - dist2(a, p) * 0.15; if (s > bs) (bs = s), (m.sup = p); } return m.sup ?? null;
}
/** 이끄는 사람의 눈앞을 가리는 자리인가. */
const blocks = (me: Actor, p: V3): boolean => { const d = dist2(p, me); return d < 1.1 || (d < 3 && Math.abs(wrap(yawTo(me.x, me.z, p.x, p.z) - me.yaw)) < 0.75); };
/** 방에 들어서면 저마다 맡을 자리: 서로 떨어져, 벽을 등지고, 아직 안 본 문을 보는 곳. */
function settle(w: World, me: Actor, r: number, l: Actor[]): Map<number, V3> {
  const o = new Map<number, V3>(), D = w.sp.doors.filter((d) => Math.abs(d.def.y - me.y) < 1 && dist2(d.def, me) < 9), cells = w.nav.inRoom(r).filter((n) => Math.abs(w.nav.y[n] - me.y) < 0.4 && w.nav.door[n] < 0), f = me.yaw; if (cells.length < 160) return o;
  for (const a of l) {
    let best: V3 | null = null, bs = -9; for (let i = 0; i < 40; i++) {
      const p = spot(w, w.rng.pick(cells)), d = dist2(p, me); if (d < 1.2 || d > 5.5 || D.some((q) => dist2(q.def, p) < 0.95) || !w.sp.clear(v3(me.x, me.y + 1.2, me.z), v3(p.x, p.y + 1.2, p.z))) continue; let s = -dist2(a, p) * 0.14;
      for (const q of o.values()) s -= Math.max(0, 2.6 - dist2(q, p)) * 0.9; if (blocks(me, p)) continue; if (d < 5 && Math.abs(wrap(yawTo(me.x, me.z, p.x, p.z) - f)) < 0.35) s -= 1.2;
      let wall = 0; for (let k = 0; k < 4; k++) if (w.sp.ray(v3(p.x, p.y + 1.2, p.z), v3([1, -1, 0, 0][k], 0, [0, 0, 1, -1][k]), 0.9)) wall++; s += Math.min(2, wall) * 0.45;
      for (const q of D) { const n = beyond(w, q, w.sp.side(q, p.x, p.z)); if (n >= 0 && !w.squad.seen.has(n) && w.sp.clear(v3(p.x, p.y + 1.4, p.z), v3(q.def.x + (p.x - q.def.x) * 0.15, q.def.y + 1.3, q.def.z + (p.z - q.def.z) * 0.15))) s += 0.5; }
      if (s > bs) (bs = s), (best = p);
    } if (best) o.set(a.id, best);
  } return o;
}
/** 0.3초마다: 이끄는 사람마다 그 곁의 팀원이 할 일을 고른다. */
export function initiative(w: World, dt: number): void {
  const S = w.squad; for (const me of w.men()) {
    const r = w.roomOf(me), l = hands(w, me); let F = S.flow.get(me.id); if (!F || F.room !== r || Math.abs(F.at.y - me.y) > 1) { F = { room: r, since: w.t, at: v3(me.x, me.y, me.z), posts: new Map(), sweep: w.t + 1.6, still: 0, redo: 0 }; S.flow.set(me.id, F); }
    F.still = Math.hypot(me.vx, me.vz) < 0.25 && !me.climb && !me.rope ? F.still + dt : 0; if (r < 0 || !l.length || me.rope) { F.posts.clear(); continue; }
    const R = w.map.def.rooms[r].rects, wide = R.some((q) => Math.min(q[2] - q[0], q[3] - q[1]) > 2.6);
    if (F.back) { if (w.t < F.back && F.still > 0) continue; F.back = undefined; F.posts.clear(); }
    if (wide && w.t - F.since > 0.7) {
      const gone = dist2(F.at, me) > 3 || (w.t > F.redo && l.some((a) => blocks(me, a))); if (!F.posts.size || gone || l.some((a) => !F!.posts.has(a.id) && F!.posts.size < 4)) { F.at = v3(me.x, me.y, me.z); F.redo = w.t + 2.4; F.posts = settle(w, me, r, l); }
      if (w.t > F.sweep) { F.sweep = w.t + 1.1; const p = unseen(w, r, w.cops().filter((c) => w.roomOf(c) === r)); if (p && dist2(p, me) < 5.5 && !blocks(me, p)) { const a = [...l].sort((x, y) => dist2(x, p) - dist2(y, p))[0]; F.posts.set(a.id, p); F.sweep = w.t + 2.6; } }
    } else if (!wide) F.posts.clear();
    if (w.t < S.restT || S.groups.length || w.link || F.still < 1.8 || me.ads > 0.4 || !calmAt(w, me) || w.t - (S.heat?.t ?? -99) < 5) continue;
    // 서 있는 동안: 열린 옆방은 둘이 가서 보고, 코앞의 닫힌 문에는 미리 붙어 신호를 기다린다
    if (F.still > 2.4 && l.length > 1) { const p = gap(w, me, r); if (p) { const two = [...l].sort((x, y) => dist2(x, p[0]) - dist2(y, p[0])).slice(0, 2); two.forEach((a, i) => F!.posts.set(a.id, p[i] ?? p[0])); F.redo = F.sweep = w.t + 5; F.back = w.t + 5; w.say(two[0], "unseen", true); continue; } }
    for (const d of w.sp.doors) {
      if (Math.abs(d.def.y - me.y) > 1 || S.auto.has(d.i)) continue; const open = Math.abs(d.to) > 0.5 || d.broken, L = dist2(d.def, me); if (L > (open ? 5.5 : 2.6)) continue; const side = w.sp.side(d, me.x, me.z), n = beyond(w, d, side); if (n < 0 || S.seen.has(n) || S.hot.has(n) || beyond(w, d, -side) !== r) continue;
      if (open ? F.still < 2.6 || l.length < 2 : F.still < 2 || (d.trap?.known ?? false)) continue; const many = open ? 2 : Math.min(3, l.length), P = stackSlots(w, d, side, many); if (P.length < Math.min(2, many)) continue; S.auto.add(d.i);
      const who: Actor[] = []; for (const p of P) { const a = l.filter((q) => !who.includes(q)).sort((x, y) => dist2(x, p) - dist2(y, p))[0]; if (a) who.push(a); } const lead = who.findIndex((a) => shieldy(a.gear)); if (lead > 0) [who[0], who[lead]] = [who[lead], who[0]];
      const g: Breach = { door: d, side, ids: who.map((a) => a.id), how: "open", hold: !open, stage: "stack", t: 0, room: n, tries: 0, own: me.id }; g.worker = (who.find((a) => !shieldy(a.gear)) ?? who[0]).id; who.forEach((a, i) => { a.order = { k: "stack", p: P[i], yaw: yawTo(P[i].x, P[i].z, d.def.x, d.def.z), g }; }); S.groups.push(g); w.say(who[0], open ? "ajar" : "stack", true); break;
    }
  }
  // 스스로 붙은 문에서 이끄는 사람이 멀어지거나 직접 열고 들어가면 도로 따라간다
  for (const g of S.groups) if (g.own !== undefined && (g.stage === "stack" || g.stage === "ready")) { const me = w.actors[g.own], open = Math.abs(g.door.to) > 0.5 || g.door.broken; if (!me || me.hp <= 0 || dist2(me, g.door.def) > 5.5 || Math.abs(me.y - g.door.def.y) > 1.2 || (g.hold && open)) { for (const i of g.ids) { const a = w.actors[i]; if (a.order?.k === "stack" && a.order.g === g) a.order = { k: "follow" }; } g.stage = "done"; if (!open) S.auto.delete(g.door.i); } }
}
/** 문 없이 트인 채 아직 안 가 본 옆방: 들어가 볼 두 자리. */
function gap(w: World, me: Actor, r: number): V3[] | null {
  const e = w.eye(me); for (const [i, R] of w.map.def.rooms.entries()) { if (i === r || w.squad.seen.has(i) || w.squad.hot.has(i) || Math.abs(R.y - me.y) > 0.6) continue; const o: V3[] = []; for (const n of w.nav.inRoom(i)) { const p = spot(w, n), d = dist2(p, me); if (d > 5 || d < 1.4 || w.nav.door[n] >= 0 || Math.abs(p.y - me.y) > 0.4 || o.some((q) => dist2(q, p) < 1.3) || !w.sp.clear(e, v3(p.x, p.y + 1.1, p.z))) continue; if (!R.rects.some((q) => p.x > q[0] + 0.6 && p.x < q[2] - 0.6 && p.z > q[1] + 0.6 && p.z < q[3] - 0.6)) continue; const way = w.nav.path(me, p, (k) => (Math.abs(w.sp.doors[k].to) > 0.5 || w.sp.doors[k].broken ? 0 : -1)); if (way && way.length < 45) o.push(p); if (o.length > 1) break; } if (o.length) return o; } return null;
}
/** 따라가는 사람이 설 자리: 싸움이 있으면 받쳐 줄 자리, 방 안이면 맡은 자리. 없으면 줄지어 따라간다. */
export function place(w: World, a: Actor): V3 | null {
  const s = support(w, a); if (s) return s; const F = w.squad.flow.get(w.me.id), p = F?.posts.get(a.id); return p && F!.room === w.roomOf(w.me) && dist2(p, w.me) < 7 ? p : null;
}
void clamp; void turnTo;
