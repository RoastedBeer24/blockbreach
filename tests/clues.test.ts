import { describe, expect, it } from "vitest";
import { GUNS, KIT } from "../src/sim/arms";
import { clueNear, facts, readClue } from "../src/sim/clues";
import { World } from "../src/sim/world";

const make = (map: "house" | "motel" | "bank" | "dye", s: number) => new World(map, { ...KIT, mates: 0 }, s, "front");
describe("현장의 단서", () => {
  for (const map of ["house", "motel", "bank", "dye"] as const) it(`${map}: 가구 위나 바닥에 놓이고, 다가가 바라보면 읽힌다`, () => {
    for (let s = 1; s <= 10; s++) {
      const w = make(map, s), m = w.me; expect(w.clues.length).toBeGreaterThanOrEqual(4);
      for (const [i, c] of w.clues.entries()) {
        const at = `씨앗 ${s} ${c.title}`; expect(c.room, at).toBeGreaterThanOrEqual(0); expect(c.y, at).toBeGreaterThanOrEqual(w.map.def.rooms[c.room].y - 0.05); const n = w.nav.near(c.x, w.map.def.rooms[c.room].y, c.z, 9); expect(n, at).toBeGreaterThanOrEqual(0); let ok = false;
        for (let k = 0; k < w.nav.x.length && !ok; k++) { const d = Math.hypot(w.nav.x[k] - c.x, w.nav.z[k] - c.z); if (d > 1.5 || d < 0.4 || Math.abs(w.nav.y[k] - w.map.def.rooms[c.room].y) > 0.6) continue; Object.assign(m, { x: w.nav.x[k], y: w.nav.y[k], z: w.nav.z[k] }); const e = w.eye(m); m.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z)); m.pitch = Math.atan2(c.y + 0.12 - e.y, d); ok = clueNear(w) === i; } expect(ok, at).toBe(true);
      }
      for (const a of w.clues) for (const b of w.clues) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `씨앗 ${s} ${a.title}/${b.title}`).toBeGreaterThan(0.3);
    }
  });
  it("적힌 것은 모두 사실이다", () => {
    for (let s = 1; s <= 30; s++) {
      const h = make("house", s), sus = h.actors.filter((a) => a.side === "sus"), up = sus.filter((a) => a.y > 1.5).length, F = (w: World, m: string) => w.clues.filter((c) => c.m === m).map((c) => c.fact).join();
      expect(F(h, "clue_photo")).toContain(`${h.actors.filter((a) => a.side === "civ").length}명`); expect(F(h, "clue_note")).toBe(`처음 계획: 1층에 ${sus.length - up}명, 2층에 ${up}명`); expect(h.clues.some((c) => c.m === "clue_case")).toBe(sus.some((a) => GUNS[a.guns[0]!.id].auto && !GUNS[a.guns[0]!.id].pistol));
      const w = make("motel", s), D = w.deal!; for (const c of w.clues) if (c.no) expect(D.stays.find((q) => q.g.no === c.no)!.who).toBe("gang"); expect(w.clues.some((c) => c.traps)).toBe(w.sp.doors.some((d) => !!d.trap));
    }
  });
  it("읽으면 방과 함정이 드러나고, 평면도에 적힌다", () => { let trap = 0; for (let s = 1; s <= 12; s++) { const w = make("motel", s); w.clues.forEach((_, i) => readClue(w, i)); expect(w.deal!.hint.size).toBe(2); expect(facts(w).length).toBeGreaterThan(1); for (const d of w.sp.doors) if (d.trap) { trap++; expect(d.trap.known).toBe(true); } } expect(trap).toBeGreaterThan(0); });
});
