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
  it("앞에 넘을 것이 없으면 뛰지 않는다", () => { const w = make(); put(w, 15, 0, 17); for (let i = 0; i < 40; i++) { w.step({ ...IDLE, jump: i % 9 < 4 }); expect(w.me.y).toBe(0); expect(w.me.climb).toBe(null); } });
  it("본부에서는 무엇도 뛰어넘지 않고, 의자에는 앉았다 일어난다", () => { const w = new World("hq", KIT, 1), me = w.me, l = w.map.def.uses.map((u, i) => [u, i] as const).filter(([u]) => u.k === "sit"); expect(l.length).toBeGreaterThan(7); for (let k = 0; k < 40; k++) { const i = w.rng.int(0, w.nav.x.length - 1); expect((Object.assign(me, { x: w.nav.x[i], y: w.nav.y[i], z: w.nav.z[i] }), w.vault(w.rng.range(-3, 3)))).toBe(null); } for (const [u, i] of l) { const n = w.nav.near(u.x, 0, u.z, 6); expect(n).toBeGreaterThan(-1); Object.assign(me, { x: w.nav.x[n], y: 0, z: w.nav.z[n] }); const x = me.x; w.sit(i); for (let k = 0; k < 150; k++) w.step(IDLE); expect(Math.hypot(me.x - u.x, me.z - u.z)).toBeLessThan(0.01); expect(w.eyeH(me)).toBeLessThan(1.35); for (let k = 0; k < 70; k++) w.step({ ...IDLE, mz: k < 30 ? -1 : 0 }); expect(w.sp.fits(me.x, 0, me.z, 0.18, 1.6)).toBe(true); expect(me.seat).toBe(null); expect(Math.abs(me.x - x)).toBeLessThan(1.6); } });
  it("팀원도 깨진 창을 넘어 따라온다", () => { const w = make(2); for (const d of w.sp.doors) d.locked = true; put(w, 12.9, 0, 12.6); w.actors.filter((a) => a.side === "cop" && a !== w.me).forEach((a, i) => { a.x = 12 + i; a.z = 13.6; a.y = 0; }); w.step({ ...IDLE, jump: true }); run(w, 3); run(w, 1.5, { mz: -1, yaw: -0.5 }); run(w, 9); for (const a of w.actors.filter((b) => b.side === "cop")) expect(w.roomOf(a)).toBeGreaterThanOrEqual(0); });
});
describe("본부에서 하는 일", () => {
  const look = (x: number, z: number, i: number) => { const w = new World("hq", KIT, 1), u = w.map.def.uses[i]; Object.assign(w.me, { x, y: 0, z }); const e = w.eye(w.me); w.me.yaw = Math.atan2(-(u.x - e.x), -(u.z - e.z)); w.me.pitch = Math.atan2(u.y - e.y, Math.hypot(u.x - e.x, u.z - e.z)); return { w, f: w.focus() }; };
  it("찬물 꼭지와 뜨거운 물 꼭지를 따로 고를 수 있다", () => { const U = new World("hq", KIT, 1).map.def.uses; for (const k of ["cold", "hot"]) { const i = U.findIndex((u) => u.k === k); expect(look(9.7, 9.4, i).f.id).toBe(i); } });
  it("쓰레기통은 마실 것을 들었을 때만 쓴다", () => { const U = new World("hq", KIT, 1).map.def.uses, i = U.findIndex((u) => u.k === "bin"), { w, f } = look(0.9, 9.4, i); expect(f.id === i && f.k === "use").toBe(false); w.carrying = true; expect(w.focus().id).toBe(i); });
  it("장비를 바꾸면 본부에서도 곧바로 바뀌고, 탄약을 다시 채울 수 있다", () => { const w = new World("hq", { ...KIT }, 1); w.me.guns[0]!.load = 3; w.me.guns[0]!.mags = []; w.equip({ ...KIT, main: "r870", ammo: "buck", vest: "none" }); expect([w.me.guns[0]!.id, w.me.guns[0]!.load, w.me.guns[0]!.side, w.me.vest]).toEqual(["r870", 6, 6, "none"]); });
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
