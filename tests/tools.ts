import { pinged } from "../src/sim/suspects";
import { KIT } from "../src/sim/arms";
import { World } from "../src/sim/world";
/** 여러 판에서, 숨어 버티는 적 하나의 d미터 옆에서 클립이 튀었을 때 뛰쳐나온 횟수. */
export function pinched(d: number): number {
  let n = 0; for (let s = 1; s <= 20; s++) { const w = new World("house", { ...KIT, mates: 0 }, s), a = w.actors.find((q) => q.side === "sus" && q.guns[0])!, b = a.brain!; for (const q of w.actors) if (q.side === "sus" && q !== a) q.hp = 0; a.pose = "stand"; a.seat = null; b.mode = "alert"; b.nerve = 0.8; b.seen = false; Object.assign(w.me, { x: a.x + d, y: a.y, z: a.z }); pinged(w, w.me); if (b.mode === ("look" as typeof b.mode) && b.flank) n++; } return n;
}
