// 녹음된 소리. 원본은 비공개 저장소(blockbreach-sounds)에 있고, 빌드할 때 vite.config.ts가 그 묶음을 여기에 넣는다. 없으면 빈 채로 두고 sound.ts가 소리를 만들어 낸다.
import PACK from "virtual:sounds";
import VOICE from "virtual:voices";
import { STAND, type Voice } from "../sim/cast";
/** 한 벌: on은 소리가 시작하는 때, peak는 가장 큰 때(초). mp3는 앞에 짧은 빈틈이 붙으므로 풀고 나서 찾는다. */
export type Take = { b: AudioBuffer; on: number; peak: number };
export const full = Object.keys(PACK).length > 0;
const bank = new Map<string, Take[]>(), last = new Map<string, number>(); let job: Promise<void> | null = null;
const bytes = (s: string): ArrayBuffer => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
function mark(b: AudioBuffer): Take { const d = b.getChannelData(0); let top = 0, peak = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > top) { top = v; peak = i; } } let on = 0; while (on < peak && Math.abs(d[on]) < top * 0.06) on++; return { b, on: Math.max(0, on / b.sampleRate - 0.003), peak: peak / b.sampleRate }; }
/** 한 번만 푼다. 하나가 깨져도 나머지는 쓴다. */
export const load = (ac: BaseAudioContext): Promise<void> => (job ??= Promise.all(Object.entries(PACK).map(async ([k, list]) => { const got = (await Promise.all(list.map((s) => ac.decodeAudioData(bytes(s)).then(mark, () => null)))).filter((q): q is Take => !!q); if (got.length) bank.set(k, got); })).then(() => {}));
/** 아무 벌이나 하나. 바로 앞의 것은 피한다. */
export function take(key: string): Take | null { const l = bank.get(key); if (!l) return null; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === last.get(key)) i = (i + 1) % l.length; last.set(key, i); return l[i]; }
/** 끝과 처음을 겹쳐 이음매 없이 도는 소리. */
export function loop(ac: BaseAudioContext, key: string): AudioBuffer | null { const k = bank.get(key)?.[0]; if (!k) return null; const d = k.b.getChannelData(0), r = k.b.sampleRate, skip = Math.round(r * 0.1), x = Math.round(r * 1.5), n = d.length - skip * 2 - x; if (n < x) return null; const out = ac.createBuffer(1, n, r), q = out.getChannelData(0); for (let i = 0; i < n; i++) q[i] = d[skip + i]; for (let i = 0; i < x; i++) { const a = i / x; q[i] = d[skip + i] * Math.sqrt(a) + d[skip + n + i] * Math.sqrt(1 - a); } return out; }
/** 더빙. 수가 많아 미리 풀지 않고 말할 때 푼다 (한마디에 몇 밀리초). 최근 것 몇십 개만 쥐고 있는다. */
export const dubbed = Object.keys(VOICE).length > 0;
const lips = new Map<string, Promise<AudioBuffer | null>>();
export function line(ac: BaseAudioContext, who: Voice | "hq" | "chief", c: string): Promise<AudioBuffer | null> | null {
  const side = who === "hq" || who === "chief" ? null : /^s\d$/.test(who) ? "sus" : who === "man" || who === "woman" || who === "elder" ? "civ" : "cop", key = [who, ...(side ? STAND[side] : [])].map((v) => `${v}/${c}`).find((k) => VOICE[k]); if (!key) return null;
  let p = lips.get(key); if (p) { lips.delete(key); lips.set(key, p); return p; } p = ac.decodeAudioData(bytes(VOICE[key])).then((b) => b, () => null); lips.set(key, p); if (lips.size > 40) lips.delete(lips.keys().next().value!); return p;
}
