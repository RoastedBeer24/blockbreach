import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { command } from "../src/sim/squad";
import { v3 } from "../src/sim/math";
import { wears } from "../src/render/wear";
import { IDLE, World } from "../src/sim/world";

/** 거실에 팀을 세우고, 항복한 적 하나와 웅크린 민간인 하나를 둔다. */
const scene = (seed: number) => {
  const w = new World("house", { ...KIT }, seed); w.god = true; const sus = w.actors.filter((a) => a.side === "sus"), civ = w.actors.find((a) => a.side === "civ")!, b = sus[0], x = sus[1]; for (const q of w.actors) if (q.side !== "cop" && q !== b && q !== civ && q !== x) { q.hp = 0; q.pose = "dead"; }
  w.actors.filter((a) => a.side === "cop").forEach((q, i) => Object.assign(q, { x: 10.6 + (i % 3) * 0.7, y: 0, z: 10 + (i > 2 ? 0.7 : 0) })); w.trail.length = 0; Object.assign(b, { x: 11.8, y: 0, z: 7.6 }); Object.assign(civ, { x: 10.2, y: 0, z: 7.8, pose: "cower" }); Object.assign(x, { x: 1, y: 3, z: 1, hp: 0, pose: "dead" }); w.yieldTo(b); return { w, b, civ, x };
};
const run = (w: World, s: number, f?: () => void) => { const said: string[] = []; for (let i = 0; i < s * 60; i++) { w.step({ ...IDLE, yaw: 0 }); for (const e of w.ev) if (e.t === "say") said.push(e.text); w.ev.length = 0; f?.(); } return said; };
describe("명령이 없어도", () => {
  it("안전하면 항복한 적을 묶고 민간인을 보호한 뒤 돌아온다", () => { for (let s = 1; s <= 8; s++) { const { w, b, civ } = scene(s); run(w, 16); expect(b.pose).toBe("cuffed"); expect(civ.safe).toBe(true); expect(w.actors.filter((a) => a.side === "cop" && a !== w.me).every((a) => a.order?.k === "follow")).toBe(true); } });
  it("집 안 다른 층의 적이 날뛰어도 이 방의 일은 한다", () => { const { w, b, x } = scene(3); Object.assign(x, { hp: 100, pose: "stand" }); run(w, 12, () => { x.threat = w.t; x.x = 1; x.z = 1; x.y = 3; }); expect(b.pose).toBe("cuffed"); });
  it("같은 방에 무기 든 적이 있으면 묶으러 가지 않는다", () => { const { w, x } = scene(3); Object.assign(x, { x: 17, y: 0, z: 7, hp: 100, pose: "stand" }); x.brain!.mode = "fight"; let went = false; run(w, 1.5, () => { x.threat = w.t; x.hp = 100; x.stun = 0; x.pose = "stand"; x.guns[0] ??= { id: "glock17", ammo: "9fmj", load: 17, chamber: true, mags: [] }; if (w.actors.some((a) => a.order?.k === "cuff")) went = true; }); expect(went).toBe(false); });
  it("방금 내린 명령이 먼저다", () => { const { w } = scene(4); command(w, { k: "wait" }); let went = false; run(w, 3, () => { if (w.actors.some((a) => a.order?.k === "cuff")) went = true; }); expect(went).toBe(false); });
  it("다치면 안전할 때 스스로 붕대를 감는다", () => { const { w, b, civ } = scene(5); b.safe = civ.safe = true; b.pose = "cuffed"; const a = w.actors.find((q) => q.side === "cop" && q !== w.me)!; a.hp = 40; a.bleed = 1; a.painT = -9; run(w, 8); expect(a.hp).toBeGreaterThan(55); expect(a.bleed).toBe(0); expect(a.kits).toBe(0); });
  it("닫힌 문을 멋대로 열거나 새 방에 들어가지 않는다", () => { const { w } = scene(6); const rooms = new Set<number>(), shut = w.sp.doors.map((d) => d.to); run(w, 25, () => { for (const a of w.cops()) rooms.add(w.roomOf(a)); }); expect(w.sp.doors.map((d) => d.to)).toEqual(shut); expect(rooms.size).toBeLessThanOrEqual(1); });
});
describe("입은 것", () => {
  it("고른 방탄복과 헬멧과 주머니만 보인다", () => {
    const on = (o: Parameters<typeof wears>[1]) => ["plate", "soft", "bare", "helm", "hair", "p_m4a1", "p_mp5a5", "s_m4a1", "s_mp5a5", "bang0", "bang1", "bang2"].filter((n) => wears(n, o));
    expect(on({ vest: "plate", helmet: true, main: "m4a1", bangs: 2 })).toEqual(["plate", "helm", "p_m4a1", "bang0", "bang1"]); expect(on({ vest: "soft", helmet: false, main: "mp5a5", bangs: 0 })).toEqual(["soft", "hair", "s_mp5a5"]); expect(on({ vest: "none", helmet: true, main: "m4a1", bangs: 1 })).toEqual(["bare", "helm", "s_m4a1", "bang0"]);
  });
  it("본부에서 갈아입으면 몸에 반영된다", () => { const w = new World("hq", { ...KIT }, 1); w.equip({ ...KIT, vest: "none", helmet: false }); expect([w.me.vest, w.me.helm]).toEqual(["none", false]); w.equip({ ...KIT, vest: "soft", helmet: true }); expect([w.me.vest, w.me.helm]).toEqual(["soft", true]); });
});
void v3;
