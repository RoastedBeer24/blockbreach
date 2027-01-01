// 소리를 파형으로 그려 크기를 잰다. 스피커 없이도 무엇이 무엇보다 큰지 알 수 있다.
//   npm run sound         지금 크기와 바라는 크기를 나란히 적는다 (빌드한 게임으로)
//   npm run sound -- fit  바라는 크기가 되도록 곱할 값(MIX)을 셈해 적는다
import { createRequire } from "node:module";
const at = (d) => `{x:0,y:1.6,z:${-d}}`;
/** [이름, 부르는 코드, 바라는 크기(가장 큰 0.1초의 dB), MIX의 이름] */
export const LIST = [
  ["섬광탄 3m", `s.bang(${at(3)},false)`, -9, "bang"], ...[["m4a1", -10], ["r870", -10], ["r870bb", -14], ["vks", -24], ["mp5a5", -13], ["glock17", -13], ["hk416", -9.5], ["rattler", -11], ["mp7", -14], ["benelli", -10], ["p320", -13], ["usp45", -12.5]].map(([g, v]) => [`내 ${g}`, `s.shot("${g}",{gain:.8})`, v, `shot.${g}`]), ...[["wasr10", -13], ["m500", -13], ["m10", -16]].map(([g, v]) => [`적 ${g} 4m`, `s.shot("${g}",{p:${at(4)},gain:.9})`, v, `shot.${g}`]),
  ["적 wasr10 12m 벽 너머", `s.shot("wasr10",{p:${at(12)},gain:.9,muffle:true})`, -25], ["소음기 단 mp5", `s.shot("mp5a5",{gain:.8},true)`, -23, "quiet"], ["테이저", `s.shot("taser7",{gain:.8})`, -26, "taser7"], ["줄 쏘기", `s.shot("bola",{gain:.8})`, -23, "shot.bola"], ["줄 감김 4m", `s.small("lash",{p:${at(4)}})`, -30, "lash"], ["야광봉 꺾기", `s.small("crack")`, -33, "crack"], ["감전 3m", `s.zap("tick",{p:${at(3)}})`, -26, "zap"],
  ["고무탄 3m", `s.sting(${at(3)},false)`, -13, "sting"], ["문 폭파 4m", `s.blast(${at(4)},false)`, -9, "blast"], ["가스 뿜기 3m", `s.hiss(${at(3)},false)`, -34, "hiss"], ["남의 기침 3m", `s.cough(4,1,${at(3)},false)`, -29, "cough"],
  ["걷어차기 1m", `s.door("kick",${at(1)},false)`, -17, "door.hit"], ["유리 깨짐 3m", `s.glass(true,${at(3)},false)`, -20, "pane"], ["외치는 말 3m", `s.voice("경찰이다! 손 들어!",3,true,{p:${at(3)}})`, -21, "voice"], ["보통 말 3m", `s.voice("이제 괜찮아요",3,false,{p:${at(3)}})`, -26],
  ["장전 m4a1", `s.reload("m4a1",false)`, -27, "reload"], ["장전 mp5a5", `s.reload("mp5a5",false)`, -27], ["문 열기 2m", `s.door("open",${at(2)},false)`, -31, "door.open"], ["문 닫기 2m", `s.door("close",${at(2)},false)`, -28, "door.close"], ["문 살짝 2m", `s.door("peek",${at(2)},false)`, -36, "door.peek"], ["잠긴 문 1m", `s.door("locked",${at(1)},false)`, -30, "door.locked"],
  ["남이 뛰는 발 5m", `s.step("wood",true,{p:${at(5)},gain:1.6})`, -28], ["남이 걷는 발 5m", `s.step("wood",false,{p:${at(5)},gain:1.6})`, -37, "step"], ["남이 걷는 발 8m 벽 너머", `s.step("wood",false,{p:${at(8)},gain:1.6,muffle:true})`, -46], ["팀원이 걷는 발 5m", `s.step("wood",false,{p:${at(5)},gain:.4},true)`, -48], ["내가 걷는 발", `s.step("wood",false,{gain:.38})`, -34], ["내가 뛰는 발", `s.step("wood",true,{gain:.38})`, -28], ["넘기", `s.climb({gain:.8})`, -30, "climb"], ["내려서기", `s.land(1,{gain:.8})`, -27, "land"],
  ...Object.entries({ page: -34, flush: -32, rope: -34, hook: -31, hit: -26, armor: -25, thud: -24, knock: -24, slash: -27, swing: -34, rack: -25, shell: -29, port: -28, mag: -29, empty: -30, swap: -36, cuff: -30, bandage: -35, bounce: -30, throw: -35, glass: -26, case: -40, click: -38, hum: -42, lid: -37, lidShut: -30, drip: -42, pour: -35, glug: -37, cup: -38, sip: -37, pop: -32, cap: -38, beep: -38, motor: -38, thunk: -28, power: -28, ding: -30, ui: -42, breath: -40, spray: -36, splat: -34, plate: -20, creak: -28, pickt: -37, roll: -40, fit: -33, screw: -33, strap: -34, order: -40, ok: -32, bad: -34 }).map(([k, v]) => [k, `s.small("${k}",{})`, v, k]),
];
export async function measure(p, raw = false) {
  return p.evaluate(async ({ L, raw }) => {
    const Real = OfflineAudioContext, A = window.AudioContext, keep = { ...bb.MIX }, o = []; if (raw) for (const k of Object.keys(bb.MIX)) delete bb.MIX[k];
    for (const [name, code] of [["고요", ""], ...L]) { let db = 0, pk = 0; const N = 3; for (let t = 0; t < N; t++) { const ac = new Real(2, 44100 * 2.6, 44100); Object.defineProperty(ac, "state", { get: () => "running" }); window.AudioContext = function () { return ac; }; const s = new bb.Sound(); s.volume = 0.8; s.start(); await s.ready; new Function("s", code)(s); const b = await ac.startRendering(), l = b.getChannelData(0), r = b.getChannelData(1); let m = 0; for (let i = 0; i + 4410 < l.length; i += 1470) { let e = 0; for (let j = 0; j < 4410; j++) e += l[i + j] ** 2 + r[i + j] ** 2; m = Math.max(m, Math.sqrt(e / 8820)); } for (const v of l) pk = Math.max(pk, Math.abs(v)); db += 20 * Math.log10(m + 1e-7); } o.push({ name, db: db / N, pk }); }
    window.AudioContext = A; Object.assign(bb.MIX, keep); return o;
  }, { L: LIST.map((q) => q.slice(0, 2)), raw });
}
/** 크기의 차례: 어긋난 것을 적어 돌려준다. */
export function wrong(R) {
  const g = Object.fromEntries(R.map((q) => [q.name, q])), bad = R.filter((q) => q.pk >= 1).map((q) => `${q.name} 찢어짐`), over = (a, b, by) => { if (g[a].db < g[b].db + by) bad.push(`${a}(${g[a].db.toFixed(0)}) ≤ ${b}(${g[b].db.toFixed(0)})`); };
  for (const s of ["m4a1", "r870", "mp5a5", "glock17"]) { over(`내 ${s}`, "외치는 말 3m", 4); over(`내 ${s}`, "소음기 단 mp5", 5); } over("외치는 말 3m", "장전 m4a1", 2); over("걷어차기 1m", "문 열기 2m", 6); over("장전 m4a1", "sip", 4); over("남이 뛰는 발 5m", "남이 걷는 발 5m", 2); over("남이 걷는 발 5m", "고요", 12); over("남이 걷는 발 8m 벽 너머", "고요", 5); over("문 열기 2m", "고요", 15); over("남이 걷는 발 5m", "팀원이 걷는 발 5m", 8); over("적 wasr10 4m", "적 wasr10 12m 벽 너머", 5); return bad;
}
if (process.argv[1]?.endsWith("loud.mjs")) {
  const { chromium } = createRequire(import.meta.url)("playwright"), b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), p = await b.newPage({ viewport: { width: 200, height: 120 } }); p.on("pageerror", (e) => console.log("오류", String(e).slice(0, 300))); await p.goto(`file://${process.cwd()}/dist/index.html?test&map=hq`); await p.waitForFunction(() => window.bb && !window.bb.busy, null, { timeout: 90000 });
  const fit = process.argv.includes("fit"), R = await measure(p, fit), g = Object.fromEntries(R.map((q) => [q.name, q]));
  if (fit) console.log(JSON.stringify(Object.fromEntries(LIST.filter((q) => q[3]).map(([n, , v, k]) => [k, +(10 ** ((v - g[n].db) / 20)).toPrecision(2)])))); else { for (const q of R) { const L = LIST.find((l) => l[0] === q.name); console.log(q.name.padEnd(22), q.db.toFixed(0).padStart(4), L ? `바람 ${L[2]}` : "", `꼭대기 ${q.pk.toFixed(2)}`); } console.log("어긋남:", wrong(R).join(", ") || "없음"); } await b.close();
}
