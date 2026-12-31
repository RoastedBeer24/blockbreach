import { describe, expect, it } from "vitest";
import { KIT, type AmmoId, type GunId } from "../src/sim/arms";
import { fwd, v3, type V3 } from "../src/sim/math";
import { COUNT } from "../src/sim/ragdoll";
import { IDLE, World } from "../src/sim/world";

const face = (gun: GunId, ammo: AmmoId, part: "chest" | "leg" | "arm", vest: "none" | "soft" = "none", seed = 2, d = 2) => {
  const w = new World("house", { ...KIT, mates: 0 }, seed), me = w.me, a = w.actors.find((q) => q.side === "sus")!; w.god = true; w.actors.filter((q) => q !== me && q !== a).forEach((q) => { q.safe = true; q.x = -3; q.z = 16; q.y = 0; });
  me.guns[0] = { id: gun, ammo, load: 9, chamber: true, mags: [9] }; Object.assign(a, { x: 9.8, y: 0, z: 9.1, yaw: -Math.PI / 2, pose: "stand", vest, vx: 0, vz: 0 }); a.brain!.goal = null; Object.assign(me, { x: 9.8 + d, y: 0, z: 9.1 });
  const e = w.eye(me), c = part === "chest" ? w.chest(a) : v3(a.x, a.y + 0.45, a.z), l = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); w.shoot(me, v3((c.x - e.x) / l, (c.y - e.y) / l, (c.z - e.z) / l)); return { w, a };
};
describe("맞은 몸", () => {
  it("가까운 산탄은 맨몸을 바로 쓰러뜨린다", () => { for (let s = 1; s < 8; s++) expect(face("r870", "buck", "chest", "none", s).a.hp).toBe(0); });
  it("방탄조끼가 막아도 한동안 싸우지 못한다", () => { const { w, a } = face("r870", "buck", "chest", "soft"); expect(a.hp).toBeGreaterThan(0); expect(a.pain).toBeGreaterThan(1.2); const t = w.t; for (let i = 0; i < 60; i++) w.step({ ...IDLE, yaw: Math.PI / 2 }); expect(a.lastShot).toBeLessThan(t); });
  it("권총 한 발에도 아파하고 소리를 지른다", () => { const { w, a } = face("glock17", "9jhp", "chest"); expect(a.pain).toBeGreaterThan(0.5); expect(w.ev.some((e) => e.t === "say" && e.id === a.id)).toBe(true); });
  it("쓰러진 몸은 멈추고, 벽 속에 파묻히지 않는다", () => {
    let deep = 0, n = 0; for (let s = 1; s < 5; s++) { const w = new World("house", { ...KIT, mates: 0 }, s); w.god = true; for (let k = 0; k < 6; k++) { const l = w.nav.inRoom(w.rng.int(0, w.map.def.rooms.length - 1)); if (!l.length) continue; const i = w.rng.pick(l), a = w.actors.find((q) => q.side === "sus")!; Object.assign(a, { x: w.nav.x[i], y: w.nav.y[i], z: w.nav.z[i], yaw: w.rng.range(-3, 3), hp: 100, pose: "stand", rag: null, pain: 0, vx: 0, vz: 0 }); w.wound(a, w.me, "762", "head", true, 3, w.eye(a), fwd(w.rng.range(-3, 3))); for (let t = 0; t < 330; t++) w.step(IDLE); const r = a.rag!; expect(r.asleep).toBe(true);
      for (let q = 0; q < COUNT; q++) { const p: V3 = { x: r.p[q * 3], y: r.p[q * 3 + 1], z: r.p[q * 3 + 2] }; n++; expect(Number.isFinite(p.x + p.y + p.z)).toBe(true); w.sp.around(p.x, p.z, p.x + 0.001, p.z + 0.001, (b) => { if (p.x > b.x0 + 0.02 && p.x < b.x1 - 0.02 && p.y > b.y0 + 0.02 && p.y < b.y1 - 0.02 && p.z > b.z0 + 0.02 && p.z < b.z1 - 0.02) deep++; }); } } }
    expect(n).toBeGreaterThan(200); expect(deep).toBe(0);
  }, 30000);
});
describe("산탄과 문", () => {
  const blast = (name: string, spots: [number, number][]) => { const w = new World("house", { ...KIT, mates: 0 }, 3), d = w.sp.doors.find((q) => q.def.name === name)!, me = w.me; Object.assign(me, { x: d.def.x + 1, y: d.def.y, z: d.def.z }); me.guns[0] = { id: "r870", ammo: "buck", load: 9, chamber: true, mags: [] }; for (const [u, v] of spots) { const e = w.eye(me), T = v3(d.def.x, d.def.y + v, d.hz + u), l = Math.hypot(T.x - e.x, T.y - e.y, T.z - e.z); w.shoot(me, v3((T.x - e.x) / l, (T.y - e.y) / l, (T.z - e.z) / l)); } return { d, gone: [...d.cells].filter((c) => c === 0).length }; };
  it("실내 문은 한 발에 구멍이 나고 세 발이면 크게 뜯긴다", () => { expect(blast("서재문", [[0.45, 1.3]]).gone).toBeGreaterThan(2); expect(blast("서재문", [[0.45, 1.3], [0.4, 1.3], [0.5, 1.2]]).gone).toBeGreaterThan(9); });
  it("경첩 둘을 부수면 문짝이 떨어진다", () => { expect(blast("서재문", [[0.08, 1.05], [0.08, 1.85]]).d.fallen).toBe(true); });
  it("철문의 판은 뚫지 못한다", () => { expect(blast("차고 옆문", [[0.45, 1.3], [0.45, 1.3], [0.45, 1.3]]).gone).toBe(0); });
});
