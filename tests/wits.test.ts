import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { builtMap } from "../src/maps";
import { dist2, v3, wrap, yawTo } from "../src/sim/math";
import { bright, sightOf } from "../src/sim/plot";
import { command } from "../src/sim/squad";
import { hearSuspect } from "../src/sim/suspects";
import { IDLE, World, type Actor } from "../src/sim/world";

const mates = (w: World) => w.actors.filter((a) => a.side === "cop" && a !== w.me), run = (w: World, s: number, f?: (i: number) => void) => { for (let i = 0; i < s * 60; i++) { f?.(i); w.step({ ...IDLE, yaw: w.me.yaw }); w.ev.length = 0; } };
/** 적이 없는 집의 거실에 팀을 세운다. */
const quiet = (seed: number, x = 14, z = 9) => { const w = new World("house", { ...KIT }, seed); w.god = true; for (const a of w.actors) if (a.side !== "cop") Object.assign(a, { hp: 0, pose: "dead", safe: true, x: 30, z: 26 }); Object.assign(w.me, { x, y: 0, z, yaw: Math.PI / 2 }); w.trail.length = 0; mates(w).forEach((a, i) => Object.assign(a, { x: x + 1 + (i % 2) * 0.6, y: 0, z: z + 1 + (i >> 1) * 0.6 })); return w; };
const foe = (w: World, x: number, z: number): Actor => { const b = w.enlist({ x, y: 0, z, room: "" }, "sus_hood", 0); b.guns[0]!.load = 0; b.guns[0]!.mags = []; return b; };

