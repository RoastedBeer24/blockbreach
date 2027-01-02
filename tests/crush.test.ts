// 진압 모드: 적이 많고, 함정과 숨은 척하는 적이 없고, 구할 사람은 임무의 목표뿐이다
import { describe, expect, it } from "vitest";
import { GUNS, KIT } from "../src/sim/arms";
import { inVest } from "../src/sim/cold";
import { dist3, v3 } from "../src/sim/math";
import { readClue } from "../src/sim/clues";
import { score } from "../src/sim/score";
import type { Level } from "../src/sim/habits";
import { IDLE, World } from "../src/sim/world";
import { MISSIONS, missionOf } from "../src/maps/missions";
import { HQ_LASTS } from "../src/sim/lasts";
import { RADIO } from "../src/sim/talk";
import { jot, keyOf, page, type Mark } from "../src/ui/records";
import { Guest } from "../src/net/guest";
import { Host, type Start } from "../src/net/host";
import { pipe } from "../src/net/wire";

const MAPS = ["house", "motel", "cold", "bank"] as const, N = { house: [10, 12], motel: [16, 18], cold: [16, 18], bank: [18, 20] }, CIV = { house: 1, motel: 0, cold: 1, bank: 1 };
const make = (id: string, s: number, level: Level = "normal", mates = 0) => new World(id, { ...KIT, mates }, s, "front", level, [], "나", "crush");
const foes = (w: World) => w.actors.filter((a) => a.side === "sus"), civs = (w: World) => w.actors.filter((a) => a.side === "civ");
describe("진압 모드", () => {
  for (const id of MAPS) it(`${id}: 적의 수와 구할 사람이 맞고, 함정과 숨은 척하는 적이 없다`, () => {
    for (const level of ["easy", "normal", "hard"] as const) for (let s = 1; s <= 25; s++) {
      const w = make(id, s, level), l = foes(w), cut = level === "easy" ? 2 : 0, at = `${level} 씨앗 ${s}`; expect(l.length, at).toBeGreaterThanOrEqual(N[id][0] - cut); expect(l.length, at).toBeLessThanOrEqual(N[id][1] - cut); expect(civs(w).length, at).toBe(CIV[id]);
      expect(w.sp.doors.some((d) => d.trap), at).toBe(false); expect(l.some((a) => a.guise || inVest(a)), at).toBe(false); expect(l.every((a) => !!w.gunOf(a)), at).toBe(true);
      for (const a of w.actors) { expect(w.sp.fits(a.x, a.y, a.z, 0.2, 1.2), `${at} ${a.name}`).toBe(true); for (const b of w.actors) if (b.id > a.id && a.side !== "cop" && b.side !== "cop") expect(dist3(a, b), `${at} ${a.name}/${b.name}`).toBeGreaterThan(0.7); }
      expect(l.every((a) => dist3(a, w.me) > 4), at).toBe(true); w.clues.forEach((c, i) => { expect(`${c.title}${c.body}${c.fact}`, at).not.toMatch(/undefined|NaN/); readClue(w, i); });
    }
  });
  it("일반 모드는 그대로다", () => { for (const id of MAPS) for (let s = 1; s <= 6; s++) { const w = new World(id, { ...KIT, mates: 0 }, s, "front"); expect(foes(w).length).toBeLessThan(N[id][0]); expect(civs(w).length).toBeGreaterThan(1); expect(missionOf(id).goal).not.toBe(missionOf(id, "crush").goal); } });
  it("도중에 적이 더 생기지 않는다", () => { for (const id of MAPS) { const w = make(id, 4, "hard", 2); w.god = true; const n = w.actors.length; for (let i = 0; i < 60 * 60; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); w.ev.length = 0; } expect(w.actors.length).toBe(n); } }, 60000);
  it("무장한 적은 경고 없이 쏴도 되고, 항복한 적을 쏘면 탓한다", () => {
    const hit = (mode: "normal" | "crush", give: boolean) => { const w = new World("house", { ...KIT, mates: 0 }, 5, "front", "normal", [], "나", mode), a = foes(w)[0]; a.vest = "none"; a.helm = false; if (give) { w.yieldTo(a); for (let i = 0; i < 90; i++) w.step({ ...IDLE, yaw: w.me.yaw }); } for (let i = 0; i < 9 && a.hp > 0; i++) w.wound(a, w.me, "556fmj", "belly", true, 1, w.chest(a), v3(0, 0, -1)); return w.stats.bad; };
    expect(hit("normal", false)).toBe(1); expect(hit("crush", false)).toBe(0); expect(hit("crush", true)).toBe(1);
  });
  it("모두 체포하고 구하면 만점이고, 모두 사살해도 등급이 나온다", () => {
    for (const id of MAPS) { const w = make(id, 3), n = foes(w).length; w.phase = "clear"; w.stats.civSafe = civs(w).length; for (const p of w.deal?.proofs ?? []) p.state = "got"; w.stats.arrests = n; expect(score(w).points, id).toBe(100); w.stats.arrests = 0; w.stats.kills = n; const s = score(w); expect(["A", "B"], id).toContain(s.grade); expect(s.rows.some((r) => r[0] === "민간인 구조")).toBe(CIV[id] > 0); }
  });
  it("모텔의 증거는 셋 다 놓인다", () => { for (let s = 1; s <= 25; s++) expect(make("motel", s).deal!.proofs.length).toBe(3); });
  it("첫 무전에 녹음이 있고, 기록은 따로 남는다", () => {
    for (const k of ["crushHouse", "crushMotel", "crushCold", "crushBank"] as const) expect(HQ_LASTS[k]?.length).toBe(RADIO[k].length);
    const m: Mark = { grade: "B", points: 75, sec: 200, level: "normal", at: 1, men: 1, why: "" }; jot(keyOf("house", "crush"), m); expect(page(keyOf("house", "crush")).n).toBe(1); expect(page(keyOf("house", "normal")).n).toBe(0); for (const M of MISSIONS) expect(missionOf(M.id, "crush").log.lines.length).toBeGreaterThan(2);
  });
  it("함께하면 방장의 모드가 손님에게 그대로 간다", () => {
    const world = (s: Start) => { const w = new World(s.id, { ...s.host.kit }, s.seed, s.from, s.level, structuredClone(s.guests), s.host.name, s.mode); if (s.you >= 0) w.become(s.you); return w; };
    for (const id of MAPS) { const h = new Host(() => ({ name: "가온", kit: { ...KIT, mates: 1 } })), [a, b] = pipe(), g = new Guest(b, () => ({ name: "손님", kit: { ...KIT } })); let o: World | undefined; g.onStart = (s) => { o = world(s); g.enter(o); }; h.add(a); g.hello(); const w = world(h.start(id, "front", "hard", 9, "crush")); h.enter(w); g.enter(o!); for (let i = 0; i < 120; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); h.tick(w); w.ev.length = 0; o!.drift({ ...IDLE, yaw: o!.me.yaw }); g.tick(o!); o!.ev.length = 0; }
      expect(o!.crush).toBe(true); expect(o!.actors.map((q) => q.model)).toEqual(w.actors.map((q) => q.model)); for (const q of w.actors) expect(dist3(q, o!.actors[q.id]), `${id} ${q.name}`).toBeLessThan(0.5); }
  });
  it("총알은 적의 수에 견주어 넉넉하다", () => { const g = GUNS[KIT.main]; expect(g.mag * g.mags).toBeGreaterThan(18 * 6); });
});
