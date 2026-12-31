import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { JOINTS, people } from "../src/art/model/people";
import { Rig } from "../src/render/pose";
import { KIT } from "../src/sim/arms";
import { IDLE, World, type Pose } from "../src/sim/world";

/** 그려지는 몸의 블록들을 뼈로 움직여, 부위마다의 가운데가 맞는 상자 안에 드는지 본다. */
const model = people.find((p) => p.name === "sus_jacket")!, GROUP: Record<string, string[]> = { head: ["head"], chest: ["spine"], leg: ["shinR", "shinL", "legR", "legL"], arm: ["armR", "armL"] };
function check(pose: Pose, o: { crouch?: number; lean?: number; aiming?: boolean; fall?: number } = {}): Record<string, number> {
  const w = new World("house", { ...KIT, mates: 0 }, 3), a = w.actors.find((q) => q.side === "sus")!, rig = new Rig(); Object.assign(a, { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, size: 1, pose, crouch: o.crouch ?? 0, lean: o.lean ?? 0, aiming: !!o.aiming, fall: o.fall ?? 0, hp: pose === "dead" ? 0 : 100, dist: 0 }); void IDLE;
  for (let i = 0; i < 90; i++) rig.update(a, 0, 0, 0, i / 30, 1 / 30, o.aiming ? "m10" : null); const boxes = w.hitBoxes(a), out: Record<string, number> = {};
  for (const [g, bones] of Object.entries(GROUP)) { let n = 0, hit = 0; for (const b of model.boxes) { if (!bones.includes(b.bone)) continue; const k = JOINTS.findIndex((j) => j.name === b.bone), v = [0, 1, 2].reduce((s, q) => s * (b.to[q] - b.from[q]), 1); if (v < 2) continue; for (const u of [[0.5, 0.5, 0.5], [0.2, 0.5, 0.5], [0.8, 0.5, 0.5], [0.5, 0.15, 0.5], [0.5, 0.85, 0.5]]) { const p = new THREE.Vector3(...([0, 1, 2].map((q) => (b.from[q] + (b.to[q] - b.from[q]) * u[q]) / 16) as [number, number, number])).applyMatrix4(rig.mats[k]); n++; if (boxes.some((q) => p.x > q.a[0] - 0.02 && p.x < q.b[0] + 0.02 && p.y > q.a[1] - 0.02 && p.y < q.b[1] + 0.02 && p.z > q.a[2] - 0.02 && p.z < q.b[2] + 0.02)) hit++; } } out[g] = Math.round((hit / n) * 100); }
  // 머리 상자가 실제 머리의 가운데를 담는가
  const h = new THREE.Vector3(0, 26.8 / 16, 0).applyMatrix4(rig.mats[JOINTS.findIndex((j) => j.name === "head")]), q = boxes.find((b) => b.zone === "head")!; out.headAt = Number(h.x > q.a[0] && h.x < q.b[0] && h.y > q.a[1] && h.y < q.b[1] && h.z > q.a[2] && h.z < q.b[2]); if (process.env.SHOW) console.log(pose, JSON.stringify(o), JSON.stringify(out), h.toArray().map((e) => e.toFixed(2)).join(",")); return out;
}
describe("히트박스가 그려지는 몸과 맞는다", () => {
  for (const [n, p, o] of [["서기", "stand", {}], ["겨누기", "stand", { aiming: true }], ["앉기", "stand", { crouch: 1 }], ["기울이기", "stand", { lean: 1 }], ["손들기", "hands", {}], ["무릎 꿇기", "kneel", {}], ["수갑", "cuffed", {}], ["웅크리기", "cower", {}], ["뒤로 쓰러짐", "dead", { fall: 0 }], ["앞으로 쓰러짐", "dead", { fall: 1 }]] as const) it(n, () => { const r = check(p, o); expect(r.headAt).toBe(1); expect(r.head).toBeGreaterThan(75); expect(r.chest).toBeGreaterThan(75); expect(r.leg).toBeGreaterThan(60); });
});
