import { expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { Hall, type Here } from "../src/net/hall";
import { IDLE, World, type Input } from "../src/sim/world";

/** 따로 도는 두 본부. 오가는 글은 진짜처럼 JSON을 거친다. */
function two() {
  const a = new World("hq", KIT, 1), b = new World("hq", KIT, 2), A: Input = { ...IDLE }, B: Input = { ...IDLE };
  const ha: Hall = new Hall((m) => hb.take({ ...(JSON.parse(JSON.stringify(m)) as Here), from: 0, name: "가온", model: "officer" })), hb: Hall = new Hall((m) => ha.take({ ...(JSON.parse(JSON.stringify(m)) as Here), from: 1, name: "누리", model: "officer_b" }));
  return { a, b, ha, hb, A, B, run: (n: number) => { for (let i = 0; i < n; i++) { a.step(A); ha.tick(a); b.step(B); hb.tick(b); } } };
}
it("본부에서 서로 보이고, 걸은 자리가 같다", () => {
  const t = two(); t.run(30); const s = t.hb.seen.get(0)!; expect(s.a?.name).toBe("가온"); expect(t.ha.seen.get(1)?.a?.name).toBe("누리");
  const x = t.a.me.x, z = t.a.me.z; t.A.mz = 1; t.run(40); t.A.mz = 0; t.run(60); expect(Math.hypot(t.a.me.x - x, t.a.me.z - z)).toBeGreaterThan(0.3); expect(Math.hypot(s.a!.x - t.a.me.x, s.a!.z - t.a.me.z)).toBeLessThan(0.05);
});
it("문은 같이 열리고, 나가면 사라진다", () => {
  const t = two(); t.run(10); t.a.sp.doors[0].to = 1.5; t.run(10); expect(t.b.sp.doors[0].to).toBe(1.5);
  const body = t.hb.seen.get(0)!.a!; t.hb.drop(0); expect(t.hb.seen.size).toBe(0); expect(body.gone || !t.b.actors.includes(body)).toBe(true);
});
