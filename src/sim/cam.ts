// 정찰 카메라: 문 밑으로 밀어 넣는 얇은 판과, 늘어나는 봉. 머리가 놓이는 자리와, 적이 그것을 알아채는 일.
import { spot } from "./duty";
import { clamp, dist3, fwd, v3, type V3 } from "./math";
import type { Door } from "./space";
import { DT, type Actor, type World } from "./world";

/** 봉의 길이 (눈에서 머리까지, 미터) */ export const POLE = { min: 0.75, max: 2.7, speed: 1.9, bend: 1.9 };
export interface Head { p: V3; yaw: number; pitch: number; fov: number }
/** 봉의 머리. 벽에 닿으면 그 앞에서 멈춘다. bend는 머리를 옆으로 꺾은 각. */
export function poleHead(w: World, a: Actor, len: number, bend: number, yaw = a.yaw, pitch = a.pitch): Head {
  const e = w.eye(a), d = fwd(yaw, pitch), o = v3(e.x + Math.cos(yaw) * 0.12, e.y - 0.1, e.z - Math.sin(yaw) * 0.12), h = w.sp.ray(o, d, len + 0.12), L = Math.max(0.1, h ? Math.min(len, h.t - 0.12) : len); return { p: v3(o.x + d.x * L, o.y + d.y * L, o.z + d.z * L), yaw: yaw + bend, pitch: pitch * 0.35, fov: 84 };
}
/** 문 밑으로 들어간 판의 끝. side는 내가 선 쪽, yaw와 pitch는 문을 똑바로 볼 때에서 벗어난 각. */
export function underHead(d: Door, side: number, yaw: number, pitch: number): Head {
  const ax = d.def.axis === "x", n = -side * 0.24, f = v3(ax ? 0 : -n, 0, ax ? n : 0); return { p: v3(d.def.x + f.x, d.def.y + 0.09, d.def.z + f.z), yaw: Math.atan2(-f.x, -f.z) + clamp(yaw, -1.25, 1.25), pitch: clamp(pitch + 0.1, -0.12, 0.75), fov: 96 };
}
/** 머리를 본 적이 있는가를 센다. 눈앞에 오래 내밀수록 들키고, 들키면 그쪽으로 소리가 난 것처럼 경계한다. 들켰으면 참. */
export class Notice {
  private seen = 0; private rest = 0;
  step(w: World, a: Actor, p: V3, slow: number): boolean {
    if ((this.rest -= DT) > 0) return false; let k = 0;
    for (const b of w.actors) { if (b.side !== "sus" || b.hp <= 0 || b.pose !== "stand" || b.nest || b.blind > 0.4 || b.stun > 0) continue; const e = w.eye(b), r = dist3(e, p); if (r > 7 || !w.inFov(b, p.x, p.z, 0.9) || !w.sp.clear(e, p)) continue; k = Math.max(k, r < 2.5 ? 2 : r < 4.5 ? 1 : 0.55); }
    this.seen = k ? this.seen + k * slow * DT : Math.max(0, this.seen - DT * 0.5); if (this.seen < 1.3) return false; this.seen = 0; this.rest = 5; w.noise(p, 5.5, a); return true;
  }
}
/** 카메라로 문의 함정을 알아본다. */
export function lookTraps(w: World, p: V3): void { for (const d of w.sp.doors) if (d.trap && !d.trap.known && Math.hypot(d.def.x - p.x, d.def.z - p.z) < 1.9 && Math.abs(d.def.y + 1 - p.y) < 1.4 && w.sp.side(d, p.x, p.z) === d.trap.side) spot(w, d); }
export const hasCam = (a: Actor): boolean => a.gear === "camera" && a.hp > 0;
