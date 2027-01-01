// 화면: 전체 화면(테두리 없음), 화면 비율, 밝기, 글자 크기, 프레임 제한. 브라우저가 하는 일이라 막힌 곳에서는 조용히 넘어간다.
import { settings } from "./settings";

/** 그림과 화면 글자가 놓이는 네모 (CSS 점). 비율을 고르면 남는 데는 검다. */
export const view = { x: 0, y: 0, w: 1, h: 1 };
export const RATIOS: Record<string, [string, number]> = { auto: ["꽉 채우기", 0], "16:9": ["16:9", 16 / 9], "16:10": ["16:10", 1.6], "4:3": ["4:3", 4 / 3], "21:9": ["21:9", 21 / 9] };
export const CAPS = [0, 240, 165, 144, 120, 60, 30];
type Lockable = { lock?: (k?: string[]) => Promise<void>; unlock?: () => void };
const board = (): Lockable | undefined => (navigator as unknown as { keyboard?: Lockable }).keyboard;
export const canFull = (): boolean => !!document.fullscreenEnabled;
export const isFull = (): boolean => !!document.fullscreenElement;
/** 전체 화면에서 게임이 받을 키. 모두 달라고 하면 Alt+Tab과 윈도우 키까지 먹히므로, 글자와 숫자, Esc, Ctrl만 고른다. */
const HELD = ["Escape", "ControlLeft", "ControlRight", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((c) => `Key${c}`), ..."0123456789".split("").map((c) => `Digit${c}`)];
/** 전체 화면에서 Ctrl, Esc 같은 키를 게임이 받고 있다. 이때만 Ctrl로 앉는다 (Ctrl+W로 창이 닫히지 않는다). */
export let keysHeld = false;
export async function full(on: boolean): Promise<boolean> {
  try { if (on && !isFull()) await document.documentElement.requestFullscreen({ navigationUI: "hide" }); else if (!on && isFull()) await document.exitFullscreen(); } catch { return false; }
  return isFull() === on;
}
document.addEventListener("fullscreenchange", () => { const k = board(); if (isFull() && k?.lock) k.lock(HELD).then(() => { keysHeld = isFull(); }, () => { keysHeld = false; }); else { keysHeld = false; k?.unlock?.(); } });
/** 고른 값을 화면에 옮긴다. 크기가 바뀌었으면 참. */
export function fitScreen(): boolean {
  const W = innerWidth, H = innerHeight, r = RATIOS[settings.ratio]?.[1] ?? 0, w = r ? Math.min(W, Math.round(H * r)) : W, h = r ? Math.min(H, Math.round(W / r)) : H, x = Math.round((W - w) / 2), y = Math.round((H - h) / 2), moved = view.w !== w || view.h !== h || view.x !== x || view.y !== y; Object.assign(view, { x, y, w, h });
  const s = document.documentElement.style; for (const [k, v] of [["x", x], ["y", y], ["w", w], ["h", h]] as const) s.setProperty(`--v${k}`, `${v}px`); s.setProperty("--ui", String(settings.ui)); const c = document.getElementById("view"); if (c) c.style.filter = settings.bright === 1 ? "" : `brightness(${settings.bright})`; return moved;
}
/** 이번 차례에 그려도 되는가 (프레임 제한). 조금 이른 것은 봐준다. */
let due = 0;
export function turn(now: number): boolean { const c = settings.cap; if (!c) return true; if (now < due - 1.5) return false; due = Math.max(due + 1000 / c, now); return true; }
