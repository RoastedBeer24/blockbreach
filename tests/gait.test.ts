import { expect, it } from "vitest";
import * as THREE from "three";
import { Rig } from "../src/render/pose";
import { KIT } from "../src/sim/arms";
import { lift } from "../src/sim/haul";
import { v3 } from "../src/sim/math";
import { IDLE, World } from "../src/sim/world";

const DT = 1 / 60;
it("디딘 발은 땅에서 미끄러지지 않고, 멈출 때도 튀지 않는다", () => {
  for (const v of [1.3, 2.4, 4.4]) {
    const w = new World("house", { ...KIT, mates: 1 }, 3), a = w.actors.find((q) => q.side === "cop" && q !== w.me)!, r = new Rig(); let z = 0, slip = 0, n = 0, top = 0, was: THREE.Vector3[] | null = null; a.yaw = 0; a.vx = 0;
    for (let i = 0; i < 300; i++) { const sp = i < 220 ? v : 0; a.vz = -sp; z -= sp * DT; a.dist += sp * DT; r.update(a, 0, 0, z, i * DT, DT, null); const f = ["footR", "footL"].map((j) => r.joint(j)); if (was) f.forEach((p, k) => { const d = Math.hypot(p.x - was![k].x, p.z - was![k].z); if (i > 60 && i < 220 && p.y < 0.102 && was![k].y < 0.102) { slip += d; n++; } if (i > 220) top = Math.max(top, d); }); was = f; }
    expect(n).toBeGreaterThan(20); expect(slip / n).toBeLessThan(v * DT * 0.2); expect(top).toBeLessThan(0.1);
  }
});
it("메고 걷고 내려놓는 동안 멘 몸의 팔다리 길이가 변하지 않는다", () => {
  const w = new World("house", { ...KIT, mates: 0 }, 2), b = w.actors.find((q) => q.side === "sus")!, r = new Rig(); w.god = true; for (const o of w.actors) if (o !== w.me && o !== b) { o.nest = undefined; o.pose = "cower"; } b.nest = undefined; b.seat = null; Object.assign(b, { x: w.me.x + 0.8, y: w.me.y, z: w.me.z }); w.wound(b, w.me, "9jhp", "head", true, 3, w.eye(b), v3(1, 0, 0)); b.pose = "dead";
  const run = (t: number, seen: boolean) => { for (let i = 0; i < t * 60; i++) { w.step({ ...IDLE, yaw: w.me.yaw, pitch: 0, mz: seen ? -1 : 0 }); r.update(b, b.x, b.y, b.z, w.t, DT, null); if (!seen) continue; for (const q of ["R", "L"]) for (const [p, c, L] of [["arm", "fore", 4.6], ["fore", "hand", 4.2], ["leg", "shin", 6.4], ["shin", "foot", 6.2]] as const) expect(Math.abs(r.joint(p + q).distanceTo(r.joint(c + q)) / b.size - L / 16)).toBeLessThan(0.02); expect(r.joint("armR").distanceTo(r.joint("armL")) / b.size).toBeCloseTo(7.8 / 16, 2); } };
  run(2, false); lift(w, b); expect(w.haul?.id).toBe(b.id); run(1.6, true); expect(w.me.load).toBe(b.id); expect(w.me.stoop).toBe(0);
});
