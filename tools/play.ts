// 화면 없이 임무를 끝까지 해 보는 봇. 팀에게 방마다 진입을 시키고 결과를 잰다.
//   npx tsx tools/play.ts [판 수] [첫 씨앗] [0=혼자서는 안 쏨, 1=나도 쏨] [자세히]
import { RADIO } from "../src/sim/talk";
import { KIT } from "../src/sim/arms";
import { command } from "../src/sim/squad";
import { dist2, dist3, v3, yawTo } from "../src/sim/math";
import { DT, IDLE, World } from "../src/sim/world";

const LEVEL = (process.env.LEVEL ?? "normal") as "easy" | "normal" | "hard";
const n = +(process.argv[2] ?? 10), s0 = +(process.argv[3] ?? 1), fight = process.argv[4] !== "0", loud = !!process.argv[5];
const sum: Record<string, number> = {};
for (let s = s0; s < s0 + n; s++) {
  const w = new World("house", KIT, s, "front", LEVEL), me = w.me, t0 = performance.now(); let worst = 0, stuck = 0, took = 0;
  const foes = w.actors.filter((a) => a.side === "sus").length, civs = w.actors.filter((a) => a.side === "civ").length;
  const step = (f?: (a: typeof me) => void) => {
    const q = performance.now();
    // 눈에 보이는 적은 겨누어 쏜다
    const foe = fight ? w.actors.find((b) => b.side === "sus" && b.hp > 0 && b.pose === "stand" && w.gunOf(b) && w.sees(me, b, 3.2, 14)) : undefined, inp = { ...IDLE, yaw: me.yaw, pitch: me.pitch };
    if (foe && foe.grab >= 0) { inp.yaw = yawTo(me.x, me.z, foe.x, foe.z); if (s % 2) command(w, { k: "snipe", id: foe.id }); else w.shout(me); if (dist2(me, foe) < 2.6) inp.mz = 1; } // 인질범: 홀수 판은 팀에게 쏘라 하고, 짝수 판은 말로 푼다
    else if (foe) { const e = w.eye(me), c = w.chest(foe); inp.yaw = yawTo(e.x, e.z, c.x, c.z); inp.pitch = Math.atan2(c.y - e.y, dist2(e, c)); inp.ads = true; if (w.t - foe.warned > 6) w.shout(me); inp.fire = w.t - foe.threat < 1 && Math.floor(w.t * 4) % 2 === 0; }
    w.step(inp); if (w.actors.some((a) => a.grab >= 0)) took = 1; if (!foe) f?.(me);
    for (const e of w.ev) { if (loud && e.t === "radio") console.log(`  ${w.t.toFixed(1)} [본부] ${RADIO[e.k][e.i]}`); if (loud && (e.t === "say" || (e.t === "ui" && e.text))) console.log(`  ${w.t.toFixed(1)} ${e.t === "say" ? `[${w.actors[e.id].name}${e.id} ${w.roomName(w.roomOf(w.actors[e.id]))}] ` : "* "}${e.text}`); }
    w.ev.length = 0; worst = Math.max(worst, performance.now() - q);
  };
  const run = (sec: number, f?: (a: typeof me) => void, until?: () => boolean) => { for (let i = 0; i < sec / DT && w.phase === "play"; i++) { step(f); if (until?.()) return true; } return false; };
  const goto = (x: number, y: number, z: number, sec = 25) => { const p = v3(x, y, z); if (!run(sec, (a) => { w.go(a, p, 2.5, 0.4); w.move(a); }, () => dist2(me, p) < 0.6 && Math.abs(me.y - y) < 0.7)) { if (w.phase === "play") { stuck++; if (loud) console.log("  막힘", p); } } };
  // 옆문으로 들어가 방을 차례로 확보한다
  const D = w.sp.doors, at = (nm: string) => D.find((d) => d.def.name === nm)!;
  const visit: [string, number, number, number][] = [["차고 옆문", -1.4, 0, 12.2], ["차고 안문", 4.7, 0, 10.2], ["부엌문", 8.2, 0, 4.6], ["서재문", 8.4, 0, 4.8], ["화장실문", 8.5, 0, 2.4], ["침실문", 8.3, 3, 4.6], ["안방문", 8.3, 3, 6], ["욕실문", 12.6, 3, 4.2], ["아이 방문", 7.2, 3, 3.6], ["놀이방문", 7.6, 3, 8.8], ["옷방문", 7.6, 3, 9.2]];
  for (const [nm, x, y, z] of visit) {
    if (w.phase !== "play") break;
    goto(x, y, z); run(1.5);
    if (Math.abs(at(nm).to) < 0.5) command(w, { k: "door", door: at(nm).i, how: ["open", "bang", "ram"][(s + visit.findIndex((v) => v[0] === nm)) % 3] as "open", hold: false }); else command(w, { k: "follow" });
    run(22, undefined, () => !w.squad.groups.length); run(2);
    for (const b of w.actors) if (w.canCuff(b) && Math.abs(b.y - me.y) < 1 && dist3(b, me) < 13) { command(w, { k: "cuff", id: b.id }); run(14, undefined, () => !w.canCuff(b)); }
    command(w, { k: "follow" }); if (nm === "차고 안문") { goto(8, 0, 9.8); goto(11, 0, 9); goto(12, 0, 8); run(3); for (const b of w.actors) if (w.canCuff(b) && b.y < 1) { command(w, { k: "cuff", id: b.id }); run(14, undefined, () => !w.canCuff(b)); } command(w, { k: "follow" }); }
  }
  for (const b of w.actors) if (w.phase === "play" && w.canCuff(b)) { goto(b.x, b.y, b.z); command(w, { k: "cuff", id: b.id }); run(20, undefined, () => !w.canCuff(b)); }
  // 훑고 지나간 뒤 방을 옮긴 이가 있으면 사람처럼 되돌아가 찾는다
  for (const b of w.actors) if (w.phase === "play" && b.side === "sus" && !b.safe && b.hp > 0) { command(w, { k: "follow" }); const p = v3(b.x, b.y, b.z); run(25, (a) => { w.go(a, p, 2, 0.4); w.move(a); }, () => dist2(me, p) < 1 && Math.abs(me.y - p.y) < 0.7); run(3); if (w.canCuff(b)) { command(w, { k: "cuff", id: b.id }); run(20, undefined, () => !w.canCuff(b)); } }
  // 가구에 숨은 이는 팀원에게 그 방을 수색하게 해 끌어낸다
  for (const b of w.actors) if (w.phase === "play" && b.nest && b.hp > 0) { const r = w.roomOf(b); goto(b.nest.x, b.y, b.nest.z); command(w, { k: "task", what: "search", room: r }); run(40, undefined, () => !b.nest); run(4); }
  for (const b of w.actors) if (w.phase === "play" && w.canCuff(b)) { goto(b.x, b.y, b.z); command(w, { k: "cuff", id: b.id }); run(20, undefined, () => !w.canCuff(b)); } // 그사이 풀려난 인질도 데려온다
  const left = w.actors.filter((a) => a.side === "sus" && !a.safe && a.hp > 0), S = w.stats;
  console.log(`씨앗 ${s}: ${w.phase} ${w.t.toFixed(0)}초 용의자 ${foes} (체포 ${S.arrests} 사살 ${S.kills} 중상 ${S.downs} 인질해방 ${S.freed} 남음 ${left.map((a) => `${a.model}:${a.brain!.mode}:${a.pose}@${w.roomName(w.roomOf(a))}`).join(",")}) 민간인 ${civs} (확보 ${S.civSafe} 사망 ${S.civDead} 피격 ${S.civHurt}) 대원 손실 ${S.mates} 체력 ${me.hp.toFixed(0)} 부당 ${S.bad} 막힘 ${stuck} | 최악 한 틱 ${worst.toFixed(1)}ms 전체 ${(performance.now() - t0).toFixed(0)}ms`);
  for (const [k, v] of Object.entries({ [w.phase]: 1, arrests: S.arrests, kills: S.kills, downs: S.downs, mates: S.mates, freed: S.freed, hostage: took, civDead: S.civDead, bad: S.bad, stuck, left: left.length })) sum[k] = (sum[k] ?? 0) + v;
}
console.log(sum);
