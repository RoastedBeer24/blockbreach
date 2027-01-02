// 녹음된 소리. 원본은 비공개 저장소(blockbreach-sounds)에 있고, 빌드할 때 vite.config.ts가 그 묶음을 여기에 넣는다. 없으면 빈 채로 두고 sound.ts가 소리를 만들어 낸다.
import MUSIC, { later as moreMusic } from "virtual:music";
import PACK, { later as moreSounds } from "virtual:sounds";
import VOICE, { later as moreVoices } from "virtual:voices";
import { STAND, type Voice } from "../sim/cast";
/** 한 벌: on은 소리가 시작하는 때, peak는 가장 큰 때(초). mp3는 앞에 짧은 빈틈이 붙으므로 풀고 나서 찾는다. */
export type Take = { b: AudioBuffer; on: number; peak: number };
/** 녹음을 다 풀어 쓸 수 있다. */ export let full = false; let said = VOICE; if (moreVoices) void moreVoices().then((v) => { said = v; }, () => {});
const bank = new Map<string, Take[]>(), last = new Map<string, number>(); let job: Promise<void> | null = null;
const bytes = (s: string): ArrayBuffer => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
function mark(b: AudioBuffer): Take { const d = b.getChannelData(0); let top = 0, peak = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > top) { top = v; peak = i; } } let on = 0; while (on < peak && Math.abs(d[on]) < top * 0.06) on++; return { b, on: Math.max(0, on / b.sampleRate - 0.003), peak: peak / b.sampleRate }; }
/** 한 번만 푼다. 하나가 깨져도 나머지는 쓴다. */
export const load = (ac: BaseAudioContext): Promise<void> => (job ??= (moreSounds ? moreSounds() : Promise.resolve(PACK)).then((P) => Promise.all(Object.entries(P).map(async ([k, list]) => { const got = (await Promise.all(list.map((s) => ac.decodeAudioData(bytes(s)).then(mark, () => null)))).filter((q): q is Take => !!q); if (got.length) bank.set(k, got); }))).then(() => { full = bank.size > 0; }, () => { /* 받지 못하면 만든 소리를 쓴다 */ }));
/** 아무 벌이나 하나. 바로 앞의 것은 피한다. */
export function take(key: string): Take | null { const l = bank.get(key); if (!l) return null; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === last.get(key)) i = (i + 1) % l.length; last.set(key, i); return l[i]; }
/** 끝과 처음을 x초 겹쳐 이음매 없이 도는 소리를 만든다. */
export function seam(ac: BaseAudioContext, b: AudioBuffer, skip: number, x: number): AudioBuffer | null { const r = b.sampleRate, s = Math.round(r * skip), m = Math.round(r * x), n = b.length - s * 2 - m; if (n < m) return null; const out = ac.createBuffer(b.numberOfChannels, n, r); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c), q = out.getChannelData(c); q.set(d.subarray(s, s + n)); for (let i = 0; i < m; i++) { const a = i / m; q[i] = d[s + i] * Math.sqrt(a) + d[s + n + i] * Math.sqrt(1 - a); } } return out; }
export function loop(ac: BaseAudioContext, key: string): AudioBuffer | null { if (key === "drone" && !bank.get(key)) return whirr(ac); if (key === "fire" && !bank.get(key)) return crackle(ac); const k = bank.get(key)?.[0]; return k ? seam(ac, k.b, 0.1, 1.5) : null; }
/** 이어 도는 음악. */
export async function tune(ac: BaseAudioContext, key: string): Promise<AudioBuffer | null> { const s = (moreMusic ? await moreMusic().catch(() => MUSIC) : MUSIC)[key]; return s ? seam(ac, await ac.decodeAudioData(bytes(s)), 0, 4) : null; }
/** 더빙. 수가 많아 미리 풀지 않고 말할 때 푼다 (한마디에 몇 밀리초). 최근 것 몇십 개만 쥐고 있는다. */
const lips = new Map<string, Promise<AudioBuffer | null>>();
export function line(ac: BaseAudioContext, who: Voice | "hq" | "chief", c: string): Promise<AudioBuffer | null> | null {
  const side = who === "hq" || who === "chief" ? null : /^s\d$/.test(who) ? "sus" : who === "man" || who === "woman" || who === "elder" ? "civ" : "cop", key = [who, ...(side ? STAND[side] : [])].map((v) => `${v}/${c}`).find((k) => said[k]); if (!key) return null;
  let p = lips.get(key); if (p) { lips.delete(key); lips.set(key, p); return p; } p = ac.decodeAudioData(bytes(said[key])).then((b) => b, () => null); lips.set(key, p); if (lips.size > 40) lips.delete(lips.keys().next().value!); return p;
}
/** 날개 넷의 윙윙거림: 조금씩 어긋난 네 음과 바람 소리. 녹음이 있으면 그것을 쓴다. */
/** 타는 소리: 낮게 우는 바람과 드문드문 튀는 불똥. */
function crackle(ac: BaseAudioContext): AudioBuffer { const r = ac.sampleRate, n = r * 4, b = ac.createBuffer(1, n, r), d = b.getChannelData(0); let lo = 0, mid = 0, pop = 0, v = 0; for (let i = 0; i < n; i++) { const x = Math.random() * 2 - 1; lo += (x - lo) * 0.012; mid += (x - mid) * 0.12; if (Math.random() < 9 / r) pop = 0.3 + Math.random() * 0.7; pop *= 0.9965; v = lo * 2.6 * (0.8 + 0.2 * Math.sin((i / n) * 6.283 * 6)) + (x - mid) * pop * 0.35 + mid * 0.12; d[i] = v * 0.5; } const f = Math.floor(r * 0.1); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); } return b; }
function whirr(ac: BaseAudioContext): AudioBuffer { const r = ac.sampleRate, n = r * 2, b = ac.createBuffer(1, n, r), d = b.getChannelData(0), F = [178, 183.5, 190, 195.5]; let lp = 0; for (let i = 0; i < n; i++) { const t = i / r; let s = 0; for (const f of F) { const p = (t * f) % 1; s += (p * 2 - 1) * 0.16 + Math.sin(t * f * 12.566) * 0.1 + Math.sin(t * f * 6.283 * 7) * 0.035; } lp += (Math.random() * 2 - 1 - lp) * 0.35; d[i] = (s + lp * 0.3) * 0.5; } return b; }
