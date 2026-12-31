import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { IDLE, World } from "../src/sim/world";
const make = () => { const w = new World("house", { ...KIT, main: "r870", ammo: "buck", mates: 0 }, 2); w.god = true; for (const a of w.actors) if (a !== w.me) (a.x = 30), (a.z = 26), (a.guns = [null, null, null]); return { w, g: w.me.guns[0]! }; };
const run = (w: World, s: number, i: object = {}) => { for (let k = 0; k < s * 60; k++) w.step({ ...IDLE, ...i }); };
describe("산탄총 장전", () => {
  it("옆에 꽂힌 탄부터 한 발씩 줄고, 예비탄의 합과 맞는다", () => { const { w, g } = make(); expect([g.side, g.mags[0]]).toEqual([6, 18]); g.load = 2; w.startReload(w.me); run(w, 5); expect([g.load, g.side, g.mags[0]]).toEqual([6, 2, 14]); g.load = 1; w.startReload(w.me); run(w, 5); expect([g.load, g.side, g.mags[0]]).toEqual([6, 0, 9]); });
  it("다 쏜 뒤의 첫 발은 배출구로 넣느라 더 걸린다", () => { const { w, g } = make(), t = (n: number) => { g.load = n; w.startReload(w.me); const a = w.t; while (g.load === n) w.step(IDLE); return w.t - a; }; expect(t(0)).toBeGreaterThan(t(3) + 0.3); });
  it("장전하다가 쏘면 멈추고 쏜다", () => { const { w, g } = make(); g.load = 3; w.startReload(w.me); run(w, 0.3); w.step({ ...IDLE, fire: true }); expect(w.me.reload).toBe(0); expect(g.load).toBe(2); });
});
