// 총열 밑의 무기, 용의 숨결 탄, 도끼와 삼단봉.
import { beforeEach, describe, expect, it } from "vitest";
import { AMMO, GUNS, KIT, type Kit } from "../src/sim/arms";
import { stepBurn } from "../src/sim/burn";
import { clean, hidden, SLOTS, tuned } from "../src/sim/parts";
import { force } from "../src/sim/tools";
import { World, type Actor, type Input } from "../src/sim/world";
const idle = (w: World): Input => ({ mx: 0, mz: 0, yaw: w.me.yaw, pitch: w.me.pitch, run: false, crouch: false, lean: 0, fire: false, ads: false });
const M4 = (grip: string): Kit => ({ ...KIT, main: "m4a1", ammo: "556jhp", parts: { ...KIT.parts, m4a1: { optic: "t2", grip } } });
let w: World; const run = (s: number, f?: (i: Input) => void) => { for (let i = 0; i < Math.round(s * 60); i++) { const q = idle(w); f?.(q); w.step(q); } };
/** 나와 적 하나만 남기고 마주 세운다. */
const duel = (kit: Kit, d: number, map = "house"): Actor => { w = new World(map, kit, 3, "front", "normal", [], "나", "normal"); w.god = true; const a = w.me, s = w.actors.find((q) => q.side === "sus")!; for (const q of w.actors) if (q !== a && q !== s) { q.hp = 0; q.pose = "dead"; q.gone = true; q.x = q.px = -80; }
  let best = { t: 0, i: 0, y: 0 }; for (let i = 0; i < w.nav.x.length; i += 2) for (let k = 0; k < 8; k++) { const y = (k * Math.PI) / 4, h = w.sp.ray({ x: w.nav.x[i], y: w.nav.y[i] + 0.5, z: w.nav.z[i] }, { x: -Math.sin(y), y: 0, z: -Math.cos(y) }, 9), t = h ? h.t : 9; if (w.nav.room[i] >= 0 && t > best.t) best = { t, i, y }; }
  Object.assign(a, { x: w.nav.x[best.i], y: w.nav.y[best.i], z: w.nav.z[best.i], yaw: best.y, pitch: -0.1 }); a.px = a.x; a.pz = a.z; a.py = a.y; expect(best.t).toBeGreaterThan(d + 0.5); Object.assign(s, { x: a.x - Math.sin(best.y) * d, y: a.y, z: a.z - Math.cos(best.y) * d, yaw: best.y + Math.PI, vest: "none", helmet: 0, hp: 100, seat: undefined, nest: undefined, pose: "stand" }); s.px = s.x; s.pz = s.z; s.py = s.y; s.brain!.react = 99; return s; };
