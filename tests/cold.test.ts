import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { inVest } from "../src/sim/cold";
import { anchorNear, holeOf, hook } from "../src/sim/rope";
import { score } from "../src/sim/score";
import { IDLE, World } from "../src/sim/world";
const make = (seed = 1, mates = 0, from: "front" | "roof" = "roof") => { const w = new World("cold", { ...KIT, mates }, seed, from); w.god = true; return w; };
const still = (w: World) => { for (const a of w.actors) if (a.side === "sus") { a.guns = [null, null, null]; a.pose = "cuffed"; a.safe = true; } };
const walk = (w: World, s: number) => { for (let i = 0; i < 60 * s; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); w.ev.length = 0; } };
describe("냉동 창고: 사람", () => {
  it("판마다 용의자 7~9, 직원 5~6이 벽이나 서로에 파묻히지 않고 서 있다", () => {
    let taken = 0, hid = 0; for (let s = 1; s <= 60; s++) { const w = make(s), sus = w.actors.filter((a) => a.side === "sus"), civ = w.actors.filter((a) => a.side === "civ"), all = [...sus, ...civ];
      expect(sus.length, `씨앗 ${s}`).toBeGreaterThanOrEqual(7); expect(sus.length).toBeLessThanOrEqual(9); expect(civ.length).toBeGreaterThanOrEqual(5); expect(civ.length).toBeLessThanOrEqual(6); expect(sus.some((a) => a.y > 2 && w.map.def.rooms[w.roomOf(a)].id === "hall"), `씨앗 ${s} 통로의 망꾼`).toBe(true);
      expect(sus.some((a) => inVest(a) && !a.guise)).toBe(true); expect(civ.filter((a) => inVest(a)).length).toBeGreaterThan(0); if (sus.some((a) => a.brain!.taker)) taken++; if (sus.some((a) => a.guise)) hid++;
      for (const a of all) { expect(w.roomOf(a)).toBeGreaterThanOrEqual(0); expect(w.sp.blocked(a.x, a.y, a.z, 0.17, a.pose === "cower" ? 0.9 : 1.6), `씨앗 ${s} ${a.name} ${w.roomName(w.roomOf(a))} ${a.x},${a.y},${a.z}`).toBe(false); for (const b of all) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `씨앗 ${s} 겹침`).toBeGreaterThan(0.3); } }
    expect(taken).toBeGreaterThan(8); expect(taken).toBeLessThan(50); expect(hid).toBeGreaterThan(15);
  });
  it("단서가 사실과 맞는다", () => { for (let s = 1; s <= 30; s++) { const w = make(s), f = w.clues.map((c) => c.fact ?? "").join("|"); expect(f).toContain(`직원은 ${w.actors.filter((a) => a.side === "civ").length}명`); expect(f).toContain(`일당: ${w.actors.filter((a) => a.side === "sus" && inVest(a)).length}명`); for (const d of w.sp.doors) if (d.trap) expect(f).toContain((d.def.name ?? "").replace(" 문", "")); } });
  it("모두 잡고 구하면 끝나고 만점이다", () => { const w = make(4); still(w); w.stats.arrests = w.actors.filter((a) => a.side === "sus").length; w.step(IDLE); expect(w.phase).toBe("play"); for (const a of w.actors) if (a.side === "civ") w.cuff(a, w.me); w.step(IDLE); expect(w.phase).toBe("clear"); expect(score(w).grade).toBe("S"); });
  it("앞마당과 옥상 어디서 시작해도 바로 총에 맞지 않는다", () => { for (const from of ["front", "roof"] as const) for (let s = 1; s <= 8; s++) { const w = new World("cold", KIT, s, from); for (let i = 0; i < 600; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); w.ev.length = 0; } expect(w.me.hp, `${from} ${s}`).toBe(100); } }, 60000);
});
describe("냉동 창고: 김과 길", () => {
  it("냉동실에서는 가까이 있어야 보인다", () => { const w = make(2), r = w.map.def.rooms.findIndex((q) => q.fog), N = w.nav, l = N.inRoom(r), [a, b] = w.actors.filter((c) => c.side === "sus"); still(w); let near = 0, far = 0;
    for (const i of l) for (const k of l) { const d = Math.hypot(N.x[i] - N.x[k], N.z[i] - N.z[k]); if (!(d > 1 && d < 2) && d < 6) continue; Object.assign(a, { x: N.x[i], y: N.y[i], z: N.z[i], pose: "stand", blind: 0, lean: 0 }); Object.assign(b, { x: N.x[k], y: N.y[k], z: N.z[k], pose: "stand" }); a.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); const s = w.sees(a, b); if (d < 2) near += +s; else { far++; expect(s).toBe(false); } }
    expect(near).toBeGreaterThan(20); expect(far).toBeGreaterThan(20); });
  it("팀원 넷이 앞마당과 옥상에서 창고, 통로, 사무실까지 따라온다", () => { for (const from of ["front", "roof"] as const) for (const [x, y, z] of [[8, 0, 13], [28, 0, 11], [26, 3, 11]]) { const w = make(1, 4, from); still(w); const i = w.nav.near(x, y, z, 2); expect(i).toBeGreaterThanOrEqual(0); Object.assign(w.me, { x: w.nav.x[i], y: w.nav.y[i], z: w.nav.z[i] }); w.trail.length = 0; walk(w, 60); for (const a of w.actors) if (a.side === "cop") expect(Math.hypot(a.x - w.me.x, a.y - w.me.y, a.z - w.me.z), `${from} → ${x},${y},${z}: ${a.name} ${a.x.toFixed(1)},${a.y.toFixed(1)},${a.z.toFixed(1)}`).toBeLessThan(7); } }, 120000);
  const w0 = make(); it("옥상의 고리 넷", () => expect(w0.anchors.length).toBe(4));
  for (const A of w0.anchors) it(`고리 ${A.i + 1}: 창과 땅에 닿고 끼지 않는다`, () => {
    for (const lat of [-1, 1]) for (const goal of [...A.holes.keys(), A.holes.length]) { const w = make(1), m = w.me, a = w.anchors[A.i]; still(w); Object.assign(m, { x: a.x, y: a.top, z: a.wall - a.out * 1.2 }); expect(anchorNear(w)).toBe(a.i); hook(w, m, a, lat);
      for (let i = 0; i < 60 * 14 && m.rope; i++) { const h = holeOf(m); w.step({ ...IDLE, yaw: a.out > 0 ? 0 : Math.PI, mz: 1, jump: h === a.holes[goal] && !!h && m.y < h.y + 0.5 && i % 20 < 12 }); w.ev.length = 0; }
      expect(m.rope, `목표 ${goal}, y ${m.y}`).toBeUndefined(); if (goal < A.holes.length) { expect(m.y).toBeCloseTo(a.holes[goal].y, 1); expect(w.roomOf(m)).toBeGreaterThanOrEqual(0); expect(w.sp.glass[a.holes[goal].pane].broken).toBe(true); } else expect(m.y).toBeLessThan(0.1); for (let i = 0; i < 30; i++) w.step(IDLE); expect(w.sp.blocked(m.x, m.y, m.z, 0.2, 1.7)).toBe(false); } }, 40000);
});
