// 설치한 게임이 인터넷 없이도 켜지게 한 판을 통째로 담아 둔다. 새 판은 뒤에서 받아 두었다가 다음에 켤 때 바꾼다.
const NAME = "blockbreach-__VERSION__", FILES = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-mask.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))));
// 같은 주소의 다른 게임이 담아 둔 것은 건드리지 않는다
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith("blockbreach-") && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", (e) => { if (e.data === "swap") self.skipWaiting(); });
self.addEventListener("fetch", (e) => { const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return; e.respondWith(caches.open(NAME).then((c) => c.match(r.mode === "navigate" ? "./" : r, { ignoreSearch: true })).then((m) => m ?? fetch(r))); });