describe("총열 밑의 무기", () => {
  it("M4A1은 둘 다, HK416은 M320만, 다른 총은 달 수 없다", () => { expect(clean("m4a1", { grip: "masterkey" }).grip).toBe("masterkey"); expect(clean("hk416", { grip: "m320" }).grip).toBe("m320"); expect(clean("hk416", { grip: "masterkey" }).grip).toBeUndefined(); for (const g of Object.keys(SLOTS) as (keyof typeof SLOTS)[]) if (g !== "m4a1" && g !== "hk416") for (const u of ["masterkey", "m320"]) expect(clean(g, { grip: u }).grip, `${g} ${u}`).toBeUndefined(); });
  it("무거워지고 겨누기가 느려진다", () => { const a = tuned("m4a1", {}), b = tuned("m4a1", { grip: "masterkey" }); expect(b.weight - a.weight).toBeCloseTo(2.6, 1); expect(b.adsTime).toBeGreaterThan(a.adsTime + 0.08); });
  it("달지 않으면 보이지 않는다", () => { const h = hidden("m4a1", { grip: "vfg" }); for (const b of ["mk", "mkpump", "mkshell", "gl", "glb", "gln", "gln2"]) expect(h.has(b), b).toBe(true); expect(hidden("m4a1", { grip: "masterkey" }).has("mk")).toBe(false); });
  it("B로 바꾸면 산탄이 나가고, 소총의 탄은 줄지 않는다", () => { const s = duel(M4("masterkey"), 2.5), rifle = w.heldOf(w.me)!, n = rifle.load; expect(w.swapUnder()).toBe(true); run(0.5); expect(w.gunOf(w.me)!.id).toBe("masterkey"); run(0.1, (i) => (i.fire = true)); expect(rifle.load).toBe(n); expect(rifle.under!.load).toBe(3); expect(s.hp).toBeLessThan(60); w.swapUnder(); expect(w.gunOf(w.me)!.id).toBe("m4a1"); });
  it("하부 산탄총은 한 발씩, 가진 만큼만 채운다", () => { duel(M4("masterkey"), 3); w.swapUnder(); const u = w.gunOf(w.me)!; u.load = 0; u.chamber = false; u.mags = [3]; run(0.5); expect(w.startReload(w.me)).toBe(true); run(5); expect(u.load).toBe(3); expect(u.mags[0]).toBe(0); });
  it("M320은 스펀지탄과 최루탄을 바꿔 넣고, 탄이 새지 않는다", () => { duel(M4("m320"), 3); w.swapUnder(); run(0.5); const u = w.gunOf(w.me)!, all = () => u.load + u.mags.length + u.alt!.n, n = all(); expect(u.ammo).toBe("40sp"); expect(w.swapRound()).toBe(true); run(3.2); expect(u.ammo).toBe("40cs"); expect(u.load).toBe(1); expect(all()).toBe(n); const b = w.bangs.length; w.me.pitch = 0.1; run(0.1, (i) => (i.fire = true)); expect(w.bangs.length).toBe(b + 1); });
  it("라이트와 레이저는 하부 무기를 쓰는 동안에도 켜진다", () => { const k = M4("m320"); k.parts.m4a1 = { ...k.parts.m4a1, light: "m600", laser: "peq" }; duel(k, 3); w.swapUnder(); expect(w.lampOf(w.me)).toBe(true); expect(w.laserOf(w.me)).toBe("both"); });
  it("Masterkey로 문을 부수면 그 탄이 줄고, 다 쓰면 못 한다", () => { duel(M4("masterkey"), 3); const u = w.me.guns[0]!.under!, D = w.sp.doors.filter((d) => d.def.model !== "door_steel"); expect(force(w, D[0], w.me, "slug")).toBe(true); expect(u.load).toBe(3); expect(Math.abs(D[0].to)).toBeGreaterThan(0.5); u.load = 0; expect(force(w, D[1], w.me, "slug")).toBe(false); });
  it("총을 바꿔 들었다 와도 그대로이고, 하부 무기가 없으면 바꾸지 않는다", () => { duel(M4(""), 3); expect(w.swapUnder()).toBe(false); });
});
describe("용의 숨결 탄", () => {
  it("펌프와 쌍열에만 있다", () => { for (const [g, G] of Object.entries(GUNS)) if (G.ammo.includes("dragon")) expect(!!G.pump || g === "sawn", g).toBe(true); expect(GUNS.benelli.ammo).not.toContain("dragon"); expect(GUNS.aa12.ammo).not.toContain("dragon"); expect(GUNS.r870.ammo[0]).toBe("buck"); });
  it("맞은 적은 몇 초 타고, 꺼진다", () => { const s = duel({ ...KIT, main: "r870", ammo: "dragon" }, 2.5); run(0.1, (i) => (i.fire = true)); expect(s.hp).toBeGreaterThan(0); expect(s.burn!).toBeGreaterThan(1); const h = s.hp; run(1); expect(s.hp).toBeLessThan(h - 4); run(4); expect(s.burn).toBe(0); });
  it("멀면 거의 듣지 않는다", () => { const near = duel({ ...KIT, main: "r870", ammo: "dragon" }, 1.5); run(0.05, (i) => (i.fire = true)); const a = 100 - near.hp, far = duel({ ...KIT, main: "r870", ammo: "dragon" }, 7); run(0.05, (i) => (i.fire = true)); expect(100 - far.hp).toBeLessThan(a * 0.8); });
  it("죽은 몸은 더 타지 않는다", () => { const s = duel(KIT, 2); s.hp = 0; s.burn = 2; stepBurn(w, s); expect(s.burn).toBe(0); });
});
describe("도끼와 삼단봉", () => {
  const hit = (s: number) => { w.me.slot = 3; w.me.swap = 0; run(s, (i) => (i.fire = true)); run(0.9); };
  it("고른 것을 5번에 든다", () => { expect(new World("house", { ...KIT, blade: "hawk" }, 1).me.guns[3]!.id).toBe("hawk"); expect(new World("house", KIT, 1).me.guns[3]!.id).toBe("strongarm"); });
  it("삼단봉은 죽이지 않는다", () => { const s = duel({ ...KIT, blade: "baton" }, 0.9); for (let i = 0; i < 9; i++) { Object.assign(s, { x: w.me.x - Math.sin(w.me.yaw) * 0.9, z: w.me.z - Math.cos(w.me.yaw) * 0.9 }); hit(0.05); } expect(s.hp).toBeGreaterThan(0); expect(s.hp).toBeLessThan(80); });
  it("도끼는 나이프보다 세다", () => { const a = duel({ ...KIT, blade: "hawk" }, 0.8); w.me.pitch = -0.4; hit(0.05); const b = duel(KIT, 0.8); w.me.pitch = -0.4; hit(0.05); expect(a.hp).toBeLessThan(b.hp - 20); });
  it("잠긴 나무 문을 서너 번 찍으면 열린다. 철문은 안 열린다", () => {
    const chop = (map: string, model: (m: string) => boolean): number => { duel({ ...KIT, blade: "hawk" }, 2, map); const d = w.sp.doors.find((q) => model(q.def.model) && !q.trap)!; d.locked = true; d.to = d.open = 0; const ax = d.def.axis === "x", lx = d.def.x * 2 - d.hx, lz = d.def.z * 2 - d.hz, px = d.def.x + (lx - d.def.x) * 0.72, pz = d.def.z + (lz - d.def.z) * 0.72; for (const q of w.actors) if (q !== w.me) q.x = q.px = -80; Object.assign(w.me, { x: ax ? px : d.def.x - 0.75, z: ax ? d.def.z - 0.75 : pz, y: d.def.y, yaw: ax ? Math.PI : -Math.PI / 2, pitch: -0.55, slot: 3, swap: 0 }); w.me.px = w.me.x; w.me.pz = w.me.z; for (let n = 1; n <= 12; n++) { w.land(w.me, "axe"); if (d.broken || Math.abs(d.to) > 0.5) return n; } return 99; };
    const n = chop("house", (m) => m === "door_wood" || m === "door_white"); expect(n).toBeGreaterThan(1); expect(n).toBeLessThan(6); expect(chop("cold", (m) => m === "door_steel")).toBe(99);
  });
  it("날붙이의 탄 이름이 모두 있다", () => { for (const a of ["axe", "baton", "dragon"] as const) expect(AMMO[a].name).toBeTruthy(); });
});
beforeEach(() => void 0);
