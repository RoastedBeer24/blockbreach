import { describe, expect, it } from "vitest";
import { check, grasp, shapes } from "../src/render/grasp";
import { DRINK, RAW, RIG } from "../src/render/rig";
import { KIT, type GunId } from "../src/sim/arms";
import { seize } from "../src/sim/hostage";
import { hidden, STOCK } from "../src/sim/parts";
import { DT, IDLE, World } from "../src/sim/world";
describe("쥐기", () => {
  it("총마다 두 손이 면에 붙고 파고들지 않는다", () => {
    for (const g of ["m4a1", "mp5a5", "r870", "glock17"] as GunId[]) { const off = hidden(g, STOCK[g]), S = shapes(g, (b) => off.has(b) || /^(shell|trigger|mag|s\d|r\d|c\d)$/.test(b)); for (const [s, h] of [["R", RIG[g].right], ["L", RIG[g].left]] as const) { if (g === "glock17" && s === "L") continue; const q = check(S, s, h); expect(Math.abs(q.palm.min), `${g} ${s} 손바닥`).toBeLessThan(0.35); for (const f of ["middle", "ring"] as const) { expect(q[f].min, `${g} ${s} ${f} 파고듦`).toBeGreaterThan(-0.45); expect(q[f].mean, `${g} ${s} ${f} 뜸`).toBeLessThan(0.9); } } }
  });
  it("구워 둔 쥐기가 지금의 모델과 맞는다 (다르면 npm run grasp)", () => { const off = hidden("r870", STOCK.r870), S = shapes("r870", (b) => off.has(b) || /^(shell|trigger|mag|s\d|r\d|c\d|cart[LR])$/.test(b)); const h = grasp(S, "R", RAW.RIG.r870.right, { keep: ["index", "thumb"] }); expect(h.at).toEqual(RIG.r870.right.at); expect(DRINK.cup.at).not.toEqual(RAW.DRINK.cup.at); });
});
describe("단발", () => {
  it("모든 총은 단발로 시작하고 총마다 따로 기억한다", () => {
    const w = new World("hq", { ...KIT }), a = w.me; Object.assign(a, { x: 21.1, z: 7.4 }); const shoot = (s: number) => { const n = a.guns[0]!.load; w.step({ ...IDLE }); for (let t = 0; t < s; t += DT) { w.step({ ...IDLE, fire: true }); w.ev.length = 0; } return n - a.guns[0]!.load; };
    expect(w.semi).toBe(true); expect(shoot(0.5)).toBe(1); w.semi = false; expect(shoot(0.5)).toBeGreaterThan(4); a.slot = 1; expect(w.semi).toBe(true); w.semi = false; expect(w.semi).toBe(true); a.slot = 0; expect(w.semi).toBe(false); w.equip(w.kit); expect(w.semi).toBe(true);
  });
});
describe("사람들", () => {
  it("민간인이 달아나거나 달려오고, 구한 뒤에는 본 것을 말한다", () => {
    let ran = 0, told = 0; for (let s = 1; s <= 14; s++) { const w = new World("house", KIT, s), c = w.actors.find((a) => a.side === "civ")!; for (const b of w.actors) if (b.side === "sus") { b.hp = 0; b.pose = "dead"; } w.actors.find((b) => b.side === "sus")!.hp = 0; Object.assign(w.me, { x: c.x, y: c.y, z: c.z }); const sus = w.actors.find((b) => b.side === "sus")!; sus.hp = 1; w.phase = "play"; c.pose = "stand"; w.me.lastShot = w.t; for (let i = 0; i < 600; i++) { w.step(IDLE); if (c.civ && c.civ.k !== "freeze") { ran++; break; } } w.cuff(c, w.me); w.ev.length = 0; for (let i = 0; i < 120; i++) w.step(IDLE); if (w.ev.some((e) => e.t === "say" && e.id === c.id)) told++; }
    expect(ran).toBeGreaterThan(2); expect(told).toBeGreaterThan(5);
  });
  it("위험한 데서 장전하면 가까운 팀원이 대신 지켜본다", () => {
    const w = new World("house", KIT, 5); for (let i = 0; i < 90; i++) w.step(IDLE); const b = w.actors.find((a) => a.side === "sus")!; Object.assign(b, { x: w.me.x + 6, z: w.me.z, y: w.me.y, threat: w.t }); w.me.guns[0]!.load = 5; expect(w.startReload(w.me)).toBe(true); expect([...w.squad.mem.values()].some((m) => (m.watchT ?? 0) > w.t)).toBe(true);
  });
  it("인질범은 끝없이 버티지 않는다", () => {
    let over = 0; for (let s = 1; s <= 6; s++) { const w = new World("house", KIT, s), l = w.actors.filter((a) => a.side === "sus"), a = l[0], c = w.actors.find((q) => q.side === "civ")!; for (const q of l.slice(1)) { q.hp = 0; q.pose = "dead"; } a.guns = [{ id: "glock17", ammo: "9fmj", load: 17, chamber: true, mags: [] }, null, null]; Object.assign(c, { x: a.x, y: a.y, z: a.z }); w.squad.pick = 0; seize(w, a, c); for (let i = 0; i < 60 * 150 && a.grab >= 0; i++) { w.step(IDLE); w.ev.length = 0; } if (a.grab < 0) over++; } expect(over).toBe(6);
  });
});
