// 지난 출동. 임무마다 난이도별 가장 좋은 성적과 최근 몇 판을 이 브라우저에 담아 둔다.
import { LEVELS, type Level } from "../sim/habits";
import { score } from "../sim/score";
import type { Mode } from "../sim/crush";
import type { World } from "../sim/world";
/** 한 판의 성적. at은 마친 때(밀리초), sec는 걸린 시간(초) */
export interface Mark { grade: string; points: number; sec: number; level: Level; at: number; men: number; why: string }
export interface Page { runs: Mark[]; best: Partial<Record<Level, Mark>>; n: number; won: number }
const KEY = "bb-records", KEEP = 8, GRADES = "SABCDF";
export const TINT: Record<string, string> = { S: "#e8b84a", A: "#6fc48a", B: "#5aa2e8", C: "#cfd8e2", D: "#d28a5a", F: "#e2574c" };
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
const mark = (v: unknown): Mark | null => { const m = v as Mark; return m && typeof m === "object" && typeof m.grade === "string" && m.grade.length === 1 && GRADES.includes(m.grade) && m.level in LEVELS ? { grade: m.grade, points: Math.min(100, num(m.points)), sec: num(m.sec), level: m.level, at: num(m.at), men: Math.max(1, num(m.men)), why: typeof m.why === "string" ? m.why.slice(0, 60) : "" } : null; };
/** 망가진 값은 버리고 읽는다. */
export function tidyBook(v: unknown): Record<string, Page> {
  const out: Record<string, Page> = {}; if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [id, q] of Object.entries(v as Record<string, Page>)) { if (!q || typeof q !== "object") continue; const runs = (Array.isArray(q.runs) ? q.runs : []).map(mark).filter((m): m is Mark => !!m).slice(0, KEEP), best: Page["best"] = {};
    for (const l of Object.keys(LEVELS) as Level[]) { const m = mark(q.best?.[l]); if (m && m.grade !== "F") best[l] = { ...m, level: l }; } out[id] = { runs, best, n: Math.max(runs.length, Math.floor(num(q.n))), won: Math.floor(num(q.won)) }; }
  return out;
}
const book: Record<string, Page> = (() => { try { return tidyBook(JSON.parse(localStorage.getItem(KEY) ?? "{}")); } catch { return {}; } })();
/** 기록을 담는 이름. 진압은 따로 적는다. */
export const keyOf = (id: string, mode: Mode): string => (mode === "crush" ? `${id}:crush` : id);
export const page = (id: string): Page => book[id] ?? { runs: [], best: {}, n: 0, won: 0 };
/** 점수가 높은 쪽, 같으면 빨리 마친 쪽이 낫다. */
export const beats = (a: Mark, b: Mark | undefined): boolean => !b || a.points > b.points || (a.points === b.points && a.sec < b.sec);
/** 한 판을 적는다. 임무를 마친 판만 가장 좋은 성적이 된다. 그 난이도의 앞선 최고와, 이번에 그것을 넘었는지를 돌려준다. */
export function jot(id: string, m: Mark): { was: Mark | undefined; fresh: boolean } {
  const q = (book[id] = page(id)), was = q.best[m.level], fresh = m.grade !== "F" && beats(m, was); q.runs = [m, ...q.runs].slice(0, KEEP); q.n++; if (m.grade !== "F") q.won++; if (fresh) q.best[m.level] = m;
  try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* 저장이 막힌 창 */ } return { was, fresh };
}
export const markOf = (w: World, at: number): Mark => { const s = score(w); return { grade: s.grade, points: s.points, sec: Math.floor(w.stats.time), level: w.level, at, men: Math.max(1, w.actors.filter((a) => a.man).length), why: w.phase === "clear" ? "" : w.failWhy }; };
/** 임무의 이름표에 붙일 것: 가장 어려운 난이도에서 낸 최고 등급. */
export const top = (id: string): Mark | undefined => { const b = page(id).best; return b.hard ?? b.normal ?? b.easy; };
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`, day = (t: number): string => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const badge = (g: string): string => `<b class="g" style="color:${TINT[g]}">${g}</b>`;
/** 브리핑의 "지난 출동" 쪽 */
export function pageHtml(id: string, esc: (s: string) => string): string {
  const q = page(id); if (!q.n) return `<div class="past"><p class="dim">아직 나간 적이 없습니다. 임무를 마치면 등급과 시간이 여기에 남습니다.</p></div>`;
  return `<div class="past"><h2>가장 좋은 성적</h2><div class="tops">${(Object.keys(LEVELS) as Level[]).map((l) => { const m = q.best[l]; return `<div class="${m ? "" : "none"}"><small>${LEVELS[l].name}</small>${m ? `${badge(m.grade)}<span>${m.points}점</span><span>${clock(m.sec)}</span>` : `<b class="g">-</b><span>없음</span>`}</div>`; }).join("")}</div><h2>최근 출동 <small>${q.n}번 나가 ${q.won}번 마침</small></h2><table>${q.runs.map((m) => `<tr><td>${badge(m.grade)}</td><td>${m.points}점</td><td>${clock(m.sec)}</td><td>${LEVELS[m.level].name}</td><td>${m.men > 1 ? `${m.men}명이 함께` : "혼자"}</td><td>${m.at ? day(m.at) : ""}</td><td class="dim">${esc(m.why)}</td></tr>`).join("")}</table></div>`;
}
