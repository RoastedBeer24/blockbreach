// 화면 없이 모텔 임무를 끝까지 해 보는 봇. 정문 판은 숙박부부터 보고, 옥상 판은 창과 문으로 함께 들어간다.
//   npx tsx tools/raid.ts [판 수] [첫 씨앗] [front|roof] [자세히]
import { RADIO } from "../src/sim/talk";
import { KIT } from "../src/sim/arms";
import { command } from "../src/sim/squad";
import { proofNear, readBook, takeProof } from "../src/sim/deal";
import { dist2, dist3, v3, yawTo } from "../src/sim/math";
import { DT, IDLE, World } from "../src/sim/world";

const LEVEL = (process.env.LEVEL ?? "normal") as "easy" | "normal" | "hard";
const n = +(process.argv[2] ?? 5), s0 = +(process.argv[3] ?? 1), from = (process.argv[4] ?? "front") as "front" | "roof", loud = !!process.argv[5], sum: Record<string, number> = {};
for (let s = s0; s < s0 + n; s++) {
  const w = new World("motel", KIT, s, from, LEVEL, [], "나", (process.env.MODE ?? "normal") as "normal"), me = w.me, D = w.deal!, t0 = performance.now(); let worst = 0, stuck = 0;
  const foes = w.actors.filter((a) => a.side === "sus").length, civs = w.actors.filter((a) => a.side === "civ").length;
  const step = (f?: () => void) => {
    const q = performance.now(), foe = w.actors.find((b) => b.side === "sus" && b.hp > 0 && b.pose === "stand" && w.gunOf(b) && w.sees(me, b, 3.2, 14)), inp = { ...IDLE, yaw: me.yaw, pitch: me.pitch };
    if (foe && foe.grab >= 0) { inp.yaw = yawTo(me.x, me.z, foe.x, foe.z); if (s % 2) command(w, { k: "snipe", id: foe.id }); else w.shout(me); if (dist2(me, foe) < 2.6) inp.mz = 1; }
    else if (foe) { const e = w.eye(me), c = w.chest(foe); inp.yaw = yawTo(e.x, e.z, c.x, c.z); inp.pitch = Math.atan2(c.y - e.y, dist2(e, c)); inp.ads = true; if (!w.crush && w.t - foe.warned > 6) w.shout(me); const near = w.actors.some((m) => m.side === "cop" && m !== me && m.hp > 0 && dist2(m, me) < dist2(foe, me) && Math.abs(Math.atan2(Math.sin(yawTo(e.x, e.z, m.x, m.z) - inp.yaw), Math.cos(yawTo(e.x, e.z, m.x, m.z) - inp.yaw))) * dist2(m, me) < 0.55); /* 동료가 사선에 있으면 쏘지 않는다 */ inp.fire = !near && (w.crush || w.t - foe.threat < 1) && Math.floor(w.t * 4) % 2 === 0; }
    w.step(inp); if (!foe) f?.(); const p = proofNear(w); if (p >= 0) takeProof(w, p);
    if (loud) for (const e of w.ev) if (e.t === "radio") console.log(`  ${w.t.toFixed(1)} [본부] ${RADIO[e.k][e.i]}`); else if (e.t === "say" || (e.t === "ui" && e.text)) console.log(`  ${w.t.toFixed(1)} ${e.t === "say" ? `[${w.actors[e.id].name}${e.id} ${w.roomName(w.roomOf(w.actors[e.id]))}] ` : "* "}${e.text}`); w.ev.length = 0; worst = Math.max(worst, performance.now() - q);
  };
  const run = (sec: number, f?: () => void, until?: () => boolean) => { for (let i = 0; i < sec / DT && w.phase === "play"; i++) { step(f); if (until?.()) return true; } return false; };
  const goto = (x: number, y: number, z: number, sec = 45, near = 0.6) => { const p = v3(x, y, z); if (!run(sec, () => { w.go(me, p, 2.6, 0.3); w.move(me); }, () => dist2(me, p) < near && Math.abs(me.y - y) < 0.7) && w.phase === "play") { stuck++; if (loud) console.log("  막힘", p, "지금", me.x.toFixed(1), me.y.toFixed(1), me.z.toFixed(1)); } };
  const bind = () => { for (let k = 0; k < 6; k++) { const b = w.actors.find((q) => w.canCuff(q) && Math.abs(q.y - me.y) < 1 && dist3(q, me) < 10 && !!w.nav.path(me, q, (i, side) => { const d = w.sp.doors[i]; return d.locked && side !== d.inner ? -1 : 1; })); if (!b) return; command(w, { k: "cuff", id: b.id }); run(12, undefined, () => !w.canCuff(b)); } };
  const breach = (door: number, how: "open" | "ram" | "bang") => { const d = w.sp.doors[door].def, side = d.axis === "x" ? (d.z < 6 ? 1 : -1) : 1; goto(d.x + (d.axis === "x" ? 1.9 : 0.8), d.y, d.z + side * 0.9); command(w, { k: "door", door, how, hold: false }); run(24, undefined, () => !w.squad.groups.length); run(1.5); bind(); command(w, { k: "follow" }); };
  const search = (room: number) => { for (const p of D.proofs) if (p.state === "there" && p.room === room) { const i = w.nav.near(p.x, w.map.def.rooms[Math.max(0, room)].y, p.z, 8); if (i >= 0) goto(w.nav.x[i], w.nav.y[i], w.nav.z[i], 20); } };
  const doorOf = (nm: string) => w.sp.doors.findIndex((d) => d.def.name === nm);
  if (from === "front") { run(4); { const d = w.sp.doors[doorOf("정문")]; if (d.wedged) { command(w, { k: "door", door: d.i, how: "ram", hold: false }); run(24, undefined, () => !w.squad.groups.length); command(w, { k: "follow" }); } } goto(9.6, 0, 10.4); run(2); bind(); breach(doorOf("사무실 문"), "open"); goto(16.2, 0, 10.4); readBook(w); command(w, { k: "follow" }); }
  else { // 옥상: 일당의 방 가운데 창에 고리가 있는 두 곳에 매달린다
    const l = D.stays.filter((q) => q.who === "gang").map((q) => ({ q, a: w.anchors.find((a) => Math.abs(a.x - q.g.x) < 0.4 && a.out === q.g.out)! })).filter((q) => q.a).slice(0, 2); w.squad.pick = 1; command(w, { k: "rope", anchor: l[0].a.i, hole: l[0].a.holes.findIndex((h) => h.y === l[0].q.g.y), how: s % 2 ? "bang" : "in" }); w.squad.pick = 2; if (l[1]) command(w, { k: "rope", anchor: l[1].a.i, hole: l[1].a.holes.findIndex((h) => h.y === l[1].q.g.y), how: "in" }); w.squad.pick = 0;
    if (!run(40, undefined, () => w.drops.length > 0 && w.drops.every((q) => q.stage === "ready"))) stuck++; command(w, { k: "go" }); run(12); const g = l[0].q.g; goto(g.x, g.y, 6, 60); command(w, { k: "follow" }); run(3); bind();
  }
  for (const st of [...D.stays].filter((q) => q.who !== "none").sort((a, b) => a.g.y - b.g.y || +(b.who === "gang") - +(a.who === "gang"))) { if (w.phase !== "play") break; breach(st.g.door, st.who === "gang" ? (["bang", "open", "ram"] as const)[s % 3] : "open"); run(1); const [x, z] = st.g.at(3.4, 2.6); if (w.actors.some((a) => (a.side === "civ" ? !a.safe && a.hp > 0 : w.canCuff(a)) && (w.roomOf(a) === st.g.room || w.roomOf(a) === st.g.bath))) { goto(x, st.g.y, z, 15); if (w.actors.some((a) => !a.safe && w.roomOf(a) === st.g.bath)) breach(st.g.door + 1, "open"); bind(); } search(st.g.room); }
  for (let k = 0; k < (w.crush ? 5 : 2); k++) for (const b of w.actors) if (w.phase === "play" && !b.safe && b.side !== "cop" && (b.hp > 0 || b.side === "sus")) { command(w, { k: "follow" }); run(35, () => { w.go(me, b, 2.4, 0.4); w.move(me); }, () => dist2(me, b) < 1.4 && Math.abs(me.y - b.y) < 0.7); run(2); if (w.crush && w.canCuff(b) && dist3(b, me) < 1.8) w.cuff(b, me); if (w.canCuff(b)) { command(w, { k: "cuff", id: b.id }); run(15, undefined, () => !w.canCuff(b)); if (w.canCuff(b)) w.cuff(b, me); } }
  for (const p of D.proofs) if (w.phase === "play" && p.state === "there") { const i = w.nav.near(p.x, Math.round(p.y / 3 - 0.15) * 3, p.z, 8); if (i >= 0) goto(w.nav.x[i], w.nav.y[i], w.nav.z[i], 50); }
  run(3); const S = w.stats, left = w.actors.filter((a) => !a.safe && a.side !== "cop" && a.hp > 0), got = D.proofs.filter((p) => p.state === "got").length, lost = D.proofs.filter((p) => p.state === "lost").length;
  console.log(`씨앗 ${s}: ${w.phase} ${w.t.toFixed(0)}초 용의자 ${foes} (체포 ${S.arrests} 사살 ${S.kills} 중상 ${S.downs}) 민간인 ${civs} (확보 ${S.civSafe} 사망 ${S.civDead}) 증거 ${got}/3 잃음 ${lost} 대원 손실 ${S.mates} 체력 ${me.hp.toFixed(0)} 부당 ${S.bad} 남은 탄 ${w.actors.filter((a) => a.side === "cop" && a.hp > 0 && a.guns[0]).map((a) => a.guns[0]!.load + a.guns[0]!.mags.reduce((p, q) => p + q, 0)).join(",")} 막힘 ${stuck} 남음 ${left.map((a) => `${a.model}:${a.brain?.mode ?? a.pose}@${w.roomName(w.roomOf(a))}/${a.x.toFixed(1)},${a.y.toFixed(1)},${a.z.toFixed(1)}`).join(" ")}${w.failWhy ? ` ${w.failWhy}` : ""} | 최악 ${worst.toFixed(0)}ms 전체 ${((performance.now() - t0) / 1000).toFixed(1)}초`);
  for (const [k, v] of Object.entries({ [w.phase]: 1, arrests: S.arrests, kills: S.kills, downs: S.downs, mates: S.mates, civDead: S.civDead, bad: S.bad, got, lost, stuck, left: left.length })) sum[k] = (sum[k] ?? 0) + v;
}
console.log(sum);
