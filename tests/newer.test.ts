// 셋째 묶음의 총과 파츠: 배율, 탄창, 개머리판, 늘 조용한 총, 탄창을 쓰는 펌프 산탄총
import { describe, expect, it } from "vitest";
import { MODELS } from "../src/art/model";
import { POINTS } from "../src/art/model/points";
import { RIG } from "../src/render/rig";
import { AMMO, fits870, GUNS, KIT, type GunId, type Kit } from "../src/sim/arms";
import { fit, KINDS, MAINS, SIDES, SLOTS, tuned } from "../src/sim/parts";
import { rise } from "../src/sim/habits";
import { IDLE, World } from "../src/sim/world";
const make = (k: Partial<Kit>) => { const w = new World("hq", { ...KIT, ...k }); return w; };
describe("새 총", () => {
  it("고를 수 있는 총마다 모델, 자리, 쥐는 법, 부품의 뼈가 있다", () => {
    for (const g of [...MAINS, ...SIDES]) { const M = MODELS[g]; expect(M, g).toBeTruthy(); expect(POINTS[g], g).toBeTruthy(); expect(RIG[g], g).toBeTruthy(); const B = new Set(M.bones.map((b) => b.name)); for (const s of SLOTS[g] ?? []) for (const q of [s.none, ...Object.values(s.list)]) for (const b of q.bones) expect(B.has(b), `${g} ${s.slot} ${b}`).toBe(true); for (const a of GUNS[g].ammo) { expect(AMMO[a]).toBeTruthy(); expect(MODELS.rounds.bones.some((b) => b.name === a), a).toBe(true); } }
    expect(KINDS.flatMap((k) => k[1]).sort()).toEqual([...MAINS].sort());
  });
  it("배율 조준경에는 눈에 닿는 거리와 창이 있다", () => { for (const o of ["g33", "acog", "razor"]) { const f = fit("sr25" as GunId, { optic: o }); expect(f.scope!.max).toBeGreaterThanOrEqual(3); expect(f.eye).toBeGreaterThan(5); } });
  it("탄창을 바꾸면 장탄과 가져가는 수가 달라진다", () => { const G = tuned("m4a1", { mag: "d60" }); expect([G.mag, G.mags]).toEqual([60, 2]); expect(G.reload).toBeGreaterThan(GUNS.m4a1.reload); const w = make({ main: "m4a1", ammo: "556jhp", parts: { m4a1: { mag: "d60" } } }); expect(w.me.guns[0]!.load).toBe(60); });
  it("개머리판을 접으면 빨리 겨누고 더 튄다", () => { for (const g of ["mp5a5", "mp5sd", "ump45", "mp7", "rattler"] as GunId[]) { const a = tuned(g, {}), b = tuned(g, { stock: "fold" }); expect(b.adsTime, g).toBeLessThan(a.adsTime); expect(b.kick, g).toBeGreaterThan(a.kick * 1.2); } });
  it("MP5SD는 소음기를 달지 않아도 조용하고 힘이 약하다", () => { const w = make({ main: "mp5sd", ammo: "9jhp" }); w.ev.length = 0; w.shoot(w.me, { x: 0, y: 0, z: -1 }); const e = w.ev.find((q) => q.t === "shot"); expect(e && e.t === "shot" && e.quiet).toBe(true); expect(tuned("mp5sd", {}).near).toBe(8); expect(GUNS.mp5sd.force).toBeLessThan(1); });
  it("590M은 탄창을 통째로 갈고, 문 파괴탄은 쓰지 못한다", () => {
    const w = make({ main: "m590m", ammo: "buck" }), a = w.me, g = a.guns[0]!; expect(g.load).toBe(10); expect(g.mags).toEqual([10, 10]); g.load = 0; expect(w.startReload(a)).toBe(true); for (let i = 0; i < 60 * 5 && a.reload > 0; i++) w.step({ ...IDLE }); expect(g.load).toBe(10); expect(g.mags).toEqual([10]); expect(fits870("slugs", "m590m")).toBe(false); expect(fits870("slugs", "r870")).toBe(true);
  });
  it("앉아 있다 놀란 사람은 그 자리에서 이어서 일어선다", () => {
    let n = 0; for (let s = 1; s < 30 && n < 4; s++) { const w = new World("house", { ...KIT, mates: 0 }, s); w.god = true; for (let i = 0; i < 60 * 20 && n < 4; i++) { w.step({ ...IDLE }); const a = w.actors.find((q) => q.side === "sus" && q.hp > 0 && q.seat && !q.seat.rush); if (!a) continue; const was = a.seat; rise(a); let far = 0, off = false; for (let j = 0; j < 90; j++) { const x = a.x, z = a.z; w.step({ ...IDLE }); far = Math.max(far, Math.hypot(a.x - x, a.z - z)); off ||= a.seat !== was; } expect(far).toBeLessThan(0.12); expect(off).toBe(true); n++; } }
    expect(n).toBeGreaterThan(0);
  });
});
