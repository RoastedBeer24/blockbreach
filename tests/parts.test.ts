import { describe, expect, it } from "vitest";
import { MODELS } from "../src/art/model";
import { GUNS, KIT, type GunId } from "../src/sim/arms";
import { clean, crewOf, fit, hidden, loadOf, SLOTS, STOCK, tuned } from "../src/sim/parts";
import { DT, IDLE, World } from "../src/sim/world";

const all = Object.keys(SLOTS) as GunId[], run = (w: World, s: number, i = {}) => { for (let t = 0; t < s; t += DT) { w.step({ ...IDLE, ...i }); w.ev.length = 0; } };
describe("총의 부품", () => {
  it("처음 달린 상태가 총의 기준 숫자와 같다", () => { for (const g of all) { const a = tuned(g, STOCK[g]), b = GUNS[g]; for (const k of ["kick", "hip", "ads", "zoom", "adsTime", "weight", "loud"] as const) expect(a[k], `${g} ${k}`).toBeCloseTo(b[k], 5); } });
  it("모두 떼면 가벼워지고, 소음기는 총성을 줄인다", () => { for (const g of all) { if (Object.keys(STOCK[g]!).length) expect(tuned(g, {}).weight, g).toBeLessThan(GUNS[g].weight); if (SLOTS[g]!.some((s) => s.list.supp)) { const q = tuned(g, { ...STOCK[g], muzzle: "supp" }); expect(q.near!).toBeLessThan(20); expect(q.kick).toBeLessThan(GUNS[g].kick); expect(fit(g, { muzzle: "supp" }).long).toBeGreaterThan(8); } } });
  it("부품의 뼈가 모델에 있고, 조합마다 알맞은 것만 보인다", () => {
    for (const g of all) { const names = new Set(MODELS[g].bones.map((b) => b.name)), used = new Set(MODELS[g].boxes.map((b) => b.bone)); for (const s of SLOTS[g]!) for (const q of [s.none, ...Object.values(s.list)]) for (const b of q.bones) { expect(names.has(b), `${g} ${b}`).toBe(true); expect(used.has(b), `${g} ${b} 비어 있다`).toBe(true); } }
    expect(hidden("m4a1", {}).has("irUp")).toBe(false); expect(hidden("m4a1", {}).has("t2")).toBe(true); expect(hidden("m4a1", { optic: "t2" }).has("irUp")).toBe(true); expect(hidden("glock17", undefined).has("light")).toBe(true);
  });
  it("모르는 이름은 버린다", () => { expect(clean("mp5a5", { optic: "x", grip: "vfg", muzzle: "supp" })).toEqual({ muzzle: "supp" }); expect(loadOf({ ...KIT, parts: {} })).toBeLessThan(loadOf(KIT)); });
  it("탄창 삽입구가 뚫려 있다", () => { for (const [g, y, z] of [["m4a1", 0.6, -11.4], ["mp5a5", 1.4, -11.7]] as const) for (const b of MODELS[g].boxes) { if (b.bone !== "body" || b.rot) continue; const [f, t] = [b.from, b.to]; expect(f[0] < 0 && t[0] > 0 && f[1] < y && t[1] > y && f[2] < z && t[2] > z, `${g} ${f} ${t}`).toBe(false); } });
});
describe("빛, 레이저, 투시경, 지향 사격", () => {
  it("탄띠를 떼면 여섯 발을 덜 가진다", () => { const a = new World("hq", { ...KIT, main: "r870", ammo: "buck", parts: { r870: { shells: "side" } } }), b = new World("hq", { ...KIT, main: "r870", ammo: "buck", parts: { r870: {} } }); expect(a.me.guns[0]!.side).toBe(6); expect(b.me.guns[0]!.side).toBe(0); expect(a.me.guns[0]!.mags[0] - b.me.guns[0]!.mags[0]).toBe(6); });
  it("라이트를 뗀 총은 비추지 못하고, 레이저도 총을 따라간다", () => { const w = new World("hq", { ...KIT, main: "m4a1", ammo: "556jhp", parts: { m4a1: {}, glock17: { light: "x400" } } }), a = w.me; a.torch = true; expect(w.lit(a)).toBe(false); expect(w.laserOf(a)).toBe(""); a.laser = "vis"; run(w, 0.1); expect(a.laser).toBe(""); a.slot = 1; expect(w.lit(a)).toBe(true); expect(w.laserOf(a)).toBe("vis"); });
  it("투시경은 헬멧이 있어야 쓰고, 팀원도 함께 바꾼다", () => { const n = new World("house", { ...KIT, helmet: false }, 3); n.setNv(true); expect(n.me.nv).toBe(false); const w = new World("house", { ...KIT }, 3); w.me.laser = "vis"; w.setNv(true); expect([w.me.nv, w.me.torch, w.me.laser]).toEqual([true, false, "ir"]); for (const a of w.actors) if (a.side === "cop" && a !== w.me) expect([a.nv, a.torch]).toEqual([true, false]); w.setNv(false); expect([w.me.torch, w.me.laser]).toEqual([true, "vis"]); });
  it("지향 사격은 허리와 조준 사이로 맞고, 조준보다 빨리 걷는다", () => { const w = new World("hq", { ...KIT }), a = w.me; Object.assign(a, { x: 21.1, z: 7.4 }); const hip = w.spreadOf(a); run(w, 0.6, { ads: true, point: true }); const pt = w.spreadOf(a); expect(a.pt).toBe(1); expect(a.ads).toBe(0); a.laser = "vis"; expect(w.spreadOf(a)).toBeLessThan(pt); a.laser = ""; run(w, 0.8, { ads: true }); expect(w.spreadOf(a)).toBeLessThan(pt); expect(pt).toBeLessThan(hip * 0.5); });
});
describe("팀원의 장비", () => {
  const crew = { 카터: { main: "r870" as GunId, ammo: "buck" as const, vest: "soft" as const, helmet: false, parts: { r870: { optic: "t2" } } } };
  it("고른 총, 부품, 방탄복, 헬멧을 갖추고, 가벼우면 조금 빠르다", () => {
    const w = new World("house", { ...KIT, crew }, 1), a = w.actors.find((q) => q.name === "카터")!, b = w.actors.find((q) => q.name === "모건")!; expect([a.guns[0]!.id, a.guns[0]!.ammo, a.vest, a.helm, a.helmet]).toEqual(["r870", "buck", "soft", false, 0]); expect(a.guns[0]!.parts).toEqual({ optic: "t2" }); expect(a.stride!).toBeGreaterThan(1.05); expect(b.stride).toBe(1); expect([b.guns[0]!.id, b.vest]).toEqual(["mp5a5", "plate"]);
    w.setNv(true); expect(a.nv).toBe(false); expect(b.nv).toBe(true);
  });
  it("본부에서 바꾸면 곧바로 갈아입고, 모르는 값은 처음 것이 된다", () => { const w = new World("hq", { ...KIT }, 1); w.equip({ ...KIT, crew }); expect(w.actors.find((q) => q.name === "카터")!.guns[0]!.id).toBe("r870"); const c = crewOf({ ...KIT, crew: { 카터: { main: "zzz", ammo: "x", vest: "gold", parts: { m4a1: { optic: "none?" } } } as never } }, "카터", "m4a1"); expect([c.main, c.ammo, c.vest, c.helmet, c.parts.m4a1]).toEqual(["m4a1", "556jhp", "plate", true, {}]); });
  it("장비 창의 실탄 모델에 고를 수 있는 탄이 모두 있다", () => { const n = new Set(MODELS.rounds.bones.map((b) => b.name)); for (const g of all) for (const a of GUNS[g].ammo) expect(n.has(a), a).toBe(true); });
});
