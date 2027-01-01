import { beforeEach, describe, expect, it } from "vitest";
import { beats, jot, type Mark, page, pageHtml, tidyBook, top } from "../src/ui/records";
const M = (o: Partial<Mark> = {}): Mark => ({ grade: "B", points: 75, sec: 200, level: "normal", at: 1, men: 1, why: "", ...o }), esc = (s: string) => s.replace(/</g, "&lt;");
describe("지난 출동", () => {
  let n = 0, id = ""; beforeEach(() => void (id = `m${n++}`));
  it("난이도마다 가장 좋은 판을 남긴다", () => {
    expect(jot(id, M())).toEqual({ was: undefined, fresh: true }); expect(jot(id, M({ points: 70, grade: "C" })).fresh).toBe(false); expect(jot(id, M({ sec: 180 })).fresh).toBe(true); expect(jot(id, M({ level: "hard", grade: "D", points: 56 })).fresh).toBe(true);
    expect(page(id).best.normal!.sec).toBe(180); expect(top(id)!.level).toBe("hard"); expect(page(id).n).toBe(4); expect(beats(M(), M())).toBe(false);
  });
  it("실패한 판은 최고가 되지 않고 최근에만 남는다. 최근은 여덟 판까지", () => {
    const r = jot(id, M({ grade: "F", points: 30, why: "<b>내가 쓰러졌다" })); expect(r.fresh).toBe(false); expect(top(id)).toBeUndefined(); expect(pageHtml(id, esc)).not.toContain("<b>내가");
    for (let i = 0; i < 12; i++) jot(id, M()); expect(page(id).runs.length).toBe(8); expect(page(id).n).toBe(13); expect(page(id).won).toBe(12);
  });
  it("망가진 저장은 버리고 연다", () => {
    for (const v of [null, 3, [], { a: 1 }, { a: { runs: "x", best: null } }]) expect(() => tidyBook(v)).not.toThrow();
    const b = tidyBook({ a: { runs: [{ grade: "<img>", level: "normal" }, { ...M(), points: 1e9 }, 7], best: { normal: { grade: "F", level: "normal" }, x: M() }, n: "9" } }); expect(b.a.runs.length).toBe(1); expect(b.a.runs[0].points).toBe(100); expect(b.a.best).toEqual({}); expect(b.a.n).toBe(1);
  });
});
