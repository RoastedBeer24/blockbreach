import { describe, expect, it } from "vitest";
import { KIT } from "../src/sim/arms";
import { inSights } from "../src/sim/friend";
import { score } from "../src/sim/score";
import { lain, live, wired } from "../src/sim/shock";
import { command } from "../src/sim/squad";
import { IDLE, World, type Actor } from "../src/sim/world";

/** 거실에 나와 상대를 마주 세운다. 나머지는 치운다. */
function face(seed: number, who: "sus" | "civ" | "cop", d = 3): { w: World; b: Actor; run: (s: number, o?: object, f?: () => void) => string[] } {
  const w = new World("house", { ...KIT, mates: 4 }, seed), me = w.me, b = w.actors.find((a) => a.side === who && a !== me)!; w.god = true;
  for (const a of w.actors) if (a !== b && a.side !== "cop") { a.safe = true; a.pose = a.side === "sus" ? "cuffed" : "cower"; a.x = -3; a.z = 16; a.y = 0; a.nest = undefined; if (a.side === "civ") a.safe = false; } for (const a of w.actors) if (a.side === "cop" && a !== me && a !== b) { Object.assign(a, { x: 9.8 + a.id * 0.5, z: 10.9, y: 0 }); a.order = { k: "idle", yaw: 0 }; }
  Object.assign(me, { x: 15.6, y: 0, z: 9.4 }); Object.assign(b, { x: 15.6 - d, y: 0, z: 9.4 - 1.6, yaw: 0, seat: null, nest: undefined }); if (b.side === "sus") { b.pose = "stand"; b.vest = "none"; b.guns = [{ id: "glock17", ammo: "9fmj", load: 17, chamber: true, mags: [17] }, null, null]; b.brain!.mode = "alert"; } if (who === "cop") b.order = { k: "hold", p: { x: b.x, y: 0, z: b.z }, yaw: 0 };
  me.slot = 2; me.swap = 0; const run = (s: number, o: object = {}, f?: () => void) => { const said: string[] = []; for (let i = 0; i < s * 60; i++) { const c = w.chest(b), e = w.eye(me); w.step({ ...IDLE, yaw: Math.atan2(-(c.x - e.x), -(c.z - e.z)), pitch: Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z)), ads: true, ...o }); for (const q of w.ev) if (q.t === "say") said.push(q.text); w.ev.length = 0; f?.(); } return said; };
  run(0.5); return { w, b, run };
}
describe("감전", () => {
  it("맞으면 굳어 쓰러지고, 누운 사이에 묶을 수 있고, 두면 일어나 그만두거나 덤빈다", () => {
    let fell = 0, quit = 0, fight = 0; for (let s = 1; s <= 12; s++) { const { w, b, run } = face(s, "sus"); run(1 / 60, { fire: true }); if (!b.zap) continue; expect(live(b)).toBe(true); run(1.2); if (lain(b)) { fell++; const h = w.hitBoxes(b); expect(Math.max(...h.map((q) => q.b[1]))).toBeLessThan(0.5); expect(w.sp.blocked(b.x, b.y, b.z, 0.17, 0.5)).toBe(false); } expect(w.canCuff(b)).toBe(true); if (s % 3 === 0) { w.cuff(b, w.me); expect(b.pose).toBe("cuffed"); expect(b.zap).toBeUndefined(); continue; } run(9.5); expect(b.zap).toBeUndefined(); if (b.pose === "stand") fight++; else quit++; }
    expect(fell).toBeGreaterThan(4); expect(quit).toBeGreaterThan(fight);
  });
  it("전선이 이어진 동안 다시 당기면 침을 쓰지 않고 더 흘리고, 멀어지면 끊긴다", () => { const { w, b, run } = face(1, "sus"); run(1 / 60, { fire: true }); const g = w.gunOf(w.me)!, n = g.load; expect(wired(w, w.me)).toBe(b); run(3); const was = b.zap!.len; run(1 / 60, { fire: true }); expect(g.load).toBe(n); expect(b.zap!.len).toBeGreaterThan(was + 2); w.me.x = 2; w.me.z = 2; run(0.1); expect(b.zap!.wire).toBe(false); expect(live(b)).toBe(false); });
  it("민간인과 동료를 감전시키면 적힌다", () => { for (const k of ["civ", "cop"] as const) { const { w, b, run } = face(2, k); if (k === "civ") b.pose = "stand"; for (let i = 0; i < 4 && !w.stats.log.length; i++) { w.me.cool = 0; run(0.2, { fire: true }); run(0.5); } expect(w.stats.log.length).toBe(1); expect(w.stats.log[0].side).toBe(k); expect(w.stats.log[0].soft).toBe(true); expect(score(w).rows.some((r) => /맞힘/.test(r[0]) && r[2] < 0)).toBe(true); } });
});
describe("오인사격", () => {
  const shot = (w: World, run: (s: number, o?: object) => string[]) => { const m = w.me; m.slot = 1; m.swap = 0; m.cool = 0; m.ads = 1; return [...run(0.05, { fire: true }), ...run(1.8)]; };
  it("맞은 동료가 외치고, 곁의 동료가 말리며 총을 내린다", () => { const { w, b, run } = face(3, "cop"); b.hp = 100; const c = w.actors.find((a) => a.side === "cop" && a !== w.me && a !== b)!; Object.assign(c, { x: 13.4, z: 9.9 }); c.order = { k: "hold", p: { x: c.x, y: 0, z: c.z }, yaw: 0 }; const said = shot(w, run).join("|"); expect(said).toMatch(/나야|아군이다|나라고/); expect(said).toMatch(/중지|멈춰|총 내려/); expect(w.stats.friendly).toBe(1); expect(c.aiming).toBe(false); });
  it("거듭하면 명령을 듣지 않는다. 임무는 멈추지 않는다", () => { const { w, b, run } = face(4, "cop"); for (let i = 0; i < 3; i++) { b.hp = 100; b.bleed = 0; shot(w, run); run(1.5); } expect(w.stats.revolt).toContain(w.me.id); expect(command(w, { k: "follow" })).toBe(false); expect(w.phase).toBe("play"); });
  it("쏘아 쓰러뜨리면 크게 깎인다", () => { const { w, b, run } = face(5, "cop"); b.hp = 4; b.plate = 0; b.vest = "none"; shot(w, run); expect(b.hp).toBeLessThanOrEqual(0); expect(w.stats.log[0].dead).toBe(true); expect(score(w).rows.find((r) => r[0] === "동료를 쏘아 쓰러뜨림")![2]).toBe(-40); expect(w.phase).toBe("play"); });
  it("총구 앞의 사람을 알아보고, 오래 겨누면 항의한다", () => { const { w, b, run } = face(6, "cop"); w.me.slot = 1; run(0.3); expect(inSights(w, w.me)).toBe(b); expect(run(3).join("|")).toMatch(/총구|겨누지/); expect(w.stats.log.length).toBe(0); });
});
