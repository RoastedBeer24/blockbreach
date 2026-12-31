// 장비 창: 왼쪽은 장비 칸, 가운데는 3D 작업대(render/bench.ts), 오른쪽은 고를 목록. 사람마다 따로 고르고, 구성을 저장해 둔다.
import type { Bench, Place, Show } from "../render/bench";
import { AMMO, GUNS, KIT, POUCH, THROWS, VESTS, type AmmoId, type Crew, type GunId, type Kit, type ThrowId, type VestId } from "../sim/arms";
import { clean, crewLoad, crewOf, loadOf, MAINS, SLOTS, STOCK, stride, tuned, type Parts, type Slot } from "../sim/parts";
import { MATES } from "../sim/world";
import type { Screens } from "./screens";
import { keep, kit, saveSets, sets, take } from "./settings";

type Row = "main" | "side" | "stun" | "blade" | "throw" | "vest" | "head" | "aux";
const PLACE: Partial<Record<Place, string>> = { ammo: "탄약" }, UP = new Set<Place>(["optic", "laser", "muzzle"]);
const AMMO_NOTE: Partial<Record<AmmoId, string>> = { "556jhp": "맨몸에 강하고 벽을 덜 뚫는다.", "556fmj": "방탄과 벽을 잘 뚫는다. 벽 너머 사람까지 위험하다.", "9jhp": "맨몸에 강하고 벽을 덜 뚫는다. 방탄복에는 약하다.", "9fmj": "방탄복에 조금 낫다. 벽 너머 사람까지 위험하다.", buck: "아홉 알이 퍼진다. 가까울수록 세다.", bag: "멍들게 때린다. 머리는 겨누지 않는다.", pava: "터지며 매운 가루를 뿌린다." };
/** 추천 구성. 사람 수는 건드리지 않는다. */
const PRESETS: { name: string; note: string; kit: Partial<Kit> }[] = [
  { name: "균형", note: "처음 받는 장비. 무엇이든 무난하다.", kit: { main: KIT.main, ammo: KIT.ammo, sideAmmo: KIT.sideAmmo, vest: "plate", helmet: true, bangs: 3, cs: 0, sting: 0, mask: false, aux: "nvg", parts: KIT.parts, crew: {} } },
  { name: "조용히", note: "모두 소음기를 달고 가볍게 간다. 불을 끄고 투시경으로 움직일 때 좋다.", kit: { main: "mp5a5", ammo: "9jhp", sideAmmo: "9jhp", vest: "soft", helmet: true, bangs: 2, cs: 0, sting: 0, mask: false, aux: "nvg", parts: { ...KIT.parts, mp5a5: { optic: "t2", muzzle: "supp", light: "m600", laser: "peq" }, glock17: { muzzle: "supp", light: "x400" } }, crew: Object.fromEntries(MATES.map((m, i) => [m.name, { main: i % 2 ? "m4a1" : "mp5a5", ammo: i % 2 ? "556jhp" : "9jhp", vest: "soft", helmet: true, parts: { mp5a5: { optic: "t2", muzzle: "supp", light: "m600", laser: "peq" }, m4a1: { optic: "t2", muzzle: "supp", light: "m600", laser: "peq" } } } satisfies Crew])) } },
  { name: "돌입", note: "센 총과 판 방탄복, 섬광탄을 가득. 무겁고 시끄럽다.", kit: { main: "m4a1", ammo: "556jhp", sideAmmo: "9jhp", vest: "plate", helmet: true, bangs: 4, cs: 0, sting: 0, mask: false, aux: "none", parts: { ...KIT.parts, m4a1: { optic: "exps", grip: "afg", light: "m600", laser: "peq" } }, crew: Object.fromEntries(MATES.map((m, i) => [m.name, { main: i === 3 ? "r870" : "m4a1", ammo: i === 3 ? "buck" : "556jhp", vest: "plate", helmet: true, parts: { m4a1: { optic: "exps", grip: "afg", light: "m600", laser: "peq" }, r870: { optic: "t2", light: "m600", shells: "side" } } } satisfies Crew])) } },
  { name: "가스", note: "모두 방독면을 쓰고 최루탄으로 몰아낸다. 인질이 있으면 조심한다.", kit: { main: "mp5a5", ammo: "9jhp", sideAmmo: "9jhp", vest: "plate", helmet: true, bangs: 1, cs: 2, sting: 1, mask: true, aux: "none", parts: KIT.parts, crew: Object.fromEntries(MATES.map((m) => [m.name, { main: m.gun, ammo: GUNS[m.gun].ammo[0], vest: "plate", helmet: true, mask: true, parts: { [m.gun]: KIT.parts[m.gun] ?? {} } } satisfies Crew])) } },
];
const THROW = Object.keys(THROWS) as ThrowId[];
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`), pack = (p: Parts) => Object.entries(p).filter(([, v]) => v).map(([k, v]) => `${k}:${v}`).sort().join(",");

export class Armory {
  /** 0은 나, 1부터는 팀원 */ private who = 0; private row: Row = "main"; private place: Place | null = null; private menu = false; private was = ""; private hover: Parts | null = null; private hoverAmmo: AmmoId | null = null; private el: HTMLElement; private back: () => void = () => {}; private drag: { id: number; x: number; y: number } | null = null; private tags = new Map<string, { a: HTMLElement; l: HTMLElement; x: number }>();
  constructor(private screens: Screens, private bench: Bench, private sound: (k: string) => void) {
    this.el = screens.el; bench.onShot = (key, url) => this.el.querySelectorAll<HTMLImageElement>(`img[data-shot="${CSS.escape(key)}"]`).forEach((i) => { i.src = url; i.classList.add("ok"); }); bench.onSound = (k) => sound(k);
  }
  // ---- 고른 것을 읽고 쓰기
  private get mate() { return this.who ? MATES[this.who - 1] : null; }
  private get crew(): Crew | null { const m = this.mate; return m ? crewOf(kit, m.name, m.gun) : null; }
  private get gun(): GunId { const r = this.row; return r === "side" ? "glock17" : r === "stun" ? kit.stun ?? "taser7" : r === "blade" ? "strongarm" : this.crew?.main ?? kit.main; }
  private parts(g: GunId): Parts { return clean(g, this.crew ? this.crew.parts[g] : kit.parts[g]); }
  private ammo(g: GunId): AmmoId { return g === "glock17" ? kit.sideAmmo : this.crew ? (this.crew.main === g ? this.crew.ammo : GUNS[g].ammo[0]) : g === kit.main ? kit.ammo : GUNS[g].ammo[0]; }
  private edit(c: Partial<Crew>): void { const m = this.mate; if (m) kit.crew = { ...kit.crew, [m.name]: { ...this.crew!, ...c } }; else { Object.assign(kit, c); } keep(); this.draw(); }
  private setParts(g: GunId, p: Parts): void { const all = this.crew ? this.crew.parts : kit.parts; this.edit({ parts: { ...all, [g]: p } }); }
  private get vest(): VestId { return this.crew?.vest ?? kit.vest; }
  private get mask(): boolean { return this.crew ? !!this.crew.mask : !!kit.mask; }
  /** 주머니에 담은 차례. */
  private get pouch(): ThrowId[] { return [...Array(kit.bangs).fill("bang"), ...Array(kit.cs ?? 0).fill("cs"), ...Array(kit.sting ?? 0).fill("sting")] as ThrowId[]; }
  private get helmet(): boolean { return this.crew ? this.crew.helmet : kit.helmet; }

  // ---- 창
  open(back: () => void): void {
    this.back = back; this.was = JSON.stringify(kit); this.menu = false; this.hover = null; this.hoverAmmo = null; this.place = null; this.who = 0; this.row = "main"; this.tags.clear();
    this.screens.show("gear", `<div class="arm"><header><h1>장비</h1><nav class="who"></nav><div class="crewn"></div><div class="sets"></div></header><div class="rows"></div><section class="mid"><div class="cap"></div><div class="tags"></div><div class="foot"></div></section><aside></aside><footer></footer></div>`, () => {}, () => this.shut());
    const mid = this.q(".mid"); mid.onpointerdown = (e) => { if ((e.target as HTMLElement).closest("button")) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; mid.setPointerCapture(e.pointerId); mid.classList.add("grab"); }; mid.onpointermove = (e) => { const d = this.drag; if (!d || d.id !== e.pointerId) return; this.bench.drag(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; }; mid.onpointerup = mid.onpointercancel = () => { this.drag = null; mid.classList.remove("grab"); }; mid.onwheel = (e) => { e.preventDefault(); this.bench.wheel(e.deltaY); }; mid.ondblclick = () => this.go(null);
    this.el.querySelector<HTMLElement>(".arm")!.onclick = (e) => this.click(e.target as HTMLElement);
    const over = (e: Event, on: boolean) => { const b = (e.target as HTMLElement).closest?.<HTMLElement>("[data-part],[data-a]"); if (!b) return; if (!on) { this.hover = null; this.hoverAmmo = null; this.bench.unpreview(); } else if (b.dataset.a) this.hoverAmmo = b.dataset.a as AmmoId; else { const [g, s, k] = b.dataset.part!.split("|") as [GunId, Slot, string], p = { ...this.parts(g) }; if (k) p[s] = k; else delete p[s]; this.hover = p; if (!this.bench.busy) this.bench.preview(s, k); } this.q(".foot").innerHTML = this.numbers(); };
    const A = this.q("aside"); A.addEventListener("pointerover", (e) => over(e, true)); A.addEventListener("pointerout", (e) => over(e, false)); A.addEventListener("focusin", (e) => over(e, true)); A.addEventListener("focusout", (e) => over(e, false));
    this.bench.open = true; this.draw();
  }
  private q(s: string): HTMLElement { return this.el.querySelector<HTMLElement>(s)!; }
  private shut(): void { if (this.menu) { this.menu = false; return this.draw(); } if (this.place) return this.go(null); this.bench.close(); this.back(); }
  private go(p: Place | null): void { this.place = p; this.hover = null; this.bench.unpreview(); this.bench.view(p); this.draw(); this.q("aside").scrollTop = 0; }
  private click(t: HTMLElement): void {
    const b = t.closest<HTMLElement>("button"); if (!b) { if (this.menu && !t.closest(".menu")) { this.menu = false; this.draw(); } return; } const d = b.dataset; if (b.getAttribute("aria-disabled") === "true") return;
    if (!d.part && !d.a) this.sound("ui"); this.hover = null; this.hoverAmmo = null;
    if (d.who) { this.who = +d.who; if (this.who && !["main", "vest", "head"].includes(this.row)) this.row = "main"; this.place = null; this.draw(); }
    else if (d.row) { this.row = d.row as Row; this.place = null; this.draw(); } else if (d.place !== undefined) this.go((d.place || null) as Place | null);
    else if (d.g) { const g = d.g as GunId; if (g === this.gun) return; this.place = null; this.edit({ main: g, ammo: GUNS[g].ammo[0] }); }
    else if (d.part) { const [g, s, k] = d.part.split("|") as [GunId, Slot, string], p = { ...this.parts(g) }; if ((p[s] ?? "") === k) return; if (k) p[s] = k; else delete p[s]; this.setParts(g, p); }
    else if (d.a) { if (this.row === "side") { kit.sideAmmo = d.a as AmmoId; keep(); this.draw(); } else this.edit({ ammo: d.a as AmmoId }); }
    else if (d.bare) this.setParts(this.gun, {}); else if (d.stock) this.setParts(this.gun, { ...STOCK[this.gun] });
    else if (d.v) this.edit({ vest: d.v as VestId }); else if (d.h) this.edit({ helmet: d.h === "1" }); else if (d.t) { const k = d.t.slice(1) as ThrowId, f = k === "bang" ? "bangs" : k, n = (kit[f] ?? 0) + (d.t[0] === "+" ? 1 : -1); if (n < 0 || (d.t[0] === "+" && this.pouch.length >= POUCH)) return; kit[f] = n; keep(); this.draw(); } else if (d.n) { kit.stun = d.n as Kit["stun"]; keep(); this.draw(); } else if (d.k) this.edit({ mask: d.k === "1" }); else if (d.all) { kit.mask = true; kit.crew = Object.fromEntries(MATES.map((m) => [m.name, { ...crewOf(kit, m.name, m.gun), mask: true }])); keep(); this.draw(); } else if (d.x) { kit.aux = d.x as Kit["aux"]; keep(); this.draw(); }
    else if (d.m) { kit.mates = Math.max(0, Math.min(MATES.length, kit.mates + +d.m)); if (this.who > kit.mates) { this.who = 0; } keep(); this.draw(); }
    else if (d.menu) { this.menu = !this.menu; this.draw(); } else if (d.preset) { take({ ...kit, ...structuredClone(PRESETS[+d.preset].kit) }); this.menu = false; this.place = null; keep(); this.draw(); }
    else if (d.load) { const s = sets[+d.load]; if (s) { take(structuredClone(s)); this.menu = false; this.place = null; keep(); if (this.who > kit.mates) this.who = 0; this.draw(); } } else if (d.save) { sets[+d.save] = structuredClone(kit); saveSets(); this.draw(); }
    else if (d.undo) { take(JSON.parse(this.was) as Kit); this.place = null; keep(); if (this.who > kit.mates) this.who = 0; this.draw(); } else if (d.ok) { this.place = null; this.menu = false; this.shut(); }
  }
  private img(key: string, alt = ""): string { const u = this.bench.shot(key); return `<img data-shot="${esc(key)}" class="${u ? "ok" : ""}" ${u ? `src="${u}"` : ""} alt="${esc(alt)}">`; }
  private gunImg(g: GunId, p = this.parts(g)): string { return this.img(`gun|${g}|${pack(p)}`); }

  // ---- 그리기
  private draw(): void {
    // 누른 단추는 다시 그린 뒤에도 자판의 초점을 잃지 않는다
    const act = document.activeElement as HTMLElement | null, mark = act && this.el.contains(act) ? Object.entries(act.dataset)[0] : null, side = this.q("aside"), top = side.scrollTop, m = this.mate, g = this.gun;
    this.q(".who").innerHTML = [{ name: "나" }, ...MATES].map((q, i) => { const out = i > kit.mates, G = i ? crewOf(kit, q.name, MATES[i - 1].gun).main : kit.main; return `<button data-who="${i}" class="${this.who === i ? "on" : ""}" ${out ? 'aria-disabled="true"' : ""}><b>${q.name}</b><small>${out ? "대기" : GUNS[G].name}</small></button>`; }).join("");
    this.q(".crewn").innerHTML = `<span>출동 인원</span><button data-m="-1" aria-label="한 명 줄이기" ${kit.mates <= 0 ? 'aria-disabled="true"' : ""}>−</button><b>${kit.mates + 1}명</b><button data-m="1" aria-label="한 명 늘리기" ${kit.mates >= MATES.length ? 'aria-disabled="true"' : ""}>+</button>`;
    this.q(".sets").innerHTML = `<button data-menu="1" class="${this.menu ? "on" : ""}" aria-expanded="${this.menu}">구성 불러오기 · 저장</button>${this.menu ? `<div class="menu"><h2>추천</h2>${PRESETS.map((p, i) => `<button data-preset="${i}" class="wide"><b>${p.name}</b><small>${p.note}</small></button>`).join("")}<h2>내 구성</h2>${sets.map((s, i) => `<div class="mine"><button data-load="${i}" class="wide" ${s ? "" : 'aria-disabled="true"'}><b>내 구성 ${i + 1}</b><small>${s ? `${GUNS[s.main].name} · ${VESTS[s.vest].name} · 투척 ${s.bangs + (s.cs ?? 0) + (s.sting ?? 0)}` : "비어 있음"}</small></button><button data-save="${i}">여기에 저장</button></div>`).join("")}<p>팀원의 장비까지 함께 담는다.</p></div>` : ""}`;
    const main = this.crew?.main ?? kit.main, rows: [Row, string, string, string][] = [["main", "주무기", GUNS[main].name, this.gunImg(main)], ...(m ? [] : ([["side", "보조무기", GUNS.glock17.name, this.gunImg("glock17")], ["stun", "비살상", GUNS[kit.stun ?? "taser7"].name, this.img(`item|${kit.stun ?? "taser7"}`)], ["blade", "근접", GUNS.strongarm.name, this.img("item|strongarm")], ["throw", "투척 주머니", THROW.filter((k) => this.pouch.includes(k)).map((k) => `${THROWS[k].kind} ${this.pouch.filter((q) => q === k).length}`).join(" · ") || "비어 있음", this.img(`item|${THROWS[this.pouch[0] ?? "bang"].model}`)]] as [Row, string, string, string][])), ["vest", "방탄복", VESTS[this.vest].name, this.vest === "none" ? "" : this.img(`wear|${this.vest}`)], ["head", "머리와 얼굴", [this.helmet ? "헬멧" : "", this.mask ? "방독면" : ""].filter(Boolean).join(" · ") || "없음", this.helmet ? this.img("wear|helm") : ""], ...(m ? [] : ([["aux", "보조장비 (N)", kit.aux === "nvg" ? "PVS-31 야간투시경" : "없음", kit.aux === "nvg" ? this.img("item|pvs31") : ""]] as [Row, string, string, string][]))];
    this.q(".rows").innerHTML = rows.map(([k, t, n, i]) => `<button data-row="${k}" class="${this.row === k ? "on" : ""}"><span class="pic">${i}</span><span><small>${t}</small><b>${n}</b></span></button>`).join("") + (m ? `<p>${m.name}의 권총, 섬광탄, 투시경은 팀이 함께 받는 것을 쓴다.</p>` : "");
    const show: Show = ["main", "side", "stun", "blade"].includes(this.row) ? { k: "gun", id: g, parts: this.parts(g), ammo: SLOTS[g] ? this.ammo(g) : null } : this.row === "throw" ? { k: "bangs", l: this.pouch } : { k: "man", look: this.row === "vest" ? "body" : "head", man: { name: m?.name ?? "나", model: m?.model ?? "officer", vest: this.vest, helmet: this.helmet, mask: this.mask, nvg: kit.aux === "nvg" && kit.helmet && this.helmet, main, bangs: m ? 2 : this.pouch.length } };
    this.bench.show(show); this.q(".cap").innerHTML = this.title(); this.q(".foot").innerHTML = this.numbers(); side.innerHTML = this.list(); side.scrollTop = top;
    const kg = this.crew ? crewLoad(this.crew, kit) : loadOf(kit), base = stride(loadOf(KIT)); this.q("footer").innerHTML = `<span>${m ? m.name : "내"} 짐 <b>${kg.toFixed(1)}kg</b></span><div class="weight"><b style="width:${Math.min(100, (kg / 26) * 100)}%"></b></div><span>걸음 <b>${Math.round((stride(kg) / base) * 100)}%</b></span><span class="sp"></span><button data-undo="1" ${JSON.stringify(kit) === this.was ? 'aria-disabled="true"' : ""}>되돌리기</button><button data-ok="1" class="go" id="b">확인</button>`;
    if (mark) this.el.querySelector<HTMLElement>(`[data-${mark[0]}="${CSS.escape(mark[1] ?? "")}"]`)?.focus({ preventScroll: true });
  }
  private title(): string {
    const g = this.gun, r = this.row; if (r === "throw") return `<h2>투척 주머니</h2><p>${POUCH}칸 가운데 ${this.pouch.length}칸을 채웠다. 임무 중에는 4를 길게 눌러 고르고, G로 바로 던진다.</p>`; if (r === "vest") return `<h2>${VESTS[this.vest].name}</h2><p>${VESTS[this.vest].note}</p>`; if (r === "head") return `<h2>${this.helmet ? "Ops-Core FAST SF" : "헬멧 없음"}${this.mask ? " · Avon C50" : ""}</h2><p>${this.helmet ? "권총탄과 파편을 막는다. 투시경을 달 수 있다." : "가볍지만 머리를 맞으면 끝이다. 투시경을 쓸 수 없다."}</p>`; if (r === "aux") return `<h2>${kit.aux === "nvg" ? "L3Harris PVS-31" : "보조장비 없음"}</h2><p>${kit.aux !== "nvg" ? "0.6kg 가볍다." : kit.helmet ? "어두운 곳이 밝게 보인다. 밝은 곳에서는 눈이 부시다. 팀원도 함께 쓴다." : "헬멧이 있어야 쓸 수 있다."}</p>`;
    return `<h2>${GUNS[g].name}</h2><p>${r === "blade" ? "늘 차고 있다. 5번으로 든다." : GUNS[g].note}</p>`;
  }
  /** 총의 숫자 막대. 얹어 본 부품이 있으면 달라지는 만큼을 함께 보인다. */
  private numbers(): string {
    if (this.row !== "main" && this.row !== "side") return ""; const g = this.gun, of = (p: Parts, a: AmmoId): [string, number, boolean][] => { const G = tuned(g, p), A = AMMO[a], near = G.near ?? 30 + G.loud * 8; return [["맨몸 위력", Math.min(1, (A.dmg * A.pellets) / 110), true], ["방탄복 관통", A.soft, true], ["겨누는 빠르기", Math.max(0.04, 1 - (G.adsTime - 0.1) / 0.28), true], ["반동", Math.min(1, Math.log(G.kick / 0.004) / Math.log(14)), false], ["벽 관통", A.pen / 42, false], ["총성", near / 42, false]]; };
    const p = this.parts(g), a = this.ammo(g), N = of(p, a), H = this.hover || this.hoverAmmo ? of(this.hover ?? p, this.hoverAmmo ?? a) : null, G = tuned(g, this.hover ?? p);
    return `<div class="num"><span>무게 ${G.weight.toFixed(2)}kg</span><span>겨누기 ${G.adsTime.toFixed(2)}초</span><span>장탄 ${G.mag}발</span><span>총성 ${Math.round(G.near ?? 30 + G.loud * 8)}m</span></div><div class="bars">${N.map(([n, v, up], i) => { const w = H ? H[i][1] : v, lo = Math.min(v, w), d = w - v, good = d > 0 === up; return `<span>${n}</span><u><s style="width:${lo * 100}%"></s>${Math.abs(d) > 0.004 ? `<s class="${good ? "up" : "dn"}" style="width:${Math.abs(d) * 100}%"></s>` : ""}</u>`; }).join("")}</div>`;
  }
  private list(): string {
    const r = this.row, card = (data: string, on: boolean, img: string, name: string, note: string) => `<button class="card ${on ? "on" : ""}" ${data} aria-pressed="${on}"><span class="pic">${img}</span><b>${name}</b><small>${note}</small></button>`;
    if (r === "blade") return `<h2>근접</h2><div class="grid">${card("", true, this.img("item|strongarm"), GUNS.strongarm.name, "총을 쓸 수 없을 때 V로 벤다.")}</div><p>모두에게 지급된다.</p>`;
    if (r === "stun") return `<h2>비살상 (3번으로 들기)</h2><div class="grid">${(["taser7", "spray"] as const).map((k) => card(`data-n="${k}"`, (kit.stun ?? "taser7") === k, this.img(`item|${k}`), GUNS[k].name, GUNS[k].note)).join("")}</div><p>팀원은 비살상 총을 주무기로 고를 수 있다: 빈백 870, PepperBall VKS.</p>`;
    if (r === "throw") { const l = this.pouch, bare = [{ name: "나", on: !!kit.mask }, ...MATES.slice(0, kit.mates).map((q) => ({ name: q.name, on: !!crewOf(kit, q.name, q.gun).mask }))].filter((q) => !q.on).map((q) => q.name);
      return `<h2>던지는 것 (${l.length} / ${POUCH}칸)</h2><div class="slots throws">${THROW.map((k) => { const n = l.filter((q) => q === k).length; return `<div><span class="pic">${this.img(`item|${THROWS[k].model}`)}</span><span><small>${THROWS[k].kind} · ${THROWS[k].weight}kg</small><b>${THROWS[k].name}</b><small>${THROWS[k].note}</small></span><span class="step"><button data-t="-${k}" aria-label="${THROWS[k].kind} 빼기" ${n ? "" : 'aria-disabled="true"'}>−</button><b>${n}</b><button data-t="+${k}" aria-label="${THROWS[k].kind} 넣기" ${l.length < POUCH ? "" : 'aria-disabled="true"'}>+</button></span></div>`; }).join("")}</div>${kit.cs && bare.length ? `<p class="warn">방독면이 없는 사람: ${bare.join(", ")}</p><div class="two"><button data-all="1">모두 방독면 챙기기</button></div>` : ""}<p>팀원은 섬광탄을 따로 가진다. 최루탄은 내 것을 함께 쓴다.</p>`; }
    if (r === "vest") return `<h2>방탄복</h2><div class="grid">${(["plate", "soft", "none"] as VestId[]).map((v) => card(`data-v="${v}"`, this.vest === v, v === "none" ? "" : this.img(`wear|${v}`), VESTS[v].name, `${VESTS[v].weight ? `${VESTS[v].weight}kg · ` : ""}${VESTS[v].note}`)).join("")}</div>`;
    if (r === "head") return `<h2>헬멧</h2><div class="grid">${card('data-h="1"', this.helmet, this.img("wear|helm"), "Ops-Core FAST SF", "1.5kg · 권총탄과 파편을 막는다. 소총탄은 뚫는다.")}${card('data-h="0"', !this.helmet, "", "없음", "가볍다. 투시경을 달 수 없다.")}</div><h2>방독면</h2><div class="grid">${card('data-k="1"', this.mask, this.img("item|c50"), "Avon C50", `0.5kg · 최루 가스를 막는다. ${this.mate ? "가스가 보이면 스스로 쓴다." : "N을 길게 눌러 쓴다. 쓰면 볼 수 있는 폭이 좁아진다."}`)}${card('data-k="0"', !this.mask, "", "없음", "0.5kg 가볍다.")}</div>`;
    if (r === "aux") return `<h2>보조장비</h2><div class="grid">${card('data-x="nvg"', kit.aux === "nvg", this.img("item|pvs31"), "L3Harris PVS-31", kit.helmet ? "0.6kg · 야간투시경. 헬멧을 쓴 팀원도 함께 쓴다." : "헬멧이 있어야 쓸 수 있다.")}${card('data-x="none"', kit.aux === "none", "", "없음", "0.6kg 가볍다.")}</div>`;
    const g = this.gun, p = this.parts(g), D = SLOTS[g]!, a = this.ammo(g), name = (s: Place) => PLACE[s] ?? D.find((d) => d.slot === s)!.name, places: Place[] = [...D.map((d) => d.slot), "ammo"];
    const guns = r === "main" ? `<h2>주무기</h2><div class="grid three">${MAINS.map((q) => card(`data-g="${q}"`, q === g, this.gunImg(q), GUNS[q].name, `${GUNS[q].cls} · ${GUNS[q].mag}발`)).join("")}</div>` : "";
    if (!this.place) return `${guns}<h2>부품과 탄약</h2><div class="slots">${places.map((s) => { const d = D.find((q) => q.slot === s), k = d ? p[d.slot] ?? "" : "", n = d ? (k ? d.list[k].name : d.none.name) : AMMO[a].name; return `<button data-place="${s}"><span class="pic">${this.img(d ? `part|${g}|${s}|${k}` : `ammo|${a}`)}</span><span><small>${name(s)}</small><b>${n}</b></span><i>바꾸기</i></button>`; }).join("")}</div><div class="two"><button data-bare="1">모두 떼기</button><button data-stock="1">처음대로</button></div>`;
    const d = D.find((q) => q.slot === this.place), tabs = `<div class="chips"><button data-place="">전체</button>${places.map((s) => `<button data-place="${s}" class="${s === this.place ? "on" : ""}">${name(s)}</button>`).join("")}</div>`;
    if (!d) return `${tabs}<div class="grid">${GUNS[g].ammo.map((q) => card(`data-a="${q}"`, q === a, this.img(`ammo|${q}`), AMMO[q].name, AMMO_NOTE[q] ?? "")).join("")}</div>`;
    return `${tabs}<div class="grid">${([["", d.none], ...Object.entries(d.list)] as [string, { name: string; note: string; w?: number }][]).map(([k, q]) => card(`data-part="${g}|${d.slot}|${k}"`, (p[d.slot] ?? "") === k, this.img(`part|${g}|${d.slot}|${k}`), q.name, `${q.w ? `${Math.round(q.w * 1000)}g · ` : ""}${q.note}`)).join("")}</div>`;
  }
  /** 장면마다: 총 위의 자리 이름표를 옮긴다. */
  frame(dt: number): void {
    const mid = this.q(".mid"), R = mid.getBoundingClientRect(); this.bench.frame(dt, { x: R.left, y: R.top, w: R.width, h: R.height }); const box = this.q(".tags"), l = this.place || (this.row !== "main" && this.row !== "side") ? [] : this.bench.marks(), em = parseFloat(getComputedStyle(document.documentElement).fontSize), W = 7.6 * em, key = `${this.gun}|${l.map((q) => q.slot).join()}`;
    if (box.dataset.k !== key) { box.dataset.k = key; this.tags.clear(); box.innerHTML = l.map((q) => `<i data-l="${q.slot}"></i><button data-place="${q.slot}">${PLACE[q.slot] ?? SLOTS[this.gun]!.find((d) => d.slot === q.slot)!.name}</button>`).join(""); for (const q of l) this.tags.set(q.slot, { a: box.querySelector<HTMLElement>(`[data-place="${q.slot}"]`)!, l: box.querySelector<HTMLElement>(`[data-l="${q.slot}"]`)!, x: NaN }); }
    if (!l.length) return; const cap = this.q(".cap").offsetHeight + 0.6 * em, foot = this.q(".foot").offsetHeight + 0.6 * em, ys = l.map((q) => q.y), top = Math.max(cap + 1.4 * em, Math.min(...ys) - 6.5 * em), bot = Math.min(R.height - foot - 1.4 * em, Math.max(...ys) + 9 * em);
    for (const up of [true, false]) { // 겹치지 않게 좌우로 벌린다
      const g = l.filter((q) => UP.has(q.slot) === up).sort((a, b) => a.x - b.x), xs = g.map((q) => q.x), lo = W / 2 + em, n = xs.length;
      for (let k = 0; k < 8; k++) for (let i = 1; i < n; i++) { const o = W - (xs[i] - xs[i - 1]); if (o > 0) { xs[i - 1] -= o / 2; xs[i] += o / 2; } }
      for (let i = 0; i < n; i++) xs[i] = Math.max(xs[i], i ? xs[i - 1] + W : lo); for (let i = n - 1; i >= 0; i--) xs[i] = Math.min(xs[i], i < n - 1 ? xs[i + 1] - W : R.width - lo);
      g.forEach((q, i) => { const T = this.tags.get(q.slot)!, x = xs[i], y = up ? top : bot; T.x = Number.isNaN(T.x) ? x : T.x + (x - T.x) * (1 - Math.exp(-14 * dt)); T.a.style.transform = `translate(-50%,-50%) translate(${T.x.toFixed(1)}px,${y.toFixed(1)}px)`; const dx = q.x - T.x, dy = q.y - y, len = Math.hypot(dx, dy); T.l.style.width = `${len.toFixed(1)}px`; T.l.style.transform = `translate(${T.x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`; });
    }
  }
}
