// 손이 닿는 곳: 닫힌 문이나 벽 너머의 사람과 물건에는 아무 일도 할 수 없고, 문을 열면 할 수 있다. 사람은 열린 문짝에 끼지 않는다
import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { command } from "../src/sim/squad";
import { World } from "../src/sim/world";
import { seatOf } from "../src/render/fit";
const IDLE = { mx: 0, mz: 0, yaw: 0, pitch: 0, run: false, crouch: false, lean: 0, jump: false, fire: false, ads: false } as never;
const put = (a: object, x: number, y: number, z: number) => Object.assign(a, { x, y, z, px: x, py: y, pz: z, vx: 0, vz: 0 });
const face = (w: World, c: { x: number; y: number; z: number }) => { const m = w.me, e = w.eye(m); m.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z)); m.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z)); };
/** 문에서 가장 먼 바깥. */
const far = (w: World) => { const N = w.nav; let b = 0, d = 0; for (let i = 0; i < N.x.length; i++) if (N.room[i] < 0 && N.y[i] < 0.1) { const q = Math.min(...w.sp.doors.map((D) => Math.hypot(D.def.x - N.x[i], D.def.z - N.z[i]))); if (q > d) (d = q), (b = i); } return { x: N.x[b], y: N.y[b], z: N.z[b] }; };
const bare = (m: string, mates = 0) => { const w = new World(m, { ...KIT, mates }, 3), c = far(w); for (const a of w.actors) if (a !== w.me && a.side !== "cop") { put(a, c.x, c.y, c.z); a.nest = undefined; } return w; };
/** 문의 한쪽에서 d만큼, 옆으로 s만큼 떨어진 자리. 벽이나 가구 속이면 없다. */
const by = (w: World, D: World["sp"]["doors"][0], side: number, d: number, s: number) => { const q = D.def.axis === "x" ? { x: D.def.x + s, z: D.def.z + side * d } : { x: D.def.x - side * d, z: D.def.z + s }; return w.sp.blocked(q.x, D.def.y, q.z, 0.2, 1.6) ? null : { ...q, y: D.def.y }; };
for (const m of ["house", "motel", "cold", "bank", "dye"]) describe(m, () => {
  it("닫힌 문 너머의 민간인과 항복한 용의자는 묶을 수 없고, 문을 열면 묶을 수 있다", () => {
    const w = bare(m), me = w.me, civ = w.actors.find((a) => a.side === "civ")!, sus = w.actors.find((a) => a.side === "sus")!; const home = far(w); let shut = 0, open = 0, tries = 0; sus.guns = [null, null, null];
    for (const D of w.sp.doors) for (const side of [1, -1]) for (const s of [-0.5, 0, 0.5]) for (const b of [civ, sus]) {
      const p = by(w, D, side, 0.6, 0), q = by(w, D, -side, 0.7, s); if (!p || !q) continue; put(me, p.x, p.y, p.z); put(b, q.x, q.y, q.z); b.pose = b === civ ? "cower" : "kneel"; b.safe = false; D.open = D.to = 0; face(w, w.chest(b)); tries++; expect(["cuff", "haul", "treat"], `${m} ${D.def.name} ${side} ${s}`).not.toContain(w.focus().k); shut++;
      D.open = D.to = side; if (w.focus().k === "cuff") open++; D.open = D.to = 0; put(b, home.x, home.y, home.z);
    }
    expect(shut).toBeGreaterThan(20); expect(open / tries).toBeGreaterThan(0.5);
  });
  it("벽 너머의 사람, 스위치, 옷장에도 손이 닿지 않는다", () => {
    const w = bare(m), me = w.me, civ = w.actors.find((a) => a.side === "civ")!, N = w.nav; for (const D of w.sp.doors) D.open = D.to = 0; let n = 0, r = 7; const R = (k: number) => { r = (r * 16807) % 2147483647; return r % k; };
    for (let i = 0; i < 4000; i++) { const a = R(N.x.length); if (N.room[a] < 0) continue; const ang = R(628) / 100, L = 0.7 + R(90) / 100, k = N.near(N.x[a] + Math.cos(ang) * L, N.y[a], N.z[a] + Math.sin(ang) * L, 1); if (k < 0 || N.room[k] === N.room[a] || N.door[k] >= 0 || N.door[a] >= 0) continue;
      const way = N.path({ x: N.x[a], y: N.y[a], z: N.z[a] }, { x: N.x[k], y: N.y[k], z: N.z[k] }, () => -1); if (way && way.length < 4) continue; put(me, N.x[a], N.y[a], N.z[a]); put(civ, N.x[k], N.y[k], N.z[k]); civ.pose = "cower"; civ.safe = false; face(w, w.chest(civ)); expect(w.focus().k, `${m} ${N.x[a]},${N.z[a]} → ${N.x[k]},${N.z[k]}`).not.toBe("cuff"); n++; }
    expect(n).toBeGreaterThan(5);
  });
});
it("가구 너머의 사람에게는 손이 닿는다", () => { const w = bare("motel"), i = w.map.def.props.findIndex((p) => /counter|desk|table/.test(p.m) && !/lamp/.test(p.m)); expect(i).toBeGreaterThanOrEqual(0); const q = w.map.def.props[i], a = w.sp.walled({ x: q.x, y: (q.y ?? 0) + 1.6, z: q.z }, { x: q.x, y: (q.y ?? 0) + 0.1, z: q.z }); expect(a).toBe(false); });
it("팀원도 닫힌 문 너머에서 묶지 않고, 문을 열고 들어가 묶는다", () => {
  for (const name of ["욕실", "서재"]) { const w = bare("house", 2), D = w.sp.doors.find((d) => d.def.name?.includes(name) && !d.locked); if (!D) continue; const side = by(w, D, 1, 0.7, 0) && by(w, D, -1, 0.5, 0) ? 1 : 0; if (!side) continue; const b = w.actors.find((a) => a.side === "civ")!, l = w.actors.filter((a) => a.side === "cop" && a !== w.me), p = by(w, D, 1, 0.5, 0)!, q = by(w, D, -1, 0.5, 0)!;
    put(b, q.x, q.y, q.z); b.pose = "cower"; b.safe = false; put(w.me, p.x, p.y, p.z); put(l[0], p.x, p.y, p.z); l[0].yaw = 0; D.open = D.to = 0; w.squad.pick = 0; command(w, { k: "cuff", id: b.id }); let opened = false; for (let i = 0; i < 60 * 20 && !b.safe; i++) { w.step({ ...(IDLE as object), yaw: w.me.yaw } as never); w.ev.length = 0; if (Math.abs(D.open) > 0.3) opened = true; if (b.safe) expect(opened, D.def.name).toBe(true); } }
});
it("문을 지나 어느 쪽으로 가든 열린 문짝에 끼지 않는다", () => {
  for (const m of ["house", "motel", "cold", "bank", "dye"]) { const w = bare(m, 1), N = w.nav, a = w.actors.find((q) => q.side === "cop" && q !== w.me)!; for (const q of w.actors) if (q.side === "sus") Object.assign(q, { hp: 0, pose: "dead" }); let runs = 0, r = 11; const R = (k: number) => { r = (r * 16807) % 2147483647; return r % k; }; const bad: string[] = [];
    for (const D of w.sp.doors) for (const side of [1, -1]) { if (D.locked || D.wedged) continue; const p = by(w, D, side, 1, 0) ?? by(w, D, side, 0.7, 0); if (!p) continue; let to = -1; for (let i = 0; i < 60 && to < 0; i++) { const ang = R(628) / 100, k = N.near(D.def.x + Math.cos(ang) * 2, D.def.y, D.def.z + Math.sin(ang) * 2, 2); if (k >= 0 && w.sp.side(D, N.x[k], N.z[k]) === -side && Math.abs(N.y[k] - D.def.y) < 0.1) to = k; } if (to < 0) continue;
      for (const q of w.sp.doors) q.open = q.to = 0; put(a, p.x, p.y, p.z); Object.assign(a, { pose: "stand", hp: 100, stun: 0, busy: 0 }); Object.assign(a.nav, { path: [], t: -9, stuck: 0, jam: 0, slip: -9 }); const goal = { x: N.x[to], y: N.y[to], z: N.z[to] }; a.order = { k: "hold", p: goal, yaw: 0 }; let t = 0, rub = 0, worst = 0; for (; t < 60 * 9; t++) { const l = Math.abs(D.open) > 0.1 ? w.sp.toLeaf(D, a.x, a.z) : null; worst = Math.max(worst, (rub = l && l.l < 0.2 && l.k > 0 && l.k < 1 ? rub + 1 : 0)); w.step({ ...(IDLE as object), yaw: w.me.yaw } as never); w.ev.length = 0; w.phase = "play"; if (Math.hypot(a.x - goal.x, a.z - goal.z) < 0.5) break; } runs++; if (t >= 60 * 9 || worst > 45) bad.push(`${m} ${D.def.name} ${side} → ${goal.x.toFixed(1)},${goal.z.toFixed(1)} 나 ${a.x.toFixed(1)},${a.z.toFixed(1)}`); }
    expect(runs).toBeGreaterThan(8); expect(bad).toEqual([]); }
}, 60000);
it("총이 아닌 것을 든 대원의 불빛 자리를 물어도 멈추지 않는다", () => { for (const k of ["cat", "ram", "halligan", "picks", "charge", "cuffs", ""]) expect(() => seatOf(k as never, undefined), k).not.toThrow(); });
