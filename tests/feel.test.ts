// 조작의 손맛: 짧게 누른 한 발도 나가고, 총을 올리거나 바꾸는 중에 누른 것은 준비되는 대로 나간다. 달리는 중에는 쏘지 않는다
import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { World, type Input } from "../src/sim/world";
const I: Input = { mx: 0, mz: 0, yaw: 0, pitch: 0, run: false, crouch: false, lean: 0, jump: false, fire: false, ads: false } as Input;
const make = () => { const w = new World("house", { ...KIT, mates: 0 }, 3); for (const a of w.actors) if (a !== w.me) Object.assign(a, { hp: 0, pose: "dead" }); w.step(I); w.me.swap = 0; return w; };
const go = (w: World, n: number, i: Partial<Input>) => { for (let k = 0; k < n; k++) w.step({ ...I, yaw: w.me.yaw, ...i }); };
describe("쏘기", () => {
  it("한 틱만 눌러도 한 발이 나간다", () => { const w = make(), g = w.gunOf(w.me)!, n = g.load; go(w, 1, { fire: true }); go(w, 20, {}); expect(g.load).toBe(n - 1); });
  it("총을 바꾸는 중에 누른 한 발은 다 바꾼 뒤 한 번만 나간다", () => { const w = make(), g = w.gunOf(w.me)!, n = g.load; w.me.swap = 0.2; go(w, 2, { fire: true }); expect(g.load).toBe(n); go(w, 40, {}); expect(g.load).toBe(n - 1); });
  it("너무 일찍 누른 것은 잊는다", () => { const w = make(), g = w.gunOf(w.me)!, n = g.load; w.me.swap = 0.6; go(w, 2, { fire: true }); go(w, 60, {}); expect(g.load).toBe(n); });
  it("단발로 누르고 있으면 한 발뿐이다", () => { const w = make(), g = w.gunOf(w.me)!, n = g.load; w.semi = true; go(w, 60, { fire: true }); expect(g.load).toBe(n - 1); });
  it("달리다 멈추고 쏘면 총을 올리고 나서 나간다", () => { const w = make(), g = w.gunOf(w.me)!, n = g.load; go(w, 30, { mz: -1, run: true }); expect(w.me.run).toBe(true); go(w, 2, { fire: true }); expect(g.load).toBe(n); go(w, 20, {}); expect(g.load).toBe(n - 1); });
  it("걸음은 금방 붙고 금방 선다", () => { const w = make(), v = () => Math.hypot(w.me.vx, w.me.vz); go(w, 120, { mz: -1 }); const top = v(); expect(top).toBeGreaterThan(1.5); go(w, 15, {}); expect(v()).toBeLessThan(top * 0.1); go(w, 12, { mz: -1 }); expect(v()).toBeGreaterThan(top * 0.8); });
});
