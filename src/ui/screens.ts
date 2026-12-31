// 창: 처음 화면, 브리핑, 장비, 결과, 멈춤. 마우스로 누른다.
import { MAPS } from "../maps";
import { MISSIONS, missionOf } from "../maps/missions";
import type { World } from "../sim/world";
import { score } from "../sim/score";
import { paintPlan } from "./hud";
import { keep, settings } from "./settings";

const KEYS: [string, string][] = [["W A S D", "이동"], ["Shift", "달리기"], ["Space", "짚고 뛰어넘기 (넘을 것이 앞에 있을 때)"], ["C", "앉기 (누르는 동안)"], ["Q / E", "기울여 내다보기"], ["왼쪽 단추", "쏘기"], ["오른쪽 단추", "조준"], ["R", "재장전"], ["B", "단발 / 연발"], ["1 ~ 5", "주무기, 권총, 테이저, 섬광탄, 나이프"], ["G", "섬광탄 바로 던지기"], ["F", "문 밀어 열기, 수갑, 쓰기, 말 걸기"], ["S + F", "문 당겨 열기"], ["F 길게 (사람)", "묶였거나 쓰러진 사람 들기. 멘 채로 F를 누르면 내려놓기"], ["F 길게 (문)", "살짝 열기, 발로 차기, 문틈 카메라, 쐐기"], ["F 길게 (옥상 고리)", "줄 걸고 내려가기. 매달린 채 W S로 오르내리고 Space로 창에 뛰어들기"], ["Z", "투항하라고 외치기, 인질범에게 말 걸기"], ["F5", "3인칭 시점 (본부에서만)"], ["₩` 누르는 동안", "3인칭에서 둘러보기 (Tab 위의 키)"], ["V", "근접 공격 (든 것에 따라 개머리판, 탄창 바닥, 나이프)"], ["T", "바라본 곳에 팀 명령 (가운데 단추도 됨)"], ["T 길게", "다른 명령 고르기"], ["Tab", "명령 받을 사람 바꾸기"], ["X", "돌입 신호, 아니면 따라오라"], ["L", "라이트"], ["J", "레이저 켜고 끄기"], ["J 길게", "라이트, 레이저, 적외선 고르기"], ["N", "보조장비 (야간투시경)"], ["O", "지향 사격 켜고 끄기 (총을 눕혀 조준경 옆으로 겨눈다)"], ["H 길게", "붕대"], ["M", "평면도"], ["I", "총 살펴보기"]];
export class Screens {
  readonly el = document.getElementById("screen")!; open = ""; private back: (() => void) | null = null;
  constructor(private api: { resume(): void; mission(id: string, from: "front" | "roof"): void; hq(): void; sound(k: string): void; changed(): void}) {}
  show(name: string, html: string, bind: (q: (s: string) => HTMLElement) => void, back: (() => void) | null = null): void { this.open = name; this.back = back; this.el.style.background = ""; this.el.innerHTML = html; this.el.className = "on"; const q = (s: string) => this.el.querySelector<HTMLElement>(s)!; bind(q); this.el.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => this.api.sound("ui"))); }
  close(): void { this.open = ""; this.back = null; this.el.className = ""; this.el.innerHTML = ""; }
  escape(): boolean { if (!this.open) return false; if (this.back) { this.back(); return true; } return false; }
  loading(text: string): (k: number) => void { this.show("load", `<div id="load"><p>${text}</p><div class="meter"><b style="width:0"></b></div></div>`, () => {}); this.el.style.background = "#05070c"; const b = this.el.querySelector<HTMLElement>(".meter b")!; return (k) => void (b.style.width = `${Math.round(k * 100)}%`); }
  title(): void {
    this.el.style.background = ""; this.show("title", `<div class="title"><h1>blockbreach</h1><p>문 하나를 여는 긴장. 팀과 함께 그 너머를 확보하세요.</p><div class="row"><button class="go" id="go">본부로 들어가기</button><button id="keys">조작</button><button id="set">설정</button></div></div>`, (q) => { q("#go").onclick = () => this.api.resume(); q("#keys").onclick = () => this.keys(() => this.title()); q("#set").onclick = () => this.setup(() => this.title()); });
  }
  /** 마우스를 잡지 못했을 때: 한 번 누르면 이어진다. */
  tap(): void { this.el.style.background = ""; this.show("tap", `<div class="title"><button class="go" id="go" style="font-size:1.4rem;padding:1rem 2.4rem">눌러서 시작</button></div>`, (q) => (q("#go").onclick = () => this.api.resume())); }
  keys(back: () => void): void { const half = Math.ceil(KEYS.length / 2), t = (l: typeof KEYS) => `<table>${l.map(([k, v]) => `<tr><td>${k.split(" ").map((c) => (/^[A-Z0-9]$|^₩`$|^F5$|Shift|Space|Tab/.test(c) ? `<kbd>${c}</kbd>` : c)).join(" ")}</td><td>${v}</td></tr>`).join("")}</table>`; this.show("keys", `<div class="win"><h1>조작</h1><div class="cols">${t(KEYS.slice(0, half))}${t(KEYS.slice(half))}</div><div class="row end"><button class="go" id="b">돌아가기</button></div></div>`, (q) => (q("#b").onclick = back), back); }
  setup(back: () => void): void {
    const r = (id: string, n: string, a: number, b: number, s: number, v: number) => `<span>${n}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${s}" value="${v}" aria-label="${n}"><b id="${id}v">${v}</b>`;
    this.show("set", `<div class="win"><h1>설정</h1><h2>마우스와 화면</h2><div class="set">${r("sens", "감도", 0.2, 3, 0.05, settings.sens)}${r("adsSens", "조준 중 감도", 0.3, 1.2, 0.05, settings.adsSens)}${r("fov", "시야각", 60, 95, 1, settings.fov)}${r("volume", "소리", 0, 1, 0.05, settings.volume)}</div><h2>화질</h2><div class="row">${[["auto", "자동"], ["high", "높음"], ["low", "낮음 (빠르게)"]].map(([k, n]) => `<button class="pill ${settings.quality === k ? "on" : ""}" data-q="${k}">${n}</button>`).join("")}<button class="pill ${settings.fps ? "on" : ""}" id="fpsb">속도 표시</button><button class="pill ${settings.invert ? "on" : ""}" id="inv">위아래 뒤집기</button><button class="pill ${settings.adsHold ? "" : "on"}" id="adsh">조준 켜고 끄기</button><button class="pill ${settings.crouchHold ? "" : "on"}" id="crh">앉기 켜고 끄기</button><button class="pill ${settings.blood ? "on" : ""}" id="bld">피 표현</button></div><div class="row end"><button class="go" id="b">돌아가기</button></div></div>`, (q) => {
      for (const k of ["sens", "adsSens", "fov", "volume"] as const) (q(`#${k}`) as HTMLInputElement).oninput = (e) => { settings[k] = +(e.target as HTMLInputElement).value; q(`#${k}v`).textContent = String(settings[k]); keep(); this.api.changed(); };
      this.el.querySelectorAll<HTMLElement>("[data-q]").forEach((b) => (b.onclick = () => { settings.quality = b.dataset.q as "auto"; keep(); this.api.changed(); this.setup(back); })); q("#fpsb").onclick = () => { settings.fps = !settings.fps; keep(); this.setup(back); }; q("#inv").onclick = () => { settings.invert = !settings.invert; keep(); this.setup(back); }; q("#bld").onclick = () => { settings.blood = !settings.blood; keep(); this.api.changed(); this.setup(back); }; q("#crh").onclick = () => { settings.crouchHold = !settings.crouchHold; keep(); this.setup(back); }; q("#adsh").onclick = () => { settings.adsHold = !settings.adsHold; keep(); this.setup(back); }; q("#b").onclick = back; }, back);
  }
  pause(mission: boolean): void { this.el.style.background = ""; const me = () => this.pause(mission); this.show("pause", `<div class="title"><h1 style="font-size:2.6rem">멈춤</h1><p></p><div class="row"><button class="go" id="go">계속하기</button><button id="keys">조작</button><button id="set">설정</button>${mission ? '<button id="hq">임무 포기하고 본부로</button>' : ""}</div></div>`, (q) => { q("#go").onclick = () => this.api.resume(); q("#keys").onclick = () => this.keys(me); q("#set").onclick = () => this.setup(me); if (mission) q("#hq").onclick = () => this.api.hq(); }); }
  /** 고른 임무와 시작 자리. 창을 닫아도 남는다. */
  private pick = 0; private from: "front" | "roof" = "front";
  brief(): void {
    const M = MISSIONS[this.pick], D = MAPS[M.id], S = M.starts; if (!S) this.from = "front";
    const tabs = MISSIONS.map((m, i) => `<button class="pill ${i === this.pick ? "on" : ""}" data-m="${i}">${m.title} <small>${m.level}</small></button>`).join(""), plans = M.floors.map((f, i) => `<div><h2>${f}</h2><canvas id="p${i}"></canvas></div>`).join("");
    const starts = S ? `<h2>시작 자리</h2><div class="row">${S.map((q) => `<button class="pill ${this.from === q.k ? "on" : ""}" data-s="${q.k}">${q.name} <small>${q.note}</small></button>`).join("")}</div>` : "";
    this.show("brief", `<div class="win wide"><div class="row tabs">${tabs}</div><div class="brief"><div><h1>${M.title}</h1><p>${M.lead}</p><h2>임무</h2><p>${M.body}</p><h2>들어가는 길</h2><p>${M.ways}</p>${starts}</div><div class="plans">${plans}</div></div><div class="row end"><button id="gear">장비 고르기</button><button id="b">닫기</button><button class="go" id="go">출동</button></div></div>`, (q) => {
      const x1 = Math.max(...D.rooms.flatMap((r) => r.rects.map((e) => e[2]))) + 0.8, z1 = Math.max(...D.rooms.flatMap((r) => r.rects.map((e) => e[3]))) + 0.8;
      M.floors.forEach((_, up) => { const c = q(`#p${up}`) as HTMLCanvasElement, W = Math.round(c.parentElement!.clientWidth), k = W / x1; c.width = W; c.height = Math.round(z1 * k); paintPlan(c, D, up, (x) => (x + 0.25) * k, (z) => (z + 0.25) * k, k); });
      this.el.querySelectorAll<HTMLElement>("[data-m]").forEach((e) => (e.onclick = () => { this.pick = +e.dataset.m!; this.brief(); })); this.el.querySelectorAll<HTMLElement>("[data-s]").forEach((e) => (e.onclick = () => { this.from = e.dataset.s as "front"; this.brief(); }));
      q("#gear").onclick = () => this.gear(() => this.brief()); q("#b").onclick = () => this.api.resume(); q("#go").onclick = () => this.api.mission(M.id, this.from);
    }, () => this.api.resume());
  }
  /** 장비 창 (armory.ts). 게임이 켜질 때 끼운다. */ armory: { open(back: () => void): void } | null = null;
  gear(back: () => void): void { this.armory?.open(back); }
  result(w: World): void {
    const s = score(w), S = w.stats, m = Math.floor(S.time / 60), c = { S: "#e8b84a", A: "#6fc48a", B: "#5aa2e8", C: "#cfd8e2", D: "#d28a5a", F: "#e2574c" }[s.grade]; this.el.style.background = "";
    this.show("result", `<div class="win"><h1>${w.phase === "clear" ? "상황 종료" : "임무 실패"}</h1><p>${missionOf(w.map.def.id).title} · ${m}분 ${Math.floor(S.time % 60)}초${w.failWhy ? ` · ${w.failWhy}` : ""}</p><div class="res" style="margin-top:1.2rem"><div class="grade" style="color:${c}">${s.grade}</div><table>${s.rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2] > 0 ? "+" : ""}${r[2]}</td></tr>`).join("")}<tr><td>내 사격</td><td>${S.shots ? `${S.shots}발 중 ${S.hits}발 명중` : "쏘지 않음"}</td><td></td></tr><tr><td><b>합계</b></td><td></td><td><b>${s.points}</b></td></tr></table></div><div class="row end"><button id="re">다시 출동</button><button class="go" id="go">본부로</button></div></div>`, (q) => { q("#go").onclick = () => this.api.hq(); q("#re").onclick = () => this.api.mission(w.map.def.id, w.from); });
  }
}
