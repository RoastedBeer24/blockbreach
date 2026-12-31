import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { dist2, v3 } from "../src/sim/math";
import { score } from "../src/sim/score";
import { IDLE, World } from "../src/sim/world";

const make = (mates = 0) => { const w = new World("house", { ...KIT, mates }, 3); for (const a of w.actors) if (a.side === "sus") { a.x = 30; a.z = 26; a.guns = [null, null, null]; } return w; };
const put = (w: World, x: number, y: number, z: number) => { Object.assign(w.me, { x, y, z, vx: 0, vz: 0 }); w.trail.length = 0; };
const run = (w: World, s: number, i: object = {}) => { for (let k = 0; k < s * 60; k++) w.step({ ...IDLE, yaw: w.me.yaw, ...i }); };
const pane = (w: World, x: number, z: number) => w.sp.glass.findIndex(({ b }) => b.y0 < 2 && Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) < 0.8);

describe("뛰어넘기", () => {
  it("닫힌 창은 깨고 넘어 거실로 들어간다", () => { const w = make(); put(w, 12.9, 0, 12.45); w.step({ ...IDLE, jump: true }); run(w, 2); expect(w.roomName(w.roomOf(w.me))).toBe("거실"); expect(w.sp.glass[pane(w, 12.9, 11.85)].broken).toBe(true); expect(w.sp.fits(w.me.x, w.me.y, w.me.z, 0.2, 1.7)).toBe(true); });
  it("2층 창에서는 뛰어내리지 않는다", () => { const w = make(); expect(w.sp.leap({ x: 16.4, y: 3, z: 8 }, Math.PI)).toBe(null); put(w, 8.35, 3, 0.65); w.step({ ...IDLE, jump: true }); expect(w.me.climb).toBe(null); });
  it("앞이 비면 제자리에서 뛰고 다시 땅에 선다", () => { const w = make(); put(w, 15, 0, 17); w.step({ ...IDLE, jump: true }); expect(w.me.y).toBeGreaterThan(0); run(w, 1); expect(w.me.y).toBe(0); });
  it("누르고 있어도 한 번만 뛴다", () => { const w = make(); put(w, 15, 0, 17); let n = 0, was = false; for (let i = 0; i < 180; i++) { w.step({ ...IDLE, jump: true }); if (w.me.air && !was) n++; was = !!w.me.air; } expect(n).toBe(1); });
  it("팀원도 깨진 창을 넘어 따라온다", () => { const w = make(2); for (const d of w.sp.doors) d.locked = true; put(w, 12.9, 0, 12.6); w.actors.filter((a) => a.side === "cop" && a !== w.me).forEach((a, i) => { a.x = 12 + i; a.z = 13.6; a.y = 0; }); w.step({ ...IDLE, jump: true }); run(w, 3); run(w, 1.5, { mz: -1, yaw: -0.5 }); run(w, 9); for (const a of w.actors.filter((b) => b.side === "cop")) expect(w.roomOf(a)).toBeGreaterThanOrEqual(0); });
});
describe("문과 유리", () => {
  it("문틀에 사람이 있으면 닫히지 않는다", () => { const w = make(), d = w.sp.doors[3]; w.openDoor(d, w.me, "open"); run(w, 1.5); put(w, d.def.x, 0, d.def.z); expect(w.openDoor(d, w.me, "close")).toBe(false); const x = w.me.x; run(w, 1, { mz: -1, yaw: -Math.PI / 2 }); expect(Math.abs(w.me.x - x)).toBeGreaterThan(0.5); });
  it("권총 한 발에는 금만 가고 거듭 맞으면 무너진다", () => { const w = make(), i = pane(w, 12.9, 11.85), g = w.sp.glass[i]; w.hitGlass(i, v3(12.9, 1.5, 11.85), v3(0, 0, -1), 1, null); expect(g.broken).toBe(false); for (let k = 0; k < 3; k++) w.hitGlass(i, v3(12.7, 1.4, 11.85), v3(0, 0, -1), 1, null); expect(g.broken).toBe(true); });
});
describe("책임", () => {
  it("수갑 찬 용의자를 쏘면 한 번 벌점이 붙고 체포가 취소된다", () => { const w = make(), b = w.actors.find((a) => a.side === "sus")!; w.yieldTo(b); w.cuff(b, w.me); for (let i = 0; i < 9; i++) w.wound(b, w.me, "556fmj", "belly", true, 1, v3(b.x, 1, b.z), v3(0, 0, -1)); expect([w.stats.bad, w.stats.arrests, w.stats.kills]).toEqual([1, 0, 1]); });
  it("민간인이 모두 숨지면 실패다", () => { const w = make(); for (const b of w.actors) { if (b.side === "civ") for (let i = 0; i < 9; i++) w.wound(b, w.me, "9jhp", "chest", true, 1, v3(b.x, 1, b.z), v3(0, 0, -1)); if (b.side === "sus") { w.yieldTo(b); w.cuff(b, w.me); } } w.step(IDLE); expect(w.phase).toBe("fail"); expect(score(w).grade).toBe("F"); });
  void dist2;
});
