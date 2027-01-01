import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { JOINTS, people } from "../src/art/model/people";
import { Rig } from "../src/render/pose";
import { KIT } from "../src/sim/arms";
import { IDLE, World, type Pose } from "../src/sim/world";

/** 그려지는 몸의 블록들을 뼈로 움직여, 부위마다의 가운데가 맞는 상자 안에 드는지 본다. */
const model = people.find((p) => p.name === "sus_jacket")!, GROUP: Record<string, string[]> = { head: ["head"], chest: ["spine"], leg: ["shinR", "shinL", "legR", "legL"], arm: ["armR", "armL"] };
function check(pose: Pose, o: { crouch?: number; lean?: number; aiming?: boolean; fall?: number; seat?: number } = {}): Record<string, number> {
  const w = new World("house", { ...KIT, mates: 0 }, 3), a = w.actors.find((q) => q.side === "sus")!, rig = new Rig(); Object.assign(a, { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, size: 1, pose, crouch: o.crouch ?? 0, lean: o.lean ?? 0, aiming: !!o.aiming, fall: o.fall ?? 0, hp: pose === "dead" ? 0 : 100, dist: 0, seat: o.seat ? { x: 0, y: o.seat, z: 0, yaw: 0, go: 1, k: 1, up: false, x0: 0, y0: 0, z0: 0, fx: 0, fz: 0, len: 1 } : null }); void IDLE;
  for (let i = 0; i < 90; i++) rig.update(a, 0, 0, 0, i / 30, 1 / 30, o.aiming ? "m10" : null); const boxes = w.hitBoxes(a), out: Record<string, number> = {};
  for (const [g, bones] of Object.entries(GROUP)) { let n = 0, hit = 0; for (const b of model.boxes) { if (!bones.includes(b.bone)) continue; const k = JOINTS.findIndex((j) => j.name === b.bone), v = [0, 1, 2].reduce((s, q) => s * (b.to[q] - b.from[q]), 1); if (v < 2) continue; for (const u of [[0.5, 0.5, 0.5], [0.2, 0.5, 0.5], [0.8, 0.5, 0.5], [0.5, 0.15, 0.5], [0.5, 0.85, 0.5]]) { const p = new THREE.Vector3(...([0, 1, 2].map((q) => (b.from[q] + (b.to[q] - b.from[q]) * u[q]) / 16) as [number, number, number])).applyMatrix4(rig.mats[k]); n++; if (boxes.some((q) => p.x > q.a[0] - 0.02 && p.x < q.b[0] + 0.02 && p.y > q.a[1] - 0.02 && p.y < q.b[1] + 0.02 && p.z > q.a[2] - 0.02 && p.z < q.b[2] + 0.02)) hit++; } } out[g] = Math.round((hit / n) * 100); }
  // 머리 상자가 실제 머리의 가운데를 담는가
  const h = new THREE.Vector3(0, 26.8 / 16, 0).applyMatrix4(rig.mats[JOINTS.findIndex((j) => j.name === "head")]), q = boxes.find((b) => b.zone === "head")!; out.headAt = Number(h.x > q.a[0] && h.x < q.b[0] && h.y > q.a[1] && h.y < q.b[1] && h.z > q.a[2] && h.z < q.b[2]); if (process.env.SHOW) console.log(pose, JSON.stringify(o), JSON.stringify(out), h.toArray().map((e) => e.toFixed(2)).join(",")); return out;
}
describe("히트박스가 그려지는 몸과 맞는다", () => {
  for (const [n, p, o] of [["서기", "stand", {}], ["겨누기", "stand", { aiming: true }], ["앉기", "stand", { crouch: 1 }], ["기울이기", "stand", { lean: 1 }], ["의자에 앉기", "stand", { seat: 0.45 }], ["손들기", "hands", {}], ["무릎 꿇기", "kneel", {}], ["수갑", "cuffed", {}], ["웅크리기", "cower", {}], ["뒤로 쓰러짐", "dead", { fall: 0 }], ["앞으로 쓰러짐", "dead", { fall: 1 }]] as const) it(n, () => { const r = check(p, o); expect(r.headAt).toBe(1); expect(r.head).toBeGreaterThan(75); expect(r.chest).toBeGreaterThan(75); expect(r.leg).toBeGreaterThan(60); });
});
it("위층에서 앉은 사람도 제 층의 의자에 앉아 있다", () => { let n = 0; for (let s = 1; s <= 30 && n < 4; s++) { const w = new World("motel", { ...KIT, mates: 0 }, s, "roof"); for (let i = 0; i < 60 * 30; i++) { w.step(IDLE); w.ev.length = 0; } for (const a of w.actors) if (a.seat && a.seat.k >= 1 && a.y > 1) { n++; const r = new Rig(); for (let i = 0; i < 40; i++) r.update(a, a.x, a.y, a.z, i / 30, 1 / 30, null); const h = r.joint("head").y - a.y, e = w.eye(a).y - a.y; expect(h).toBeGreaterThan(0.8); expect(h).toBeLessThan(1.5); expect(e).toBeLessThan(1.5); } } expect(n).toBeGreaterThan(0); }, 60000);
it("아무도 물건에 끼인 채 시작하지 않고, 길은 몸이 지날 수 있는 데로만 난다", () => {
  const stuck: string[] = [];
  for (const map of ["house", "motel"] as const) for (let seed = 1; seed <= 12; seed++) {
    const w = new World(map, { ...KIT }, seed);
    for (const a of w.actors) if (!a.seat && a.pose !== "dead" && a !== w.me && w.sp.blocked(a.x, a.y, a.z, 0.26, 1.4)) stuck.push(`${map} ${a.side} ${a.x},${a.y},${a.z}`);
    if (seed === 1) for (let i = 0; i < w.nav.x.length; i++) if (w.nav.door[i] < 0 && w.sp.doors.every((d) => Math.hypot(d.hx - w.nav.x[i], d.hz - w.nav.z[i]) > 1.3) && w.sp.blocked(w.nav.x[i], w.nav.y[i], w.nav.z[i], 0.17, 1.7)) stuck.push(`${map} 길 ${w.nav.x[i]},${w.nav.y[i]},${w.nav.z[i]}`);
  }
  expect(stuck).toEqual([]);
});
it("빠르기가 바뀌어도 발이 튀지 않는다", () => { const w = new World("house", { ...KIT, mates: 1 }, 3), a = w.actors.find((q) => q.side === "cop" && q !== w.me)!, r = new Rig(); a.dist = 183.4; let was: THREE.Vector3[] | null = null, top = 0; for (let i = 0; i < 600; i++) { const v = 2.2 + Math.sin(i / 23) * 2; a.vz = -v; a.yaw = 0; a.dist += v / 60; r.update(a, 0, 0, 0, i / 60, 1 / 60, "mp5a5"); const n = ["footR", "footL", "handR", "head"].map((j) => r.joint(j)); if (was && i > 20) n.forEach((p, k) => (top = Math.max(top, p.distanceTo(was![k])))); was = n; } expect(top).toBeLessThan(0.16); });
