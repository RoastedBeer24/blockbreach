// 함께하기: 서버 없이 초대 코드로 잇는다. 방장이 코드를 건네고, 손님이 답장을 돌려주면 이어진다.
import type { Kit } from "../sim/arms";
import { Guest } from "../net/guest";
import { Host, MAX, type Start } from "../net/host";
import { able, accept, invite, type Call } from "../net/wire";
import type { Screens } from "./screens";
import { keep, kit, mend, settings } from "./settings";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export class Party {
  host: Host | null = null; guest: Guest | null = null; private call: Call | null = null; private say = ""; private busy = false; private back: () => void = () => {}; private draft = "";
  constructor(private ui: Screens, private on: { start(s: Start): void; hq(): void; note(t: string): void }) {}
  private me = (): { name: string; kit: Kit } => ({ name: settings.name || (this.guest ? "손님" : "방장"), kit: structuredClone(kit) });
  /** 이어진 사람이 있는가. */
  get on2(): boolean { return !!this.guest || !!this.host?.peers.length; }
  /** 장비나 이름이 바뀌었다. */
  changed(): void { this.guest?.hello(); }
  quit(): void { this.call?.cancel(); this.call = null; this.host?.close(); this.host = null; const g = this.guest; this.guest = null; if (g) { g.onGone = null; g.leave(); g.close(); } }
  private drop(): void { const was = this.guest; this.guest = null; if (!was) return; this.on.note("방장과 끊겼다"); this.on.hq(); if (this.ui.open === "party") this.open(this.back); }
  private join(g: Guest): void { this.guest = g; this.call = null; g.onGone = () => this.drop(); g.onOld = () => { this.quit(); this.say = "방장과 게임의 판이 다릅니다. 두 사람 모두 게임을 껐다가 다시 켜세요."; if (this.ui.open === "party") this.open(this.back); }; g.onStart = (s) => this.on.start(s); g.onHq = () => { this.on.note("방장이 본부로 돌아갔다"); this.on.hq(); }; if (this.ui.open === "party") this.open(this.back); this.on.note("이어졌다"); }
  open(back: () => void): void {
    this.back = back; const again = () => this.open(back), H = this.host, G = this.guest, list = H ? [this.me().name, ...H.peers.map((p) => p.name)] : [], name = `<label class="who">이름 <input id="nm" maxlength="10" value="${esc(settings.name)}" placeholder="무전에서 불릴 이름"></label>`;
    const code = (t: string, c: string) => `<h2>${t}</h2><div class="code"><textarea id="mine" readonly rows="4">${c}</textarea><button class="go" id="copy">복사</button></div>`, paste = (t: string, b: string) => `<h2>${t}</h2><div class="code"><textarea id="got" rows="4" placeholder="여기에 붙여 넣으세요" spellcheck="false">${esc(this.draft)}</textarea><button class="go" id="use">${b}</button></div>`;
    const body = !able() ? `<p>이 브라우저에서는 함께할 수 없습니다. 크롬이나 엣지에서 열어 주세요.</p>` : G ? `<p class="ok"><b>${esc(G.host)}</b>의 방에 들어와 있습니다. 방장이 출동하면 함께 시작합니다. 그때까지 본부에서 장비를 고르세요.</p>`
      : H ? `<h2>모인 사람 ${list.length}/${MAX + 1}</h2><div class="row crew">${list.map((n, i) => `<span class="pill on">${esc(n)}${i ? "" : " <small>방장</small>"}</span>`).join("")}</div>${this.call ? `${code("1. 이 초대 코드를 한 사람에게 보내세요", this.call.code)}${paste("2. 그 사람이 보내온 답장을 넣으세요", "잇기")}` : list.length <= MAX ? `<div class="row"><button class="go" id="inv">${this.busy ? "코드를 만드는 중…" : "한 사람 초대하기"}</button></div>` : ""}<p>다 모이면 상황실이나 차에서 출동하세요. 빈자리는 팀원이 채웁니다.</p>`
        : this.call ? `${code("이 답장을 방장에게 보내세요", this.call.code)}<p>방장이 답장을 넣으면 저절로 이어집니다. 이 창을 닫지 마세요.</p>` : `<div class="two"><div><h2>방장</h2><p>임무와 난이도를 고르는 사람입니다. 한 번에 한 사람씩, 네 명까지 부를 수 있습니다.</p><button class="go" id="mk">방 열기</button></div><div>${paste("손님: 받은 초대 코드", this.busy ? "만드는 중…" : "답장 만들기")}</div></div>`;
    this.ui.show("party", `<div class="win party"><h1>함께하기</h1>${name}${body}${this.say ? `<p class="say">${this.say}</p>` : ""}<p class="dim">코드에는 두 컴퓨터를 잇는 주소가 들어 있습니다. 함께할 사람에게만 보내세요. 같은 공유기 안에서 가장 잘 됩니다. 브라우저가 로컬 네트워크 접근을 물으면 허용하세요.</p><div class="row end">${G || H ? `<button id="out">${G ? "방에서 나가기" : "방 닫기"}</button>` : this.call ? `<button id="out">그만두기</button>` : ""}<button class="go" id="b">돌아가기</button></div></div>`, (q) => {
      this.say = ""; const at = (s: string, f: (e: HTMLElement) => void) => { const e = q(s); if (e) f(e); }, nm = q("#nm") as HTMLInputElement; nm.oninput = () => { settings.name = nm.value.trim().slice(0, 10); keep(); }; nm.onchange = () => this.changed(); at("#b", (e) => (e.onclick = back)); at("#out", (e) => (e.onclick = () => { this.quit(); again(); }));
      at("#got", (e) => ((e as HTMLTextAreaElement).oninput = () => (this.draft = (e as HTMLTextAreaElement).value)));
      at("#copy", (e) => (e.onclick = () => { const t = q("#mine") as HTMLTextAreaElement; t.select(); const ok = () => (e.textContent = "복사됨"); navigator.clipboard?.writeText(t.value).then(ok, () => { document.execCommand("copy"); ok(); }) ?? (document.execCommand("copy"), ok()); }));
      at("#mk", (e) => (e.onclick = () => { this.host = new Host(this.me, (k) => mend(structuredClone(k))); this.host.onList = () => this.ui.open === "party" && this.open(this.back); this.host.onNote = (t) => this.on.note(t); again(); }));
      at("#inv", (e) => (e.onclick = async () => { if (this.busy) return; this.busy = true; again(); const c = await invite((w) => { this.call = null; this.draft = ""; this.host?.add(w); }).catch(() => null); this.busy = false; if (this.host && c) this.call = c; else c?.cancel(); if (!c) this.say = "코드를 만들지 못했습니다. 다시 눌러 주세요."; if (this.ui.open === "party") this.open(this.back); }));
      at("#use", (e) => (e.onclick = async () => {
        const t = this.draft; if (this.busy || !t.trim()) return; if (this.host && this.call) { const ok = await this.call.answer(t); this.draft = ""; this.say = ok ? "잇는 중입니다. 몇 초 걸립니다." : "답장 코드가 아닙니다. 손님이 만든 코드를 통째로 붙여 넣으세요."; if (this.ui.open === "party") this.open(this.back); return; }
        this.busy = true; again(); const c = await accept(t, (w) => this.join(new Guest(w, this.me))); this.busy = false; this.draft = ""; if (c) this.call = c; else this.say = "초대 코드가 아닙니다. 방장이 만든 코드를 통째로 붙여 넣으세요."; if (this.ui.open === "party") this.open(this.back);
      }));
    }, back);
  }
}
