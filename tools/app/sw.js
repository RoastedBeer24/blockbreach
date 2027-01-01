// 설치한 게임이 인터넷 없이도 켜지게 한다. 무거운 조각은 boot.js와 같은 자리(blockbreach-parts)에 지문 붙은 이름으로 담고, 새 판이 나오면 바뀐 조각만 뒤에서 받아 두었다가 다음에 켤 때 바꾼다.
const NAME = "blockbreach-__VERSION__", BOX = "blockbreach-parts", FILES = __FILES__, PARTS = __PARTS__;
self.addEventListener("install", (e) => e.waitUntil((async () => { const c = await caches.open(NAME), b = await caches.open(BOX); await c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))); for (const f of PARTS) if (!(await b.match(f))) await b.add(f); })()));
// 같은 주소의 다른 게임이 담아 둔 것은 건드리지 않는다
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith("blockbreach-") && k !== NAME && k !== BOX) await caches.delete(k); const b = await caches.open(BOX), keep = new Set(PARTS.map((f) => new URL(f, location).href)); for (const r of await b.keys()) if (!keep.has(r.url)) await b.delete(r); await self.clients.claim(); })()));
self.addEventListener("message", (e) => { if (e.data === "swap") self.skipWaiting(); });
self.addEventListener("fetch", (e) => { const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return; e.respondWith((async () => (await (await caches.open(NAME)).match(r.mode === "navigate" ? "./" : r, { ignoreSearch: true })) ?? (await (await caches.open(BOX)).match(r)) ?? fetch(r))()); });
