// 여섯째 묶음: 벨트 총, 연발 산탄총, 연발 권총, 수류탄, 일당의 총을 플레이어도 쓰기, 적 산탄총의 셈
import { describe, expect, it } from "vitest";
import { AMMO, filled, GUNS, KIT, POUCH, type GunId } from "../src/sim/arms";
import { v3 } from "../src/sim/math";
import { KINDS, MAINS, SIDES, tuned } from "../src/sim/parts";
import { MOVE, RIG } from "../src/render/rig";
import { MODELS } from "../src/art/model";
import { mend } from "../src/ui/settings";
import { IDLE, World, type Actor } from "../src/sim/world";

const make = (o: object = {}, id = "house", s = 3, mode: "normal" | "crush" = "normal") => new World(id, { ...KIT, mates: 0, ...o }, s, "front", "normal", [], "나", mode);
const alone = (w: World, keep: Actor[]) => { for (const a of w.actors) if (a !== w.me && !keep.includes(a)) Object.assign(a, { x: 900, px: 900, hp: 0, pose: "dead", safe: true }); };
const foe = (w: World) => w.actors.find((a) => a.brain)!, run = (w: World, s: number, f?: () => void) => { for (let i = 0; i < s * 60; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); f?.(); w.ev.length = 0; } };
/** 부엌에 둘을 마주 세운다. */
const face = (w: World, d = 3) => { const a = foe(w), m = w.me; alone(w, [a]); Object.assign(m, { x: 13, y: 0, z: 3, px: 13, py: 0, pz: 3, yaw: -Math.PI / 2 }); Object.assign(a, { x: 13 + d, y: 0, z: 3, px: 13 + d, pz: 3, yaw: Math.PI / 2, pose: "stand", seat: null, vest: "none", hp: 100 }); return a; };

