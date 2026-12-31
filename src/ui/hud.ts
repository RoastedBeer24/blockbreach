// 화면 위의 정보. 필요한 것만, 가장자리에.
import { caps } from "./keys";
import { missionOf } from "../maps/missions";
import { AMMO, THROWS, VESTS, TOOLS } from "../sim/arms";
import { clamp } from "../sim/math";
import type { Stage } from "../render/stage";
import { stat, type World } from "../sim/world";

export const TEAM = ["#9aa6b4", "#5aa2e8", "#e8b84a"];
const SLOT = ["주무기", "권총", "비살상", "투척", "나이프"];
const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);
export interface WheelItem { label: string; run: () => void }
export class Hud {
  readonly el = document.getElementById("hud")!; private $: Record<string, HTMLElement> = {}; private last: Record<string, string> = {}; private subs: { h: string; t: number }[] = []; private notes: { h: string; t: number }[] = []; private tags = new Map<string, HTMLElement>(); private marks: { p: { x: number; y: number; z: number }; t: number; text: string }[] = []; private hits: { el: HTMLElement; t: number }[] = []; private red = 0; private white = 0;
  wheel: { title: string; items: WheelItem[]; x: number; y: number; pick: number } | null = null; map = false; fps = "";
  constructor() {
    this.el.innerHTML = `<div class="abs" id="nv" hidden><b class="tube"></b></div><div class="abs" id="gas" hidden></div><div class="abs" id="mask" hidden></div><div class="abs" id="white"></div><div class="abs" id="hurt"></div><div class="abs" id="air"></div><div class="abs" id="low"></div><div class="abs" id="scope" hidden><p><kbd>F</kbd>카메라 빼기</p></div><div class="abs" id="tags"></div><div class="abs" id="cross"></div><div class="abs" id="bar" hidden><b></b></div><div class="abs" id="prompt"></div><div class="abs" id="ammo"></div><div class="abs" id="team"></div><div class="abs" id="body"></div><div class="abs" id="goal"></div><div class="abs" id="note"></div><div class="abs" id="subs"></div><div class="abs" id="wheel"></div><div class="abs" id="map" hidden></div><div class="abs" id="fps"></div>`;
    for (const e of this.el.querySelectorAll<HTMLElement>("[id]")) this.$[e.id] = e;
  }
  private eyeOf = false;
  private put(id: string, h: string): void { if (id === "prompt" || id === "goal") h = caps(h); if (this.last[id] !== h) { this.last[id] = h; this.$[id].innerHTML = h; } }
  say(name: string, color: string, text: string): void { this.subs.push({ h: `<span><b style="color:${color}">${esc(name)}</b>${esc(text)}</span>`, t: 2.2 + text.length * 0.07 }); if (this.subs.length > 3) this.subs.shift(); }
  note(text: string, t = 2.6): void { if (this.notes.some((n) => n.h === text)) return; this.notes.push({ h: text, t }); if (this.notes.length > 3) this.notes.shift(); }
  mark(p: { x: number; y: number; z: number }, text: string): void { this.marks = this.marks.filter((m) => m.text !== text); this.marks.push({ p, t: 1.8, text }); }
  hurt(dir: number, k: number): void { this.red = Math.min(1, this.red + 0.25 + k / 60); const e = document.createElement("div"); e.className = "hitdir"; e.style.transform = `rotate(${(-dir * 180) / Math.PI}deg)`; this.el.append(e); this.hits.push({ el: e, t: 1.1 }); }
  bang(k: number): void { this.white = Math.max(this.white, Math.min(1, k)); }
  reset(): void { this.subs = []; this.notes = []; this.marks = []; this.red = this.white = 0; this.wheel = null; for (const e of this.tags.values()) e.remove(); this.tags.clear(); for (const h of this.hits) h.el.remove(); this.hits = []; }
  update(w: World, st: Stage, dt: number, o: { slot: number; gadget: string; prompt: string; goal: string; semi: boolean; point: boolean }): void {
    const a = w.me, g = w.gunOf(a), $ = this.$, scope = st.scope >= 0 || st.robot; $.scope.hidden = !scope; if (this.eyeOf !== st.robot) { this.eyeOf = st.robot; this.el.classList.toggle("bot", st.robot); $.scope.classList.toggle("bot", st.robot); $.scope.innerHTML = st.robot ? '<i></i><p><b>THROWBOT 2</b> <kbd>W</kbd><kbd>S</kbd>앞뒤 <kbd>A</kbd><kbd>D</kbd>나 마우스로 돌기 <kbd>F</kbd>화면 끄기</p>' : "<p><kbd>F</kbd>카메라 빼기</p>"; st.gl.domElement.style.filter = st.robot ? "grayscale(1) contrast(1.12) brightness(1.18)" : ""; }
    // ---- 조준점
    if (g) { const G = stat(g), sp = Math.hypot(a.vx, a.vz) / 2.5, r = Math.round(4 + (w.spreadOf(a) * (1 + sp * 0.8) * (1 - a.crouch * 0.22) + (G.spread ?? 0) * 0.7 + a.bloom) * innerHeight * 0.62), hide = a.ads > 0.35 || a.run || scope || this.wheel || a.hp <= 0 || o.slot === 3 || w.safe, knife = o.slot === 4, L = Math.round(innerHeight / 135); if (knife) this.put("cross", hide ? "" : `<i style="left:-2px;top:-2px;width:4px;height:4px"></i>`); else this.put("cross", hide ? "" : [[-r - L, -1, L, 2], [r, -1, L, 2], [-1, -r - L, 2, L], [-1, r, 2, L]].map((q) => `<i style="left:${q[0]}px;top:${q[1]}px;width:${q[2]}px;height:${q[3]}px"></i>`).join("") + (a.laser ? "" : `<i style="left:-1px;top:-1px;width:2px;height:2px"></i>`)); }
    this.put("prompt", scope || this.wheel ? "" : o.prompt); $.bar.hidden = !w.hold.k; if (w.hold.k) ($.bar.firstElementChild as HTMLElement).style.width = `${clamp(w.hold.t / w.hold.need) * 100}%`;
    // ---- 탄약
    if (g) {
      const G = stat(g), left = G.single ? g.mags[0] : g.mags.filter((m) => m > 0).length, bang = o.slot === 3;
      if (o.slot === 3 && o.gadget) this.put("ammo", `<div class="g">${o.gadget === "robot" ? "Throwbot 2" : "기폭기"}</div><div class="n">${o.gadget === "robot" ? a.gearN : w.charges.filter((c) => c.by === a.id).length}<small>${o.gadget === "robot" ? "대" : "개 붙임"}</small></div><div class="m">왼쪽 단추로 ${o.gadget === "robot" ? "던지기 · 오른쪽 단추를 누르면 살살" : "터뜨리기"}</div><div id="slots">${SLOT.map((s, i) => `<span class="${i === 3 ? "on" : ""}">${i + 1} ${s}${i === 3 ? ` ${w.thrown}` : ""}</span>`).join("")}</div>`); else if (o.slot === 4) this.put("ammo", `<div class="g">${G.name}</div><div class="m">왼쪽 단추나 V로 공격</div><div id="slots">${SLOT.map((s, i) => `<span class="${i === 4 ? "on" : ""}">${i + 1} ${s}${i === 3 ? ` ${w.thrown}` : ""}</span>`).join("")}</div>`); else
      this.put("ammo", `<div class="g">${bang ? `${THROWS[w.pick].name} ${THROWS[w.pick].kind}` : G.name}</div><div class="n ${!bang && g.load <= G.mag * 0.25 ? "low" : ""}">${bang ? w.left[w.pick] : g.id === "spray" ? Math.ceil(g.load / 8) : g.load}<small>${bang ? "개" : g.id === "spray" ? "초" : G.single ? `/ ${left}발${g.side ? ` · 옆 ${g.side}` : ""}` : `/ 탄창 ${left}`}</small></div><div class="m">${bang ? `왼쪽 단추로 던지기${w.thrown > w.left[w.pick] ? " · 4 길게: 고르기" : ""}` : `${AMMO[g.ammo].name}${g.id === "spray" ? " · 누르고 있기" : G.auto ? ` · ${o.semi ? "단발" : "연발"}` : ""}${a.reload > 0 ? " · 재장전 중" : ""}`}</div>${bang ? "" : this.gadgets(w, o.point)}<div id="slots">${SLOT.map((s, i) => `<span class="${i === o.slot ? "on" : ""}">${i + 1} ${s}${i === 3 ? ` ${w.thrown}` : ""}</span>`).join("")}</div>`);
    }
    // ---- 가스와 방독면
    const G0 = Math.min(1, a.gas), smoke = a.hp > 0 ? st.smoke.inside : 0; $.gas.style.opacity = (Math.max(G0 * 0.95, smoke * 0.35)).toFixed(2); $.gas.style.setProperty("--b", `${(G0 * 0.34).toFixed(2)}rem`); $.gas.hidden = G0 < 0.02 && smoke < 0.02; $.mask.hidden = !a.masked;
    this.put("air", w.mission && a.mask && !a.masked && (a.gas > 0.1 || smoke > 0.08) ? "<kbd>N</kbd>길게: 방독면 쓰기" : a.masked && !w.gas.any ? "<kbd>N</kbd>길게: 방독면 벗기" : a.gas > 0.35 && !a.mask ? "가스 때문에 앞이 잘 안 보인다. 밖으로 나가세요" : "");
    // ---- 몸
    const v = a.vest; this.put("body", `${a.bleed > 0.1 ? `<div class="bleed">피가 난다 <kbd>H</kbd>붕대 ${w.kits}</div>` : ""}<div class="t"><span>체력</span><b>${Math.max(0, Math.ceil(a.hp))}</b></div><div class="meter"><b style="width:${clamp(a.hp / 100) * 100}%;${a.hp < 35 ? "background:var(--red)" : ""}"></b></div><div class="t"><span>${VESTS[v].name}</span><b>${v === "plate" ? Math.max(0, Math.round(a.plate)) : v === "soft" ? "정상" : ""}</b></div>${v === "plate" ? `<div class="meter v"><b style="width:${clamp(a.plate / 100) * 100}%"></b></div>` : ""}${a.gear !== "none" ? `<div class="t gear"><span>${TOOLS[a.gear].kind}</span><b>${a.gear === "shield" ? (a.guard > 0.5 ? "들었음" : "등에 멤") : TOOLS[a.gear].n ? (w.bot && a.gear === "robot" ? "나가 있음" : a.gearN) : ""}</b></div>` : ""}`);
    // ---- 팀
    if (w.mission) {
      const p = w.squad.pick, name = p === 0 ? "전체" : p === 1 ? "A조" : p === 2 ? "B조" : w.actors[p - 10]?.name ?? "";
      const st2 = (b: (typeof w.actors)[0]) => { if (b.hp <= 0) return "쓰러짐"; if ((w.squad.mem.get(b.id)?.target ?? -1) >= 0) return "교전 중"; const q = b.order; if (!q) return ""; if (q.k === "stack") return q.g.set ? "폭파 대기" : q.g.stage === "act" && q.g.worker === b.id ? "문 여는 중" : q.g.stage === "ready" && q.g.hold ? "돌입 대기" : "문으로 이동"; if (q.k === "rope" && q.g.stage === "ready") return "돌입 대기"; return { follow: "따라오는 중", hold: "경계", enter: "진입", cuff: "제압", rope: "레펠", snipe: "틈을 노리는 중", mend: "붕대 감는 중", idle: "" }[q.k]; };
      const l = w.actors.filter((b) => b.side === "cop" && b !== a); this.put("team", l.length ? `<p><kbd>Tab</kbd>명령 받을 사람 <b>${name}</b></p>` + l.map((b) => `<div class="${b.hp <= 0 ? "x" : p === 0 || p === b.team || p === 10 + b.id ? "on" : ""}" style="--c:${TEAM[b.team]}"><b>${b.name}</b><span>${st2(b)}</span></div>`).join("") : "");
    } else this.put("team", "");
    this.put("goal", o.goal);
    // ---- 말과 알림
    for (const s of this.subs) s.t -= dt; this.subs = this.subs.filter((s) => s.t > 0); this.put("subs", this.subs.map((s) => s.h).join("<br>")); for (const s of this.notes) s.t -= dt; this.notes = this.notes.filter((s) => s.t > 0); this.put("note", this.notes.map((s) => `<div>${esc(s.h)}</div>`).join(""));
    // ---- 이름표와 명령 표시
    const want = new Set<string>(), tag = (k: string, x: number, y: number, h: string, c: string, cls = "") => { want.add(k); let e = this.tags.get(k); if (!e) { e = document.createElement("div"); e.innerHTML = h; e.style.setProperty("--c", c); this.$.tags.append(e); this.tags.set(k, e); } const cn = `tag ${cls}`; if (e.className !== cn) e.className = cn; e.style.left = `${x}px`; e.style.top = `${y}px`; };
    if (!scope) {
      const put: { x: number; y: number }[] = [], eye = w.eye(a); if (w.mission) for (const b of w.actors) { if (b.side !== "cop" || b === a || b.hp <= 0) continue; const h = st.headOf(b.id); if (!h) continue; const d = Math.hypot(b.x - a.x, b.z - a.z); if (d > 26) continue; const s = st.project({ x: h.x, y: h.y + 0.5, z: h.z }); if (!s) continue; const see = w.sp.clear(eye, w.eye(b)); if (see) { for (let n = 0; n < 4; n++) if (put.some((q) => Math.abs(q.x - s.x) < innerWidth * 0.04 && Math.abs(q.y - s.y) < innerHeight * 0.028)) s.y -= innerHeight * 0.028; put.push(s); } tag(`a${b.id}`, s.x, s.y, `<b>${b.name}</b><i></i>`, TEAM[b.team], see ? "" : "far"); }
      for (const m of this.marks) { m.t -= dt; const s = st.project({ x: m.p.x, y: m.p.y + 0.15, z: m.p.z }); if (s && m.t > 0) tag(`m${m.text}`, s.x, s.y, `${esc(m.text)}<i></i>`, "", "mark"); } this.marks = this.marks.filter((m) => m.t > 0);
    }
    for (const [k, e] of this.tags) if (!want.has(k)) { e.remove(); this.tags.delete(k); }
    // ---- 섬광, 피해
    this.white = Math.max(0, Math.min(this.white, 1) - dt * (this.white > 0.75 ? 0.2 : 0.42)); $.white.style.opacity = String(clamp(this.white * 1.1)); this.red = Math.max(0, this.red - dt * 1.4); $.hurt.style.opacity = String(clamp(this.red)); $.low.style.opacity = String(a.hp <= 0 ? 1 : clamp((40 - a.hp) / 45)); for (const h of this.hits) { h.t -= dt; h.el.style.opacity = String(clamp(h.t)); if (h.t <= 0) h.el.remove(); } this.hits = this.hits.filter((h) => h.t > 0);
    this.night(st.nv); this.drawWheel(); $.map.hidden = !this.map; if (this.map) this.plan(w); this.put("fps", this.fps);
  }
  /** 켜 둔 장비를 한 줄로. */
  private gadgets(w: World, point: boolean): string { const a = w.me, l = [point ? "지향 사격" : "", w.lit(a) ? "라이트" : "", a.laser === "vis" ? "레이저" : a.laser === "ir" ? "적외선" : "", a.nv ? "투시경" : ""].filter(Boolean); return l.length ? `<div class="kit">${l.map((s) => `<i>${s}</i>`).join("")}</div>` : ""; }
  /** 투시경을 내리고 올리는 동안 검은 몸통이 눈앞을 지나간다. 다 내려오면 그림은 night.ts가 그린다. */
  private night(k: number): void { const s = k.toFixed(2); if (this.last.nv === s) return; this.last.nv = s; const e = this.$.nv, on = k <= 0.02 || k > 0.9; e.hidden = on; if (!on) (e.children[0] as HTMLElement).style.transform = `translateY(${k < 0.5 ? -100 + k * 200 : (k - 0.5) * 230}%)`; }
  private drawWheel(): void {
    const q = this.wheel; if (!q) return this.put("wheel", ""); const n = q.items.length, len = Math.hypot(q.x, q.y); if (len > 26) { const a = (Math.atan2(q.x, -q.y) + Math.PI * 2) % (Math.PI * 2); q.pick = Math.round((a / (Math.PI * 2)) * n) % n; }
    this.put("wheel", `<div class="r"></div><div class="h">${esc(q.title)}<br>마우스를 밀어 고르기</div>` + q.items.map((it, i) => { const a = (i / n) * Math.PI * 2; return `<div class="o ${i === q.pick ? "on" : ""}" style="left:${(Math.sin(a) * 9.6).toFixed(2)}rem;top:${(-Math.cos(a) * 6.4).toFixed(2)}rem">${esc(it.label)}</div>`; }).join(""));
  }
  /** 지금 있는 층의 평면도. */
  private plan(w: World): void {
    const a = w.me, D = w.map.def, up = floorOf(D, a.y), out = w.mission && w.roomOf(a) < 0 && !(D.floors && up === D.floors.length - 1), R = roomsOn(D, up), bx = up === 3 ? [[0, 0, 22.1, 12]] : R.flatMap((r) => r.rects), near = out ? w.cops().filter((b) => Math.hypot(b.x - a.x, b.z - a.z) < 6) : [], px = near.map((b) => b.x), pz = near.map((b) => b.z), x0 = Math.min(...bx.map((q) => q[0]), ...px) - 1, x1 = Math.max(...bx.map((q) => q[2]), ...px) + 1, z0 = Math.min(...bx.map((q) => q[1]), ...pz) - 1, z1 = Math.max(...bx.map((q) => q[3]), ...pz) + 1, /* 밖에 있으면 내가 보이게 넓힌다 */ F = missionOf(D.id).floors, many = w.mission && F.length > 2, k = Math.min((innerWidth * (many ? 0.5 : 0.6)) / (x1 - x0), (innerHeight * 0.62) / (z1 - z0)), X = (x: number) => (x - x0) * k, Z = (z: number) => (z - z0) * k; let c = this.$.map.querySelector("canvas"); if (!c) { this.$.map.innerHTML = `<div class="floors"><canvas></canvas><div class="rest"></div></div><p></p>`; c = this.$.map.querySelector("canvas")!; } c.width = X(x1); c.height = Z(z1); this.$.map.querySelector("p")!.textContent = w.mission ? `${missionOf(D.id).floors[up]} · 파랑 A조, 노랑 B조${w.deal ? (w.deal.known ? " · 붉은 방: 일당이 빌린 방, 초록 방: 투숙객" : " · 어느 방인지 모른다. 1층 사무실의 숙박부를 찾는다") : ""}` : "경찰 본부"; paintPlan(c, D, up, X, Z, k, w);
    // 층이 여럿이면 다른 층도 옆에 작게 보인다
    const rest = this.$.map.querySelector<HTMLElement>(".rest")!; if (many) { const l = F.map((_, i) => i).filter((i) => i !== up), key = `${up}|${w.deal?.known}|${w.squad.seen.size}|${innerWidth}`; if (rest.dataset.k !== key) { rest.dataset.k = key; rest.innerHTML = l.map((i) => `<div><canvas></canvas><span>${F[i]}</span></div>`).join(""); const q = (innerWidth * 0.2) / 22.6; rest.querySelectorAll("canvas").forEach((e, n) => { e.width = Math.round(22.6 * q); e.height = Math.round(12.5 * q); paintPlan(e, D, l[n], (x) => (x + 0.25) * q, (z) => (z + 0.25) * q, q, w); }); } } else if (rest.innerHTML) (rest.innerHTML = ""), (rest.dataset.k = "");
    const g = c.getContext("2d")!; for (const b of w.actors) { const show = b.side === "cop" || b.safe; if (!show || (w.mission && floorOf(D, b.y) !== up)) continue; g.save(); g.translate(X(b.x), Z(b.z)); g.rotate(-b.yaw); g.fillStyle = b === a ? "#fff" : b.side === "cop" ? TEAM[b.team] : b.side === "civ" ? "#6fc48a" : "#8b5a55"; if (b.side === "cop" && b.hp > 0) { g.beginPath(); g.moveTo(0, -0.42 * k); g.lineTo(0.28 * k, 0.28 * k); g.lineTo(-0.28 * k, 0.28 * k); g.fill(); } else g.fillRect(-0.2 * k, -0.2 * k, 0.4 * k, 0.4 * k); g.restore(); }
  }
}
/** 그 높이의 층 번호와, 그 층에 걸친 방들. */
export const floorOf = (D: World["map"]["def"], y: number): number => (D.floors ?? [0, 3]).reduce((n, f, i) => (i && y > f - 1.4 ? i : n), 0);
const roomsOn = (D: World["map"]["def"], up: number) => { const f = (D.floors ?? [0, 3])[up]; return D.rooms.filter((r) => r.y < f + 1 && r.y + r.h > f + 1.5); };
export function paintPlan(c: HTMLCanvasElement, D: World["map"]["def"], up: number, X: (x: number) => number, Z: (z: number) => number, k: number, w: World | null = null): void {
  const g = c.getContext("2d")!, R = roomsOn(D, up), deal = w?.deal, tone = (r: (typeof R)[0]) => { const i = D.rooms.indexOf(r), s = deal?.known ? deal.stays.find((q) => q.g.room === i || q.g.bath === i) : null; return s?.who === "gang" ? "#6b2b2b" : s?.who === "guest" ? "#27533a" : deal && r.h < 5 && w!.squad.seen.has(i) ? "#34495e" : "#22303f"; }; g.fillStyle = "#141d29"; g.fillRect(0, 0, c.width, c.height);
  for (const { b } of D.mass) { g.fillStyle = "#5d6b7b"; g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); } for (const r of R) for (const q of r.rects) g.fillStyle = tone(r), g.fillRect(X(q[0]), Z(q[1]), (q[2] - q[0]) * k, (q[3] - q[1]) * k);
  for (const { b } of D.carve) if (floorOf(D, b.y0) === up) { g.fillStyle = "#22303f"; g.fillRect(X(b.x0), Z(b.z0), (b.x1 - b.x0) * k, (b.z1 - b.z0) * k); }
  for (const [l, col, wd] of [[D.windows, "#7fb4dd", 1], [D.doors, "#d9b25a", 0.96]] as const) for (const d of l) if (floorOf(D, d.y) === up) { const W = ((d.w ?? wd) * k), T = 0.24 * k; g.fillStyle = col; if (d.axis === "x") g.fillRect(X(d.x) - W / 2, Z(d.z) - T / 2, W, T); else g.fillRect(X(d.x) - T / 2, Z(d.z) - W / 2, T, W); }
  g.fillStyle = "#cfd8e2"; g.font = `600 ${Math.round(k * 0.5)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; for (const r of R) { const q = [...r.rects].sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]))[0]; const nm = r.name.replace(/^\d+호 욕실$/, "욕실"); g.save(); g.translate(X((q[0] + q[2]) / 2), Z((q[1] + q[3]) / 2)); if (g.measureText(nm).width > (q[2] - q[0]) * k) g.rotate(-Math.PI / 2); g.fillText(nm, 0, 0); g.restore(); }
  if (up === 3) for (const p of D.props) if (p.m === "anchor") { g.fillStyle = "#e8b84a"; g.beginPath(); g.arc(X(p.x), Z(p.z), k * 0.32, 0, 7); g.fill(); g.fillText("줄 고리", X(p.x), Z(p.z) + (p.z > 6 ? -k * 0.8 : k * 0.8)); }
}
