// 금융 센터 강도: 사람의 수, 인질 사이의 한패, 금고의 일당이 올라오는 때, 놀라 달리는 인질
import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { stays } from "../src/sim/bank";
import { HQ_LASTS } from "../src/sim/lasts";
import { dist3, v3 } from "../src/sim/math";
import { RADIO } from "../src/sim/talk";
import { IDLE, World } from "../src/sim/world";

const make = (s: number, level: "easy" | "normal" | "hard" = "normal", mates = 0, from: "front" | "roof" = "front") => new World("bank", { ...KIT, mates }, s, from, level);
const room = (w: World, a: World["me"]) => w.map.def.rooms[w.roomOf(a)]?.id, run = (w: World, sec: number, each?: () => void) => { for (let i = 0; i < sec * 60; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); each?.(); w.ev.length = 0; } };
describe("금융 센터", () => {
  it("일당과 인질의 수가 맞고, 아무도 겹치거나 벽에 끼지 않는다", () => {
    let sly = 0; for (const level of ["easy", "normal", "hard"] as const) for (let s = 1; s <= 15; s++) {
      const w = make(s, level), at = `${level} ${s}`, foe = w.actors.filter((a) => a.side === "sus"), act = foe.filter((a) => a.guise), civ = w.actors.filter((a) => a.side === "civ"); sly += act.length;
      expect(act.length, at).toBeLessThanOrEqual(1); expect(foe.length - act.length, at).toBeGreaterThanOrEqual(6); expect(foe.length - act.length, at).toBeLessThanOrEqual(12); expect(civ.length, at).toBeGreaterThanOrEqual(7); expect(civ.length, at).toBeLessThanOrEqual(10);
      expect(w.heist!.crew.length, at).toBeGreaterThanOrEqual(3); for (const i of w.heist!.crew) expect(w.actors[i].y, at).toBeLessThan(-2); expect(civ.filter((a) => room(w, a) === "lobby").length, at).toBeGreaterThanOrEqual(5); expect(foe.filter((a) => !a.guise && room(w, a) === "lobby").length, at).toBe(3);
      for (const a of act) expect(a.name).toBe("인질");
      for (const a of w.actors) { expect(w.sp.fits(a.x, a.y, a.z, 0.2, 1.2), `${at} ${a.name}`).toBe(true); for (const b of w.actors) if (b.id > a.id && (a.side !== "cop" || b.side !== "cop")) expect(dist3(a, b), `${at} ${a.name}/${b.name}`).toBeGreaterThan(0.6); }
    }
    expect(sly).toBeGreaterThan(4); expect(sly).toBeLessThan(25);
  });
  it("금고의 일당은 본부가 먼저 알린 뒤에 객장으로 올라온다", () => {
    for (let s = 1; s <= 4; s++) {
      const w = make(s, "normal"); w.god = true; const said: Record<string, number> = {}, H = w.heist!, crew = H.crew.map((i) => w.actors[i]); w.me.x = w.me.px = 49; let early = 0;
      run(w, H.at + 2, () => { for (const e of w.ev) if (e.t === "radio") said[e.k] ??= w.t; if (H.stage < 2) early += crew.filter((a) => a.y > -1.4).length; });
      expect(early, `씨앗 ${s}`).toBe(0); expect(H.stage).toBe(2); expect(said.bankSoon, `씨앗 ${s}`).toBeGreaterThan(200); run(w, 45, () => { for (const e of w.ev) if (e.t === "radio") said[e.k] ??= w.t; }); expect(said.bankUp - said.bankSoon).toBeGreaterThan(30); expect(crew.filter((a) => room(w, a) === "lobby").length, `씨앗 ${s}`).toBeGreaterThanOrEqual(crew.length - 1);
    }
  }, 120000);
  it("챙기는 동안에는 위의 소리를 듣고도 지하를 떠나지 않는다", () => { const w = make(3), a = w.actors[w.heist!.crew[0]]; expect(stays(w, a, v3(19, 0, 20))).toBe(true); expect(stays(w, a, v3(24, -3, 12))).toBe(false); w.heist!.stage = 2; expect(stays(w, a, v3(19, 0, 20))).toBe(false); });
  it("총소리에 놀라 달리는 인질이 있고, 외치면 멈춘다", () => {
    let ran = 0, held = 0, calls = 0; for (let s = 1; s <= 24; s++) {
      const w = make(s, "hard"); w.god = true; const kept = w.actors.filter((a) => a.side === "civ" && a.kept && a.y > -1); for (const a of w.actors) if (a.side === "sus") { a.hp = 0; a.pose = "dead"; } const m = w.me; Object.assign(m, { x: 19, z: 25.5, y: 0, px: 19, pz: 25.5 }); m.lastShot = w.t; run(w, 0.3, () => 0);
      const l = kept.filter((a) => a.civ?.k === "bolt"); ran += l.length; if (!l.length) continue; w.shout(m); calls += l.length; held += l.filter((a) => a.civ!.k === "freeze" && a.pose === "cower").length;
    }
    expect(ran).toBeGreaterThan(8); expect(held / calls).toBeGreaterThan(0.6);
  });
  it("무전에 녹음이 있다", () => { for (const k of ["startBank", "crushBank", "bankSoon", "bankUp"] as const) expect(HQ_LASTS[k]?.length).toBe(RADIO[k].length); });
});
