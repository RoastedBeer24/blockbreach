// 실내 드론(BRINC Lemur 2): 날아서 계단과 위층을 본다. 시끄러워서 들키고, 한 발 맞으면 떨어진다. 몸통은 로봇(tools.ts의 Bot)의 자리를 함께 쓴다.
import { clamp, damp, dist2, dist3, fwd, v3, wrap, yawTo, type V3 } from "./math";
import { GUNS } from "./arms";
import type { Bot } from "./tools";
import { DT, type Actor, type World } from "./world";

/** 몸통의 반폭과 두께 (미터). 그림보다 조금 작게 잡아 문을 지난다. */
const R = 0.19, H = 0.16, LOW = 0.1;
const free = (w: World, x: number, y: number, z: number): boolean => w.sp.fits(x, y - LOW, z, R, H) && !w.sp.glass.some((g) => !g.broken && x > g.b.x0 - R && x < g.b.x1 + R && z > g.b.z0 - R && z < g.b.z1 + R && y > g.b.y0 - 0.1 && y < g.b.y1 + 0.1);
export const SPEED = { go: 2.7, side: 1.9, up: 1.5 };
/** 지금 떠 있는 드론들. */
export const drones = (w: World): Bot[] => [w.bot, ...w.seats.map((s) => s.bot)].filter((b): b is Bot => !!b && !!b.air && !b.out);
/** 손에서 놓는다: 코앞에 떠오른다. 자리가 없으면 거짓. */
export function launch(w: World, a: Actor): boolean {
  if (w.link) { w.link("robot", [v3(0, 0, 0), 0]); return true; } if (a.gearN <= 0 || w.bot) return false; const f = fwd(a.yaw), e = w.eye(a);
  for (const d of [0.6, 0.42, 0.3]) for (const y of [-0.25, 0, -0.6]) { const p = v3(a.x + f.x * d, e.y + y, a.z + f.z * d); if (!free(w, p.x, p.y, p.z) || !w.sp.clear(e, p)) continue; a.gearN--; w.bot = { ...p, vx: 0, vy: 0, vz: 0, yaw: a.yaw, spin: 0, fly: false, l: 0, r: 0, v: 0, hum: 0, eye: 0, heard: -9, air: true }; w.ev.push({ t: "throw", id: a.id }); return true; }
  return false;
}
/** 한 틱. 조종을 놓으면 그 자리에 떠 있다. */
export function stepDrone(w: World, b: Bot): void {
  if (b.out) { if (b.fly) { b.vy -= 9.81 * DT; b.spin += DT * 5; const s = b.vy * DT, g = w.sp.ground(b.x, b.y - 0.05, b.z, 0.05); for (const k of ["x", "z"] as const) { const n = b[k] + b[`v${k}`] * DT; if (w.sp.fits(k === "x" ? n : b.x, b.y - LOW, k === "z" ? n : b.z, 0.1, 0.1)) b[k] = n; } b.y += s; if (g > -5 && b.y < g + 0.05) { b.y = g + 0.05; b.fly = false; b.spin = 0.12; w.ev.push({ t: "bounce", p: v3(b.x, b.y, b.z), v: 3 }); w.noise(b, 7, null); } if (b.y < -9) b.fly = false; } return; }
  const k = w.stick, f = fwd(b.yaw), go = clamp(k.go, -1, 1) * SPEED.go * (k.go < 0 ? 0.7 : 1), sd = clamp(k.side ?? 0, -1, 1) * SPEED.side, up = clamp(k.up ?? 0, -1, 1) * SPEED.up, rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
  b.vx = damp(b.vx, f.x * go + rx * sd, 3.2, DT); b.vz = damp(b.vz, f.z * go + rz * sd, 3.2, DT); b.vy = damp(b.vy, up, 4, DT); b.l = damp(b.l, go / SPEED.go, 4, DT); b.r = damp(b.r, sd / SPEED.side, 4, DT); b.spin = (b.spin + DT * 62) % 6.283;
  // 벽에 닿으면 미끄러진다
  for (const c of ["x", "y", "z"] as const) { const v = b[`v${c}`], s = v * DT; if (Math.abs(s) < 1e-6) continue; const p = { x: b.x, y: b.y, z: b.z }; p[c] += s; if (free(w, p.x, p.y, p.z)) b[c] = p[c]; else { if (Math.abs(v) > 1.1) { w.ev.push({ t: "bounce", p: v3(b.x, b.y, b.z), v: Math.abs(v) }); w.noise(b, 5, null); } b[`v${c}`] = -v * 0.25; } }
  const B = w.map.def.bounds, top = B.y1 - 0.6; b.x = clamp(b.x, B.x0 + 0.3, B.x1 - 0.3); b.z = clamp(b.z, B.z0 + 0.3, B.z1 - 0.3); b.y = Math.min(b.y, top); { const g = w.sp.ground(b.x, b.y, b.z, 0.1); if (g < -5) b.vy = Math.max(b.vy, 0.5); }
  // 앞에 단 뿔: 유리에 대고 밀면 깨진다
  const e = v3(b.x, b.y, b.z), h = k.go > 0.5 ? w.sp.ray(e, f, 0.5, true) : null; if (h && h.glass !== undefined && !w.sp.glass[h.glass].broken) { b.v += DT; if (b.v > 0.55) { b.v = 0; w.hitGlass(h.glass, v3(h.x, h.y, h.z), f, 9, null); } } else b.v = 0;
  if ((b.hum += DT) > 1.3) { b.hum = 0; w.noise(b, 7, null); }
}
/** 총알이 지나간 줄에 드론이 있으면 떨어뜨린다. */
export function swat(w: World, from: V3, to: V3): void {
  for (const b of drones(w)) { const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, L = dx * dx + dy * dy + dz * dz || 1, t = clamp(((b.x - from.x) * dx + (b.y - from.y) * dy + (b.z - from.z) * dz) / L), d = Math.hypot(from.x + dx * t - b.x, (from.y + dy * t - b.y) * 1.6, from.z + dz * t - b.z); if (d > 0.27) continue; b.out = b.fly = true; b.vy = 0.6; w.ev.push({ t: "swat", p: v3(b.x, b.y, b.z) }); const s = w.seats.find((q) => q.bot === b); w.ev.push({ t: "ui", k: "note", text: "드론이 맞아 떨어졌다", only: s ? s.me.id : w.me.id }); }
}
/** 용의자가 드론을 보고 쏜다. 경찰과 싸우는 중이면 상관하지 않는다. 그쪽을 상대하고 있으면 참. */
export function gawk(w: World, a: Actor): boolean {
  const b = a.brain!; if (b.seen || (b.mode !== "calm" && b.mode !== "alert" && b.mode !== "look") || b.taker) return false; const g = w.gunOf(a); if (!g || GUNS[g.id].cls === "근접") return false; const e = w.eye(a);
  const q = drones(w).filter((o) => { const d = dist3(e, o); return d < 12 && (b.bug !== undefined || w.inFov(a, o.x, o.z, 1.15) || d < 3.5) && w.sp.clear(e, o) && !(w.gas.any && w.gas.veil(w, e, o)); }).sort((p, o) => dist3(p, a) - dist3(o, a))[0]; if (!q) { if (b.bug !== undefined && (b.bug += DT * 0.5) > 3) b.bug = undefined; return false; }
  if (b.bug === undefined) { b.bug = 0; w.say(a, "drone"); if (b.mode === "calm") { b.mode = "alert"; b.t = 14; } b.habit = undefined; } b.bug += DT; b.wary = Math.max(b.wary ?? 0, 1); w.halt(a); if (a.seat) return true; a.aiming = true; const d = dist3(e, q), off = w.aimAt(a, q, 4.5);
  if (b.bug > 0.7 + w.ease * 0.9 && off < 0.09 && w.t >= b.shotAt && a.reload <= 0 && g.load > 0) { b.shotAt = w.t + w.rng.range(0.28, 0.7); w.pull(a, v3(q.x, q.y, q.z), 0.045 + d * 0.004 + w.ease * 0.02 + Math.hypot(q.vx, q.vz) * 0.012); } return true;
}
/** 드론에 달린 확성기로 외칠 때의 자리. */
export const caller = (w: World, a: Actor): Actor | null => { const b = a === w.me && w.stick.on ? w.bot : null; return b?.air && !b.out ? { ...a, x: b.x, y: b.y - 1.5, z: b.z, yaw: b.yaw, lean: 0, crouch: 0, blind: 0 } : null; };
/** 손으로 도로 잡을 수 있는 자리. */
export const reachable = (w: World, b: Bot): boolean => { const m = w.me; return dist2(m, b) < 1.5 && Math.abs(b.y - m.y - 1.1) < 1.3 && Math.abs(wrap(yawTo(m.x, m.z, b.x, b.z) - m.yaw)) < 0.7 && !w.sp.walled(w.eye(m), v3(b.x, b.y, b.z)); };
