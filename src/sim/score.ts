// 임무 평가. 일반은 되도록 살려서 잡을수록 높고, 진압은 어떻게 제압했든 같다.
import type { World } from "./world";
export interface Score { grade: string; points: number; rows: [string, string, number][] }
export function score(w: World): Score {
  const s = w.stats, sus = w.actors.filter((a) => a.side === "sus").length, civ = w.actors.filter((a) => a.side === "civ").length, done = w.phase === "clear", D = w.deal, k = D ? 0.8 : 1, rows: Score["rows"] = [];
  const add = (n: string, v: string, p: number) => rows.push([n, v, p]);
  add("임무 완료", done ? "성공" : "실패", done ? 40 * k : 0); const C = w.crush ? (civ ? 20 : 0) : 30;
  // 진압에서는 어떻게 제압했든 같은 점수다. 체포하지 않아도 깎이지 않는다
  if (w.crush) { const n = s.arrests + s.downs + s.kills; add("제압", `${n} / ${sus}`, Math.round((n / Math.max(1, sus)) * (civ ? 40 : 60) * k)); }
  else { add("체포", `${s.arrests} / ${sus}`, Math.round((s.arrests / Math.max(1, sus)) * 30 * k)); add("제압 (중상)", `${s.downs}`, Math.round((s.downs / Math.max(1, sus)) * 18 * k)); add("사살", `${s.kills}`, Math.round((s.kills / Math.max(1, sus)) * 10 * k)); }
  if (civ || !w.crush) add("민간인 구조", `${s.civSafe} / ${civ}`, Math.round((s.civSafe / Math.max(1, civ)) * C * k));
  if (D) { const got = D.proofs.filter((p) => p.state === "got").length; add("증거 확보", `${got} / ${D.proofs.length}`, Math.round((got / D.proofs.length) * 20)); }
  if (s.freed) add("인질을 풀려나게 함", `${s.freed}`, 10 * s.freed);
  if (s.civDead) add("민간인 사망", `${s.civDead}`, -40 * s.civDead); { // 잘못 맞힌 것: 싸우는 중에 스친 것은 가볍게, 아닌 것은 무겁게, 죽인 것은 민간인 사망만큼
    const L = s.log, hurt = (side: "civ" | "cop") => L.filter((q) => q.side === side && !q.dead), cost = (q: (typeof L)[0]) => (q.soft ? (q.hot ? 4 : 8) : q.hot ? 8 : 18), civ = hurt("civ"), cop = hurt("cop"), dead = L.filter((q) => q.side === "cop" && q.dead);
    if (civ.length) add("민간인을 맞힘", `${civ.length}`, -civ.reduce((n, q) => n + cost(q), 0)); if (cop.length) add("동료를 맞힘", `${cop.length}`, -cop.reduce((n, q) => n + cost(q), 0)); if (dead.length) add("동료를 쏘아 쓰러뜨림", `${dead.length}`, -40 * dead.length);
  } if (s.bad) add("부당한 사격", `${s.bad}`, -15 * s.bad); if (s.saved) add("살린 사람", `${s.saved}`, 6 * s.saved); if (s.mates) add("대원 부상", `${s.mates}`, -8 * s.mates);
  const points = Math.max(0, Math.min(100, rows.reduce((a, r) => a + r[2], 0)));
  return { points, rows, grade: !done ? "F" : points >= 95 ? "S" : points >= 85 ? "A" : points >= 72 ? "B" : points >= 55 ? "C" : "D" };
}
