// 세열 수류탄: 가까우면 죽고, 멀면 파편 몇이 맞는다. 벽과 가구 뒤는 안전하다.
import { ignite } from "./fumes";
import { slip } from "./friend";
import { clamp, dist3, v3, wrap, type V3 } from "./math";
import { inDrill } from "./drill";
import { flee } from "./suspects";
import type { Bang, World } from "./world";
/** 거의 죽는 거리와, 파편이 닿는 끝. */
export const NEAR = 5, FAR = 12;
/** 발밑에 굴러온 것을 본 용의자는 달아난다. 못 보거나 굼뜨면 그대로 있다. */
export function warnFrag(w: World, b: Bang): void {
  for (const a of w.actors) { const q = a.brain; if (!q || !w.able(a) || a.grab >= 0 || a.nest || dist3(a, b) > 6.5 || !w.inFov(a, b.x, b.z, 1.4) || !w.sp.clear(w.eye(a), v3(b.x, b.y + 0.1, b.z)) || !w.rng.chance(0.75 - w.ease * 0.35)) continue; q.seen = false; q.last = v3(b.x, b.y, b.z); q.lastT = w.t; flee(w, a); w.say(a, "flee", true); }
}
export function burstFrag(w: World, b: Bang): void {
  const c = v3(b.x, b.y + 0.18, b.z), by = w.actors[b.by]; w.ev.push({ t: "frag", p: v3(b.x, b.y, b.z) }); w.noise(b, 48, null); if (w.fumes) ignite(w, c, by ?? null);
  for (const g of w.sp.glass) { if (g.broken) continue; const m = v3((g.b.x0 + g.b.x1) / 2, (g.b.y0 + g.b.y1) / 2, (g.b.z0 + g.b.z1) / 2), d = dist3(c, m); if (d < 7 && w.sp.clear(c, v3(m.x + ((c.x - m.x) / d) * 0.2, m.y, m.z + ((c.z - m.z) / d) * 0.2))) w.hitGlass(w.sp.glass.indexOf(g), m, v3((m.x - c.x) / d, 0, (m.z - c.z) / d), 9, by ?? null); }
  for (const d of w.sp.doors) { if (d.broken || d.def.model === "door_steel" || Math.abs(d.def.y - b.y) > 1.5 || Math.hypot(d.def.x - b.x, d.def.z - b.z) > 2) continue; const s = w.sp.side(d, b.x, b.z); d.locked = d.wedged = false; d.hp = 0; d.tried = true; d.to = -s * 0.02; d.broken = d.fallen = true; d.fallTo = -s; w.ev.push({ t: "door", door: d.i, how: "burst", p: v3(d.def.x, d.def.y + 1, d.def.z) }); }
  for (const a of w.actors) {
    if (a.hp <= 0 || a.gone || (!w.mission && (a !== w.me || !inDrill(w, a)))) continue; const e = w.chest(a), d = dist3(c, e); if (d > FAR) continue;
    const open = [e, w.eye(a), v3(a.x, a.y + 0.35, a.z)].filter((p) => w.sp.clear(c, p)).length / 3; if (!open) continue;
    const u: V3 = v3((e.x - c.x) / (d || 1), (e.y - c.y) / (d || 1), (e.z - c.z) / (d || 1)), wear = a.vest === "none" ? 1 : a.vest === "soft" ? 0.7 : 0.6, held = a.guard > 0.5 && w.inFov(a, b.x, b.z, 0.8) ? 0.3 : 1;
    const raw = d < NEAR ? 210 - d * 26 : Math.round((1 - (d - NEAR) / (FAR - NEAR)) * 5 * w.rng.range(0.3, 1.2)) * 13, hurt = raw * (0.35 + 0.65 * open) * wear * held;
    a.blind = Math.max(a.blind, clamp(1.6 - d / 8, 0, 1.4)); w.shred(a, hurt, by, u, wrap(Math.atan2(u.x, u.z) - a.yaw)); if (a.hp > 0 && a.side !== "cop" && d < 9) { w.stun(a, 4.5 * clamp(1.2 - d / 9, 0.2, 1)); if (a.brain) a.brain.press += 0.8; }
    if (by?.side === "cop" && a !== by && hurt > 1 && a.side !== "sus") slip(w, by, a, "수류탄", false);
  }
}
