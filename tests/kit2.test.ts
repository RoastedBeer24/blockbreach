import { describe, expect, it } from "vitest";
import { faced, KIT, type Kit } from "../src/sim/arms";
import { fwd, v3 } from "../src/sim/math";
import { IDLE, World, type Actor, type Input } from "../src/sim/world";

const set = (k: Partial<Kit> = {}, L = 5, seed = 3) => { const w = new World("house", { ...KIT, mates: 0, ...k }, seed), b = w.actors.find((a) => a.side === "sus")!; for (const q of w.actors) if (q !== w.me && q !== b) { q.x = 30; q.z = 26; q.nest = undefined; q.safe = true; } Object.assign(w.me, { x: 10.6, y: 0, z: 9.6, yaw: 0, slot: 2 }); Object.assign(b, { x: 10.6, y: 0, z: 9.6 - L, yaw: 0, hp: 100, pose: "stand", crouch: 0, seat: null, nest: undefined, habit: undefined }); w.god = true; return { w, b, me: w.me }; };
const run = (w: World, s: number, i: Partial<Input> = {}, f?: () => void) => { for (let k = 0; k < s * 60; k++) { w.step({ ...IDLE, yaw: w.me.yaw, pitch: w.me.pitch, ...i }); f?.(); w.ev.length = 0; } };
const shoot = (w: World, b: Actor, y = 0.5) => { const e = w.eye(w.me), l = Math.hypot(b.x - e.x, b.z - e.z); w.shoot(w.me, v3((b.x - e.x) / l, (y - e.y) / l, (b.z - e.z) / l)); };
describe("BolaWrap", () => {
  it("3~7미터에서 다리를 감으면 걷지 못하고, 다치지는 않는다", () => { let n = 0; for (let s = 1; s < 9; s++) { const { w, b } = set({ stun: "bola" }, 5, s); b.guns = [null, null, null]; shoot(w, b); if (b.wrap > 0) n++; else continue; expect(b.hp).toBe(100); const x = b.x, z = b.z; b.vx = 3; run(w, 3, {}, () => { if (b.pose === "stand") b.vx = 3; }); expect(Math.hypot(b.x - x, b.z - z)).toBeLessThan(0.1); } expect(n).toBeGreaterThan(5); });
  it("너무 가깝거나 멀면 감기지 않는다", () => { for (const L of [1.3, 8.6]) { const { w, b } = set({ stun: "bola" }, L); shoot(w, b); expect(b.wrap).toBe(0); } });
  it("감긴 사람은 손이 비었으면 바로 묶을 수 있고, 묶으면 줄이 풀린다. 그냥 두면 스스로 푼다", () => { const { w, b, me } = set({ stun: "bola" }); b.guns = [null, null, null]; shoot(w, b); b.wrap = 15; b.pose = "stand"; expect(w.canCuff(b)).toBe(true); w.cuff(b, me); expect(b.wrap).toBe(0); const o = set(); o.b.wrap = 2; o.b.pose = "stand"; o.b.brain!.mode = "calm"; run(o.w, 2.3); expect(o.b.wrap).toBe(0); });
  it("한 발을 쏘면 카세트를 갈아야 한다", () => { const { w, b } = set({ stun: "bola" }); shoot(w, b); expect(w.me.guns[2]!.load).toBe(0); expect(w.startReload(w.me)).toBe(true); run(w, 2.2); expect(w.me.guns[2]!.load).toBe(1); });
});
describe("방탄 면갑", () => {
  const hit = (face: boolean, ammo: "9jhp" | "762", deg: number) => { const { w, b, me } = set({ face, helmet: true }); w.god = false; me.hp = 100; const r = (deg * Math.PI) / 180; w.wound(me, b, ammo, "head", true, 1, v3(me.x, me.y + 1.58, me.z), v3(Math.sin(r), 0, Math.cos(r))); return { dmg: 100 - me.hp, visor: me.visor }; };
  it("앞에서 오는 권총탄을 막고 금이 간다. 뒤와 소총탄은 못 막는다", () => { const a = hit(false, "9jhp", 0), b = hit(true, "9jhp", 0); expect(a.dmg).toBeGreaterThanOrEqual(100); expect(b.dmg).toBeLessThan(45); expect(b.visor).toBe(55); expect(hit(true, "762", 0).dmg).toBeGreaterThanOrEqual(100); expect(hit(true, "9jhp", 180).dmg).toBeGreaterThanOrEqual(100); });
  it("헬멧이 없거나 방독면을 쓰면 달 수 없다", () => { expect(faced({ face: true, helmet: true })).toBe(true); expect(faced({ face: true, helmet: false })).toBe(false); expect(faced({ face: true, helmet: true, mask: true })).toBe(false); });
});
describe("열화상과 야광봉", () => {
  it("열화상은 내 것만 켜지고 팀의 불은 끄지 않는다", () => { const { w, me } = set({ aux: "flir", mates: 2 }); w.setNv(true); expect([w.heat, w.tube, me.torch]).toEqual([true, false, true]); expect(w.actors.filter((a) => a.side === "cop" && a !== me).every((a) => !a.nv && a.torch)).toBe(true); w.setNv(false); expect(w.heat).toBe(false); });
  it("던지면 바닥에 놓여 남고, 곁에 선 사람이 드러난다. 주머니 칸은 줄지 않는다", () => { const { w, me } = set(); expect(w.left.glow).toBe(6); const n = w.thrown; w.left.glow--; w.toss(me, fwd(0, 0.1), 5, "glow"); run(w, 3); expect(w.glows.length).toBe(1); expect(w.bangs.length).toBe(0); expect(w.thrown).toBe(n); const g = w.glows[0]; expect(g.y).toBeLessThan(0.9); expect(w.aglow({ ...me, x: g.x + 0.5, y: g.y, z: g.z })).toBe(true); expect(w.aglow({ ...me, x: g.x + 3 })).toBe(false); });
});
