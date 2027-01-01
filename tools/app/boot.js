// 누리집에서 켤 때: 꼭 필요한 자료를 먼저 받아 게임을 켜고, 소리와 목소리와 음악은 뒤에서 마저 받는다.
// 받은 조각은 이름에 지문이 붙어 이 브라우저에 남는다. 새 판이 나와도 바뀐 조각만 다시 받는다 (sw.js와 같은 자리를 쓴다).
(() => {
  const LIST = __PARTS__, CSS = __CSS__, BOX = "blockbreach-parts", box = self.caches ? caches.open(BOX).catch(() => null) : Promise.resolve(null);
  const el = document.createElement("div"); el.style.cssText = "position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#05070c;color:#dfe7f0;font:600 15px system-ui,sans-serif;z-index:99"; el.innerHTML = '<b style="font-size:2.4rem;letter-spacing:.02em">blockbreach</b><div style="width:min(340px,70vw);height:6px;background:#1b2634;border-radius:3px;overflow:hidden"><i style="display:block;height:100%;width:0;background:#5aa9e6"></i></div><span>자료를 준비하는 중</span>'; document.body.append(el); const bar = el.querySelector("i"), say = el.querySelector("span");
  const got = {}, mb = (n) => (n / 1048576).toFixed(1), hears = new Set(), P = (self.BB_PARTS = { data: {}, late: (n) => late[n], /** 뒤에서 받는 것의 나아간 정도 0..1, 다 받으면 1 */ state: { k: 0, done: false, bad: false }, on: (f) => hears.add(f) });
  const sum = (l) => l.reduce((a, q) => a + Math.min(q.s, got[q.n] ?? 0), 0), all = (l) => l.reduce((a, q) => a + q.s, 0), must = LIST.filter((q) => q.must), rest = LIST.filter((q) => !q.must); let fresh = false;
  const show = () => { if (el.isConnected) { bar.style.width = `${(sum(must) / all(must)) * 100}%`; if (fresh) say.textContent = `게임 자료를 받는 중 ${mb(sum(must))} / ${mb(all(must))}MB`; } P.state.k = sum(rest) / Math.max(1, all(rest)); for (const f of hears) f(); };
  /** 남겨 둔 것이 있으면 그것을, 없으면 받아서 남긴다. 끊기면 몇 번 더 해 본다. */
  async function text(q) {
    const b = await box, was = await b?.match(q.f).catch(() => null); if (was) { const t = await was.text(); got[q.n] = q.s; show(); return t; }
    for (let i = 0; ; i++) try { const r = await fetch(q.f); if (!r.ok) throw new Error(`${q.f} ${r.status}`); if (q.must) fresh = true; const l = [], R = r.body.getReader(); got[q.n] = 0; for (;;) { const { done, value } = await R.read(); if (done) break; l.push(value); got[q.n] += value.length; show(); } const B = new Blob(l, { type: q.f.endsWith(".js") ? "text/javascript" : "application/json" }); if (q.s && B.size !== q.s) throw new Error(`${q.f} 길이가 다르다`); await b?.put(q.f, new Response(B)).catch(() => {}); return await B.text(); } catch (e) { if (i >= 3) throw e; await new Promise((ok) => setTimeout(ok, 800 * 2 ** i)); }
  }
  let free; const turn = new Promise((ok) => (free = ok)), late = {}; let line = turn; for (const q of rest) late[q.n] = line = line.then(() => text(q)).then(JSON.parse); // 뒤의 것은 하나씩 차례로 받아 게임을 방해하지 않는다
  void line.then(() => { P.state.done = true; show(); }, (e) => { console.warn(e); P.state.bad = true; show(); }); for (const q of rest) late[q.n].catch(() => {});
  if (CSS) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = CSS; document.head.append(l); }
  let here = false; // 자료를 다 받은 뒤의 잘못은 받기의 잘못이 아니다
  Promise.all(must.map((q) => text(q).then((t) => { if (q.n !== "game") P.data[q.n] = JSON.parse(t); else P.code = t; }))).then(async () => { here = true; say.textContent = "켜는 중"; await import(URL.createObjectURL(new Blob([P.code], { type: "text/javascript" }))); delete P.code; el.remove(); free(); }).catch((e) => { console.error(e); if (document.getElementById("nogpu")) return el.remove(); /* 그래픽이 안 켜진 것은 게임이 스스로 알린다 */ say.innerHTML = (here ? "게임을 켜지 못했습니다. " : "자료를 받지 못했습니다. 인터넷을 확인해 주세요. ") + '<button style="font:inherit;padding:4px 12px">다시 하기</button>'; say.querySelector("button").onclick = async () => { if (here && self.caches) await caches.delete(BOX).catch(() => {}); location.reload(); }; });
})();
