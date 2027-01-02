// 오인사격: 동료와 민간인을 맞힌 일을 적고, 맞은 사람과 곁의 사람이 저마다 반응한다. 거듭하면 팀원이 명령을 듣지 않는다.
import { bladed } from "./arms";
import { dist2, dist3, fwd, v3, yawTo } from "./math";
import type { Line } from "./talk";
import { DT, type Actor, type World } from "./world";

export interface Slip { /** 때 */ t: number; by: number; name: string; to: number; who: string; side: "cop" | "civ"; /** 무엇으로 */ how: string; /** 맞힌 수 */ n: number; dead: boolean; /** 교전 중이었다 */ hot: boolean; /** 죽이지 않는 무기 */ soft: boolean }
/** 받침에 맞는 조사. */
export const josa = (w: string, a: string, b: string): string => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 === 0 ? b : a); };
const LIMIT = 3, MERGE = 1.6;
/** 가까이에서 싸움이 벌어지고 있는가. */
export const hot = (w: World, a: Actor): boolean => w.actors.some((b) => b.side === "sus" && b.hp > 0 && !b.safe && w.t - b.threat < 3 && dist3(a, b) < 16);
/** 이 사람의 명령을 듣지 않기로 했는가. */
export const refused = (w: World, id: number): boolean => w.stats.revolt.includes(id);

