// 긴장: 총격과 부상으로 오르고 가만있으면 가라앉는다. 숨과 심장 소리, 조준의 떨림이 이것을 따른다.
import { clamp } from "./math";
import type { World } from "./world";
/** 놀라게 한다. 0~1. 이미 높으면 덜 오른다. */
export function startle(w: World, k: number): void { w.tense = clamp(w.tense + k * (1 - w.tense * 0.7)); }
/** 한 틱: 9초쯤이면 반으로 가라앉는다. 많이 다쳤으면 다 가라앉지 않는다. */
export function settle(w: World, dt: number): void {
  const a = w.me, floor = w.mission && a.hp > 0 ? clamp((60 - a.hp) / 60) * 0.55 : 0; w.tense = floor + (w.tense - floor) * (w.tense > floor ? Math.exp(-dt * 0.077) : Math.exp(-dt * 0.8)); w.puffed = clamp(w.puffed + (a.run ? dt / 9 : -dt / 6));
}
/** 조준이 떠도는 폭의 한계 (라디안). 가장 떨려도 20m에서 6cm쯤이다. */
export const SWAY = 0.003;
/** 조준이 떠도는 만큼 [위아래, 옆]. 화면과 총알이 함께 움직이므로 조준점은 늘 맞다. */
export function sway(w: World, power: number): [number, number] {
  const a = w.me, on = Math.max(a.ads, a.pt * 0.6); if (on < 0.02 || !w.mission || a.hp <= 0) return [0, 0];
  const k = on * (0.00045 + 0.0019 * Math.max(w.tense, w.puffed * 0.7) + 0.0006 * Math.min(1, a.arms)) * (1 - 0.35 * a.crouch) / Math.sqrt(Math.max(1, power)), q = w.t * (1 + 0.5 * w.tense);
  return [k * (0.7 * Math.sin(q * 1.9) + 0.3 * Math.sin(q * 4.3 + 1)), k * (0.65 * Math.sin(q * 1.3 + 2) + 0.35 * Math.sin(q * 3.1))];
}
