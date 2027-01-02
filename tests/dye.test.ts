// 염색공장: 사람의 수, 시작 자리, 증기와 불과 환풍기, 건물 사이의 지원, 본부의 안내, 함께하기
import { describe, expect, it } from "vitest";
import { WINGS } from "../src/maps/dye";
import { apply, state } from "../src/net/codec";
import { KIT } from "../src/sim/arms";
import { wingOf } from "../src/sim/dye";
import { alight, burning, fumy, setFan } from "../src/sim/fumes";
import { dist3, v3 } from "../src/sim/math";
import { IDLE, World, type From } from "../src/sim/world";

const make = (s: number, o: { level?: "easy" | "normal" | "hard"; mates?: number; from?: From; mode?: "normal" | "crush"; kit?: object } = {}) => new World("dye", { ...KIT, mates: o.mates ?? 0, ...o.kit }, s, o.from ?? "front", o.level ?? "normal", [], "나", o.mode ?? "normal");
const room = (w: World, a: { x: number; y: number; z: number }) => w.map.def.rooms[w.roomOf(a)]?.id, run = (w: World, sec: number, each?: () => void) => { for (let i = 0; i < sec * 60; i++) { w.step({ ...IDLE, yaw: w.me.yaw, pitch: w.me.pitch }); each?.(); w.ev.length = 0; } };
const calm = (w: World, side: "sus" | "civ") => w.actors.forEach((a) => { if (a.side === side) { a.hp = 0; a.pose = "dead"; a.safe = true; } });
const inLab = (w: World) => Object.assign(w.me, { x: 25, y: -3, z: 12.6, px: 25, py: -3, pz: 12.6, yaw: Math.PI, pitch: 0 });
describe("염색공장", () => {
  it("모든 방이 네 곳 가운데 하나에 든다", () => { const w = make(1); expect(w.plant!.wing.every((i) => i >= 0)).toBe(true); expect(WINGS.flatMap((q) => q.rooms).length).toBe(w.map.def.rooms.length); });
  it("일당과 일꾼의 수가 맞고, 아무도 겹치거나 벽에 끼지 않는다", () => {
    for (const level of ["easy", "normal", "hard"] as const) for (let s = 1; s <= 8; s++) {
      const w = make(s, { level }), at = `${level} ${s}`, foe = w.actors.filter((a) => a.side === "sus"), act = foe.filter((a) => a.guise), civ = w.actors.filter((a) => a.side === "civ"), n = foe.length - act.length;
      expect(act.length, at).toBeLessThanOrEqual(1); expect(n, at).toBeGreaterThanOrEqual(11); expect(n, at).toBeLessThanOrEqual(13); expect(civ.length, at).toBeGreaterThanOrEqual(7); expect(civ.length, at).toBeLessThanOrEqual(9);
      for (let i = 0; i < 4; i++) expect(foe.filter((a) => wingOf(w, a) === i).length, `${at} ${WINGS[i].name}`).toBeGreaterThanOrEqual(1); expect(w.deal!.proofs.map((p) => p.k).sort(), at).toEqual(["ledger", "powder", "powder"]);
      for (const a of w.actors) { expect(w.sp.fits(a.x, a.y, a.z, 0.2, 1.2), `${at} ${a.name} ${room(w, a)}`).toBe(true); for (const b of w.actors) if (b.id > a.id && (a.side !== "cop" || b.side !== "cop")) expect(dist3(a, b), `${at} ${a.name}/${b.name}`).toBeGreaterThan(0.6); }
    }
  });
  it("진압에서는 스물 남짓이 나오고 기술자 한 명만 남는다", () => { for (let s = 1; s <= 4; s++) { const w = make(s, { mode: "crush" }), foe = w.actors.filter((a) => a.side === "sus"), civ = w.actors.filter((a) => a.side === "civ"); expect(foe.length).toBeGreaterThanOrEqual(22); expect(foe.length).toBeLessThanOrEqual(24); expect(civ.map((a) => a.name)).toEqual(["기술자"]); expect(w.deal!.proofs.length).toBe(3); } });
  it("세 시작 자리 어디서든 바로 총에 맞지 않는다", () => { for (const from of ["front", "dock", "drain"] as const) for (let s = 1; s <= 5; s++) { const w = make(s, { from, mates: 4 }); run(w, 10); expect(w.me.hp, `${from} ${s}`).toBe(100); } }, 60000);
  it("팀원 넷이 네 곳 모두 따라온다", () => { for (const from of ["front", "dock", "drain"] as const) for (const [x, y, z] of [[24, 0, 20.6], [27, -3, 9.8], [14, 0, 36], [49, 3, 31.5]]) { const w = make(1, { from, mates: 4 }); calm(w, "sus"); calm(w, "civ"); for (const d of w.sp.doors) { d.locked = false; d.trap = undefined; } Object.assign(w.me, { x, y, z, px: x, py: y, pz: z }); w.trail.length = 0; run(w, 45, () => { w.phase = "play"; }); for (const a of w.actors.filter((q) => q.side === "cop" && q !== w.me)) expect(dist3(a, w.me), `${from} → ${room(w, w.me)} ${a.name} ${room(w, a)}`).toBeLessThan(7); } }, 120000);
});
describe("인화성 증기", () => {
  it("그 안에서 총을 쏘거나 섬광탄이 터지면 불이 붙고, 테이저와 줄과 가루탄은 괜찮다", () => {
    const fire = (slot: number, kit: object) => { const w = make(3, { kit }); w.god = true; calm(w, "sus"); calm(w, "civ"); inLab(w); w.me.slot = slot; expect(fumy(w, w.me)).toBe(true); w.shoot(w.me, v3(0, -0.2, 1)); return w.fumes!.lit >= 0; };
    expect(fire(0, {})).toBe(true); expect(fire(1, {})).toBe(true); expect(fire(2, { stun: "taser7" })).toBe(false); expect(fire(2, { stun: "bola" })).toBe(false); expect(fire(0, { main: "vks", ammo: "pava" })).toBe(false); expect(fire(0, { main: "r870bb", ammo: "bag" })).toBe(true);
    const w = make(3); w.god = true; calm(w, "sus"); calm(w, "civ"); inLab(w); w.toss(w.me, v3(0, 0.1, 1), 4, "bang"); run(w, 3); expect(w.fumes!.lit).toBeGreaterThan(0);
  });
  it("밖에서 그 안으로 쏘아도 불이 붙고, 다른 방에서는 붙지 않는다", () => { const w = make(3); w.god = true; calm(w, "sus"); calm(w, "civ"); const d = w.sp.doors.find((q) => q.def.name === "제조실 문")!; d.to = d.open = 1; Object.assign(w.me, { x: 25, y: -3, z: 9.6, px: 25, py: -3, pz: 9.6 }); w.shoot(w.me, v3(-1, 0, 0)); expect(w.fumes!.lit).toBe(-1); w.shoot(w.me, v3(0, -0.12, 1)); expect(w.fumes!.lit).toBeGreaterThanOrEqual(0); });
  it("불은 번지고, 안의 사람은 뛰쳐나오고, 다 타면 꺼져 다시 붙지 않는다", () => {
    const w = make(5); w.god = true; w.me.hp = 100; const L = w.actors.filter((a) => a.side !== "cop" && /lab|dry/.test(room(w, a) ?? "")); expect(L.length).toBeGreaterThan(2); inLab(w); w.shoot(w.me, v3(0, -0.6, 1)); Object.assign(w.me, { x: 46, y: 0, z: 47, px: 46, py: 0, pz: 47 });
    let most = 0; run(w, 4, () => (most = Math.max(most, burning(w.fumes!, w.t).length))); expect(most).toBeGreaterThan(20); run(w, 6); for (const a of L) if (a.hp > 0) expect(room(w, a), `${a.name} ${a.model}`).not.toBe("lab"); expect(L.filter((a) => a.hp > 0).length).toBeGreaterThan(L.length / 2);
    run(w, 30); expect(alight(w)).toBe(false); expect(burning(w.fumes!, w.t).length).toBe(0); inLab(w); expect(fumy(w, w.me)).toBe(false);
  }, 60000);
  it("불길 속에 서 있으면 다치고, 밖은 안전하다", () => { const w = make(5); calm(w, "sus"); calm(w, "civ"); w.phase = "play"; inLab(w); w.shoot(w.me, v3(0, -0.6, 1)); const was = w.me.hp; run(w, 2, () => { w.phase = "play"; }); expect(w.me.hp).toBeLessThan(was - 12); const h = (Object.assign(w.me, { x: 27, y: -3, z: 9.8 }), w.me.hp); run(w, 2, () => { w.phase = "play"; }); expect(w.me.hp).toBe(h); });
  it("환풍기를 켜면 일 분 안에 쏠 수 있고, 차단기를 내리면 멈춘다", () => { const w = make(3); w.god = true; calm(w, "sus"); calm(w, "civ"); setFan(w, true); w.power = false; run(w, 20, () => { w.phase = "play"; }); expect(w.fumes!.level).toBe(1); w.power = true; run(w, 50, () => { w.phase = "play"; }); inLab(w); expect(fumy(w, w.me)).toBe(false); w.shoot(w.me, v3(0, -0.2, 1)); expect(w.fumes!.lit).toBe(-1); });
  it("증기 속에서는 적도 팀원도 쏘지 않고 몸으로 싸운다", () => { let blows = 0; for (let s = 1; s <= 8; s++) { const w = make(s, { mates: 4 }); w.god = true; inLab(w); w.actors.filter((a) => a.side === "cop" && a !== w.me).forEach((a, i) => Object.assign(a, { x: 24.4 + i * 0.8, y: -3, z: 12.4, px: 24.4 + i * 0.8, py: -3, pz: 12.4 })); let shots = 0; run(w, 25, () => { for (const e of w.ev) { if (e.t === "shot" && fumy(w, e.from)) shots++; if (e.t === "blow") blows++; } }); expect(shots, `씨앗 ${s}`).toBe(0); } expect(blows).toBeGreaterThan(3); }, 60000);
});
describe("네 곳의 일당", () => {
  it("한 곳이 시끄러우면 다른 곳에서 정해진 횟수만 건너온다", () => { let came = 0, calls = 0; for (let s = 1; s <= 8; s++) { const w = make(s, { level: "normal" }); w.god = true; w.me.x = w.me.px = 60; w.me.z = w.me.pz = 50; const from = new Map(w.actors.filter((a) => a.brain).map((a) => [a.id, wingOf(w, a)])); run(w, 90, () => { if (Math.floor(w.t * 60) % 240 === 0) w.noise(v3(13, 1, 32), 34, null); for (const e of w.ev) if (e.t === "radio" && e.k === "dyeCross") calls++; }); expect(w.plant!.sent).toBeLessThanOrEqual(2); came += w.actors.filter((a) => a.brain && wingOf(w, a) === 2 && from.get(a.id) !== 2).length; } expect(calls).toBeGreaterThan(3); expect(came).toBeGreaterThan(3); }, 60000);
  it("둘 이하로 남으면 본부가 어느 건물인지 알려 준다", () => { const w = make(2); w.god = true; const l = w.actors.filter((a) => a.brain); l.slice(1).forEach((a) => { a.hp = 0; a.pose = "dead"; a.safe = true; }); const i = wingOf(w, l[0]), said: string[] = []; w.t = 95; run(w, 30, () => { for (const e of w.ev) if (e.t === "radio") said.push(e.k); }); expect(said).toContain(["leftMain", "leftUnder", "leftStore", "leftDorm"][i]); });
  it("손님의 세계에도 증기와 불이 보인다", () => { const a = make(3), b = make(3); a.god = true; inLab(a); a.shoot(a.me, v3(0, -0.6, 1)); const s = state(a, true, null); apply(b, s, s); b.link = () => undefined; for (let i = 0; i < 120; i++) b.drift({ ...IDLE }); expect(b.fumes!.lit).toBeCloseTo(a.fumes!.lit, 1); expect(burning(b.fumes!, b.t).length).toBeGreaterThan(5); });
});
