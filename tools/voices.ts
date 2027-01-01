// 더빙의 대본을 목소리마다 적는다. 적은 글을 그대로 일레븐랩스(eleven_v4)에 읽히고, 받은 파일은 blockbreach-sounds/voice-raw에 이름대로 둔다.
//   npx tsx tools/voices.ts          모든 목소리의 글과 글자 수
//   npx tsx tools/voices.ts list     자를 때 쓰는 목록(json)을 blockbreach-sounds/voices.json에 적는다
import { writeFileSync } from "node:fs";
import { LINES, RADIO, type Line } from "../src/sim/talk";
import { CAST, says, type Voice } from "../src/sim/cast";
import { EN, EN_RADIO } from "../src/ui/script";
/** 갈래마다의 말투. 적지 않은 것은 목소리의 바탕 말투로. */
const LOUD = "shouting", MOOD: Partial<Record<Line, string>> = { shout: LOUD, ffStop: LOUD, ffCiv: LOUD, ffHit: LOUD, slug: LOUD, blast: LOUD, aside: LOUD, bang: LOUD, gas: LOUD, enter: LOUD, notClear: LOUD, standoff: LOUD, contact: LOUD, reload: LOUD, cover: LOUD, ram: LOUD, noShot: LOUD, manDown: LOUD, freed: LOUD, runs: LOUD, muzzle: "angry", refuse: "angry", ffZap: "in pain", zapped: "screaming in pain", pain: "in pain", scream: "screaming in pain", groan: "weakly, in pain", calm: "calm", talk: "calm", care: "warmly", pick: "whispers", quiet: "whispers", trap: "whispers", hang: "whispers", yield: "scared", defy: LOUD, spot: LOUD, hear: "nervous", burn: LOUD, gather: LOUD, wrapped: "panicked", zapFail: "mocking", flee: LOUD, fake: LOUD, demand: LOUD, back: LOUD, hurry: LOUD, last: LOUD, tired: "exhausted", flank: LOUD, dazzle: LOUD, waver: "nervous", release: "scared", choke: "coughing", ambush: LOUD, block: LOUD, mateDown: LOUD, taunt: LOUD, loading: LOUD, flashed: "panicked", lightsOut: "nervous", cuffMe: "annoyed", civ: "terrified", runTo: "scared", bolt: "screaming", thanks: "crying", freedCiv: "trembling voice", waitCiv: "nervous", gunUp: "scared", gunDown: "scared", gunHere: "scared", gunNone: "relieved" };
const BASE: Record<string, string> = { me: "firm", morgan: "low steady voice", carter: "focused", beck: "low steady voice", reyes: "focused" };
type Row = { c: string; text: string; mood: string };
const rows = (v: string): Row[] => (CAST as Record<string, readonly Line[]>)[v].flatMap((k) => EN[k].map((text, i) => ({ c: `${k}.${i}`, text, mood: MOOD[k] ?? BASE[v] ?? "casual", on: says(v as Voice, i, EN[k].length) })).filter((r) => r.on));
const calls = (f: (k: string) => boolean): Row[] => Object.entries(EN_RADIO).filter(([k]) => f(k)).flatMap(([k, l]) => l.map((text, i) => ({ c: `${k}.${i}`, text, mood: "calm" })));
const all: Record<string, Row[]> = Object.fromEntries(Object.keys(CAST).map((v) => [v, rows(v)])); all.hq = calls((k) => k !== "chief"); all.chief = calls((k) => k === "chief");
/** 비슷한 말투끼리 모아 50줄쯤씩 나눈다. */
const out: Record<string, { c: string; text: string }[]> = {}, text: Record<string, string> = {};
for (const [v, l] of Object.entries(all)) { const s = [...l].sort((a, b) => (a.mood < b.mood ? -1 : a.mood > b.mood ? 1 : 0)), n = Math.ceil(s.length / 62), per = Math.ceil(s.length / n); for (let i = 0; i < n; i++) { const part = s.slice(i * per, (i + 1) * per), id = `${v}-${i + 1}`; let mood = ""; out[id] = part.map(({ c, text }) => ({ c, text })); text[id] = part.map((r) => { const t = r.mood !== mood ? `[${r.mood}] ` : ""; mood = r.mood; return t + r.text; }).join("\n\n"); } }
if (process.argv[2] === "list") { writeFileSync("../blockbreach-sounds/voices.json", JSON.stringify(out, null, 1)); void [LINES, RADIO]; console.log(Object.keys(out).join(" ")); }
else for (const [id, t] of Object.entries(text)) if (!process.argv[2] || id.startsWith(process.argv[2])) console.log(`=== ${id} (${out[id].length}줄 ${t.length}자)\n${t}`);
