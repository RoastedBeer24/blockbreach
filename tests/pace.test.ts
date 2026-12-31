import { expect, it } from "vitest";
import { PARTS, rate, RUNGS, tidy } from "../src/render/grade";
import { Pace } from "../src/render/pace";
/** 화면의 점이 많을수록 느려지는 컴퓨터. 60을 넘지 않는다. */
const run = (p: Pace, fps: (k: number) => number, n: number) => { const l: number[] = []; for (let i = 0; i < n; i++) l.push(p.tick(fps(p.rung))); return l; };
it("잠깐 끊긴 뒤에는 화질이 돌아온다", () => { const p = new Pace(); run(p, () => 30, 6); expect(p.rung).toBeGreaterThan(0); run(p, () => 60, 90); expect(p.rung).toBe(0); });
it("느린 컴퓨터에서는 낮은 채로 머물고, 오르내림을 되풀이하지 않는다", () => { const p = new Pace(), l = run(p, (r) => Math.min(60, 45 / RUNGS[r].scale ** 2 - (r < 3 ? 4 : 0)), 2400); let turns = 0; for (let i = 1; i < l.length; i++) if (l[i] !== l[i - 1]) turns++; expect(p.rung).toBeGreaterThan(1); expect(turns).toBeLessThan(32); }); // 20분
it("화질을 낮춰도 빨라지지 않으면 되돌리고 그만둔다", () => { const p = new Pace(1); run(p, () => 30, 40); expect(p.rung).toBe(1); run(p, () => 30, 100); expect(p.rung).toBe(1); });
it("처음 잰 시간이 길수록 낮은 단계에서 시작한다", () => { let was = 0; for (const ms of [3, 9, 13, 18, 25, 60]) { const r = rate(ms); expect(r).toBeGreaterThanOrEqual(was); was = r; } expect(rate(3)).toBe(0); expect(rate(60)).toBe(RUNGS.length - 1); });
it("단계가 내려갈수록 어느 항목도 무거워지지 않는다", () => { for (let i = 1; i < RUNGS.length; i++) for (const p of PARTS) expect(RUNGS[i][p.k]).toBeLessThanOrEqual(RUNGS[i - 1][p.k]); });
it("망가진 설정은 고를 수 있는 값으로 되돌린다", () => { const o = tidy({ scale: 0.6, shadow: NaN, lights: 99 }); for (const p of PARTS) expect(p.l.some(([v]) => v === o[p.k])).toBe(true); });
