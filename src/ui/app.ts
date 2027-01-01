// 앱으로 설치하기와 새 판 받기. 설치 정보(manifest)가 있는 주소에서만 움직인다. 파일로 열거나 다른 데 올린 판에는 영향이 없다.
interface Ask extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let ask: Ask | null = null, waiting: ServiceWorker | null = null; const hears = new Set<() => void>(), tell = () => hears.forEach((f) => f());
export const app = {
  /** 설치 단추를 보일 수 있는가 */ get can(): boolean { return !!ask; }, /** 받아 둔 새 판이 있는가 */ get fresh(): boolean { return !!waiting; },
  on(f: () => void): void { hears.add(f); },
  async install(): Promise<void> { const a = ask; ask = null; if (a) { await a.prompt(); await a.userChoice; } tell(); },
  /** 새 판으로 바꾸고 다시 연다. */
  swap(): void { if (!waiting) return; navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true }); waiting.postMessage("swap"); },
};
export function startApp(): void {
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e as Ask; tell(); }); addEventListener("appinstalled", () => { ask = null; tell(); });
  if (!document.querySelector('link[rel="manifest"]') || !("serviceWorker" in navigator) || location.protocol !== "https:" && location.hostname !== "localhost") return;
  void navigator.serviceWorker.register("sw.js").then((r) => { void r.update().catch(() => { /* 인터넷이 없다 */ }); const see = (w: ServiceWorker | null) => { if (!w) return; const go = () => { if (w.state === "installed" && navigator.serviceWorker.controller) { waiting = w; tell(); } }; go(); w.addEventListener("statechange", go); }; see(r.waiting); r.addEventListener("updatefound", () => see(r.installing)); }).catch(() => { /* 담아 두지 못해도 게임은 된다 */ });
}
