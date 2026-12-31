import { expect, it } from "vitest";
import { Pace } from "../src/render/pace";
/** 화면의 점이 많을수록 느려지는 컴퓨터. 60을 넘지 않는다. */
const run = (p: Pace, fps: (k: number) => number, n: number) => { const l: number[] = []; for (let i = 0; i < n; i++) l.push(p.tick(fps(p.scale))); return l; };
it("잠깐 끊긴 뒤에는 화질이 돌아온다", () => { const p = new Pace(); run(p, () => 30, 6); expect(p.scale).toBeLessThan(1); run(p, () => 60, 60); expect(p.scale).toBe(1); });
it("느린 컴퓨터에서는 낮은 채로 머물고, 오르내림을 되풀이하지 않는다", () => { const p = new Pace(), l = run(p, (k) => Math.min(60, 45 / (k * k)), 2400); let turns = 0; for (let i = 1; i < l.length; i++) if (l[i] !== l[i - 1]) turns++; expect(p.scale).toBeLessThan(1); expect(turns).toBeLessThan(26); }); // 20분
it("화질을 낮춰도 빨라지지 않으면 되돌리고 그만둔다", () => { const p = new Pace(); run(p, () => 30, 40); expect(p.scale).toBe(1); run(p, () => 30, 100); expect(p.scale).toBe(1); });
