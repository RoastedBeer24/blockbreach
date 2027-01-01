// 함께하기: 방장의 네 자리 코드를 넣으면 이어진다 (net/meet.ts). 중계 서버가 멈췄을 때는 긴 코드와 답장을 손으로 주고받는다.
import type { Kit } from "../sim/arms";
import type { World } from "../sim/world";
import { Guest } from "../net/guest";
import { Host, MAX, type Start } from "../net/host";
import { knock, Room, type Reply } from "../net/meet";
import { able, accept, invite, type Call } from "../net/wire";
import type { Screens } from "./screens";
import { keep, kit, mend, settings } from "./settings";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const SAY: Record<Reply, string> = { asking: "방을 찾는 중…", waiting: "방장이 수락하기를 기다리는 중…", none: "그 코드의 방이 없습니다. 숫자를 다시 확인해 주세요.", refused: "방장이 받지 않았습니다.", old: "방장과 게임의 판이 다릅니다. 두 사람 모두 게임을 껐다가 다시 켜세요.", full: "방이 가득 찼습니다.", busy: "방장이 이미 출동했습니다. 본부로 돌아온 뒤에 다시 넣어 주세요.", gone: "방이 닫혔거나 방장이 답하지 않았습니다.", fail: "방은 찾았지만 두 컴퓨터를 잇지 못했습니다. 한 번 더 해 보고, 그래도 안 되면 같은 공유기에서 해 보세요.", relay: "중계 서버에 닿지 않습니다. 잠시 뒤에 다시 하거나, 아래의 긴 코드로 이어 보세요." };
export class Party {
  host: Host | null = null; guest: Guest | null = null; room: Room | null = null; private call: Call | null = null; private say = ""; private busy = false; private back: () => void = () => {}; private draft = ""; private digits = ""; /** 손님이 두드리는 중 */ private ask: { at: Reply; stop: () => void } | null = null; /** 긴 코드로 잇는 칸을 폈다 */ private long = false;
  constructor(private ui: Screens, private on: { start(s: Start): void; hq(): void; note(t: string): void; /** 누가 두드렸다 */ ring(): void; /** 방장이 임무 중인가 */ away(): boolean }) {}
  private me = (): { name: string; kit: Kit } => ({ name: settings.name || (this.guest ? "손님" : "방장"), kit: structuredClone(kit) });
  /** 이어진 사람이 있는가. */
  get on2(): boolean { return !!this.guest || !!this.host?.peers.length; }
  /** 본부의 한 틱: 서로의 몸짓을 주고받는다. */
  hall(w: World, item: string): void { const h = this.host?.peers.length ? this.host.hall : this.guest?.hall; h?.tick(w, item); }
  /** 장비나 이름이 바뀌었다. */
  changed(): void { this.guest?.hello(); }
  quit(): void { this.ask?.stop(); this.ask = null; this.room?.close(); this.room = null; this.long = false; this.call?.cancel(); this.call = null; this.host?.close(); this.host = null; const g = this.guest; this.guest = null; if (g) { g.onGone = null; g.leave(); g.close(); } }
  private drop(): void { const was = this.guest; this.guest = null; if (!was) return; this.on.note("방장과 끊겼다"); this.on.hq(); if (this.ui.open === "party") this.open(this.back); }
  private fresh(): void { if (this.ui.open === "party") this.open(this.back); }
  private join(g: Guest): void { this.ask = null; this.digits = ""; this.guest = g; this.call = null; g.onGone = () => this.drop(); g.onOld = () => { this.quit(); this.say = "방장과 게임의 판이 다릅니다. 두 사람 모두 게임을 껐다가 다시 켜세요."; if (this.ui.open === "party") this.open(this.back); }; g.onStart = (s) => this.on.start(s); g.onHq = () => { this.on.note("방장이 본부로 돌아갔다"); this.on.hq(); }; if (this.ui.open === "party") this.open(this.back); this.on.note("이어졌다"); }
  private unlock(): void {
    this.room = new Room({ change: () => this.fresh(), knock: (n) => { this.on.ring(); if (this.ui.open !== "party") this.on.note(`${n} 님이 들어오려 한다. Esc를 누르고 함께하기에서 수락`); }, shut: () => (this.on.away() ? "busy" : (this.host?.peers.length ?? MAX) >= MAX ? "full" : ""), join: (w) => this.host?.add(w) });
  }
  private enter(): void {
    if (this.ask || this.digits.length !== 4) return; const it = { at: "asking" as Reply, stop: () => {} }; this.ask = it;
    it.stop = knock(this.digits, this.me().name, (r) => { if (this.ask !== it) return; if (r === "asking" || r === "waiting") it.at = r; else { this.ask = null; this.say = SAY[r]; if (r === "relay") this.long = true; } this.fresh(); }, (w) => this.join(new Guest(w, this.me))); this.fresh();
  }
  open(back: () => void): void {
    const held = document.activeElement as HTMLInputElement | null, at0 = held && /^(nm|pin|got)$/.test(held.id) ? { id: held.id, s: held.selectionStart } : null; this.back = back; const again = () => this.open(back), H = this.host, G = this.guest, list = H ? [this.me().name, ...H.peers.map((p) => p.name)] : [], name = `<label class="who">이름 <input id="nm" maxlength="10" value="${esc(settings.name)}" placeholder="무전에서 불릴 이름"></label>`;
    const code = (t: string, c: string) => `<h2>${t}</h2><div class="code"><textarea id="mine" readonly rows="4">${c}</textarea><button class="go" id="copy">복사</button></div>`, paste = (t: string, b: string) => `<h2>${t}</h2><div class="code"><textarea id="got" rows="4" placeholder="여기에 붙여 넣으세요" spellcheck="false">${esc(this.draft)}</textarea><button class="go" id="use">${b}</button></div>`;
    const R = this.room, fold = (inner: string) => (this.long ? `<div class="long"><p class="dim">긴 코드에는 두 컴퓨터를 잇는 주소가 들어 있습니다. 함께할 사람에게만 보내세요.</p>${inner}</div>` : `<p><button class="link" id="long">코드가 안 될 때: 긴 코드로 잇기</button></p>`);
    const body = !able() ? `<p>이 브라우저에서는 함께할 수 없습니다. 크롬이나 엣지에서 열어 주세요.</p>` : G ? `<p class="ok"><b>${esc(G.host)}</b>의 방에 들어와 있습니다. 방장이 출동하면 함께 시작합니다. 그때까지 본부에서 장비를 고르세요.</p>`
      : H ? `<div class="two even"><div><h2>방 코드</h2>${R?.state === "open" ? `<div class="pin" id="code">${R.code}</div><p>이 숫자를 함께할 사람에게 알려 주세요. 모두 같은 코드로 들어옵니다.</p>` : R?.state === "lost" ? `<div class="pin off">····</div><p class="say">중계 서버에 닿지 않습니다. 다시 거는 중입니다.</p>` : `<div class="pin off">····</div><p>코드를 받는 중…</p>`}</div>
        <div><h2>모인 사람 ${list.length}/${MAX + 1}</h2><div class="row crew">${list.map((n, i) => `<span class="pill on">${esc(n)}${i ? "" : " <small>방장</small>"}</span>`).join("")}</div>${(R?.knocks ?? []).map((k) => `<div class="knock"><span><b>${esc(k.name)}</b> 님이 들어오려 합니다</span><button class="go" data-let="${esc(k.src)}">수락</button><button data-no="${esc(k.src)}">거절</button></div>`).join("")}<p>다 모이면 상황실이나 차에서 출동하세요. 빈자리는 팀원이 채웁니다.</p></div></div>
        ${list.length <= MAX ? fold(this.call ? `${code("1. 이 초대 코드를 한 사람에게 보내세요", this.call.code)}${paste("2. 그 사람이 보내온 답장을 넣으세요", "잇기")}` : `<div class="row"><button id="inv">${this.busy ? "코드를 만드는 중…" : "긴 초대 코드 만들기"}</button></div>`) : ""}`
        : this.call ? `${code("이 답장을 방장에게 보내세요", this.call.code)}<p>방장이 답장을 넣으면 저절로 이어집니다. 이 창을 닫지 마세요.</p>`
          : this.ask ? `<div class="pin">${this.digits}</div><p class="ok">${SAY[this.ask.at]}</p>` : `<div class="two even"><div><h2>방장</h2><p>임무와 난이도를 고르는 사람입니다. 네 명까지 부를 수 있습니다.</p><button class="go" id="mk">방 열기</button></div><div><h2>손님</h2><p>방장이 알려 준 네 자리 숫자를 넣으세요.</p><div class="code"><input class="pin" id="pin" inputmode="numeric" autocomplete="off" spellcheck="false" placeholder="0000" value="${this.digits}"><button class="go" id="enter"${this.digits.length === 4 ? "" : " disabled"}>들어가기</button></div></div></div>${fold(paste("손님: 받은 긴 초대 코드", this.busy ? "만드는 중…" : "답장 만들기"))}`;
    this.ui.show("party", `<div class="win party"><h1>함께하기</h1>${name}${body}${this.say ? `<p class="say">${this.say}</p>` : ""}<p class="dim">코드로 만날 때만 공개 중계 서버(PeerJS)를 거치고, 이어진 뒤에는 되도록 두 컴퓨터가 바로 주고받습니다. 같은 공유기 안에서 가장 잘 됩니다. 브라우저가 로컬 네트워크 접근을 물으면 허용하세요.</p><div class="row end">${G || H ? `<button id="out">${G ? "방에서 나가기" : "방 닫기"}</button>` : this.call || this.ask ? `<button id="out">그만두기</button>` : ""}<button class="go" id="b">돌아가기</button></div></div>`, (q) => {
      this.say = ""; const at = (s: string, f: (e: HTMLElement) => void) => { const e = q(s); if (e) f(e); }, nm = q("#nm") as HTMLInputElement; nm.oninput = () => { settings.name = nm.value.trim().slice(0, 10); keep(); }; nm.onchange = () => this.changed(); at("#b", (e) => (e.onclick = back)); at("#out", (e) => (e.onclick = () => { this.quit(); again(); }));
      at("#pin", (e) => { const p = e as HTMLInputElement; p.oninput = () => { p.value = this.digits = p.value.replace(/\D/g, "").slice(0, 4); (q("#enter") as HTMLButtonElement).disabled = this.digits.length !== 4; }; p.onkeydown = (k) => { if (k.key === "Enter") this.enter(); }; }); at("#enter", (e) => (e.onclick = () => this.enter())); at("#long", (e) => (e.onclick = () => { this.long = true; again(); }));
      document.querySelectorAll<HTMLElement>("[data-let]").forEach((e) => (e.onclick = () => this.room?.let(e.dataset.let!))); document.querySelectorAll<HTMLElement>("[data-no]").forEach((e) => (e.onclick = () => this.room?.refuse(e.dataset.no!)));
      if (at0) { const e = q(`#${at0.id}`) as HTMLInputElement | null; e?.focus(); if (at0.s !== null) e?.setSelectionRange(at0.s, at0.s); } else at("#pin", (e) => e.focus());
      at("#got", (e) => ((e as HTMLTextAreaElement).oninput = () => (this.draft = (e as HTMLTextAreaElement).value)));
      at("#copy", (e) => (e.onclick = () => { const t = q("#mine") as HTMLTextAreaElement; t.select(); const ok = () => (e.textContent = "복사됨"); navigator.clipboard?.writeText(t.value).then(ok, () => { document.execCommand("copy"); ok(); }) ?? (document.execCommand("copy"), ok()); }));
      at("#mk", (e) => (e.onclick = () => { this.host = new Host(this.me, (k) => mend(structuredClone(k))); this.host.onList = () => this.ui.open === "party" && this.open(this.back); this.host.onNote = (t) => this.on.note(t); this.unlock(); again(); }));
      at("#inv", (e) => (e.onclick = async () => { if (this.busy) return; this.busy = true; again(); const c = await invite((w) => { this.call = null; this.draft = ""; this.host?.add(w); }).catch(() => null); this.busy = false; if (this.host && c) this.call = c; else c?.cancel(); if (!c) this.say = "코드를 만들지 못했습니다. 다시 눌러 주세요."; if (this.ui.open === "party") this.open(this.back); }));
      at("#use", (e) => (e.onclick = async () => {
        const t = this.draft; if (this.busy || !t.trim()) return; if (this.host && this.call) { const ok = await this.call.answer(t); this.draft = ""; this.say = ok ? "잇는 중입니다. 몇 초 걸립니다." : "답장 코드가 아닙니다. 손님이 만든 코드를 통째로 붙여 넣으세요."; if (this.ui.open === "party") this.open(this.back); return; }
        this.busy = true; again(); const c = await accept(t, (w) => this.join(new Guest(w, this.me))); this.busy = false; this.draft = ""; if (c) this.call = c; else this.say = "초대 코드가 아닙니다. 방장이 만든 코드를 통째로 붙여 넣으세요."; if (this.ui.open === "party") this.open(this.back);
      }));
    }, back);
  }
}