describe("일당의 총도 고를 수 있다", () => {
  it("장비 창에 모두 있고, 저장을 거쳐도 남는다", () => { for (const g of ["wasr10", "m500", "sawn", "pkm"] as GunId[]) { expect(MAINS).toContain(g); expect(KINDS.some(([, l]) => l.includes(g))).toBe(true); expect(mend({ ...KIT, main: g }).main).toBe(g); } for (const g of ["uzi", "m10", "glock18"] as GunId[]) { expect(SIDES).toContain(g); expect(mend({ ...KIT, side: g }).side).toBe(g); } expect(KINDS.flatMap(([, l]) => l).sort()).toEqual([...MAINS].sort()); });
  it("Uzi와 글록 18C는 방패와 함께 연발로 쏜다", () => { for (const g of ["uzi", "glock18"] as GunId[]) { const w = make({ side: g, sideAmmo: GUNS[g].ammo[0], tool: "shield" }), a = w.me; face(w); w.god = true; a.slot = 1; a.raised = true; w.semi = false; run(w, 1); let n = 0; for (let i = 0; i < 30; i++) { w.step({ ...IDLE, yaw: a.yaw, fire: true }); n += w.ev.filter((e) => e.t === "shot").length; w.ev.length = 0; } expect(n, g).toBeGreaterThan(5); } });
  it("움직이는 부품의 뼈가 모델에 있다", () => { for (const [g, m] of Object.entries(MOVE)) { const B = MODELS[g].bones.map((b) => b.name); expect(B, g).toContain("bolt"); if (m.charge) expect(B, g).toContain("charge"); for (const n of m.lid ? ["lid", ...m.lid.with] : []) expect(B, g).toContain(n); const R = RIG[g]; for (const q of [R.wet!, R.dry!]) for (const [, n] of [...q.left, ...(q.right ?? [])]) expect(["left", "grip", "back", "tapGo"].includes(n) || !!R.spots[n], `${g} ${n}`).toBe(true); if (m.charge || g === "wasr10") expect(R.dry!.rack, g).toBeTruthy(); } });
});
describe("벨트 총", () => {
  it("백 발을 이어 쏘고, 장전이 길고, 200발 상자를 달 수 있다", () => { const w = make({ main: "minimi", ammo: "556fmj" }), a = w.me; face(w); alone(w, []); w.god = true; w.semi = false; run(w, 1); let n = 0; for (let i = 0; i < 60 * 9; i++) { w.step({ ...IDLE, yaw: a.yaw, fire: true }); n += w.ev.filter((e) => e.t === "shot").length; w.ev.length = 0; } expect(n).toBe(100); expect(w.startReload(a) || a.reload > 0).toBe(true); expect(a.reload).toBeGreaterThan(6); expect(tuned("minimi", { mag: "b200" }).mag).toBe(200); });
  it("쏟아지는 총알 곁의 적은 머리를 내밀지 못한다", () => { const w = make({ main: "minimi", ammo: "556fmj" }), a = face(w, 4), m = w.me; for (let i = 0; i < 20; i++) w.shoot(m, v3(1, -0.36, 0.06)); expect((a.brain!.pin ?? 0) - w.t).toBeGreaterThan(0.6); });
  it("진압 모드에서 PKM을 든 적은 하나이고, 주택과 일반 모드에는 없다", () => { const n = (id: string, mode: "normal" | "crush", s: number) => make({}, id, s, mode).actors.filter((a) => a.side === "sus" && a.guns[0]?.id === "pkm").length; for (const id of ["motel", "cold", "bank", "dye"]) for (let s = 1; s <= 3; s++) { expect(n(id, "crush", s), id).toBe(1); expect(n(id, "normal", s), id).toBe(0); } expect(n("house", "crush", 1)).toBe(0); });
});
describe("적의 산탄총", () => {
  const hit = (d: number, side: "sus" | "cop", aim: "chest" | "eye") => { let dead = 0, sum = 0; for (let s = 1; s <= 40; s++) { const w = make({}, "house", s), a = face(w, d), m = w.me, [by, to] = side === "sus" ? [a, m] : [m, a]; by.guns = [{ id: "m500", ammo: "buck", load: 5, chamber: true, mags: [5] }, null, null]; by.slot = 0; to.vest = side === "sus" ? "plate" : "none"; to.hp = 100; const e = w.eye(by), c = aim === "eye" ? w.eye(to) : w.chest(to), l = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); w.shoot(by, v3((c.x - e.x) / l, (c.y - e.y) / l, (c.z - e.z) / l)); sum += 100 - Math.max(0, to.hp); if (to.hp <= 0) dead++; } return { dead, hurt: sum / 40 }; };
  it("가슴에 한 발 맞았다고 죽지 않지만, 가까우면 크게 다친다", () => { const q = hit(3, "sus", "chest"); expect(q.dead).toBeLessThan(5); expect(q.hurt).toBeGreaterThan(12); });
  it("내 산탄총은 그대로 한 발에 끝낸다", () => { expect(hit(3, "cop", "chest").dead).toBeGreaterThan(36); });
  it("쏘기 전에 철컥 소리가 먼저 난다", () => { const w = make(), a = face(w, 5); a.guns = [{ id: "m500", ammo: "buck", load: 5, chamber: true, mags: [5] }, null, null]; a.brain!.mode = "alert"; a.brain!.nerve = 0.8; w.god = true; let cock = -1, shot = -1; run(w, 4, () => { for (const e of w.ev) { if (e.t === "cock" && cock < 0) cock = w.t; if (e.t === "shot" && e.id === a.id && shot < 0) shot = w.t; } }); expect(cock).toBeGreaterThan(0); expect(shot - cock).toBeGreaterThan(0.25); });
});
describe("세열 수류탄", () => {
  const drop = (w: World, x: number, z: number) => w.bangs.push({ x, y: 0.1, z, vx: 0, vy: 0, vz: 0, fuse: 0.02, by: 0, spin: 0, kind: "frag" });
  it("던지고 4초쯤 뒤에 터진다", () => { const w = make({ bangs: 0, frag: 2 }); face(w, 6); expect(w.left.frag).toBe(2); w.god = true; const t0 = w.t; w.toss(w.me, v3(0.2, 0.3, 0), 4, "frag"); let at = -1; run(w, 6, () => { if (w.ev.some((e) => e.t === "frag")) at = w.t - t0; }); expect(at).toBeGreaterThan(3.6); expect(at).toBeLessThan(4.4); });
  it("가까우면 죽고, 벽 너머는 다치지 않는다", () => { const w = make(), a = face(w, 2), c = w.actors.find((q) => q.side === "civ")!; Object.assign(c, { x: 14, y: 0, z: 9, px: 14, pz: 9, hp: 100, safe: false, pose: "stand", gone: undefined }); w.god = true; drop(w, 14.5, 3); run(w, 0.2); expect(a.hp).toBeLessThanOrEqual(0); expect(c.hp).toBe(100); expect(w.stats.kills + w.stats.downs).toBe(1); });
  it("던진 나도 다치고, 민간인이 맞으면 기록에 남는다", () => { const w = make(), c = w.actors.find((q) => q.side === "civ")!; face(w, 2); Object.assign(c, { x: 16, y: 0, z: 3.6, px: 16, pz: 3.6, hp: 100, safe: false, pose: "cower" }); drop(w, 14.6, 3); run(w, 0.1); expect(w.me.hp).toBeLessThan(60); expect(c.hp).toBeLessThan(100); expect(w.stats.log.some((q) => q.side === "civ" && q.how === "수류탄")).toBe(true); });
  it("발밑에 온 것을 본 적은 달아난다", () => { let ran = 0; for (let s = 1; s <= 10; s++) { const w = make({}, "house", s), a = face(w, 4); w.god = true; a.brain!.mode = "alert"; w.bangs.push({ x: 16, y: 0.1, z: 3, vx: 0, vy: 0, vz: 0, fuse: 2.5, by: 0, spin: 0, kind: "frag" }); run(w, 0.1); if ((a.brain!.mode as string) === "flee") ran++; } expect(ran).toBeGreaterThan(2); });
  it("증기에 불을 붙이고, 주머니는 네 칸까지다", () => { const w = make({}, "dye", 2); w.god = true; const r = w.map.def.rooms.find((q) => q.id === "lab")!.rects[0]; w.bangs.push({ x: (r[0] + r[2]) / 2, y: -2.8, z: (r[1] + r[3]) / 2, vx: 0, vy: 0, vz: 0, fuse: 0.02, by: 0, spin: 0, kind: "frag" }); run(w, 0.1); expect(w.fumes!.lit).toBeGreaterThanOrEqual(0); const k = mend({ ...KIT, bangs: 2, frag: 4 }); expect(filled(k)).toBeLessThanOrEqual(POUCH); void AMMO; });
});
