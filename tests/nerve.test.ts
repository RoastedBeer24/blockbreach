// 몰입: 긴장과 조준의 떨림은 지나치지 않고, 시작하자마자 안의 사람이 보이지 않고, 끝나면 불이 켜진다
import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { settle, startle, sway, SWAY } from "../src/sim/nerve";
import { World } from "../src/sim/world";
import { rains } from "../src/render/outside";
import { gist } from "../src/ui/gist";
const IDLE = { mx: 0, mz: 0, yaw: 0, pitch: 0, run: false, crouch: false, lean: 0, jump: false, fire: false, ads: false } as never, aimed = (s: World) => { s.me.ads = 1; return s; };
describe("긴장과 떨림", () => {
  it("아무리 놀라도 한계를 넘지 않고, 겨누지 않으면 떨리지 않는다", () => {
    const w = new World("house", { ...KIT, mates: 0 }, 3); for (let i = 0; i < 40; i++) startle(w, 0.5); expect(w.tense).toBeLessThanOrEqual(1); w.puffed = 1; w.me.arms = 1; expect(sway(w, 1)).toEqual([0, 0]); aimed(w); let m = 0; for (let i = 0; i < 6000; i++) { w.t = i / 20; const [p, y] = sway(w, 1); m = Math.max(m, Math.hypot(p, y)); } expect(m).toBeLessThan(SWAY * 1.42); expect(m).toBeGreaterThan(0.001);
  });
  it("차분하면 거의 멎어 있고, 앉거나 배율경을 쓰면 덜 떨린다", () => {
    const w = aimed(new World("house", { ...KIT, mates: 0 }, 3)), top = (pw: number) => { let m = 0; for (let i = 0; i < 4000; i++) { w.t = i / 20; m = Math.max(m, Math.hypot(...sway(w, pw))); } return m; }; const calm = top(1); expect(calm).toBeLessThan(0.0008); w.me.crouch = 1; expect(top(1)).toBeLessThan(calm); w.me.crouch = 0; expect(top(4)).toBeLessThan(calm * 0.6);
  });
  it("20초면 가라앉고, 크게 다쳤으면 조금 남는다", () => { const w = new World("house", { ...KIT, mates: 0 }, 3); w.tense = 1; for (let i = 0; i < 1200; i++) settle(w, 1 / 60); expect(w.tense).toBeLessThan(0.25); w.me.hp = 20; for (let i = 0; i < 1200; i++) settle(w, 1 / 60); expect(w.tense).toBeGreaterThan(0.25); expect(w.tense).toBeLessThan(0.5); });
  it("떨림이 쌓여 조준이 흘러가지 않는다", () => { const w = new World("house", { ...KIT, mates: 0 }, 3); w.god = true; w.tense = 1; for (let i = 0; i < 900; i++) { w.tense = 1; w.step({ ...(IDLE as object), ads: true, yaw: w.me.yaw } as never); w.ev.length = 0; expect(Math.abs(w.me.kickP)).toBeLessThan(0.012); expect(Math.abs(w.me.kickY)).toBeLessThan(0.012); } for (let i = 0; i < 120; i++) { w.step({ ...(IDLE as object), yaw: w.me.yaw } as never); w.ev.length = 0; } expect(Math.abs(w.me.kickP)).toBeLessThan(1e-4); });
});
describe("출동의 앞뒤", () => {
  for (const m of ["house", "motel", "cold"]) it(`${m}: 정문 시작 자리에서는 안의 사람이 보이지 않는다`, () => {
    for (let s = 1; s <= 6; s++) { const w = new World(m, { ...KIT }, s); w.god = true; const l = w.actors.filter((a) => a.side !== "cop" && !a.nest); for (let i = 0; i < 300; i++) { w.step({ ...(IDLE as object), yaw: w.me.yaw } as never); w.ev.length = 0; if (i % 20) continue; for (const b of l) expect(b.hp > 0 && w.sp.clear(w.eye(w.me), w.chest(b)), `${m} ${s} ${b.id}`).toBe(false); } }
  }, 60000);
  it("일하는 중에는 차로 떠나는 안내가 없고, 끝나면 나온다", () => { const w = new World("house", { ...KIT, mates: 0 }, 1), i = w.map.def.uses.findIndex((u) => u.k === "van"), u = w.map.def.uses[i], a = w.me; Object.assign(a, { x: u.x + 1.2, y: 0, z: u.z, pitch: -0.1 }); a.yaw = Math.atan2(-(u.x - a.x), -(u.z - a.z)); const at = () => { const f = w.focus(); return f.k === "use" && f.id === i; }; expect(at()).toBe(false); w.phase = "clear"; expect(at()).toBe(true); });
  it("같은 출동이면 같은 날씨다", () => { const l = Array.from({ length: 24 }, (_, i) => rains(new World("house", { ...KIT, mates: 0 }, i + 1))); expect(l.filter(Boolean).length).toBeGreaterThan(3); expect(l.filter(Boolean).length).toBeLessThan(15); expect(rains(new World("house", { ...KIT, mates: 0 }, 1))).toBe(l[0]); });
});
it("남은 탄의 짐작은 많은 데서 적은 데로 간다", () => { const l = [...new Set(Array.from({ length: 31 }, (_, i) => gist(30 - i, 30)))]; expect(l).toEqual(["가득", "거의 가득", "절반 넘게", "절반쯤", "절반이 안 된다", "조금", "비었다"]); });
