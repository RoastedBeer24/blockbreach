// 조작 키: 게임은 처음 배정의 이름으로만 생각하고, 누른 키를 여기서 그 이름으로 옮긴다. 화면의 글자도 함께 바뀐다.
import { keysHeld } from "./screen";
import { keep, settings } from "./settings";
/** 바꿀 수 있는 것들. [이름, 처음의 키] */
export const ACTIONS: [string, string][] = [["앞으로", "KeyW"], ["뒤로", "KeyS"], ["왼쪽", "KeyA"], ["오른쪽", "KeyD"], ["달리기", "ShiftLeft"], ["넘기", "Space"], ["앉기", "KeyC"], ["왼쪽으로 기울이기", "KeyQ"], ["오른쪽으로 기울이기", "KeyE"], ["쓰기, 문 열기", "KeyF"], ["장전", "KeyR"], ["단발과 연발", "KeyB"], ["투척", "KeyG"], ["특수 장비", "KeyY"], ["근접 공격", "KeyV"], ["외치기", "KeyZ"], ["팀 명령", "KeyT"], ["돌입 신호", "KeyX"], ["명령 받을 사람", "Tab"], ["라이트", "KeyL"], ["레이저", "KeyJ"], ["투시경과 방독면", "KeyN"], ["지향 사격", "KeyO"], ["붕대", "KeyH"], ["평면도", "KeyM"], ["총 살펴보기", "KeyI"], ["조준경 배율", "KeyU"], ["주무기", "Digit1"], ["권총", "Digit2"], ["비살상", "Digit3"], ["투척물과 도구", "Digit4"], ["나이프", "Digit5"]];
const FIXED = new Set(["Escape", "F5", "Backquote", "Enter"]), NAMES: Record<string, string> = { Space: "Space", ShiftLeft: "Shift", ShiftRight: "오른쪽 Shift", ControlLeft: "Ctrl", ControlRight: "오른쪽 Ctrl", AltLeft: "Alt", AltRight: "오른쪽 Alt", Tab: "Tab", CapsLock: "Caps", Backslash: "\\", Slash: "/", Comma: ",", Period: ".", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Minus: "-", Equal: "=", ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Mouse1: "휠 단추", Mouse3: "마우스 4", Mouse4: "마우스 5" };
export const label = (code: string): string => NAMES[code] ?? code.replace(/^(Key|Digit)/, "").replace(/^Numpad/, "숫자판 ");
/** 그 일에 지금 배정된 키. */
export const bound = (home: string): string => settings.binds[home] ?? home;
/** 덤으로 듣는 키: 따로 배정하지 않았을 때만. Ctrl은 게임이 키를 모두 받는 전체 화면에서만 듣는다. */
export const EXTRA: Record<string, string> = { Mouse1: "KeyY", Mouse3: "KeyL", Mouse4: "KeyV", ControlLeft: "KeyC" };
/** 누른 키를 처음 배정의 이름으로. 다른 일에 내준 키면 빈 글자다. */
export function home(code: string): string { if (FIXED.has(code)) return code; const a = ACTIONS.find(([, h]) => bound(h) === code); if (a) return a[1]; return ACTIONS.some(([, h]) => h === code) ? "" : EXTRA[code] && (code !== "ControlLeft" || keysHeld) ? EXTRA[code] : code; }
/** 키를 배정한다. 이미 쓰던 일이 있으면 서로 바꾸고 그 이름을 돌려준다. */
export function assign(h: string, code: string): string | null { if (FIXED.has(code) || /^(F\d+|Meta.*|ContextMenu)$/.test(code)) return ""; const was = bound(h), other = ACTIONS.find(([, o]) => o !== h && bound(o) === code); if (other) settings.binds[other[1]] = was; settings.binds[h] = code; for (const k of Object.keys(settings.binds)) if (settings.binds[k] === k) delete settings.binds[k]; keep(); return other ? other[0] : null; }
export function resetKeys(): void { settings.binds = {}; keep(); }
/** 안내 글의 <kbd> 글자를 지금 배정으로 바꾼다. */
export const caps = (html: string): string => (Object.keys(settings.binds).length ? html.replace(/<kbd>([^<]+)<\/kbd>/g, (m, t: string) => { const a = ACTIONS.find(([, h]) => label(h) === t); return a ? `<kbd>${label(bound(a[1]))}</kbd>` : m; }) : html);
