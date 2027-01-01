// 소리의 길: 문을 닫으면 벽을 뚫고 온 만큼만, 열면 문 쪽에서 맑게 들린다. 방마다 울림이 다르다
import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { World } from "../src/sim/world";
import { Ears, humsOf, ringOf } from "../src/ui/hear";
const at = (x: number, y: number, z: number) => ({ x, y, z });
describe("귀", () => {
  const w = new World("house", { ...KIT, mates: 0 }, 1), E = new Ears(w), hear = (e: { x: number; y: number; z: number }, p: typeof e, o: number) => { w.sp.doors.forEach((d) => (d.open = o)); w.t += 1; return E.over(e, p)!; };
  it("서재의 소리는 문을 열면 맑고 크게, 닫으면 먹먹하게 들린다", () => { const e = at(8.4, 1.6, 9.5), p = at(3, 1, 3), a = hear(e, p, 0), b = hear(e, p, 1); expect(a.cut).toBe(620); expect(b.cut).toBeGreaterThan(4000); expect(b.gain).toBeGreaterThan(a.gain); });
  it("보이는 것은 그대로 들리고, 어디서 들어도 수가 성하다", () => { expect(E.over(at(12, 1.6, 9), at(14, 1.6, 9.9))).toBeNull(); let r = 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 300; i++) { const h = hear(at(R() * 30 - 8, 1.6 + 3 * Math.round(R()), R() * 34 - 8), at(R() * 30 - 8, 1 + 3 * Math.round(R()), R() * 34 - 8), R() < 0.5 ? 0 : 1); if (h) for (const v of [h.p.x, h.p.y, h.p.z, h.gain, h.cut]) expect(Number.isFinite(v)).toBe(true); } });
  it("창고와 계단실은 길게, 침실과 객실은 짧게 울린다", () => { const c = new World("cold", { ...KIT, mates: 0 }, 1), room = (q: World, n: string) => ringOf(q, q.map.def.rooms.findIndex((z) => z.name.includes(n))); expect(room(c, "선반")).toBeGreaterThan(1.6); expect(room(w, "안방")).toBeLessThan(0.7); expect(room(c, "선반")).toBeGreaterThan(room(w, "거실") * 2); expect(humsOf(c).length).toBeGreaterThan(5); });
});
