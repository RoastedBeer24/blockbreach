// 더 넣은 장비: 연막, 다발 섬광탄, 드론
import { describe, expect, it } from "vitest";
import { filled, KIT, POUCH, weightOf, type ToolId } from "../src/sim/arms";
import { launch, swat } from "../src/sim/drone";
import { dist3, fwd, v3 } from "../src/sim/math";
import { botNear, takeBot } from "../src/sim/tools";
import { IDLE, World } from "../src/sim/world";

const make = (o: object = {}, map = "house", s = 1) => new World(map, { ...KIT, mates: 0, ...o }, s);
const run = (w: World, sec: number, f?: () => void) => { for (let i = 0; i < sec * 60; i++) { w.step({ ...IDLE, yaw: w.me.yaw, pitch: w.me.pitch }); f?.(); w.ev.length = 0; } };
const alone = (w: World) => { for (const a of w.actors) if (a !== w.me) { a.x = a.px = -400; a.hp = 0; a.pose = "dead"; } };
const foe = (w: World) => { const a = w.actors.find((q) => q.side === "sus")!; for (const q of w.actors) if (q !== w.me && q !== a) { q.x = q.px = -400; q.hp = 0; q.pose = "dead"; } a.brain!.rover = false; a.brain!.taker = false; a.brain!.nerve = 0.9; return a; };
const drop = (w: World, kind: "smoke" | "multi", x: number, z: number) => w.bangs.push({ x, y: 0.2, z, vx: 0, vy: 0, vz: 0, fuse: 0.02, by: 0, spin: 0, kind });
describe("연막탄", () => {
  it("짙어지면 서로 보지 못하고, 맵지 않고, 걷히면 다시 보인다", () => {
    const w = make(), a = foe(w); w.god = true; w.actors.forEach((q) => (q.mask = false)); Object.assign(w.me, { x: 8.6, y: 0, z: 11.5, px: 8.6, pz: 11.5, yaw: 0 }); Object.assign(a, { x: 8.6, y: 0, z: 6, px: 8.6, pz: 6, yaw: Math.PI, guns: [null, null, null] }); const see = () => w.sp.clear(w.eye(w.me), w.eye(a)) && !w.gas.veil(w, w.eye(w.me), w.eye(a)); expect(w.sp.clear(w.eye(w.me), w.eye(a))).toBe(true); expect(see()).toBe(true);
    drop(w, "smoke", 8.6, 8.8); run(w, 14, () => Object.assign(a, { x: 8.6, z: 6 })); expect(see()).toBe(false); expect(w.sees(w.me, a, 3.2)).toBe(false); expect(w.me.gas).toBe(0); expect(w.gas.puffs.every((p) => p.s)).toBe(true); run(w, 75, () => Object.assign(a, { x: 8.6, z: 6 })); expect(w.gas.any).toBe(false); expect(see()).toBe(true);
  });
  it("코앞은 연막 속에서도 보인다", () => { const w = make(); alone(w); drop(w, "smoke", 8.6, 8.8); run(w, 14); expect(w.gas.veil(w, v3(8.6, 1.5, 8.8), v3(8.6, 1.5, 9.9))).toBe(false); });
});
describe("다발 섬광탄", () => {
  it("아홉 번 터지고 4초 넘게 붙들어 두지만, 한 발 한 발은 섬광탄보다 약하다", () => {
    const go = (kind: "multi" | "bang") => { const w = make(), a = foe(w); w.god = true; Object.assign(a, { x: 8.6, y: 0, z: 9.5, yaw: 0, guns: [null, null, null] }); w.me.x = w.me.px = 30; let n = 0, first = 0, held = 0; w.bangs.push({ x: 8.6, y: 0.1, z: 7, vx: 0, vy: 0, vz: 0, fuse: 0.02, by: 0, spin: 0, kind }); run(w, 9, () => { for (const e of w.ev) if (e.t === "bang") { n++; first ||= a.stun; } if (a.stun > 0) held += 1 / 60; }); return { n, first, held, left: w.bangs.length }; };
    const m = go("multi"), b = go("bang"); expect(m.n).toBe(9); expect(b.n).toBe(1); expect(m.left).toBe(0); expect(m.first).toBeLessThan(b.first * 0.5); expect(m.held).toBeGreaterThan(4.2);
  });
  it("주머니에서 두 칸을 쓴다", () => { expect(filled({ ...KIT, bangs: 1, multi: 1 })).toBe(3); expect(filled({ ...KIT, bangs: 0, multi: 2 })).toBe(POUCH); expect(weightOf({ ...KIT, smoke: 1 })).toBeGreaterThan(weightOf(KIT)); expect(make({ bangs: 1, multi: 1, smoke: 1 }).thrown).toBe(3); });
});
describe("실내 드론", () => {
  const up = (map = "house") => { const w = make({ tool: "drone" as ToolId }, map); alone(w); Object.assign(w.me, { x: 8.6, y: 0, z: 10.5, px: 8.6, pz: 10.5, yaw: 0, pitch: 0 }); expect(launch(w, w.me)).toBe(true); return w; };
  it("떠오르고, 조종하는 대로 날고, 벽과 바닥과 천장을 지나지 못하고, 다시 거둔다", () => {
    const w = up(), b = w.bot!; expect(w.me.gearN).toBe(0); const z = b.z; Object.assign(w.stick, { go: 1, on: true }); run(w, 0.8); expect(b.z).toBeLessThan(z - 0.8);
    let r = 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 400; i++) { Object.assign(w.stick, { go: Math.round(R() * 2 - 1), side: Math.round(R() * 2 - 1), up: Math.round(R() * 2 - 1) }); b.yaw += R() - 0.5; run(w, 0.25); expect(w.sp.fits(b.x, b.y - 0.1, b.z, 0.17, 0.14)).toBe(true); expect(b.y).toBeGreaterThan(0); expect(b.y).toBeLessThan(12); }
    Object.assign(w.stick, { go: 0, side: 0, up: 0 }); run(w, 1); Object.assign(w.me, { x: b.x, z: b.z + 0.8, y: Math.round(b.y / 3 - 0.3) * 3, yaw: 0 }); if (Math.abs(b.y - w.me.y - 1.1) < 1.3 && w.sp.clear(w.eye(w.me), b)) { expect(botNear(w)).toBe(true); } takeBot(w); expect(w.bot).toBeNull(); expect(w.me.gearN).toBe(1);
  });
  it("맞으면 떨어져 못 쓰고, 빗나가면 그대로 난다", () => { const w = up(), b = w.bot!; swat(w, v3(b.x - 3, b.y + 1, b.z), v3(b.x + 3, b.y + 1, b.z)); expect(b.out).toBeFalsy(); swat(w, v3(b.x - 3, b.y, b.z), v3(b.x + 3, b.y, b.z)); expect(b.out).toBe(true); run(w, 2); expect(b.fly).toBe(false); expect(b.y).toBeLessThan(0.3); expect(botNear(w)).toBe(false); });
  it("적은 드론을 보고 쏘아 떨어뜨리고, 경찰이 보이면 경찰을 상대한다", () => {
    let shot = 0; for (let s = 1; s <= 8; s++) { const w = make({ tool: "drone" as ToolId }, "house", s), a = foe(w); w.god = true; Object.assign(w.me, { x: 8.6, y: 0, z: 10.5, px: 8.6, pz: 10.5, yaw: 0 }); launch(w, w.me); w.me.x = w.me.px = 40; const b = w.bot!; Object.assign(b, { x: 8.6, y: 1.5, z: 9.5 }); Object.assign(a, { x: 8.6, y: 0, z: 6, px: 8.6, pz: 6, yaw: Math.PI, seat: null }); a.guns = [{ id: "mp5a5", ammo: "9fmj", load: 30, chamber: true, mags: [30] }, null, null]; a.slot = 0; let said = false; run(w, 12, () => { for (const e of w.ev) if (e.t === "say" && e.id === a.id) said = true; }); if (b.out) shot++; expect(said, `씨앗 ${s}`).toBe(true); } expect(shot).toBeGreaterThanOrEqual(5);
  }, 20000);
  it("유리에 대고 밀면 깨고 나간다", () => { const w = up(), i = w.sp.glass.findIndex((g) => g.b.x1 - g.b.x0 > 0.9 && g.b.y0 < 1.5 && !g.broken), g = w.sp.glass[i].b, b = w.bot!, n = { x: (g.x0 + g.x1) / 2, y: Math.max(g.y0 + 0.3, 1.2), z: (g.z0 + g.z1) / 2 }, s = w.sp.fits(n.x, n.y - 0.1, n.z + 0.5, 0.19, 0.16) ? 1 : -1; Object.assign(b, { ...n, z: n.z + s * 0.5, yaw: s > 0 ? 0 : Math.PI }); Object.assign(w.stick, { go: 1, on: true }); run(w, 3); expect(w.sp.glass[i].broken).toBe(true); });
  it("확성기로 외치면 드론 앞의 민간인이 엎드린다", () => { const w = make({ tool: "drone" as ToolId }), c = w.actors.find((a) => a.side === "civ")!; for (const q of w.actors) if (q !== w.me && q !== c) { q.x = -400; q.hp = 0; q.pose = "dead"; } Object.assign(w.me, { x: 8.6, y: 0, z: 10.5, yaw: 0 }); launch(w, w.me); Object.assign(w.me, { x: 40, z: 40 }); Object.assign(w.bot!, { x: 8.6, y: 1.5, z: 9.5, yaw: 0 }); Object.assign(c, { x: 8.6, y: 0, z: 6.5, pose: "stand" }); w.shout(w.me); expect(c.pose).toBe("stand"); w.stick.on = true; w.t += 2; w.shout(w.me); expect(c.pose).toBe("cower"); });
  void dist3; void fwd;
});
describe("방어구", () => {
  const hit = (vest: "light" | "plate", ammo: "762" | "556fmj" | "9jhp", zone: "chest" | "belly") => { const w = make({ vest }); alone(w); const a = w.add({ side: "sus", model: "sus_hood", name: "용의자", x: 0, y: 0, z: 0, yaw: 0 }); const m = w.me, h = m.hp; w.wound(m, a, ammo, zone, true, 1, w.chest(m), v3(0, 0, 1)); return h - m.hp; };
  it("가벼운 판은 AK의 탄을 막지만 강철심은 뚫리고, 배에는 아무것도 없다", () => { expect(hit("light", "762", "chest")).toBeLessThan(14); expect(hit("light", "9jhp", "chest")).toBeLessThan(10); expect(hit("light", "556fmj", "chest")).toBeGreaterThan(30); expect(hit("plate", "556fmj", "chest")).toBeLessThan(10); expect(hit("light", "9jhp", "belly")).toBeGreaterThan(hit("plate", "9jhp", "belly") * 2); });
  it("탄창 주머니를 달면 둘을 더 지니고 그만큼 무겁다", () => { const n = (o: object) => make(o).me.guns[0]!.mags.length; expect(n({ spare: true })).toBe(n({}) + 2); const s = (o: object) => make({ main: "r870", ammo: "buck", ...o }).me.guns[0]!.mags.reduce((p, q) => p + q, 0); expect(s({ spare: true })).toBe(s({}) + 12); expect(weightOf({ ...KIT, spare: true })).toBeGreaterThan(weightOf(KIT)); });
  it("소총 방패는 소총탄을 막고 철갑탄은 뚫린다", () => {
    const go = (tool: ToolId, ammo: "762" | "3006ap", gun: "wasr10" | "garand") => { const w = make({ tool }, "house", 3), m = w.me, b = foe(w); Object.assign(b, { x: 10.6, y: 0, z: 4.5, yaw: Math.PI, seat: null }); Object.assign(m, { x: 10.6, y: 0, z: 8, px: 10.6, pz: 8, yaw: 0, slot: 1, raised: true }); b.guns = [null, null, null]; b.pose = "hands"; run(w, 1); Object.assign(b, { x: 10.6, z: 4.5 }); b.guns = [{ id: gun, ammo, load: 20, chamber: true, mags: [] }, null, null]; b.pose = "hands"; let hurt = 0; for (let i = 0; i < 6; i++) { m.hp = 100; const e = w.eye(b), t = w.chest(m), d = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z); w.shoot(b, v3((t.x - e.x) / d, (t.y - e.y) / d, (t.z - e.z) / d)); hurt += 100 - m.hp; } return hurt; };
    expect(go("shield", "762", "wasr10")).toBeGreaterThan(0); expect(go("bunker", "762", "wasr10")).toBe(0); expect(go("bunker", "3006ap", "garand")).toBeGreaterThan(0);
  });
});
describe("적의 장비", () => {
  it("은행 강도 몇은 방독면을 써서 최루 가스가 듣지 않는다", () => { let n = 0; for (let s = 1; s <= 6; s++) { const w = make({}, "bank", s), l = w.actors.filter((a) => a.side === "sus" && a.masked); n += l.length; expect(l.length).toBeGreaterThanOrEqual(2); const a = l[0], b = w.actors.find((q) => q.side === "sus" && !q.masked && !q.guise)!; w.gas.emit(w, v3(a.x, a.y + 1, a.z), 1); for (let i = 0; i < 12; i++) { w.gas.emit(w, v3(a.x, a.y + 1, a.z), 1); w.gas.emit(w, v3(b.x, b.y + 1, b.z), 1); } let g = 0; run(w, 4, () => { g = Math.max(g, b.gas); expect(a.gas).toBe(0); }); expect(g).toBeGreaterThan(0.1); } expect(n).toBeLessThan(30); }, 30000);
  it("Uzi와 쌍열 산탄총을 든 적이 나온다", () => { const c: Record<string, number> = {}; for (let s = 1; s <= 30; s++) for (const a of make({}, "motel", s).actors) if (a.side === "sus" && a.guns[0]) c[a.guns[0].id] = (c[a.guns[0].id] ?? 0) + 1; expect(c.sawn).toBeGreaterThan(2); expect(c.uzi ?? 0).toBeGreaterThan(0); });
});
