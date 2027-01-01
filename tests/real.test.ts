import { describe, expect, it } from "vitest";
import { GUNS, KIT, type AmmoId, type GunId } from "../src/sim/arms";
import { v3 } from "../src/sim/math";
import { IDLE, World } from "../src/sim/world";

/** 서재와 부엌 앞 복도에서 벽이나 문 너머의 사람을 쏘아 본다. */
const shoot = (door: string | null, gun: GunId, ammo: AmmoId, n = 1) => {
  const w = new World("house", { ...KIT, mates: 0 }, 5), a = w.me, b = w.actors.find((q) => q.side === "sus")!; for (const q of w.actors) if (q !== a && q !== b) (q.x = 30), (q.z = 26);
  const d = w.sp.doors.find((q) => q.def.name === (door ?? "서재문"))!, z = door ? d.def.z : d.def.z - 0.72; a.x = 7.4; a.y = 0; a.z = z; b.x = 4.9; b.y = 0; b.z = z; b.vest = "none"; b.yaw = -Math.PI / 2; a.yaw = Math.PI / 2; a.guns[0] = { id: gun, ammo, load: 30, chamber: true, mags: [] };
  for (let i = 0; i < n; i++) w.shoot(a, v3(-1, -0.06, 0), v3(7.4, 1.25, z)); return { w, b, d };
};
describe("관통", () => {
  it("석고벽과 속 빈 문은 권총탄도 뚫는다", () => { for (const [g, m] of [["glock17", "9jhp"], ["glock17", "9fmj"], ["m4a1", "556fmj"]] as const) { expect(shoot(null, g, m).b.hp).toBeLessThan(100); expect(shoot("서재문", g, m).b.hp).toBeLessThan(100); } });
  it("강철 문은 할로포인트 권총탄을 막고 소총탄은 막지 못한다", () => { const go = (g: GunId, m: AmmoId) => { const w = new World("cold", KIT, 1), a = w.me, b = w.actors[1], d = w.sp.doors.find((q) => q.def.name === "냉동실 문")!; for (const q of w.actors) if (q !== a && q !== b) q.z = 19; Object.assign(a, { x: d.def.x, y: 0, z: d.def.z + 1 }); Object.assign(b, { x: d.def.x, y: 0, z: d.def.z - 1.2, vest: "none", helmet: 0 }); a.guns[0] = { id: g, ammo: m, load: 30, chamber: true, mags: [] }; w.shoot(a, v3(0, -0.04, -1), v3(a.x, 1.3, a.z)); return b.hp; }; expect(go("glock17", "9jhp")).toBe(100); expect(go("m4a1", "556fmj")).toBeLessThan(100); });
  it("뚫고 나온 탄은 약해진다", () => { const w = shoot(null, "m4a1", "556jhp").b, c = shoot("서재문", "m4a1", "556jhp").b; expect(w.hp).toBeGreaterThan(-20); expect(c.hp).toBeLessThan(w.hp + 40); });
});
describe("문", () => {
  it("거듭 맞은 판은 뜯겨 나가 너머가 보인다", () => { const { w, d } = shoot("서재문", "m4a1", "556fmj", 4); expect([...d.cells].some((c) => c === 0)).toBe(true); expect(w.sp.ray(v3(7.4, 1.25, d.def.z), v3(-1, -0.06, 0), 1.6)).toBe(null); });
  it("산탄으로 자물쇠를 쏘면 열린다", () => { const w = new World("house", KIT, 5), d = w.sp.doors[0], a = w.me; a.x = d.def.x; a.z = d.def.z + 1; a.y = 0; a.guns[0] = { id: "r870", ammo: "buck", load: 6, chamber: true, mags: [] }; for (let i = 0; i < 2; i++) w.shoot(a, v3(0.38, -0.28, -0.95), v3(d.def.x, 1.35, d.def.z + 1)); for (let i = 0; i < 60; i++) w.step(IDLE); expect(Math.abs(d.open)).toBeGreaterThan(0.5); });
});
describe("총과 몸", () => {
  it("탄이 남은 채 탄창을 갈면 약실의 한 발이 더해진다", () => { const w = new World("house", { ...KIT, mates: 0 }, 2), g = w.me.guns[0]!; w.god = true; g.load = 12; w.startReload(w.me); for (let i = 0; i < 260; i++) w.step(IDLE); expect(g.load).toBe(GUNS[g.id].mag + 1); expect(g.mags).toContain(11); });
  it("다리를 맞으면 느려진다", () => { const go = (hit: boolean) => { const w = new World("house", { ...KIT, mates: 0 }, 2), a = w.me; for (const b of w.actors) if (b !== a) (b.x = 30), (b.z = -8); a.x = 0; a.z = 20; a.y = 0; if (hit) w.wound(a, w.actors[1], "9fmj", "leg", true, 1, v3(0, 0.5, 20), v3(0, 0, -1)); a.bleed = 0; for (let i = 0; i < 120; i++) w.step({ ...IDLE, mz: -1, yaw: -1.57 }); return a.x; }; expect(go(true)).toBeLessThan(go(false) * 0.93); });
});
