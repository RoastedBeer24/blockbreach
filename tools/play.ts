// 화면 없이 임무를 끝까지 해 보는 봇. 팀에게 방마다 진입을 시키고 결과를 잰다.
//   npx tsx tools/play.ts [판 수] [첫 씨앗] [0=혼자서는 안 쏨, 1=나도 쏨] [자세히]
import { RADIO } from "../src/sim/talk";
import { KIT } from "../src/sim/arms";
import { takeProof } from "../src/sim/deal";
import { setFan } from "../src/sim/fumes";
import { command } from "../src/sim/squad";
import { dist2, dist3, v3, yawTo } from "../src/sim/math";
import { DT, IDLE, World } from "../src/sim/world";

const LEVEL = (process.env.LEVEL ?? "normal") as "easy" | "normal" | "hard";
const n = +(process.argv[2] ?? 10), s0 = +(process.argv[3] ?? 1), fight = process.argv[4] !== "0", loud = !!process.argv[5];
const sum: Record<string, number> = {};
for (let s = s0; s < s0 + n; s++) {
  const w = new World(process.env.MAP ?? "house", KIT, s, (process.env.FROM ?? "front") as "front", LEVEL, [], "나", (process.env.MODE ?? "normal") as "normal"), me = w.me, t0 = performance.now(); let worst = 0, stuck = 0, took = 0;
  const foes = w.actors.filter((a) => a.side === "sus").length, civs = w.actors.filter((a) => a.side === "civ").length;
  const step = (f?: (a: typeof me) => void) => {
    const q = performance.now();
    // 눈에 보이는 적은 겨누어 쏜다
    const foe = fight ? w.actors.find((b) => b.side === "sus" && b.hp > 0 && b.pose === "stand" && w.gunOf(b) && w.sees(me, b, 3.2, 14)) : undefined, inp = { ...IDLE, yaw: me.yaw, pitch: me.pitch };
    if (foe && foe.grab >= 0) { inp.yaw = yawTo(me.x, me.z, foe.x, foe.z); if (s % 2) command(w, { k: "snipe", id: foe.id }); else w.shout(me); if (dist2(me, foe) < 2.6) inp.mz = 1; } // 인질범: 홀수 판은 팀에게 쏘라 하고, 짝수 판은 말로 푼다
    else if (foe) { const e = w.eye(me), c = w.chest(foe); inp.yaw = yawTo(e.x, e.z, c.x, c.z); inp.pitch = Math.atan2(c.y - e.y, dist2(e, c)); inp.ads = true; if (!w.crush && w.t - foe.warned > 6) w.shout(me); const near = w.actors.some((m) => m.side === "cop" && m !== me && m.hp > 0 && dist2(m, me) < dist2(foe, me) && Math.abs(Math.atan2(Math.sin(yawTo(e.x, e.z, m.x, m.z) - inp.yaw), Math.cos(yawTo(e.x, e.z, m.x, m.z) - inp.yaw))) * dist2(m, me) < 0.55); /* 동료가 사선에 있으면 쏘지 않는다 */ inp.fire = !near && (w.crush || w.t - foe.threat < 1) && Math.floor(w.t * 4) % 2 === 0; }
    w.step(inp); if (w.actors.some((a) => a.grab >= 0)) took = 1; if (!foe || ((w.map.def.id === "cold" || w.map.def.id === "bank") && foe.grab < 0 && w.t - foe.threat > 2.5)) f?.(me);
    for (const e of w.ev) { if (loud && e.t === "radio") console.log(`  ${w.t.toFixed(1)} [본부] ${RADIO[e.k][e.i]}`); if (loud && (e.t === "say" || (e.t === "ui" && e.text))) console.log(`  ${w.t.toFixed(1)} ${e.t === "say" ? `[${w.actors[e.id].name}${e.id} ${w.roomName(w.roomOf(w.actors[e.id]))}] ` : "* "}${e.text}`); }
    w.ev.length = 0; worst = Math.max(worst, performance.now() - q);
  };
  const run = (sec: number, f?: (a: typeof me) => void, until?: () => boolean) => { for (let i = 0; i < sec / DT && w.phase === "play"; i++) { step(f); if (until?.()) return true; } return false; };
  const goto = (x: number, y: number, z: number, sec = 25) => { const p = v3(x, y, z); if (!run(sec, (a) => { w.go(a, p, 2.5, 0.4); w.move(a); }, () => dist2(me, p) < 0.6 && Math.abs(me.y - y) < 0.7)) { if (w.phase === "play") { stuck++; if (loud) console.log("  막힘", p, `나 ${me.x.toFixed(2)},${me.y.toFixed(2)},${me.z.toFixed(2)}`); } } };
  // 옆문으로 들어가 방을 차례로 확보한다
  const D = w.sp.doors, at = (nm: string) => D.find((d) => d.def.name === nm)!;
  const cold = w.map.def.id === "cold", dye = w.map.def.id === "dye", bank = w.map.def.id === "bank" || dye, sweep = (l: number[][]) => { for (const [x, y, z] of l) { goto(x, y, z); run(2.5); for (const b of w.actors) if (w.canCuff(b) && Math.abs(b.y - me.y) < 1 && dist3(b, me) < 11) { command(w, { k: "cuff", id: b.id }); run(14, undefined, () => !w.canCuff(b)); } command(w, { k: "follow" }); } };
  if (cold) sweep([[12.2, 0, 24], [10.5, 0, 21.2], [10.5, 0, 18.4], [5.5, 0, 15.9], [17.4, 0, 16.2], [14.5, 0, 14.6], [14.6, 0, 12.6], [5.4, 0, 12.6], [2.6, 0, 9.2], [10, 0, 9.2], [16.9, 0, 9.2], [16.9, 0, 5.7], [11.5, 0, 5.7], [3, 0, 3]]);
  const BANK: [string, number, number, number][] = [["상담실 2 문", 8, 0, 16.3], ["상담실 3 문", 8, 0, 20.7], ["회의실 문", 30, 0, 24.4], ["창구 동쪽 문", 29.7, 0, 15], ["상담실과 창구 사이 문", 8, 0, 11.7], ["창구 뒷문", 19, 0, 10.5], ["경비실 문", 16.5, 0, 7.6], ["전산실 문", 23.5, 0, 7.6], ["휴게실 문", 31, 0, 7.6], ["차고 안문", 10.6, 0, 7.6], ["1층 동쪽 계단문", 33, 0, 8.4], ["지점장실 뒷문", 33, 0, 13], ["지하 동쪽 계단문", 32.2, -3, 11.7], ["대여 금고실 문", 30, -3, 17], ["현금 분류실 문", 21, -3, 18.9], ["금고 앞 홀 문", 25.4, -3, 10.6], ["기계실 문", 17.4, -3, 7.6], ["탈의실 문", 28.4, -3, 7.6], ["감시실 문", 16.4, -3, 8.4], ["지하 북쪽 계단문", 37.4, -3, 7.6], ["2층 북쪽 계단문", 37.4, 3, 5.4], ["임원실 문", 28.5, 3, 7.6], ["자료실 문", 15.4, 3, 7.6], ["탕비실 문", 4.5, 3, 7.6], ["대출 사무실 문", 3.4, 3, 8.4], ["사무 공간 서쪽 문", 12, 3, 8.4], ["서쪽 회랑 문", 8.5, 3, 13], ["기록실 문", 8, 3, 23.4], ["교육실 앞문", 30, 3, 17]];
  const MAIN: [string, number, number, number][] = [["작업장 정문", 23.4, 0, 23], ["작업장과 복도 남쪽 문", 36, 0, 18.4], ["1층 동쪽 계단문", 39, 0, 19.6], ["탈의실 문", 39, 0, 15.2], ["경비실 문", 39, 0, 10.7], ["정비실 문", 39.1, 0, 9.5], ["염료실 문", 29, 0, 9.5], ["보일러실 문", 21, 0, 9.5]], UNDER: typeof MAIN = [["지하 북쪽 계단문", 35.5, -3, 7.6], ["환기실 문", 44, -3, 9.9], ["건조실 문", 37.6, -3, 9.9], ["제조실 문", 25, -3, 9.9], ["제조실과 포장실 사이 문", 30, -3, 19.4], ["잠긴 방 문", 39, -3, 19.4], ["집수실 문", 23, -3, 9.5]], HIGH: typeof MAIN = [["2층 동쪽 계단문", 41, 3, 19.6], ["기록실 문", 39, 3, 15.2], ["경리실 문", 39, 3, 10.7], ["사장실 문", 39.1, 3, 9.5], ["북쪽 통로 문", 38, 3, 9.55], ["도안실 문", 21, 3, 9.5], ["견본실 문", 29, 3, 9.5]], DORM: typeof MAIN = [["다리 북쪽 문", 42.2, 3, 20.8], ["다리 남쪽 문", 42.2, 3, 26], ["숙소 1 문", 46.3, 3, 31.5], ["숙소 2 문", 51.5, 3, 31.5], ["숙소 3 문", 42.5, 3, 31.5], ["기숙동 2층 계단문", 47, 3, 31.5], ["기숙동 1층 계단문", 47, 0, 33.5], ["부엌 문", 51, 0, 31.5], ["식당 문", 44.4, 0, 31.5], ["샤워실 문", 42.5, 0, 31.5]], STORE: typeof MAIN = [["창고 북문", 13.4, 0, 27], ["창고와 하역장 사이 문", 17.8, 0, 36.5], ["창고 사무실 문", 4.6, 0, 38.5], ["창고 계단문", 8, 0, 29.5]], DOCK: typeof MAIN = [["하역장 쪽문", 16, 0, 42.9], ["창고 사무실 문", 4.6, 0, 38.5], ["창고와 하역장 사이 문", 17.8, 0, 38.5], ["창고 계단문", 8, 0, 29.5]];
  const DYE: typeof MAIN = (w.from as string) === "dock" ? [...DOCK, ...MAIN, ...UNDER, ...HIGH, ...DORM] : (w.from as string) === "drain" ? [["맨홀 밑 문", 5.6, -3, 7.5], ["배수로 문", 16, -3, 9.75], ...UNDER.slice(1), UNDER[0], ...MAIN.slice(1), ...HIGH, ...DORM, ...STORE] : [...MAIN, ...UNDER, ...HIGH, ...DORM, ...STORE];
  if (bank && !dye && w.from === "front") { goto(17.5, 0, 29.4, 60); run(2); command(w, { k: "door", door: at("정문 왼쪽").i, how: s % 2 ? "bang" : "open", hold: false }); run(20, undefined, () => !w.squad.groups.length); run(3); command(w, { k: "follow" }); sweep([[17.5, 0, 26], [12, 0, 21], [27, 0, 21], [19, 0, 16.4]]); }
  const visit: [string, number, number, number][] = dye ? DYE : bank ? (w.from === "roof" ? [["옥상 문", 37.4, 6, 8], ...BANK.slice(21), ["2층 북쪽 계단문", 36.4, 3, 7.6], ...BANK.slice(0, 20)] : BANK) : cold ? [["1층 복도 문", 19, 0, 9.2], ["냉동실 문", 23.1, 0, 9.3], ["냉장실 문", 29, 0, 9.3], ["휴게실 문", 22.3, 0, 9.1], ["탈의실 문", 27.4, 0, 9.1], ["휴게실과 사무소 사이 문", 23.3, 0, 13.6], ["기계실 문", 27.4, 0, 14.25], ["1층 계단문", 30.4, 0, 9.2], ["2층 계단문", 30.4, 3, 11.3], ["자료실 문", 23.1, 3, 9.3], ["관제실 문", 24, 3, 9.1], ["소장실 문", 22.2, 3, 13.9], ["경리실 문", 27.4, 3, 13.8], ["철제 통로 문", 21, 3, 9.2]] : [["차고 옆문", -1.4, 0, 12.2], ["차고 안문", 4.7, 0, 10.2], ["부엌문", 8.2, 0, 4.6], ["서재문", 8.4, 0, 4.8], ["화장실문", 8.5, 0, 2.4], ["침실문", 8.3, 3, 4.6], ["안방문", 8.3, 3, 6], ["욕실문", 12.6, 3, 4.2], ["아이 방문", 7.2, 3, 3.6], ["놀이방문", 7.6, 3, 8.8], ["옷방문", 7.6, 3, 9.2]];
  for (const [nm, x, y, z] of visit) {
    if (w.phase !== "play") break;
    goto(x, y, z); run(1.5);
    if (Math.abs(at(nm).to) < 0.5) command(w, { k: "door", door: at(nm).i, how: ["open", "bang", "ram"][(s + visit.findIndex((v) => v[0] === nm)) % 3] as "open", hold: false }); else command(w, { k: "follow" });
    run(22, undefined, () => !w.squad.groups.length); run(2);
    for (const b of w.actors) if (w.canCuff(b) && Math.abs(b.y - me.y) < 1 && dist3(b, me) < 13) { command(w, { k: "cuff", id: b.id }); run(14, undefined, () => !w.canCuff(b)); }
    if (nm === "환기실 문" && w.fumes) { goto(47.9, -3, 13); setFan(w, true); run(1); command(w, { k: "follow" }); goto(44, -3, 9.8); run(46); }
    command(w, { k: "follow" }); if (nm === "차고 안문") { goto(8, 0, 9.8); goto(11, 0, 9); goto(12, 0, 8); run(3); for (const b of w.actors) if (w.canCuff(b) && b.y < 1) { command(w, { k: "cuff", id: b.id }); run(14, undefined, () => !w.canCuff(b)); } command(w, { k: "follow" }); }
  }
  if (cold) sweep([[18.9, 3, 9], [18.9, 3, 1.2], [3, 3, 0.95]]);
  for (const b of w.actors) if (w.phase === "play" && w.canCuff(b)) { goto(b.x, b.y, b.z); command(w, { k: "cuff", id: b.id }); run(20, undefined, () => !w.canCuff(b)); }
  // 훑고 지나간 뒤 방을 옮긴 이가 있으면 사람처럼 되돌아가 찾는다
  for (const b of w.actors) if (w.phase === "play" && b.side === "sus" && !b.safe && b.hp > 0) { command(w, { k: "follow" }); const p = v3(b.x, b.y, b.z); run(25, (a) => { w.go(a, p, 2, 0.4); w.move(a); }, () => dist2(me, p) < 1 && Math.abs(me.y - p.y) < 0.7); run(3); if (w.canCuff(b)) { command(w, { k: "cuff", id: b.id }); run(20, undefined, () => !w.canCuff(b)); } }
  // 진압: 아직 못 찾은 사람과 남은 적을 사람처럼 더 찾아다닌다
  for (let k = 0; (w.crush || bank) && k < (bank ? 20 : 6) && w.phase === "play"; k++) { const b = w.actors.find((q) => q.side === "sus" && !q.safe && q.hp > 0 && !q.nest) ?? w.actors.find((q) => q.side === "civ" && !q.safe && q.hp > 0); if (!b) break; command(w, { k: "follow" }); const p = v3(b.x, b.y, b.z); run(25, (a) => { w.go(a, p, 2, 0.4); w.move(a); }, () => dist2(me, p) < 1.2 && Math.abs(me.y - p.y) < 0.7); run(2); if (w.canCuff(b) && dist3(b, me) < 1.8) { w.cuff(b, me); run(1); } }
  w.deal?.proofs.forEach((p, i) => { if (w.phase !== "play" || p.state !== "there") return; const n = w.nav.near(p.x, p.y - 0.8, p.z, 9); if (n >= 0) goto(w.nav.x[n], w.nav.y[n], w.nav.z[n], 60); if (dist3(me, p) < 2.6) takeProof(w, i); else if (loud) console.log("  증거를 못 집음", p, me.x, me.y, me.z); });
  run(1);
  // 가구에 숨은 이는 팀원에게 그 방을 수색하게 해 끌어낸다
  for (const b of w.actors) if (w.phase === "play" && b.nest && b.hp > 0) { const r = w.roomOf(b); goto(b.nest.x, b.y, b.nest.z); command(w, { k: "task", what: "search", room: r }); run(40, undefined, () => !b.nest); run(4); }
  for (const b of w.actors) if (w.phase === "play" && w.canCuff(b)) { goto(b.x, b.y, b.z); command(w, { k: "cuff", id: b.id }); run(20, undefined, () => !w.canCuff(b)); } // 그사이 풀려난 인질도 데려온다
  const left = w.actors.filter((a) => a.side === "sus" && !a.safe && a.hp > 0), S = w.stats;
  console.log(`씨앗 ${s}: ${w.phase} ${w.t.toFixed(0)}초 용의자 ${foes} (체포 ${S.arrests} 사살 ${S.kills} 중상 ${S.downs} 인질해방 ${S.freed} 남음 ${left.map((a) => `${a.model}:${a.brain!.mode}:${a.pose}@${w.roomName(w.roomOf(a))}`).join(",")}) 민간인 ${civs} (확보 ${S.civSafe} 사망 ${S.civDead} 피격 ${S.civHurt}) 대원 손실 ${S.mates} 체력 ${me.hp.toFixed(0)} 부당 ${S.bad} 남은 탄 ${w.actors.filter((a) => a.side === "cop" && a.hp > 0 && a.guns[0]).map((a) => a.guns[0]!.load + a.guns[0]!.mags.reduce((p, q) => p + q, 0)).join(",")} 막힘 ${stuck} | 최악 한 틱 ${worst.toFixed(1)}ms 전체 ${(performance.now() - t0).toFixed(0)}ms`);
  for (const [k, v] of Object.entries({ [w.phase]: 1, arrests: S.arrests, kills: S.kills, downs: S.downs, mates: S.mates, freed: S.freed, hostage: took, civDead: S.civDead, bad: S.bad, stuck, left: left.length })) sum[k] = (sum[k] ?? 0) + v;
}
console.log(sum);
