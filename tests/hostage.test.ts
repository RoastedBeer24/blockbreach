import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { seize } from "../src/sim/hostage";
import { dist2, v3, yawTo } from "../src/sim/math";
import { command } from "../src/sim/squad";
import { IDLE, World } from "../src/sim/world";

/** 거실에 인질범과 인질, 내가 있다. */
function scene(seed: number, d = 4.5, mates = 0): { w: World; a: World["me"]; c: World["me"]; step: (n: number, o?: object, f?: () => void, until?: () => boolean) => void } {
  const w = new World("house", { ...KIT, mates }, seed), me = w.me, a = w.actors.find((q) => q.side === "sus" && q.guns[0]!.id !== "wasr10")!, c = w.actors.find((q) => q.side === "civ")!;
  w.actors.filter((q) => q.side !== "cop" && q !== a && q !== c).forEach((q) => { q.safe = true; q.pose = q.side === "sus" ? "cuffed" : "cower"; q.x = -3; q.z = 16; q.y = 0; });
  a.guns[0] = { id: "glock17", ammo: "9fmj", load: 17, chamber: true, mags: [17] }; a.brain!.nerve = 0.5; Object.assign(a, { x: 12, y: 0, z: 8.4, yaw: Math.PI, pose: "stand" }); Object.assign(c, { x: 12, y: 0, z: 8.8, pose: "stand" });
  w.actors.filter((q) => q.side === "cop").forEach((q, i) => Object.assign(q, { x: 12 + (i % 2 ? i * 0.7 : -i * 0.7), y: 0, z: 8.4 + (i ? 3 : Math.min(d, 2.9)) })); if (d > 3) Object.assign(me, { x: 15.6, z: 10.8 }); seize(w, a, c); a.brain!.goal = null; w.god = true;
  const step = (n: number, o: object = {}, f?: () => void, until?: () => boolean) => { for (let i = 0; i < n && w.phase === "play"; i++) { f?.(); w.step({ ...IDLE, yaw: yawTo(me.x, me.z, a.x, a.z), ...o }); w.ev.length = 0; if (until?.()) return; } };
  return { w, a, c, step };
}
describe("인질극", () => {
  it("붙잡힌 이는 붙잡은 이의 앞에 붙어 다닌다", () => { const { a, c, step } = scene(1); step(60); expect(c.pose).toBe("held"); expect(dist2(a, c)).toBeLessThan(0.36); });
  it("총을 내리고 떨어져서 말하면 대개 풀려난다", () => { let ok = 0; for (let s = 1; s <= 20; s++) { const { w, a, c, step } = scene(s); let n = 0; step(60 * 45, {}, () => { if (n++ % 100 === 0) w.shout(w.me); }, () => c.held < 0); if (c.held < 0 && c.hp > 0 && a.pose !== "stand") ok++; } expect(ok).toBeGreaterThan(16); });
  it("겨눈 채 다가서면 참지 못하고 터진다", () => { let burst = 0, dead = 0; for (let s = 1; s <= 20; s++) { const { a, c, step } = scene(s, 1.7); step(60 * 15, { ads: true }, undefined, () => c.held < 0); if (c.held < 0 && a.pose === "stand") burst++; if (c.hp <= 0) dead++; } expect(burst).toBeGreaterThan(16); expect(dead).toBeGreaterThan(3); expect(dead).toBeLessThan(18); });
  it("섬광탄을 맞으면 놓친다", () => { const { w, a, c, step } = scene(3); w.bangs.push({ x: a.x + 1, y: 0.4, z: a.z + 1.2, vx: 0, vy: 0, vz: 0, fuse: 0.05, by: 0, spin: 0, kind: "bang" }); step(30); expect(c.held).toBe(-1); expect(c.hp).toBe(100); });
  it("팀에게 쏘라고 하면 인질을 다치지 않고 끝낼 때가 많다", () => { let ok = 0, hurt = 0, none = 0; for (let s = 1; s <= 20; s++) { const { w, a, c, step } = scene(s, 4.5, 3); expect(command(w, { k: "snipe", id: a.id })).toBe(true); step(60 * 25, {}, undefined, () => c.held < 0 || a.hp <= 0); step(10); if (a.hp <= 0 && c.hp === 100) ok++; else if (c.hp < 100) hurt++; else none++; } if (process.env.SHOW) console.log("저격", ok, "다침", hurt, "못 끝냄", none); expect(ok).toBeGreaterThan(13); });
  it("명령이 없으면 팀은 인질범을 쏘지 않는다", () => { const { w, a, step } = scene(5, 4.5, 3); const n = w.actors.filter((q) => q.side === "cop").map((q) => q.guns[0]!.load); step(300); expect(w.actors.filter((q) => q.side === "cop").map((q) => q.guns[0]!.load)).toEqual(n); expect(a.hp).toBe(100); void v3; });
});
