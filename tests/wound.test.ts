import { describe, expect, it } from "vitest";
import { KIT, type AmmoId } from "../src/sim/arms";
import { v3 } from "../src/sim/math";
import { World, type Actor } from "../src/sim/world";

const make = (o: Partial<Actor>) => { const w = new World("house", { ...KIT, mates: 0 }, 3), b = w.actors.find((a) => a.side === "sus")!; for (const q of w.actors) if (q !== w.me && q !== b) { q.x = 30; q.z = 26; } Object.assign(b, { x: 10.6, y: 0, z: 6, yaw: 0, hp: 100, pose: "stand", crouch: 0, lean: 0, size: 1, seat: null, nest: undefined, vest: "none", helmet: 0, helm: false, plate: 0, aiming: false }, o); return { w, b }; };
/** deg 쪽에서 (0은 얼굴 앞, 180은 뒤) 높이 y로 한 발. 입힌 피해를 준다. */
const shot = (w: World, b: Actor, deg: number, y: number, ammo: AmmoId = "9jhp") => { const r = (deg * Math.PI) / 180, dx = Math.sin(r), dz = -Math.cos(r), m = w.me, hp = b.hp; Object.assign(m, { x: b.x + dx, y: 0, z: b.z + dz }); (w as unknown as { trace: (...a: unknown[]) => void }).trace(m, v3(b.x + dx, y, b.z + dz), v3(-dx, 0, -dz), ammo, []); return hp - b.hp; };
describe("맞은 자리와 방호", () => {
  it("헬멧은 서 있든 앉든 의자에 있든 얼굴을 막지 않고 이마 위는 막는다", () => {
    for (const o of [{}, { crouch: 1 }, { pose: "kneel" as const }, { seat: { k: 1, y: 0.46, yaw: 0, go: 1 } as never }]) {
      const at = (f: number, deg: number) => { const { w, b } = make({ ...o, helmet: 100, helm: true }), h = w.hitBoxes(b).find((q) => q.zone === "head")!; return shot(w, b, deg, h.a[1] + (h.b[1] - h.a[1]) * f); };
      expect(at(0.4, 0)).toBeGreaterThanOrEqual(100); expect(at(0.85, 0)).toBeLessThan(50); expect(at(0.5, 180)).toBeLessThan(50);
    }
  });
  it("선 몸과 앉은 몸의 눈은 머리 상자 안에서 같은 자리에 있다", () => { const k = [0, 0.5, 1].map((crouch) => { const { w, b } = make({ crouch }), h = w.hitBoxes(b).find((q) => q.zone === "head")!; return (w.eyeH(b) - h.a[1]) / (h.b[1] - h.a[1]); }); for (const q of k) expect(Math.abs(q - k[0])).toBeLessThan(0.05); const s = make({ crouch: 1, gear: "shield", guard: 1 }), h = s.w.hitBoxes(s.b).find((q) => q.zone === "head")!; expect(s.w.eyeH(s.b)).toBeGreaterThan(h.a[1]); expect(s.w.eyeH(s.b)).toBeLessThan(h.b[1]); });
  it("옆에서 팔을 지난 총알은 가슴까지 들어가되, 가슴을 바로 맞힌 것보다 세지 않다", () => {
    const side = make({}), front = make({}), a = shot(side.w, side.b, 90, 1.3), c = shot(front.w, front.b, 0, 1.3); expect(a).toBeGreaterThan(c * 0.8); expect(a).toBeLessThanOrEqual(c + 0.5);
    const soft = make({ vest: "soft" }); expect(shot(soft.w, soft.b, 90, 1.3)).toBeLessThan(a * 0.6);
    const arm = make({}), f = (arm.w as unknown as { trace: (...a: unknown[]) => void }).trace, m = arm.w.me; Object.assign(m, { x: 10.6, z: 5 }); f.call(arm.w, m, v3(10.9, 1.3, 5), v3(0, 0, 1), "9jhp", []); expect(100 - arm.b.hp).toBeCloseTo(22.5, 0); // 팔만 맞으면 팔만 다친다
  });
});
