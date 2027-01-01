import { describe, expect, it } from "vitest";
import { GUESTS } from "../src/maps/motel";
import { MISSIONS } from "../src/maps/missions";
import { MAPS } from "../src/maps";
import { KIT } from "../src/sim/arms";
import { proofNear, proofsLeft, readBook, takeProof } from "../src/sim/deal";
import { anchorNear, holeOf, hook } from "../src/sim/rope";
import { score } from "../src/sim/score";
import { command } from "../src/sim/squad";
import { IDLE, World, type Actor } from "../src/sim/world";

const make = (seed = 1, mates = 0, from: "front" | "roof" = "roof") => { const w = new World("motel", { ...KIT, mates }, seed, from); w.god = true; return w; };
const still = (w: World) => { for (const a of w.actors) if (a.side === "sus") { a.guns = [null, null, null]; a.pose = "cuffed"; a.safe = true; } };
const facing = (out: number) => (out > 0 ? 0 : Math.PI);
describe("모텔: 사람과 증거", () => {
  it("판마다 용의자 6~8, 민간인 4~6, 증거 셋이 제자리에 있다", () => {
    const rooms = new Set<string>();
    for (let s = 1; s <= 60; s++) {
      const w = make(s), D = w.deal!, sus = w.actors.filter((a) => a.side === "sus"), civ = w.actors.filter((a) => a.side === "civ"), gang = D.stays.filter((q) => q.who === "gang");
      expect(sus.length).toBeGreaterThanOrEqual(6); expect(sus.length).toBeLessThanOrEqual(8); expect(civ.length).toBeGreaterThanOrEqual(4); expect(civ.length).toBeLessThanOrEqual(6);
      expect(gang.length).toBeGreaterThanOrEqual(3); expect(D.stays.filter((q) => q.who === "guest").length).toBe(3); rooms.add(gang.map((q) => q.g.no).join());
      expect(D.proofs.map((p) => p.k).sort()).toEqual(["crate", "crate", "ledger"]); for (const p of D.proofs) { expect(gang.some((q) => q.g.room === p.room)).toBe(true); expect(p.y - w.map.def.rooms[p.room].y).toBeGreaterThan(0.4); expect(p.y - w.map.def.rooms[p.room].y).toBeLessThan(0.9); }
      for (const a of [...sus, ...civ]) { expect(w.sp.blocked(a.x, a.y, a.z, 0.17, 1.6), `씨앗 ${s} ${a.name} ${w.roomName(w.roomOf(a))}`).toBe(false); expect(a.model).toBeTruthy(); for (const b of [...sus, ...civ]) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), `씨앗 ${s} 겹침 ${w.roomName(w.roomOf(a))}`).toBeGreaterThan(0.3); }
    }
    expect(rooms.size).toBeGreaterThan(15);
  });
  it("숙박부를 보면 방이 드러나고 객실 문이 열린다", () => { const w = make(3); w.deal!.stays.forEach((s) => (w.sp.doors[s.g.door].locked = true)); expect(readBook(w)).toBe(true); expect(w.deal!.known).toBe(true); for (const g of GUESTS) expect(w.sp.doors[g.door].locked).toBe(false); expect(readBook(w)).toBe(false); });
  it("증거를 모두 챙겨야 끝나고, 점수는 100을 넘지 않는다", () => {
    const w = make(4), D = w.deal!; still(w); w.stats.arrests = w.actors.filter((a) => a.side === "sus").length; for (const a of w.actors) if (a.side === "civ") w.cuff(a, w.me); w.step(IDLE); expect(w.phase).toBe("play");
    for (const p of D.proofs) { const i = w.nav.near(p.x, w.map.def.rooms[p.room].y, p.z, 8), m = w.me; Object.assign(m, { x: w.nav.x[i], y: w.nav.y[i], z: w.nav.z[i] }); m.yaw = Math.atan2(-(p.x - m.x), -(p.z - m.z)); const k = proofNear(w); expect(D.proofs[k]).toBe(p); takeProof(w, k); }
    expect(proofsLeft(w)).toBe(0); w.step(IDLE); expect(w.phase).toBe("clear"); expect(score(w).points).toBe(100); expect(score(w).grade).toBe("S");
  });
  it("시끄러우면 장부를 없애려 하고, 막으면 떨어뜨린다", () => {
    let held = 0, lost = 0, back = 0; for (let s = 1; s <= 8; s++) for (const stop of [true, false]) { const w = make(s), L = w.deal!.proofs.find((p) => p.k === "ledger")!; Object.assign(w.me, { x: 26, y: 0, z: 22 }); for (let i = 0; i < 60 * 170 && L.state !== "lost"; i++) { if (i % 600 === 0 && i < 4300) w.noise({ x: w.actors.find((a) => a.side === "sus")!.x, y: 1, z: 6 }, 60, null); w.step(IDLE); w.ev.length = 0; if (i < 45 * 60) expect(w.actors.some((a) => a.brain?.job?.k === "burn" || a.brain?.job?.k === "run")).toBe(false); expect(w.deal!.gone).toBeLessThan(2); if (L.state === "held") { held++; if (stop) { const a = w.actors[L.by]; w.yieldTo(a); w.step(IDLE); expect(L.state).toBe("there"); expect(Math.hypot(L.x - a.x, L.z - a.z)).toBeLessThan(0.5); back++; break; } } } if (!stop && L.state === "lost") lost++; }
    expect(back).toBeGreaterThan(2); expect(lost).toBeGreaterThan(2); expect(held).toBeGreaterThan(0);
  }, 120000);
  it("잇따른 총성은 한 번의 소란이고, 경보기도 그렇다", () => { for (let s = 1; s <= 6; s++) { const w = make(s), D = w.deal!, a = w.actors.find((q) => q.side === "sus")!; Object.assign(w.me, { x: 26, y: 0, z: 22 }); for (let i = 0; i < 60 * 30; i++) { if (i % 20 === 0 && i < 900) w.noise({ x: a.x, y: a.y + 1, z: 6 }, 38, null); w.step(IDLE); w.ev.length = 0; } expect(D.loud).toBe(1); expect(D.proofs.find((p) => p.k === "ledger")!.state).toBe("there"); expect(w.actors.some((q) => q.brain?.job?.k === "burn" || q.brain?.job?.k === "run")).toBe(false); } }, 30000);
  it("창으로 뛰어들 때 눈이 창틀 안으로 지나가고, 닫힌 문을 쏜 자국은 문의 것으로 적힌다", () => {
    for (const pow of [0, 0.5, 1]) for (const lat of [-0.99, 0, 0.99]) for (const dy of [-0.6, 0.2, 1]) { const w = make(1), m = w.me, A = w.anchors[0], H = A.holes[0], b = w.sp.glass[H.pane].b; still(w); Object.assign(m, { x: A.x, y: 9, z: A.wall - 1 }); hook(w, m, A); Object.assign(m.rope!, { s: "in", t: 0, to: H, pow, lat, x0: A.x + lat, y0: H.y + dy, z0: A.wall + A.out * 0.6 }); let seen = 0;
      for (let i = 0; i < 120 && m.rope; i++) { w.step({ ...IDLE, yaw: 0 }); const e = w.eye(m); if (Math.abs(e.z - A.wall + 0.12) < 0.14) { seen++; expect(e.y, `${pow} ${lat} ${dy}`).toBeLessThan(b.y1 - 0.02); expect(e.y).toBeGreaterThan(b.y0 + 0.1); expect(Math.abs(e.x - H.cx)).toBeLessThan(0.5); } } expect(seen).toBeGreaterThan(0); expect(m.rope).toBeUndefined(); expect(m.y).toBeCloseTo(H.y, 1); expect(w.sp.glass[H.pane].broken).toBe(true); }
    const w = make(1), d = w.sp.doors.find((q) => q.def.model === "door_motel")!; Object.assign(w.me, { x: d.def.x, y: d.def.y, z: 6 }); w.ev.length = 0; w.step({ ...IDLE, yaw: d.def.z > 6 ? Math.PI : 0, pitch: -0.1, fire: true }); const shot = w.ev.find((e) => e.t === "shot"); expect(shot && shot.t === "shot" && shot.ends[0].door).toBe(true);
  }, 30000);
  it("가만히 두면 몇 분이 지나도 스스로 깨어나지 않는다", () => { for (const s of [1, 2, 3]) { const w = make(s, 0, "front"); Object.assign(w.me, { x: 26, y: 0, z: 23 }); for (let i = 0; i < 60 * 60; i++) { w.step(IDLE); w.ev.length = 0; } expect(w.actors.filter((a) => a.brain?.job).length).toBe(0); expect(w.deal!.gone).toBe(0); } }, 40000);
  it("정문과 옥상 어디서 시작해도 바로 총에 맞지 않는다", () => { for (const from of ["front", "roof"] as const) for (let s = 1; s <= 12; s++) { const w = new World("motel", KIT, s, from); for (let i = 0; i < 600; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); w.ev.length = 0; } expect(w.me.hp, `${from} ${s}`).toBe(100); } }, 60000);
  it("임무 목록의 맵과 층 이름이 맞는다", () => { for (const m of MISSIONS) { expect(MAPS[m.id]).toBeTruthy(); expect(m.floors.length).toBe((MAPS[m.id].floors ?? [0, 3]).length); } });
});
const walk = (w: World, s: number, f?: () => void) => { for (let i = 0; i < 60 * s; i++) { w.step({ ...IDLE, yaw: w.me.yaw }); f?.(); w.ev.length = 0; } };
describe("모텔: 문과 팀원", () => {
  it("잠긴 객실은 안에서만 손으로 열린다", () => { for (const g of GUESTS) { const w = make(1), d = w.sp.doors[g.door], m = w.me; d.locked = true; let [x, z] = g.at(3, -0.9); Object.assign(m, { x, y: g.y, z }); expect(w.openDoor(d, m, "open"), `${g.no} 밖`).toBe(false); [x, z] = g.at(3, 0.8); Object.assign(m, { x, z }); m.yaw = g.out > 0 ? 0 : Math.PI; expect(w.focus().label).toBe("잠금 풀고 문 열기"); expect(w.openDoor(d, m, "open"), `${g.no} 안`).toBe(true); } });
  it("창으로 들어간 팀원이 잠긴 방에서 스스로 나온다", () => { const w = make(2, 4); still(w); const g = GUESTS.find((q) => q.no === "301")!; w.sp.doors[g.door].locked = true; w.squad.pick = 1; command(w, { k: "rope", anchor: 0, hole: 0, how: "in" }); walk(w, 10); command(w, { k: "go" }); walk(w, 8); expect(w.sp.doors[g.door].locked).toBe(true); w.squad.pick = 0; command(w, { k: "follow" }); Object.assign(w.me, { x: 10, y: 6, z: 6 }); w.trail.length = 0; walk(w, 14); for (const a of w.actors) if (a.team === 1) expect(w.roomName(w.roomOf(a))).toBe("3층 복도"); });
  it("밖에서는 잠긴 문으로 길을 내지 않는다", () => { const w = make(1), g = GUESTS.find((q) => q.no === "303")!, d = w.sp.doors[g.door], [x, z] = g.at(3, 2.6), hall = { x: 10, y: 6, z: 6 }, cost = (i: number, side: number) => (w.sp.doors[i].locked && side !== w.sp.doors[i].inner ? -1 : 1); d.locked = true; expect(w.nav.path(hall, { x, y: 6, z }, cost)).toBeNull(); expect(w.nav.path({ x, y: 6, z }, hall, cost)).toBeTruthy(); });
  it("팀원 넷이 옥상과 정문에서 어느 층으로든 계단을 따라온다", () => { for (const from of ["front", "roof"] as const) for (const y of [0, 3, 6, 9]) for (const x of [4, 18]) { const w = make(1, 4, from); still(w); Object.assign(w.me, { x, y, z: y === 9 ? 9 : 6 }); w.trail.length = 0; walk(w, 45); for (const a of w.actors) if (a.side === "cop") { expect(Math.abs(a.y - y), `${from} → ${y},${x}: ${a.name} ${a.x.toFixed(1)},${a.y.toFixed(1)},${a.z.toFixed(1)}`).toBeLessThan(0.3); expect(Math.hypot(a.x - w.me.x, a.z - w.me.z)).toBeLessThan(6); } } }, 60000);
  it("밖의 팀원은 창 너머의 적을 먼저 쏘지 않고, 보이는 데만 쏜다", () => { let n = 0, blind = 0; for (let s = 1; s <= 12; s++) { const w = make(s, 4, "front"); let sus = false; walk(w, 40, () => { for (const e of w.ev) if (e.t === "shot") { const a = w.actors[e.id]; if (a.side === "sus") sus = true; else { const T = w.actors[w.squad.mem.get(a.id)!.target]; if (!sus && T && w.roomOf(T) >= 0) n++; /* 망보다 밖으로 나온 자와 마주친 것은 셈하지 않는다 */ if (T && !w.sp.clear(e.from, w.chest(T)) && !w.sp.clear(e.from, w.eye(T))) blind++; } } }); } expect(n).toBeLessThan(5); expect(blind).toBeLessThan(5); }, 60000);
  it("몇 판에 한 번은 투숙객이 일당의 방에 붙들려 있다", () => { let n = 0; for (let s = 1; s <= 80; s++) { const w = make(s), a = w.actors.find((q) => q.brain?.taker); if (!a) continue; n++; expect(w.actors.some((c) => c.side === "civ" && w.roomOf(c) === w.roomOf(a))).toBe(true); } expect(n).toBeGreaterThan(10); expect(n).toBeLessThan(45); });
  it("계단실은 층을 붙여 부른다", () => { const w = make(1), r = w.sp.room(1.6, 3, 4.2); expect(w.roomName(r, 0)).toBe("서쪽 계단 1층"); expect(w.roomName(r, 6)).toBe("서쪽 계단 3층"); expect(w.roomName(w.sp.room(8, 3, 6), 3)).toBe("2층 복도"); });
});
describe("레펠", () => {
  const w0 = make(); it("고리마다 3층과 2층의 창이 있다", () => { expect(w0.anchors.length).toBe(5); for (const a of w0.anchors) expect(a.holes.map((h) => h.y)).toEqual([6, 3]); });
  for (const A of w0.anchors) it(`고리 ${A.i + 1}: 두 창과 땅에 모두 닿고, 끼지 않는다`, () => {
    for (const lat of [-1, 1]) for (const goal of [0, 1, 2]) {
      const w = make(1), m = w.me, a = w.anchors[A.i]; still(w); Object.assign(m, { x: a.x, y: a.top, z: a.wall - a.out * 1.2 }); expect(anchorNear(w)).toBe(a.i); hook(w, m, a, lat); expect(m.slot).toBe(1); let top = 0;
      for (let i = 0; i < 60 * 14 && m.rope; i++) { const h = holeOf(m), y = m.y; w.step({ ...IDLE, yaw: facing(a.out), mz: 1, jump: goal < 2 && h === a.holes[goal] && m.y < h.y + 0.5 && i % 20 < 12 }); top = Math.max(top, Math.abs(m.y - y)); }
      expect(m.rope).toBeUndefined(); expect(top).toBeLessThan(0.12); if (goal < 2) { expect(w.roomOf(m)).toBe(GUESTS.find((g) => g.y === a.holes[goal].y && Math.abs(g.x - a.x) < 0.3 && g.out === a.out)!.room); expect(w.sp.glass[a.holes[goal].pane].broken).toBe(true); } else expect(m.y).toBeLessThan(0.1);
      for (let i = 0; i < 30; i++) w.step(IDLE); expect(w.sp.blocked(m.x, m.y, m.z, 0.2, 1.7)).toBe(false);
    }
  });
  it("꼭대기에서는 도로 올라온다", () => { const w = make(1), m = w.me, a = w.anchors[0]; still(w); Object.assign(m, { x: a.x, y: 9, z: 10.8 }); hook(w, m, a); for (let i = 0; i < 180; i++) w.step(IDLE); expect(m.rope?.s).toBe("hang"); w.step({ ...IDLE, jump: true }); for (let i = 0; i < 180; i++) w.step(IDLE); expect(m.rope).toBeUndefined(); expect(m.y).toBeCloseTo(9, 1); expect(m.z).toBeLessThan(11.75); });
  it("매달려서 권총을 쏘고, 창 안의 적에게 맞는다", () => { const w = make(1), m = w.me, a = w.anchors[0]; still(w); Object.assign(m, { x: a.x, y: 9, z: 10.8 }); hook(w, m, a); for (let i = 0; i < 180; i++) w.step(IDLE); const n = m.guns[1]!.load; for (let i = 0; i < 40; i++) w.step({ ...IDLE, fire: i % 10 < 4 }); expect(m.guns[1]!.load).toBeLessThan(n); w.god = false; for (let i = 0; i < 95; i++) w.step({ ...IDLE, mz: 1, mx: i < 50 ? -1 : 0 }); const b = w.actors.find((q) => q.side === "sus")! as Actor, g = GUESTS.find((q) => q.no === "301")!, [x, z] = g.at(3, 2.6); Object.assign(b, { x, y: 6, z, pose: "stand", safe: false, yaw: Math.PI }); b.guns[0] = { id: "glock17", ammo: "9fmj", load: 17, chamber: true, mags: [17] }; const e = w.eye(b); for (let i = 0; i < 12; i++) { const c = w.chest(m), L = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); w.shoot(b, { x: (c.x - e.x) / L, y: (c.y - e.y) / L, z: (c.z - e.z) / L }); } expect(m.hp).toBeLessThan(100); });
  it("두 조가 매달려 기다리다가 신호 한 번에 함께 들어간다", () => {
    for (let s = 1; s <= 4; s++) { const w = make(s, 4); still(w); w.squad.pick = 1; expect(command(w, { k: "rope", anchor: 0, hole: 0, how: s % 2 ? "bang" : "in" })).toBe(true); w.squad.pick = 2; expect(command(w, { k: "rope", anchor: 3, hole: 1, how: "in" })).toBe(true);
      let i = 0; for (; i < 60 * 40 && !w.drops.every((d) => d.stage === "ready"); i++) { w.step(IDLE); w.ev.length = 0; } expect(w.drops.length).toBe(2); for (let k = 0; k < 120; k++) w.step(IDLE); expect(w.actors.filter((a) => a.rope).length).toBe(4); expect(command(w, { k: "go" })).toBe(true); for (let k = 0; k < 60 * 14; k++) { w.step(IDLE); w.ev.length = 0; }
      expect(w.drops.length).toBe(0); const at = (n: string) => w.roomName(w.roomOf(w.actors.find((a) => a.name === n)!)); for (const n of ["모건", "카터"]) expect(at(n)).toMatch(/^301호/); for (const n of ["베크", "레이스"]) expect(at(n)).toMatch(/^204호/); for (const a of w.actors) if (a.side === "cop" && a !== w.me) expect(a.slot).toBe(0); }
  }, 40000);
  it("문의 조와 줄의 조도 신호 하나로 움직인다", () => { const w = make(2, 4); still(w); const g = GUESTS.find((q) => q.no === "301")!; w.sp.doors[g.door].locked = false; Object.assign(w.me, { x: 5, y: 6, z: 6 }); for (const a of w.actors) if (a.team === 2) Object.assign(a, { x: 6 + a.id * 0.5, y: 6, z: 6 }); w.squad.pick = 1; command(w, { k: "rope", anchor: 0, hole: 0, how: "in" }); w.squad.pick = 2; command(w, { k: "stack", door: g.door }); for (let i = 0; i < 60 * 25; i++) { w.step(IDLE); w.ev.length = 0; } expect(w.drops[0].stage).toBe("ready"); expect(w.squad.groups[0].stage).toBe("ready"); command(w, { k: "go" }); for (let i = 0; i < 60 * 8; i++) { w.step(IDLE); w.ev.length = 0; } expect(w.actors.filter((a) => a.side === "cop" && a !== w.me && /^301호/.test(w.roomName(w.roomOf(a)))).length).toBeGreaterThanOrEqual(3); });
});
