import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { yawTo } from "../src/sim/math";
import { IDLE, World } from "../src/sim/world";

/** 거실에서 용의자와 마주 선다. */
function meet(seed: number, slot: number, d = 1): { w: World; a: World["me"]; hit: (n?: number) => void } {
  const w = new World("house", { ...KIT, mates: 0 }, seed), me = w.me, a = w.actors.find((q) => q.side === "sus" && q.model !== "sus_heavy")!; w.god = true;
  w.actors.filter((q) => q !== me && q !== a).forEach((q) => { q.safe = true; q.x = -3; q.z = 16; q.y = 0; }); Object.assign(a, { x: 12, y: 0, z: 8.4, yaw: Math.PI, pose: "stand", stun: 3 }); Object.assign(me, { x: 12, y: 0, z: 8.4 + d, slot });
  const yaw = yawTo(me.x, me.z, a.x, a.z); return { w, a, hit: (n = 40) => { w.strike(me); for (let i = 0; i < n; i++) w.step({ ...IDLE, yaw }); } };
}
describe("근접 공격", () => {
  it("개머리판과 탄창은 비틀거리게만 하고 죽이지 않는다", () => { for (const slot of [0, 1]) { const { a, hit } = meet(2, slot); a.stun = 0; hit(); expect(a.hp).toBeLessThan(100); expect(a.stun > 0.5 || a.pose !== "stand").toBe(true); for (let i = 0; i < 12; i++) hit(); expect(a.hp).toBeGreaterThan(0); } });
  it("나이프는 피를 내고 쓰러뜨릴 수 있다", () => { const { w, a, hit } = meet(2, 3); a.stun = 0; hit(12); const body = w.ev.find((e) => e.t === "body"); expect(body && body.t === "body" && !body.armor).toBe(true); for (let i = 0; i < 5; i++) hit(); expect(a.hp).toBe(0); });
  it("팔이 닿지 않으면 맞지 않는다", () => { const { a, hit } = meet(3, 0, 2.4); hit(); expect(a.hp).toBe(100); });
  it("휘두르는 동안에는 쏘지 못하고, 한 번에 한 번만 휘두른다", () => { const { w } = meet(4, 0), me = w.me, n = me.guns[0]!.load; expect(w.strike(me)).toBe(true); expect(w.strike(me)).toBe(false); for (let i = 0; i < 20; i++) w.step({ ...IDLE, yaw: 0, fire: true }); expect(me.guns[0]!.load).toBe(n); });
  it("본부에서는 사람을 치지 못한다", () => { const w = new World("hq", KIT, 1), me = w.me, c = w.actors.find((a) => a.name === "국장")!; Object.assign(me, { x: c.x, y: c.y, z: c.z + 0.9 }); w.strike(me); for (let i = 0; i < 40; i++) w.step({ ...IDLE, yaw: 0 }); expect(c.hp).toBe(100); });
});