/** 경찰이 동료나 민간인을 맞혔다. 새로 적은 것이면 참. */
export function slip(w: World, a: Actor, b: Actor, how: string, soft: boolean): boolean {
  if (a.side !== "cop" || a === b || b.side === "sus" || !w.mission || (b.side === "cop" && !a.man)) return false; b.slipBy = a.id; const L = w.stats.log, old = L.find((q) => q.by === a.id && q.to === b.id && w.t - (w.slipT.get(`${a.id}:${b.id}`) ?? -9) < MERGE && w.t - q.t < 12); w.slipT.set(`${a.id}:${b.id}`, w.t);
  if (old) { old.n++; if (!soft) { old.soft = false; old.how = how; } return false; } const H = hot(w, b); L.push({ t: Math.round(w.t), by: a.id, name: a.name, to: b.id, who: b.side === "civ" ? "민간인" : b.name, side: b.side, how, n: 1, dead: false, hot: H, soft });
  if (b.side === "cop") { w.stats.friendly++; w.ev.push({ t: "ui", k: "note", text: `동료 ${josa(b.name, "을", "를")} 맞혔다`, only: a.id }); if (b.man) w.ev.push({ t: "ui", k: "note", text: `${a.name}에게 맞았다`, only: b.id }); } else { w.stats.civHurt++; w.ev.push({ t: "ui", k: "note", text: soft ? "민간인을 다치게 했다" : "민간인이 총에 맞았다", ...(a.man ? { only: a.id } : {}) }); }
  const S = w.squad; if (b.side === "cop" && !b.man) S.cries.push({ id: b.id, at: w.t + 0.12, k: "ffHit" }); const wit = w.actors.filter((c) => c.side === "cop" && !c.man && c !== b && c !== a && c.hp > 0 && c.stun <= 0 && dist3(c, b) < 13 && (w.sees(c, b, 3.2) || w.sees(c, a, 3.2))).sort((p, q) => dist2(p, b) - dist2(q, b)); if (wit[0]) S.cries.push({ id: wit[0].id, at: w.t + 0.75, k: b.side === "cop" ? "ffStop" : "ffCiv" });
  if (!H) { S.cease = w.t + 2.6; S.at = a.id; } // 싸우는 중이 아니면 모두 총을 내린다
  for (const c of w.actors) if (c.side === "civ" && c !== b && c.hp > 0 && !c.safe && c.civ && dist3(c, b) < 12 && w.sp.clear(w.eye(c), w.chest(b))) { c.civ.brave = 0; if (c.pose === "stand") c.pose = "cower"; if (w.t - c.talkT > 1) { c.talkT = -9; w.say(c, "civ", true); } }
  if (a.man && (!H || (b.side === "civ" && !soft))) strike(w, a, 1); return true;
}
/** 맞힌 사람이 그 상처로 쓰러졌다. */
export function slain(w: World, b: Actor): void {
  const a = b.slipBy !== undefined ? w.actors[b.slipBy] : undefined; if (!a || b.side === "sus") return; const q = [...w.stats.log].reverse().find((h) => h.to === b.id && h.by === a.id); if (!q || q.dead) return; q.dead = true;
  w.ev.push({ t: "ui", k: "note", text: b.side === "cop" ? `${a.name}의 총에 동료 ${josa(b.name, "이", "가")} 쓰러졌다` : `${a.name}의 총에 민간인이 숨졌다` }); if (a.man) strike(w, a, 2);
}
function strike(w: World, a: Actor, n: number): void {
  const S = w.squad, v = (S.strikes.get(a.id) ?? 0) + n; S.strikes.set(a.id, v); if (v < LIMIT || refused(w, a.id)) return; w.stats.revolt.push(a.id); const l = w.actors.filter((c) => c.side === "cop" && !c.man && c.hp > 0); if (!l.length) return;
  for (const g of S.groups) g.ids = []; S.groups = []; for (const g of w.drops) if (g.stage !== "go") g.hold = false; // 줄에 매달린 사람은 마저 들어간다
  const used: number[] = []; for (const c of l) { if (c.rope || c.order?.k === "rope") continue; let p = v3(c.x, c.y, c.z), best = 1e9; const r = w.roomOf(c); if (dist3(c, a) < 5) for (const i of w.nav.inRoom(r)) { const q = v3(w.nav.x[i], w.nav.y[i], w.nav.z[i]), d = dist2(q, a); if (Math.abs(q.y - c.y) > 0.5 || d < 4 || used.some((j) => Math.hypot(w.nav.x[j] - q.x, w.nav.z[j] - q.z) < 0.9)) continue; const s = dist2(q, c) + Math.max(0, d - 6) * 0.4; if (s < best) (best = s), (p = q), used.push(i); } c.order = { k: "hold", p, yaw: yawTo(p.x, p.z, a.x, a.z) }; }
  S.cries.push({ id: l[0].id, at: w.t + 1.9, k: "refuse" }); w.ev.push({ t: "ui", k: "note", text: "팀원들이 더는 명령을 듣지 않는다", only: a.id });
}
/** 눈앞(조준선)에 있는 사람. 가까운 사람이 뒷사람을 가린다. */
export function inSights(w: World, a: Actor, far = 30): Actor | null {
  const e = w.eye(a), d = fwd(a.yaw + a.kickY, a.pitch + a.kickP); let best: Actor | null = null, bt = far;
  for (const b of w.actors) { if (b === a || b.hp <= 0 || b.gone || b.nest) continue; const x = b.x - e.x, z = b.z - e.z, h = d.x * d.x + d.z * d.z, t = (x * d.x + z * d.z) / Math.max(0.01, h); if (t < 0.2 || t >= bt) continue; const y = e.y + d.y * t, top = b.y + w.eyeH(b) + 0.22; if (Math.hypot(d.x * t - x, d.z * t - z) > 0.27 || y < b.y || y > top) continue; if (!w.sp.clear(e, v3(e.x + d.x * (t - 0.1), e.y + d.y * (t - 0.1), e.z + d.z * (t - 0.1)))) continue; best = b; bt = t; }
  return best;
}
/** 한 틱: 미뤄 둔 말을 하고, 총구가 동료를 오래 향하는지 본다. */
export function stepFriend(w: World): void {
  const S = w.squad; for (const c of S.cries) if (w.t >= c.at) { const a = w.actors[c.id]; if (a.hp > 0 && !a.zap) { a.talkT = -9; w.say(a, c.k, true); } } S.cries = S.cries.filter((c) => w.t < c.at);
  if ((S.look = (S.look ?? 0) + DT) < 0.1) return; const dt = S.look; S.look = 0;
  for (const a of w.actors) { if (!a.man || a.hp <= 0) continue; const g = w.gunOf(a), b = g && !bladed(g.id) && g.id !== "spray" && !a.run && a.swap <= 0 && !a.climb && !a.rope && a.rung === undefined ? inSights(w, a, 4.5) : null, was = S.muzzle.get(a.id) ?? 0; if (!b || b.side !== "cop" || b.man || hot(w, b)) { S.muzzle.set(a.id, Math.max(was < 0 ? was + dt : 0, was < 0 ? -99 : 0)); continue; } const v = was + dt; if (v > 1.7 && b.stun <= 0) { S.muzzle.set(a.id, -14); w.say(b, "muzzle", true); } else S.muzzle.set(a.id, v); }
}
export type Cry = { id: number; at: number; k: Line };
