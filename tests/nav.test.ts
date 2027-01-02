import { describe, expect, it } from "vitest";
import { v3 } from "../src/sim/math";
import { World } from "../src/sim/world";
for (const id of ["house", "hq", "motel", "cold", "bank", "dye"]) describe(id, () => {
  const w = new World(id);
  it("모든 방에 걸어서 갈 수 있다", () => {
    const bad: string[] = [];
    w.map.def.rooms.forEach((r, i) => { const l = w.nav.inRoom(i); const n = l[Math.floor(l.length / 2)]; if (n === undefined || !w.nav.path(w.me, v3(w.nav.x[n], w.nav.y[n], w.nav.z[n]), () => 1)) bad.push(`${r.name} (${l.length})`); });
    expect(bad).toEqual([]);
  });
  it("출발 자리에서 모든 방과 바깥으로 이어진다", () => {
    const bad: string[] = [];
    for (const a of w.actors.filter((q) => q.side === "cop")) for (const q of [...w.map.def.sus, ...w.map.def.civ, ...(id === "house" ? [{ x: -1.4, y: 0, z: 10.6 }, { x: 11.9, y: 0, z: -1.2 }, { x: 8.3, y: 0, z: 13 }] : [])]) if (!w.nav.path(a, q, () => 1)) bad.push(`${a.name} → ${q.x},${q.y},${q.z}`);
    expect(bad).toEqual([]);
  });
  it("서는 자리가 모두 비어 있다", () => {
    const bad: string[] = [];
    for (const s of [...w.map.def.sus, ...w.map.def.civ, ...w.map.def.spawn, ...(w.map.def.roof ?? []), ...Object.values(w.map.def.starts ?? {}).flat()]) { const n = w.nav.near(s.x, s.y, s.z, 1); if (n < 0 || Math.hypot(w.nav.x[n] - s.x, w.nav.z[n] - s.z) > 0.25) bad.push(`${s.x},${s.z},${s.y}`); }
    expect(bad).toEqual([]);
  });
});
describe("출발", () => { it("가만히 있으면 창 너머에서 바로 총에 맞지 않는다", () => { for (let s = 100; s < 140; s++) { const w = new World("house", undefined, s); for (let i = 0; i < 900; i++) { w.step({ mx: 0, mz: 0, run: false, crouch: false, lean: 0, yaw: w.me.yaw, pitch: 0, fire: false, ads: false }); w.ev.length = 0; } expect(w.me.hp, `씨앗 ${s}`).toBe(100); } }, 60000); });