describe("적의 꾀", () => {
  it("총소리를 들은 적은 끝까지 마음을 놓지 않고, 제자리에만 있지 않는다", () => {
    let moved = 0, n = 0; for (let s = 1; s <= 6; s++) { const w = new World("house", { ...KIT, mates: 0 }, s); Object.assign(w.me, { x: 28, z: 25 }); const l = w.actors.filter((a) => a.brain && !a.brain.taker); for (const a of l) { Object.assign(a, { seat: null }); hearSuspect(w, a, v3(8, a.y, 6), 40, w.me); } const at = l.map((a) => v3(a.x, a.y, a.z)); let calm = 0; const far = l.map(() => 0); run(w, 75, () => l.forEach((a, i) => { if (a.brain!.mode === "calm") calm++; far[i] = Math.max(far[i], dist2(a, at[i])); })); expect(calm, `씨앗 ${s}`).toBe(0); n += l.length; moved += far.filter((d) => d > 2).length; }
    expect(moved / n).toBeGreaterThan(0.75);
  });
  it("작은 소리에는 시간이 지나면 다시 마음을 놓는다", () => { const w = new World("house", { ...KIT, mates: 0 }, 2); Object.assign(w.me, { x: 28, z: 25 }); const a = w.actors.find((q) => q.brain)!; hearSuspect(w, a, v3(a.x + 2, a.y, a.z), 4.5, w.me); run(w, 70); expect(a.brain!.wary).toBe(1); expect(a.brain!.mode).toBe("calm"); });
  it("어두운 방에 선 사람은 가까이서만 보이고, 밝은 데서는 멀리서도 보인다", () => {
    const w = new World("house", KIT, 1), D = builtMap("house").def, in2 = (id: string) => { const q = D.rooms.find((r) => r.id === id)!; return v3((q.rects[0][0] + q.rects[0][2]) / 2, q.y, (q.rects[0][1] + q.rects[0][3]) / 2); }; expect(bright(w, in2("bed2"))).toBe(0); expect(bright(w, in2("living"))).toBeGreaterThan(0.7);
    Object.assign(w.me, in2("bed2")); expect(sightOf(w, w.me)).toBeLessThan(7); Object.assign(w.me, in2("living")); expect(sightOf(w, w.me)).toBeGreaterThan(15); w.power = false; expect(sightOf(w, w.me)).toBeLessThan(6);
  });
});
describe("팀원의 눈치", () => {
  it("등 뒤에서 맞으면 쏜 쪽으로 돌아선다", () => { for (let s = 1; s <= 5; s++) { const w = quiet(s); run(w, 1); const a = mates(w)[0], b = foe(w, 11.6, 9); Object.assign(a, { x: 15.5, z: 9, yaw: -Math.PI / 2 }); w.wound(a, b, "9fmj", "chest", false, 1, w.chest(a), v3(1, 0, 0)); b.x = b.px = 30; b.z = b.pz = 26; /* 쏘고 사라졌다 */ run(w, 1.3); expect(Math.abs(wrap(yawTo(a.x, a.z, 11.6, 9) - a.yaw)), `씨앗 ${s}`).toBeLessThan(0.7); } });
  it("적이 사라지면 그 자리를 몇 초 동안 겨눈다", () => { const w = quiet(3); run(w, 1); const b = foe(w, 11.4, 7.2), a = mates(w)[0]; w.god = true; b.brain!.mode = "calm"; run(w, 1.2, () => { b.stun = 1; b.hp = 100; }); const m = w.squad.mem.get(a.id)!; if (m.target < 0) { m.target = b.id; } Object.assign(b, { x: 30, px: 30, z: 26, pz: 26 }); run(w, 1.4); expect(m.last).toBeTruthy(); let off = 0; run(w, 3, () => { off = Math.max(off, Math.abs(wrap(yawTo(a.x, a.z, m.last?.p.x ?? a.x, m.last?.p.z ?? a.z) - a.yaw))); }); expect(off).toBeLessThan(0.6); });
  it("방에 들어서면 뒤에 몰려 서지 않고 흩어진다", () => { let ok = 0; for (let s = 1; s <= 5; s++) { const w = quiet(s); run(w, 7); const l = mates(w); let near = 99; for (const a of l) for (const b of l) if (a !== b) near = Math.min(near, dist2(a, b)); const wide = Math.max(...l.map((a) => dist2(a, l[0]))); if (near > 0.9 && wide > 2.2) ok++; for (const a of l) expect(dist2(a, w.me)).toBeGreaterThan(0.6); } expect(ok).toBeGreaterThan(3); });
  it("닫힌 문 앞에 서 있으면 미리 붙고, 물러나면 도로 따라온다. 문은 스스로 열지 않는다", () => {
    const w = quiet(2), d = w.sp.doors.find((q) => q.def.name === "부엌문") ?? w.sp.doors.find((q) => Math.abs(q.def.y) < 1)!, ax = d.def.axis === "x", r = w.sp.room(w.me.x, 0, w.me.z); void r; const sd = [1, -1].map((s) => v3(d.def.x - (ax ? 0 : s * 1.3), 0, d.def.z + (ax ? s * 1.3 : 0))).find((p) => w.sp.room(p.x, 0, p.z) >= 0)!; Object.assign(w.me, { x: sd.x, z: sd.z, yaw: yawTo(sd.x, sd.z, d.def.x, d.def.z) }); mates(w).forEach((a, i) => { const n = w.nav.near(sd.x + [0.8, -0.8, 0.8, -0.8][i], 0, sd.z + [0.8, 0.8, 1.4, 1.4][i] * (ax ? Math.sign(sd.z - d.def.z) : 1), 3); Object.assign(a, { x: w.nav.x[n], z: w.nav.z[n] }); }); w.squad.seen.add(w.roomOf(w.me));
    const shut = w.sp.doors.map((q) => q.to); run(w, 8); const g = w.squad.groups.find((q) => q.door === d); expect(g?.hold).toBe(true); expect(w.sp.doors.map((q) => q.to)).toEqual(shut); Object.assign(w.me, { x: 14, z: 9 }); run(w, 1); expect(w.squad.groups.length).toBe(0); expect(mates(w).every((a) => a.order?.k === "follow")).toBe(true);
  });
  it("대기하라고 하면 자리를 지킨다", () => { const w = quiet(4); run(w, 1); command(w, { k: "wait" }); const at = mates(w).map((a) => v3(a.x, a.y, a.z)); run(w, 10); mates(w).forEach((a, i) => expect(dist2(a, at[i])).toBeLessThan(0.6)); });
});
it("이끄는 사람의 눈앞에 서지 않는다", () => { let bad = 0, n = 0; for (let s = 1; s <= 6; s++) { const w = quiet(s, 12.2, 7.4); w.me.yaw = -2.2; run(w, 6); for (let k = 0; k < 3; k++) { for (const a of mates(w)) { const d = dist2(a, w.me); n++; if (d < 0.8 || (d < 2.2 && Math.abs(wrap(yawTo(w.me.x, w.me.z, a.x, a.z) - w.me.yaw)) < 0.5)) bad++; } w.me.yaw += 2; run(w, 5); } } expect(bad / n).toBeLessThan(0.08); });
