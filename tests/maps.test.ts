import { describe, expect, it } from "vitest";
import { MAPS, builtMap, propSolids } from "../src/maps";
import { carveDoor } from "../src/maps/solid";
import { box, overlap } from "../src/sim/math";

for (const id of Object.keys(MAPS)) describe(id, () => {
  const m = builtMap(id), all = m.def.props.map((p) => ({ p, b: propSolids(p) }));
  const nm = (p: { m: string; x: number; z: number; y?: number }) => `${p.m}@${p.x},${p.z},${p.y ?? 0}`;
  it("소품이 벽에 파묻히지 않는다", () => {
    const bad: string[] = [];
    for (const { p, b } of all) for (const s of b) for (const w of m.shell.solids) if (overlap(s, w, 0.012) && !(p.m === "tree" && s.y0 < 0)) bad.push(`${nm(p)} x${w.x0}..${w.x1} y${w.y0}..${w.y1} z${w.z0}..${w.z1}`);
    expect([...new Set(bad)]).toEqual([]);
  });
  it("소품끼리 겹치지 않는다", () => {
    const bad: string[] = [];
    all.forEach((a, i) => all.slice(i + 1).forEach((c) => { if (/rug|fence/.test(a.p.m) || /rug|fence/.test(c.p.m)) return; if (a.b.some((s) => c.b.some((t) => overlap(s, t, 0.004)))) bad.push(`${nm(a.p)} ~ ${nm(c.p)}`); }));
    expect(bad).toEqual([]);
  });
  it("문 앞을 막는 소품이 없다", () => {
    const bad: string[] = [];
    for (const d of m.def.doors) { const o = carveDoor(d, 0.85), z = box(o.x0, o.y0 + 0.05, o.z0, o.x1, o.y1, o.z1); for (const { p, b } of all) if (!/rug/.test(p.m) && b.some((s) => overlap(s, z, 0.01))) bad.push(`${d.name}: ${nm(p)}`); }
    expect(bad).toEqual([]);
  });
  it("드러난 면이 같은 평면에서 겹치지 않는다", () => {
    const q = m.shell.quads; let n = 0;
    for (let i = 0; i < q.length; i++) for (let j = i + 1; j < q.length; j++) { const a = q[i], b = q[j]; if (a.axis === b.axis && Math.abs(a.d - b.d) < 0.004 && a.a0 < b.a1 - 1e-4 && a.a1 > b.a0 + 1e-4 && a.b0 < b.b1 - 1e-4 && a.b1 > b.b0 + 1e-4) n++; }
    expect(n).toBe(0);
  });
  it("창 앞을 벽이 가리지 않는다", () => { for (const g of m.glass) expect(m.shell.solids.some((s) => overlap(s, g, 0.001))).toBe(false); });
});
