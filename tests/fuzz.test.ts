import { describe, expect, it } from "vitest";
import { KIT, type GunId, type Kit } from "../src/sim/arms";
import { proofNear, takeProof } from "../src/sim/deal";
import { anchorNear, hook } from "../src/sim/rope";
import { fwd, Rng, v3 } from "../src/sim/math";
import { score } from "../src/sim/score";
import { command } from "../src/sim/squad";
import { IDLE, World } from "../src/sim/world";

/** 아무 단추나 누르는 사람. 규칙이 깨지는 데를 찾는다. */
function wild(seed: number, ticks: number, map = "house"): string {
  const R = new Rng(seed * 7919), kit: Kit = { ...KIT, main: R.pick(["mp5a5", "m4a1", "r870"] as GunId[]), mates: R.int(0, 4), vest: R.pick(["none", "soft", "plate"] as const) };
  kit.ammo = kit.main === "r870" ? "buck" : kit.main === "m4a1" ? "556fmj" : "9fmj";
  const w = new World(map, kit, seed, seed % 2 ? "roof" : "front"), me = w.me; w.god = true; const i = { ...IDLE }; let log = "";
  // 아무 데서나 시작한다
  const n = R.int(0, w.nav.x.length - 1); me.x = w.nav.x[n]; me.y = w.nav.y[n]; me.z = w.nav.z[n]; if (w.anchors.length && R.chance(0.6)) { const a = R.pick(w.anchors); Object.assign(me, { x: a.x, y: a.top, z: a.wall - a.out }); }
  for (let t = 0; t < ticks; t++) {
    if (t % 20 === 0) { i.mx = R.int(-1, 1); i.mz = R.int(-1, 1); i.run = R.chance(0.3); i.crouch = R.chance(0.2); i.lean = R.int(-1, 1); i.fire = R.chance(0.25); i.ads = R.chance(0.4); i.yaw += R.range(-1.4, 1.4); i.pitch = R.range(-0.6, 0.4); }
    if (t % 45 === 0) switch (R.int(0, 11)) {
      case 0: w.shout(me); break; case 1: w.startReload(me); break; case 2: if (w.bangsLeft > 0) { w.left.bang--; w.toss(me, fwd(me.yaw, 0.1)); } break; case 3: me.slot = R.int(0, 2); me.swap = 0.4; me.reload = 0; break; case 4: { const d = R.pick(w.sp.doors); w.openDoor(d, me, R.pick(["open", "close", "peek", "kick", "ram"] as const)); break; } case 5: w.squad.pick = R.pick([0, 1, 2]); break;
      case 6: command(w, { k: "door", door: R.int(0, w.sp.doors.length - 1), how: R.pick(["open", "ram", "bang"] as const), hold: R.chance(0.3) }); break; case 7: command(w, { k: "follow" }); break; case 8: command(w, { k: "go" }); break; case 9: command(w, { k: "move", p: v3(R.range(0, 18), R.pick([0, 3]), R.range(0, 12)), yaw: 0 }); break;
      case 10: { const b = R.pick(w.actors); if (w.canCuff(b)) { if (R.chance(0.5)) w.cuff(b, me); else command(w, { k: "cuff", id: b.id }); } break; } case 11: w.setPower(!w.power); break;
    }
    if (map !== "house" && t % 60 === 0) { const f = anchorNear(w); if (f >= 0 && R.chance(0.6)) hook(w, me, w.anchors[f]); if (w.anchors.length && R.chance(0.2)) command(w, { k: "rope", anchor: R.int(0, w.anchors.length - 1), hole: R.int(0, 1), how: R.pick(["in", "bang"] as const) }); const p = proofNear(w); if (p >= 0) takeProof(w, p); } i.jump = map !== "house" && t % 50 === 0 && R.chance(0.3);
    w.step(i);
    for (const a of w.actors) {
      if (![a.x, a.y, a.z, a.yaw, a.pitch, a.hp].every(Number.isFinite)) throw new Error(`숫자가 깨졌다: ${a.name} ${t}`);
      if (a.y < Math.min(...(w.map.def.floors ?? [0])) - 0.5) throw new Error(`바닥으로 꺼졌다: ${a.name} ${a.x},${a.y},${a.z} (${t})`);
    }
    w.ev.length = 0;
  }
  const s = score(w); if (s.points < 0 || s.points > 100) throw new Error("점수");
  log = w.actors.map((a) => `${a.x.toFixed(3)},${a.z.toFixed(3)},${a.hp.toFixed(2)},${a.pose}`).join("|"); return log;
}
describe("아무 입력", () => {
  for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) it(`씨앗 ${s}`, () => { wild(s, 4000); }, 40000);
  for (const s of [21, 22, 23, 24]) it(`모텔, 씨앗 ${s}`, () => { wild(s, 4000, "motel"); }, 40000);
  for (const s of [41, 42, 43, 44]) it(`냉동 창고, 씨앗 ${s}`, () => { wild(s, 4000, "cold"); }, 60000);
  for (const s of [61, 62, 63, 64]) it(`금융 센터, 씨앗 ${s}`, () => { wild(s, 4000, "bank"); }, 60000);
  for (const s of [71, 72, 73, 74]) it(`염색공장, 씨앗 ${s}`, () => { wild(s, 4000, "dye"); }, 60000);
  it("같은 입력에는 같은 결과가 나온다", () => { expect(wild(11, 1500)).toBe(wild(11, 1500)); expect(wild(31, 900, "motel")).toBe(wild(31, 900, "motel")); expect(wild(51, 900, "cold")).toBe(wild(51, 900, "cold")); }, 40000);
});
