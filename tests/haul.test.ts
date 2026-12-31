import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { canHaul, lay, lift } from "../src/sim/haul";
import { v3 } from "../src/sim/math";
import { COUNT } from "../src/sim/ragdoll";
import { IDLE, World, type Input } from "../src/sim/world";

const set = (seed = 3) => { const w = new World("house", { ...KIT, mates: 0 }, seed), a = w.actors.find((q) => q.side === "sus")!; w.god = true; for (const q of w.actors) if (q !== w.me && q !== a) { q.x = 30; q.z = 26; q.safe = true; } Object.assign(w.me, { x: 11, y: 0, z: 8, yaw: 0 }); Object.assign(a, { x: 11, y: 0, z: 7.2, yaw: 0 }); return { w, a }; };
const run = (w: World, s: number, i: Partial<Input> = {}) => { for (let k = 0; k < s * 60; k++) { w.step({ ...IDLE, yaw: w.me.yaw, ...i }); w.ev.length = 0; } };
const kill = (w: World, a: World["me"], ammo: "556jhp" | "buck" = "556jhp") => w.wound(a, w.me, ammo, "head", true, 3, w.eye(a), v3(0, 0, -1));
describe("들어 옮기기", () => {
  it("묶인 사람을 메고 걷다가 내려놓으면 다시 묶인 채 무릎 꿇는다", () => {
    const { w, a } = set(); expect(canHaul(w, a)).toBe(false); w.yieldTo(a); w.cuff(a, w.me); lift(w, a); run(w, 1.2); expect(w.haul?.id).toBe(a.id); expect(a.rag!.p[7]).toBeGreaterThan(1.1);
    const p = a.rag!.p; expect(Math.hypot(p[21] - p[24], p[22] - p[25], p[23] - p[26])).toBeLessThan(0.3); // 두 손이 묶여 있다
    const x = w.me.x, load = w.me.guns[0]!.load; run(w, 1, { mx: 1, fire: true, run: true, ads: true }); expect(w.me.x - x).toBeGreaterThan(0.7); expect(w.me.x - x).toBeLessThan(1.7); expect(w.me.guns[0]!.load).toBe(load); expect(w.me.ads).toBe(0);
    expect(lay(w)).toBe(true); run(w, 1); expect(w.haul).toBe(null); expect(a.pose).toBe("cuffed"); expect(a.rag).toBe(null); expect(w.sp.blocked(a.x, a.y, a.z, 0.2, 1)).toBe(false); expect(w.stats.arrests).toBe(1);
  });
  it("시신은 계단을 올라 옮겨도 벽에 박히지 않고 바닥에 눕는다", () => {
    const { w, a } = set(); kill(w, a); run(w, 2); expect(canHaul(w, a)).toBe(true); lift(w, a); run(w, 1.2); const to = v3(8.3, 3, 5); for (let i = 0; i < 60 * 40 && Math.hypot(w.me.x - to.x, w.me.z - to.z) + Math.abs(w.me.y - 3) > 0.5; i++) { w.go(w.me, to, 1.4, 0.3); const l = Math.hypot(w.me.vx, w.me.vz) || 1; w.step({ ...IDLE, yaw: Math.atan2(-w.me.vx / l, -w.me.vz / l), mz: -1 }); w.ev.length = 0; }
    expect(w.me.y).toBeGreaterThan(2.7); let ok = lay(w); for (let i = 0; i < 8 && !ok; i++) { run(w, 0.3, { mz: -1 }); ok = lay(w); } expect(ok).toBe(true); run(w, 4); expect(w.haul).toBe(null); expect(a.rag!.asleep).toBe(true);
    for (let i = 0; i < COUNT; i++) { expect(Number.isFinite(a.rag!.p[i * 3])).toBe(true); expect(a.rag!.p[i * 3 + 1]).toBeGreaterThan(2.7); expect(a.rag!.p[i * 3 + 1]).toBeLessThan(3.9); }
  });
  it("발밑이나 앞에 쓰러진 몸을 내려다보면 들 수 있다", () => { let n = 0; for (let s = 1; s < 13; s++) { const { w, a } = set(s); kill(w, a); run(w, 3, { pitch: -0.9 }); w.me.pitch = -0.9; const f = w.focus(); if (f.k === "haul" && f.id === a.id) n++; } expect(n).toBeGreaterThan(10); });
  it("메고 있다가 쓰러지면 놓친다", () => { const { w, a } = set(); kill(w, a); run(w, 2); lift(w, a); run(w, 1.2); w.god = false; w.me.hp = 0; run(w, 2); expect(w.haul).toBe(null); expect(a.rag!.p[7]).toBeLessThan(0.6); });
});
describe("평가", () => {
  it("산탄 한 방은 한 번으로 셈한다", () => { for (let s = 1; s < 9; s++) { const { w, a } = set(s); a.vest = "none"; a.threat = w.t; w.me.guns[0] = { id: "r870", ammo: "buck", load: 5, chamber: true, mags: [5] }; const e = w.eye(w.me), c = w.chest(a), l = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); w.shoot(w.me, v3((c.x - e.x) / l, (c.y - e.y) / l, (c.z - e.z) / l)); expect(a.hp).toBe(0); expect(w.stats.bad).toBe(0); } });
  it("막 손을 든 사람을 맞힌 것은 봐주고, 한참 뒤에 쏘면 탓한다", () => { for (const [wait, bad] of [[0.2, 0], [1.5, 1]] as const) { const { w, a } = set(); w.yieldTo(a); run(w, wait); w.wound(a, w.me, "9jhp", "leg", true, 0.5, w.chest(a), v3(0, 0, -1)); expect(w.stats.bad).toBe(bad); } });
});
