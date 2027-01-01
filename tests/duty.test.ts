import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { crewOf } from "../src/sim/parts";
import { crawl, disarm, emerge, hollowNear, nestNear, rummage, scan } from "../src/sim/duty";
import { v3 } from "../src/sim/math";
import { command } from "../src/sim/squad";
import { IDLE, World, type Actor } from "../src/sim/world";

const calm = (w: World, keep = -1) => { for (const a of w.actors) if (a.side === "sus" && a.id !== keep) { a.guns = [null, null, null]; a.pose = "cuffed"; a.safe = true; } };
const make = (map: "house" | "motel", seed: number, mates = 2) => { const w = new World(map, { ...KIT, mates, crew: { 모건: { ...crewOf(KIT, "모건", "mp5a5"), tool: "camera" } } }, seed, "front", "hard"); w.god = true; return w; };
const run = (w: World, s: number, stop?: () => boolean) => { for (let i = 0; i < s * 60 && !stop?.(); i++) { w.step(IDLE); w.ev.length = 0; } };
const near = (w: World, d: number) => { const D = w.sp.doors[d].def, i = w.nav.near(D.x, D.y, D.z, 6), m = w.me; Object.assign(m, { x: w.nav.x[i], y: w.nav.y[i], z: w.nav.z[i] }); };
describe("문의 함정", () => {
  it("넓게 열면 터지고, 살짝 열면 보이고, 풀면 조용하다", () => {
    let alarm = 0, flash = 0;
    for (let s = 1; s < 40 && (!alarm || !flash); s++) { const w = make("motel", s, 0), d = w.sp.doors.find((q) => q.trap); if (!d) continue; calm(w); d.locked = false; const k = d.trap!.k, n = w.bangs.length; w.openDoor(d, w.me, "open", { x: d.def.x, z: d.def.z + 1 }); let rang = 0; for (let i = 0; i < 90; i++) { w.step(IDLE); rang += w.ev.filter((e) => e.t === "alarm").length; if (k === "flash" && w.bangs.length > n) flash = 1; w.ev.length = 0; } if (k === "alarm" && rang > 1) alarm = 1; }
    expect(alarm).toBe(1); expect(flash).toBe(1);
    const w = make("motel", 1, 0), d = w.sp.doors[3]; d.trap = { k: "alarm", side: 1, known: false, ring: 0 }; scan(w, d, 1); expect(d.trap.known).toBe(true); expect(disarm(w, d)).toBe(true); expect(d.trap).toBeUndefined();
  });
  it("일당이 제 방에서 나갈 때는 스스로 풀고 나간다", () => { const w = make("motel", 2, 0), d = w.sp.doors[3], a = w.actors.find((q) => q.side === "sus")!; d.trap = { k: "alarm", side: 1, known: false, ring: 0 }; d.locked = d.wedged = false; w.openDoor(d, a, "open"); expect(d.trap).toBeUndefined(); });
});
describe("가구에 숨은 사람", () => {
  for (const map of ["house", "motel"] as const) it(`${map}: 숨고, 보이지 않고, 뒤지면 나온다`, () => {
    let n = 0, up = 0, seen = 0;
    for (let s = 1; s <= 12; s++) { const w = make(map, s, 0), l = w.actors.filter((a) => a.side === "sus" && a.pose === "stand"); for (const a of l) { const q = nestNear(w, v3(a.x, a.y, a.z), 6); if (!q) continue; calm(w, a.id); crawl(w, a, q); n++; if (w.sees(w.me, a)) seen++; expect(rummage(w, q.prop)).toBe(true); expect(a.nest).toBeUndefined(); expect(w.sp.blocked(a.x, a.y, a.z, 0.17, 1.4)).toBe(false); if (a.pose !== "stand") up++; break; } }
    expect(n).toBeGreaterThan(5); expect(up).toBeGreaterThan(0); expect(seen).toBe(0);
  });
  it("플레이어가 앞에 서면 뒤져 볼 수 있다고 알려 준다", () => { const w = make("house", 1, 0), i = w.map.def.props.findIndex((p) => p.m === "wardrobe"), q = w.map.def.props[i], n = w.nav.near(q.x, q.y ?? 0, q.z, 9), m = w.me; Object.assign(m, { x: w.nav.x[n], y: w.nav.y[n], z: w.nav.z[n] }); m.yaw = Math.atan2(-(q.x - m.x), -(q.z - m.z)); expect(hollowNear(w)).toBe(i); rummage(w, i); expect(hollowNear(w)).toBe(-1); });
  it("가만히 두면 등을 보일 때 튀어나온다", () => { const w = make("house", 3, 0), a = w.actors.find((q) => q.side === "sus" && !!nestNear(w, v3(q.x, q.y, q.z), 6))!; calm(w, a.id); a.brain!.nerve = 0.9; const q = nestNear(w, v3(a.x, a.y, a.z), 6)!; crawl(w, a, q); const n = w.nav.near(a.x, a.y, a.z, 12); Object.assign(w.me, { x: w.nav.x[n], y: w.nav.y[n], z: w.nav.z[n] }); w.me.yaw = Math.atan2(a.x - w.me.x, a.z - w.me.z); run(w, 12, () => !a.nest); expect(a.nest).toBeUndefined(); expect(a.brain!.mode).toBe("fight"); });
});
describe("맡기는 일", () => {
  const busy = (w: World): Actor | undefined => w.actors.find((a) => a.order?.k === "chore");
  for (const what of ["peek", "wedge", "disarm"] as const) it(`문 앞의 일: ${what}`, () => { const w = make("house", 5); calm(w); const d = w.sp.doors[0]; near(w, 0); d.locked = false; if (what === "disarm") d.trap = { k: "alarm", side: 1, known: true, ring: 0 }; expect(command(w, { k: "task", what, door: 0 })).toBe(true); expect(busy(w)).toBeTruthy(); let said = 0; for (let i = 0; i < 1500 && busy(w); i++) { w.step(IDLE); said += w.ev.filter((e) => e.t === "say").length; w.ev.length = 0; } expect(busy(w)).toBeUndefined(); expect(said).toBeGreaterThan(0); if (what === "wedge") expect(d.wedged).toBe(true); if (what === "disarm") expect(d.trap).toBeUndefined(); });
  it("방을 수색하면 숨은 사람을 끌어내고 증거를 챙긴다", () => {
    const w = make("motel", 4), D = w.deal!, p = D.proofs[0]; calm(w); w.sp.doors.forEach((q) => { q.locked = false; q.trap = undefined; }); const room = w.map.def.rooms[p.room], i = w.nav.near(p.x, room.y, p.z, 9), y = w.nav.y[i]; w.actors.filter((a) => a.side === "cop").forEach((a) => Object.assign(a, { x: w.nav.x[i], y, z: w.nav.z[i], px: w.nav.x[i], py: y, pz: w.nav.z[i] })); run(w, 1);
    expect(command(w, { k: "task", what: "search", room: p.room })).toBe(true); run(w, 45, () => !busy(w)); expect(p.state).toBe("got"); expect(w.searched.size).toBeGreaterThan(0);
  });
  it("가리킨 데에 섬광탄을 던지고, 던진 만큼 준다", () => { const w = make("house", 6); calm(w); const n = w.left.bang, m = w.me, i = w.nav.near(m.x + Math.sin(m.yaw) * -4, m.y, m.z - Math.cos(m.yaw) * 4, 6); expect(command(w, { k: "task", what: "bang", p: v3(w.nav.x[i], w.nav.y[i], w.nav.z[i]) })).toBe(true); run(w, 12, () => w.left.bang < n); expect(w.left.bang).toBe(n - 1); });
  it("아는 함정이 있는 문은 풀고 나서 연다", () => { const w = make("house", 7); calm(w); const d = w.sp.doors[0]; near(w, 0); d.locked = false; d.trap = { k: "alarm", side: 1, known: true, ring: 0 }; let rang = 0; expect(command(w, { k: "door", door: 0, how: "open", hold: false } as never)).toBe(true); for (let k = 0; k < 1800 && Math.abs(d.to) < 0.5; k++) { w.step(IDLE); rang += w.ev.filter((e) => e.t === "alarm").length; w.ev.length = 0; } expect(Math.abs(d.to)).toBeGreaterThan(0.5); expect(rang).toBe(0); });
  it("쐐기가 박힌 문은 두드리다 말지 않고 부순다", () => { const w = make("motel", 7), d = w.sp.doors[3]; calm(w); near(w, 3); d.locked = false; d.trap = undefined; d.wedged = true; expect(command(w, { k: "door", door: 3, how: "open", hold: false })).toBe(true); run(w, 25, () => Math.abs(d.to) > 0.5); expect(Math.abs(d.to)).toBeGreaterThan(0.5); });
  it("민간인인 척하는 일당은 수갑을 채우면 드러난다", () => { let n = 0; for (let s = 1; s <= 40 && n < 3; s++) { const w = make("motel", s, 0), a = w.actors.find((q) => q.guise); if (!a) continue; n++; expect(a.side).toBe("sus"); w.cuff(a, w.me); expect(a.guise).toBeFalsy(); expect(a.name).toBe("용의자"); } expect(n).toBeGreaterThan(0); });
  void emerge;
});
