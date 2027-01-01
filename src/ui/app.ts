// 앱으로 설치하기와 새 판 받기. 설치 정보(manifest)가 있는 주소에서만 움직인다. 파일로 열거나 다른 데 올린 판에는 영향이 없다.
interface Ask extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let ask: Ask | null = null, waiting: ServiceWorker | null = null; const hears = new Set<() => void>(), tell = () => hears.forEach((f) => f());
interface Parts { state: { k: number; done: boolean; bad: boolean }; on(f: () => void): void }
/** 누리집에서 켰을 때 뒤에서 받는 자료 (tools/app/boot.js). 한 파일로 열었으면 없다. */
const parts = (globalThis as { BB_PARTS?: Parts }).BB_PARTS;
export const app = {
  /** 처음 화면에 적을, 자료를 받은 정도 */ get parts(): string { const s = parts?.state; return !s ? "" : s.done ? "자료를 모두 받아 두었습니다. 인터넷 없이도 켜집니다." : s.bad ? "소리 자료를 다 받지 못했습니다. 다시 켜면 이어서 받습니다." : `소리와 목소리를 받는 중 ${Math.floor(s.k * 100)}% (지금 시작해도 됩니다)`; },
  /** 설치 단추를 보일 수 있는가 */ get can(): boolean { return !!ask; }, /** 받아 둔 새 판이 있는가 */ get fresh(): boolean { return !!waiting; },
  on(f: () => void): void { hears.add(f); },
  async install(): Promise<void> { const a = ask; ask = null; if (a) { await a.prompt(); await a.userChoice; } tell(); },
  /** 새 판으로 바꾸고 다시 연다. */
  swap(): void { if (!waiting) return; navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true }); waiting.postMessage("swap"); },
};
export function startApp(): void {
  parts?.on(() => { const e = document.getElementById("parts"); if (e && e.textContent !== app.parts) e.textContent = app.parts; });
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e as Ask; tell(); }); addEventListener("appinstalled", () => { ask = null; tell(); });
  if (!document.querySelector('link[rel="manifest"]') || !("serviceWorker" in navigator) || location.protocol !== "https:" && location.hostname !== "localhost") return;
  if (parts && !parts.state.done) { let on = false; parts.on(() => { if (!parts.state.done || on) return; on = true; worker(); }); } else worker(); // 자료를 다 받은 뒤에 담아 두어야 두 번 받지 않는다
}
function worker(): void {
  void navigator.serviceWorker.register("sw.js").then((r) => { void r.update().catch(() => { /* 인터넷이 없다 */ }); const see = (w: ServiceWorker | null) => { if (!w) return; const go = () => { if (w.state === "installed" && navigator.serviceWorker.controller) { waiting = w; tell(); } }; go(); w.addEventListener("statechange", go); }; see(r.waiting); r.addEventListener("updatefound", () => see(r.installing)); }).catch(() => { /* 담아 두지 못해도 게임은 된다 */ });
}
