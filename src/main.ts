// 게임의 바퀴: 입력을 받아 세계를 한 틱씩 돌리고, 그 사이를 이어 그린다.
import { Ride } from "./ui/ride";
import { Ears, humsOf, type Hum } from "./ui/hear";
import "./ui/style.css";
import * as THREE from "three";
import { loadFx } from "./render/fx";
import { app, startApp } from "./ui/app";
import { Party } from "./ui/party";
import type { Start } from "./net/host";
import { Pace } from "./render/pace";
import { NAMES, rate, RUNGS } from "./render/grade";
import { Stage } from "./render/stage";
import type { Sip } from "./render/canteen";
import type { Act } from "./render/view";
import { AMMO, GUNS, like, THROWS, type ThrowId, fits870, shieldy } from "./sim/arms";
import { missionOf } from "./maps/missions";
import { readBook, takeProof } from "./sim/deal";
import { burning, setFan } from "./sim/fumes";
import { readClue } from "./sim/clues";
import { disarm, rummage, spot, type Task } from "./sim/duty";
import { hasCam, lookTraps, Notice, POLE, poleHead, underHead } from "./sim/cam";
import { inSights, josa } from "./sim/friend";
import { below } from "./sim/drill";
import type { Mode } from "./sim/crush";
import { hook, inward, overAt, overQ, ropeHint } from "./sim/rope";
import { startle } from "./sim/nerve";
import { canFull, fitScreen, full, isFull, keysHeld, turn } from "./ui/screen";
import { clamp, dist3, fwd, rayBox, v3, wrap, yawTo } from "./sim/math";
import { able, beyond, command, ownSide, picked, type Cmd } from "./sim/squad";
import { hasKit, left, savable, treat, TREAT } from "./sim/medic";
import { blow, botNear, force, mkOf, plant, risk, setWedge, takeBot, throwBot, type Force } from "./sim/tools";
import { drones, launch } from "./sim/drone";
import { patience, tension } from "./sim/hostage";
import { DRINKS } from "./art/model/drinks";
import { DT, IDLE, stat, World, type From, type Input, LAMP, storey } from "./sim/world";
import { lay, lift as hoist } from "./sim/haul";
import { Bench } from "./render/bench";
import { Armory } from "./ui/armory";
import { Hud, TEAM, type WheelItem } from "./ui/hud";
import { downNear, fold, FOLD, mount, raise, RAISE, rungHint } from "./sim/ladder";
import { fit } from "./sim/parts";
import { powerOf } from "./render/fit";
import { jot, markOf, keyOf } from "./ui/records";
import { Screens } from "./ui/screens";
import { home } from "./ui/keys";
import { keep, kit, settings } from "./ui/settings";
import { FEET, MIX, Sound } from "./ui/sound";
import { voiceOf } from "./sim/cast";
import { RADIO } from "./sim/talk";

const canvas = document.getElementById("view") as HTMLCanvasElement, query = new URLSearchParams(location.search), TEST = query.has("test");
const stage = firstStage(), hud = new Hud(), snd = new Sound();
/** 지향 사격을 켜 두었는가 */ let pointing = false;
let w: World, inp: Input = { ...IDLE }, busy = true, locked = false, free = TEST, slot = 0, toss = -1, tossed = false, back = 0, endT = 0, crouch = false, look = { x: 0, y: 0 }, started = false, tips = 0;
const keys = new Set<string>(); let press: { code: string; t: number; done: boolean; /** 누를 때 보던 문 */ door?: number } | null = null;
const screens = new Screens({ resume: () => resume(), mission: (id, from) => void start(id, from), hq: () => void start("hq"), sound: (k) => { if (k === "ui") return snd.tap(); snd.start(); snd.small(k as "ui"); }, changed: () => { stage.fov = settings.fov; stage.blood = settings.blood; hud.calm = settings.hud === "calm"; stage.sway = settings.shake; if (fitScreen()) stage.resize(); snd.setVolume(settings.volume); snd.musicVolume = settings.music; snd.swell(); quality(); }, gauge: () => { if (w && !busy) gauge(); } });
/** 장비 창과 그 3D 작업대. */
const bench = new Bench(stage.gl, () => w.me), armory = new Armory(screens, bench, (k) => { snd.start(); snd.small(k as "ui"); }); screens.armory = armory;

// ---- 화질: 느리면 그리는 크기를 줄인다
let act: Act = { k: "none", t: 0 }, actLen = 1, actEnd: (() => void) | null = null, actCue: { at: number; f: () => void }[] = [];
/** 던지거나 띄워 놓고 화면으로 모는 것. */
const bots = (t: string): boolean => t === "robot" || t === "drone", botName = (): string => (w.me.gear === "drone" ? "드론" : "로봇");
/** 넷째 칸에 든 도구, 로봇을 몰고 있는가, 던진 로봇이 서면 화면을 켤 것인가 */ let gadget: "" | "clicker" | "robot" | "pole" = "", driving = false, waiting = false, pressed = 0;
/** 총을 내리고 손으로 하는 일. 끝나면 end를 부른다. */
function doing(k: Act["k"], len: number, end: (() => void) | null = null): void { if (k !== "door" && k !== "kick" && k !== "nvg") w.me.reload = 0; actCue = []; act = { k, t: 0 }; actLen = len; actEnd = end; }
const auto = new Pace(Math.max(0, settings.rung)); let  acc = 0, frames = 0, ft = 0;
const looks = () => (settings.quality === "auto" ? RUNGS[auto.rung] : settings.look);
function quality(): void { stage.setLook(TEST ? RUNGS[+(query.get("look") ?? 2)] : looks()); }
function pace(dt: number): void { frames++; ft += dt; if (ft < 0.5) return; const fps = frames / ft; hud.fps = settings.fps ? `${Math.round(fps)} fps · ${settings.quality === "auto" ? `자동 ${NAMES[auto.rung]}` : "직접 고름"} · ${Math.round(looks().scale * 100)}%` : ""; if (settings.quality === "auto" && !TEST) { const was = auto.rung; if (auto.tick(settings.cap && fps > settings.cap * 0.9 ? Math.max(fps, 60) : fps) !== was) { settings.rung = auto.rung; quality(); } } frames = 0; ft = 0; }
/** 처음 켤 때 한 번, 이 컴퓨터를 재어 자동의 첫 단계를 고른다. 본부는 임무보다 가벼우므로 더해서 본다. */
function gauge(): void { auto.rung = settings.rung = rate(stage.measure(w) * 1.5); keep(); quality(); }

app.on(() => { if (screens.open === "title") screens.title(); }); startApp();
/** 그래픽이 아예 켜지지 않으면 까닭과 할 일을 알려 준다. 가장자리 다듬기가 걸림돌일 수도 있으니 그것을 빼고 한 번 더 해 본다. */
function firstStage(): Stage {
  for (const smooth of settings.smooth ? [true, false] : [false]) try { return new Stage(canvas, smooth); } catch (e) { console.warn(e); }
  const d = Object.assign(document.createElement("div"), { id: "nogpu", innerHTML: `<div class="win"><h1>그래픽을 켜지 못했습니다</h1><p>브라우저가 그래픽카드를 쓰지 못하고 있습니다. 그래픽이 한 번 멎으면 브라우저가 잠시 막아 두기도 합니다.</p><p>1. 브라우저 창을 모두 닫았다가 다시 여세요.<br>2. 그래도 안 되면 브라우저 설정의 시스템에서 <b>그래픽 가속 사용</b>이 켜져 있는지 보세요.<br>3. 그래픽 드라이버를 새로 받으세요.</p><p><button id="again">다시 해 보기</button></p></div>` }); document.body.append(d); d.querySelector("button")!.onclick = () => location.reload(); throw new Error("WebGL을 켤 수 없다");
}
/** 하는 도중에 그래픽 연결이 끊겼을 때: 멈추고, 이어지면 화질을 낮춰 이어 간다. */
let dropT = 0, dropped = false;
stage.onLost = () => {
  canvas.style.visibility = "hidden"; if (busy) return; letGo(); if (document.pointerLockElement) document.exitPointerLock(); hud.el.classList.add("off");
  if (!dropped) { dropped = true; if (settings.quality === "auto") auto.rung = settings.rung = Math.min(RUNGS.length - 1, Math.max(3, auto.rung + 1)); else settings.look = { ...settings.look, shadow: 0, scale: Math.min(0.85, settings.look.scale) }; keep(); }
  const tell = (h: string, p: string) => screens.show("gpu", `<div class="win"><h1>${h}</h1><p>${p}</p><p><button class="go" id="again">게임 다시 열기</button></p></div>`, (q) => { q("#again").onclick = () => location.reload(); });
  tell("그래픽 연결이 끊겼습니다", "그래픽카드가 잠시 멎었습니다. 다시 잇는 중입니다. 이어지면 화질을 낮춰 계속합니다."); clearTimeout(dropT); dropT = window.setTimeout(() => { if (stage.lost) tell("그래픽을 다시 잇지 못했습니다", "게임을 다시 열어 주세요. 그래도 안 되면 브라우저 창을 모두 닫았다가 다시 여세요."); }, 8000);
};
stage.onBack = () => { dropped = false; canvas.style.visibility = ""; clearTimeout(dropT); quality(); void stage.ready().then(() => { if (screens.open !== "gpu") return; if (started && w) { screens.pause(w.mission); hud.note("그래픽을 다시 이었다. 화질을 낮췄다", 4); } else screens.title(); }); };
/** 함께하기. 방장이면 세계를 돌려 알리고, 손님이면 받아 그린다. */
const party = new Party(screens, { start: (s) => void start(s.id, s.from, s), hq: () => void start("hq"), note: (t) => hud.note(t, 3), ring: () => snd.small("ding"), away: () => !!w?.mission || busy }); screens.party = party;
/** 이어지는 동안에 새로 시작하라는 말이 오면 마친 뒤에 한다. */ let queued: (() => void) | null = null;
async function start(id: string, from: From = "front", sent?: Start): Promise<void> {
  if (busy && started) { queued = () => void start(id, from, sent); return; }
  if (!sent && id === "hq") { party.guest?.leave(); if (w?.mission) party.host?.hq(); }
  if (ride) { ride = null; snd.hush(); hud.el.classList.remove("ride"); veil.remove(); rideTip.remove(); } busy = true; keep(); if (document.pointerLockElement) document.exitPointerLock(); hud.reset(); hud.el.className = "off"; snd.music(id === "hq"); calmTune = true;
  const step = screens.loading(id === "hq" ? "본부로 가는 중" : "현장으로 가는 중"); await new Promise((r) => setTimeout(r, 30));
  const seed = TEST ? +(query.get("seed") ?? 1) : (Date.now() ^ (Math.random() * 1e9)) >>> 0, level = TEST ? ((query.get("level") as "normal") ?? "normal") : settings.level, mode: Mode = id === "hq" ? "normal" : TEST ? ((query.get("mode") as Mode) ?? "normal") : settings.mode, plan = sent ?? (id !== "hq" && party.host?.peers.length ? party.host.start(id, from, level, seed, mode) : null);
  w = plan ? new World(id, structuredClone(plan.host.kit), plan.seed, from, plan.level, structuredClone(plan.guests), plan.host.name, plan.mode ?? "normal") : new World(id, { ...kit }, seed, from, level, [], "나", mode); if (sent) w.become(sent.you); ears = new Ears(w); hums = humsOf(w); step(0.15);
  await stage.load(w, (k) => step(0.15 + k * 0.7)); if (!started) { await stage.view.load(); await loadFx((k) => step(0.85 + k * 0.12)); await bench.load(); } await stage.ready(); stage.prime(w); if (!TEST && settings.quality === "auto" && settings.rung < 0) gauge(); step(1);
  inp = { ...IDLE, yaw: w.me.yaw, pitch: 0 }; slot = 0; toss = -1; gadget = ""; driving = waiting = false; crouch = false; carry = null; if (stage.canteen) stage.canteen.onSound = (k, p) => snd.small(k as "ui", { p: { x: p.x, y: p.y, z: p.z }, far: 6 }); act = { k: "none", t: 0 }; grabbing = null; binning = null; stage.reaching = null; if (stage.canteen) stage.canteen.taking = false; worn = JSON.stringify(kit); endT = 0; stage.scope = -1; press = null; keys.clear(); acc = 0; auto.fresh(); busy = false; hud.el.className = ""; if (sent) party.guest?.enter(w); else if (plan) party.host?.enter(w);
  if (id !== "hq" && from !== "roof" && from !== "drain" && (TEST ? query.has("ride") : settings.ride)) await board(); if (!started && !TEST) { started = true; screens.title(); } else { started = true; if (TEST) screens.close(); else resume(false); } if (queued) { const f = queued; queued = null; f(); } else if (stage.lost) stage.onLost();
}
/** 현장으로 가는 차 안. 끝나거나 건너뛰면 승합차 뒤에서 시작한다. */
let ride: Ride | null = null; const veil = Object.assign(document.createElement("div"), { id: "rideveil" }), rideTip = Object.assign(document.createElement("div"), { id: "ridetip", innerHTML: "<kbd>Space</kbd>건너뛰기" });
async function board(): Promise<void> { document.body.append(veil, rideTip); veil.style.opacity = "1"; try { await stage.boarding(); ride = new Ride(w, snd, hud, !!stage.out?.rain); hud.el.classList.add("ride"); } catch (e) { console.warn(e); veil.remove(); rideTip.remove(); } }
function riding(dt: number): void {
  const r = ride!; hud.el.classList.remove("off"); r.step(dt); veil.style.opacity = String(r.dark); hud.update(w, stage, dt, { slot, gadget, mark: "", prompt: "", goal: "", semi: w.semi, point: false }); if ((hearT -= dt) <= 0) { hearT = 0.15; snd.space(0.2); const v = r.speed; snd.steady([{ id: "ride", key: "ride", gain: 0.05 * (0.35 + 0.65 * v) * Math.min(1, r.t / 0.8), rate: 0.72 + 0.28 * v }, ...(stage.out?.rain ? [{ id: "rain", key: "rainin", gain: 0.03 }] : [])]); }
  if (r.done) { ride = null; hud.el.classList.remove("ride"); rideTip.remove(); inp.yaw = w.me.yaw; inp.pitch = 0; veil.style.transition = "opacity .5s"; veil.style.opacity = "0"; setTimeout(() => { veil.remove(); veil.style.transition = ""; }, 600); return; }
  stage.ride(w, r.crew, { yaw: r.yaw, pitch: r.pitch }, dt, r.t, r.speed);
}
/** 들리는 길과 살림의 소리 (hear.ts). 0.15초마다 고른다. */
let calmTune = true, ears!: Ears, hums: Hum[] = [], hearT = 0, beatT = 0;
function hearing(dt: number): void {
  if ((hearT -= dt) > 0) return; hearT = 0.15; if (!w.mission && calmTune === below(w.me)) { calmTune = !calmTune; snd.music(calmTune); } /* 훈련장에서는 음악을 끈다 */ const c = stage.cam.position, ear = v3(c.x, c.y, c.z); snd.space(ears.ring(ear)); snd.amp = !!w.kit.ears; const by = new Map<string, { id: string; key: string; gain: number; p: { x: number; y: number; z: number }; cut: number }[]>();
  for (const [i, h] of hums.entries()) { if (h.live && !w.power) continue; const d = dist3(ear, h.p); if (d > h.far * 2) continue; const H = ears.over(ear, h.p), q = H?.p ?? h.p, L = dist3(ear, q), g = 1.8 * h.gain * (H?.gain ?? 1) * Math.max(0, 1 - L / (h.far * 2)) / (1 + (L / h.far) * 2.5); if (g < 0.0008) continue; const l = by.get(h.key) ?? []; l.push({ id: `${h.key}${i}`, key: h.key, gain: g, p: q, cut: H?.cut ?? 20000 }); by.set(h.key, l); }
  for (const [i, b] of [...drones(w), ...(w.wild?.air && !w.wild.out ? [w.wild] : [])].entries()) { const mineNow = driving && b === w.bot, H = mineNow ? null : ears.over(ear, v3(b.x, b.y, b.z)), q = H?.p ?? v3(b.x, b.y, b.z), L = mineNow ? 2.2 : dist3(ear, q), g = (0.8 * (H?.gain ?? 1) * Math.max(0, 1 - L / 24)) / (1 + L * 0.9); if (g > 0.0008) by.set(`drone${i}`, [{ id: `drone${i}`, key: "drone", gain: g, p: q, cut: H?.cut ?? 20000 }]); }
  if (w.fumes) { const add = (id: string, key: string, p: { x: number; y: number; z: number }, gain: number) => { const H = ears.over(ear, p), q = H?.p ?? p, L = dist3(ear, q), g = (gain * (H?.gain ?? 1) * Math.max(0, 1 - L / 26)) / (1 + L * 0.35); if (g > 0.0008) by.set(id, [{ id, key, gain: g, p: q, cut: H?.cut ?? 20000 }]); }; const u = w.map.def.uses.find((q) => q.k === "vent"); if (w.fumes.fan && w.power && u) add("fan", "freezer", v3(u.x - 2, u.y, u.z), 0.24); const B = burning(w.fumes, w.t); if (B.length) { const q = B.reduce((p, o) => (dist3(ear, o) < dist3(ear, p) ? o : p)); add("fire", "fire", v3(q.x, q.y + 0.6, q.z), 0.34); } }
  const rain = stage.out?.rain, room = ears.ring(ear) >= 0, puff = w.me.hp > 0 && !w.me.masked ? Math.max(0, Math.max(w.tense, w.puffed) - 0.42) / 0.58 : 0; /* 큰일을 겪은 뒤에만 들린다 */
  if (w.me.hp > 0 && w.mission && w.tense > 0.5 && w.t >= beatT) { beatT = w.t + 60 / (88 + 50 * w.tense); snd.small("heart", { gain: 0.25 + 0.6 * (w.tense - 0.5) }); } if (beatT > w.t + 2) beatT = 0;
  const near: { id: string; key: string; gain: number; p?: { x: number; y: number; z: number }; cut?: number; rate?: number }[] = [...(rain ? [{ id: "rain", key: room ? "rainin" : "rainout", gain: room ? 0.022 : 0.04 }] : []), ...(puff > 0.02 ? [{ id: "pant", key: "pant", gain: 0.035 * puff, rate: 0.9 + 0.2 * puff }] : [])];
  snd.steady([...near, ...[...by.values()].flatMap((l) => l.sort((a, b) => b.gain - a.gain).slice(0, 2))]);
}
/** 지금 입은 장비. 본부에서 바꾸면 곧바로 갈아입는다. */
let worn = JSON.stringify(kit);
function resume(clicked = true): void { if (w && !w.mission && worn !== JSON.stringify(kit)) { worn = JSON.stringify(kit); slot = 0; w.me.slot = 0; w.equip(kit); party.changed(); snd.small("swap"); hud.note("장비를 갖췄다"); } screens.close(); snd.start(); snd.music(!w?.mission && !below(w.me)); grab(clicked); if (settings.full && clicked && !TEST) void full(true); }
function grab(clicked: boolean): void {
  if (free || TEST) return; const ask = (o?: object) => (canvas.requestPointerLock as (o?: object) => Promise<void> | undefined).call(canvas, o);
  // 누른 지 오래되면(불러오기가 길었을 때) 브라우저가 거절한다. 그때는 눌러서 시작하게 한다. 누른 직후에도 안 되면 잡지 않고 논다
  const no = () => { if (document.pointerLockElement) return; if (clicked) free = true; else { letGo(); screens.tap(); } };
  const p = ask({ unadjustedMovement: true }); if (!p?.catch) return void setTimeout(no, 600);
  p.catch(() => (ask() ?? Promise.resolve()).catch(() => setTimeout(() => (document.pointerLockElement ? undefined : (ask() ?? Promise.resolve()).catch(no)), 1400)));
}
document.addEventListener("pointerlockchange", () => { locked = document.pointerLockElement === canvas; if (!locked && !busy && !screens.open && w && !endT) { letGo(); screens.pause(w.mission); } });
const playing = () => !busy && !screens.open && (locked || free);
function letGo(): void { stage.near = false; lmb = tapped = sprint = false; leaned = 0; keys.clear(); press = null; hud.wheel = null; inp.fire = inp.ads = false; inp.mx = inp.mz = 0; }

// ---- 팀 명령: 바라본 것에 맞춰 고른다
type Aim = { k: "door"; door: number } | { k: "cuff"; id: number } | { k: "snipe"; id: number } | { k: "anchor"; i: number } | { k: "move"; p: { x: number; y: number; z: number } };
function aimed(): Aim | null {
  if (!w.mission || !picked(w).length) return null; const a = w.me, e = w.eye(a), d = fwd(a.yaw + a.kickY, a.pitch + a.kickP), h = w.sp.ray(e, d, 22), lim = h ? h.t : 22;
  const cap = captor(); if (cap && w.inFov(a, cap.x, cap.z, 0.12)) return { k: "snipe", id: cap.id };
  for (const b of w.actors) if (w.canCuff(b)) { const c = w.chest(b), L = dist3(e, c); if (L < 14 && !w.sp.walled(e, c) && ((c.x - e.x) * d.x + (c.y - e.y) * d.y + (c.z - e.z) * d.z) / L > 0.985 - 0.02 / L) return { k: "cuff", id: b.id }; }
  for (const q of w.anchors) { const p = v3(q.x, q.top + 0.4, q.z), L = dist3(e, p); if (L < 16 && L < lim + 0.6 && ((p.x - e.x) * d.x + (p.y - e.y) * d.y + (p.z - e.z) * d.z) / L > 0.985 - 0.03 / L) return { k: "anchor", i: q.i }; }
  let best: Aim | null = null, bt = lim + 0.35; for (const q of w.sp.doors) { const r = rayBox(e.x, e.y, e.z, d.x, d.y, d.z, q.area, 16); if (r && r[0] < bt) (bt = r[0]), (best = { k: "door", door: q.i }); } if (best) return best;
  if (!h) return null; const n = h.n, x = h.x + n.x * 0.4, z = h.z + n.z * 0.4, i = w.nav.near(x, h.n.y > 0.5 ? h.y : a.y, z, 3); return i < 0 ? null : { k: "move", p: { x: w.nav.x[i], y: w.nav.y[i], z: w.nav.z[i] } };
}
const ready = (door: number) => w.squad.groups.find((g) => g.door.i === door && (g.stage === "ready" || g.stage === "stack") && g.hold);
function order(c: Cmd, label: string, at?: { x: number; y: number; z: number }): void { if (command(w, c)) { snd.small("order"); if (at) hud.mark(at, label); } else snd.small("empty", { gain: 0.4 }); }
const doorAt = (i: number) => { const d = w.sp.doors[i].def; return { x: d.x, y: d.y + 1.3, z: d.z }; };
const room = (i: number) => { const d = w.sp.doors[i], r = beyond(w, d, ownSide(w, d, w.me)); return w.roomName(r); };
/** 고리에서 내려갈 수 있는 창들. */
const dropAt = (i: number): WheelItem[] => { const A = w.anchors[i], at = { x: A.x, y: A.top + 1, z: A.z }, F = w.map.def.floors!; return A.holes.flatMap((h, n) => { const f = storey(F, h.y); return [{ label: `${f} 창 옆에 매달려 대기`, run: () => order({ k: "rope", anchor: i, hole: n, how: "in" }, "레펠", at) }, ...(w.left.bang ? [{ label: `${f} 창에 대기, 섬광탄 넣고 돌입`, run: () => order({ k: "rope", anchor: i, hole: n, how: "bang" }, "레펠", at) }] : [])]; }); };
function quick(a: Aim | null): { label: string; run: () => void } | null {
  if (!a) return null; if (a.k === "cuff") { const b = w.actors[a.id]; return { label: b.side === "sus" ? "체포해" : "민간인을 보호해", run: () => order({ k: "cuff", id: a.id }, "체포", w.chest(b)) }; }
  if (a.k === "snipe") return { label: "틈이 나면 쏴", run: () => order({ k: "snipe", id: a.id }, "저격", w.eye(w.actors[a.id])) };
  if (a.k === "anchor") return { label: `${dropAt(a.i)[0].label}`, run: dropAt(a.i)[0].run };
  if (a.k === "door") { if (ready(a.door)) return { label: "지금 돌입", run: () => order({ k: "go" }, "돌입", doorAt(a.door)) }; const o = w.sp.doors[a.door]; return Math.abs(o.to) > 0.5 || o.broken ? { label: `${room(a.door)} 확보`, run: () => order({ k: "door", door: a.door, how: "open", hold: false }, "확보", doorAt(a.door)) } : { label: "문 앞에 붙어", run: () => order({ k: "stack", door: a.door }, "대기", doorAt(a.door)) }; }
  return { label: "여기로 이동", run: () => order({ k: "move", p: a.p, yaw: wrap(yawTo(w.me.x, w.me.z, a.p.x, a.p.z)) }, "이동", a.p) };
}
function orders(a: Aim | null): { title: string; items: WheelItem[]; tabs: { name: string; items: WheelItem[] }[]; tab: number } {
  const items: WheelItem[] = [], at = a?.k === "door" ? doorAt(a.door) : undefined;
  if (a?.k === "door") { const D = a.door, shut = Math.abs(w.sp.doors[D].to) < 0.5 && !w.sp.doors[D].broken; items.push({ label: "문 앞에 붙어", run: () => order({ k: "stack", door: D }, "대기", at) }, { label: shut ? "열고 진입" : "진입", run: () => order({ k: "door", door: D, how: "open", hold: false }, "진입", at) }); if (shut) items.push({ label: "부수고 진입", run: () => order({ k: "door", door: D, how: "ram", hold: false }, "돌파", at) }); items.push({ label: "섬광탄 넣고 진입", run: () => order({ k: "door", door: D, how: "bang", hold: false }, "섬광 진입", at) }); if (w.left.cs) items.push({ label: `최루탄 넣고 진입${picked(w).some((q) => !q.mask) ? " (방독면 없는 대원 있음)" : ""}`, run: () => order({ k: "door", door: D, how: "cs", hold: false }, "가스 진입", at) }); if (shut) for (const [how, label, name] of [["pick", "조용히 따고 진입", "따기"], ["pry", "할리건으로 열고 진입", "벌리기"], ["slug", "산탄으로 쏘아 열고 진입", "돌파"], ["charge", "폭파하고 진입", "폭파"]] as [Force, string, string][]) { const q = picked(w).find((m) => able(m, how)); if (q) items.push({ label: `${label} (${q.name})`, run: () => order({ k: "door", door: D, how, hold: false }, name, at) }); } }
  else if (a?.k === "anchor") items.push(...dropAt(a.i)); else if (a) { const q = quick(a); if (q) items.push(q); }
  // 세 갈래로 나눈다: 들어가기, 살피기, 지키기
  const e = w.eye(w.me), dir = fwd(w.me.yaw, w.me.pitch), hit = w.sp.ray(e, dir, 14), sp = hit ? { x: hit.x + hit.n.x * 0.3, y: hit.n.y > 0.5 ? hit.y : w.me.y, z: hit.z + hit.n.z * 0.3 } : { x: e.x + dir.x * 8, y: w.me.y, z: e.z + dir.z * 8 }, task = (what: Task, label: string, o: { door?: number; room?: number; p?: typeof sp } = {}) => order({ k: "task", what, ...o }, label, o.p ?? at), D = a?.k === "door" ? a.door : -1, here = w.sp.room(sp.x, sp.y, sp.z), seek: WheelItem[] = [], keep2: WheelItem[] = [];
  if (D >= 0) { const eye = picked(w).find(hasCam); if (eye) seek.push({ label: `문 밑으로 확인해 (${eye.name})`, run: () => task("peek", "확인", { door: D }) }); if (w.sp.doors[D].trap?.known) seek.push({ label: "함정 풀어", run: () => task("disarm", "함정", { door: D }) }); keep2.push({ label: "쐐기로 막아", run: () => task("wedge", "쐐기", { door: D }) }); }
  for (const b of w.actors) if (b.side !== "sus" && savable(w, b) && dist3(b, w.me) < 30 && picked(w).some(hasKit) && seek.length < 4) seek.push({ label: `${b.side === "cop" ? b.name : "민간인"} 살려 (${left(w, b)}초)`, run: () => order({ k: "treat", id: b.id }, "구급", w.chest(b)) }); const near = here >= 0 ? here : w.roomOf(w.me); if (near >= 0) seek.push({ label: `${w.roomName(near)} 수색해`, run: () => task("search", "수색", { room: near }) }); if (w.left.bang) seek.push({ label: `저기에 섬광탄 (${w.left.bang}개)`, run: () => task("bang", "섬광탄", { p: sp }) });  if (w.left.smoke) seek.push({ label: `저기에 연막탄 (${w.left.smoke}개)`, run: () => task("smoke", "연막탄", { p: sp }) });
  keep2.push({ label: "저쪽을 겨누고 지켜", run: () => order({ k: "cover", p: sp }, "엄호", sp) }, { label: "그 자리 지켜", run: () => order({ k: "wait" }, "") }); const back: WheelItem = { label: "나를 따라와", run: () => order({ k: "follow" }, "") }; items.push(back); seek.push(back); keep2.push(back);
  const p = w.squad.pick; return { title: `${p === 0 ? "전체" : p === 1 ? "A조" : p === 2 ? "B조" : w.actors[p - 10].name}에게`, items, tabs: [{ name: "들어가기", items }, { name: "살피기", items: seek }, { name: "지키기", items: keep2 }], tab: 0 };
}
/** 내가 가진 도구로 문을 여는 방법. */
function toolItems(i: number): WheelItem[] {
  const a = w.me, mk = a.gear === "slugs" && a.gearN > 0 ? null : mkOf(a), l = gearItems(i); if (!mk?.load) return l; const P = doorAt(i);
  return [{ label: `Masterkey로 부수기 (${mk.load}발)`, run: () => { const late = slot !== 0; if (late) swapTo(0); doing("slug", late ? 1.7 : 1.1); actCue = [{ at: late ? 0.72 : 0.6, f: () => { if (dist3(w.eye(a), v3(P.x, P.y, P.z)) < 2.6) force(w, w.sp.doors[i], a, "slug"); } }]; } }, ...l];
}
function gearItems(i: number): WheelItem[] {
  const d = w.sp.doors[i], a = w.me, n = a.gearN, P = doorAt(i), cue = (at: number, k: "creak" | "knock" | "pickt" | "strap" | "click") => ({ at, f: () => snd.small(k, { p: P }) }), far = () => dist3(w.eye(a), v3(P.x, P.y, P.z)) > 2.6;
  if (a.gear === "slugs" && n > 0 && fits870("slugs", a.guns[0]?.id ?? "m4a1")) return [{ label: `문 파괴탄으로 쏘기 (${n}발)`, run: () => { const late = slot !== 0; if (late) swapTo(0); doing("slug", late ? 1.7 : 1.1); actCue = [{ at: late ? 0.72 : 0.6, f: () => { if (!far()) force(w, d, a, "slug"); } }]; } }];
  if (a.gear === "halligan") return [{ label: "할리건으로 벌리기", run: () => { doing("pry", 3.2, () => { if (inReach(i)) force(w, d, a, "pry"); }); actCue = [cue(0.17, "knock"), cue(0.29, "knock"), cue(0.4, "creak"), cue(0.57, "creak"), cue(0.76, "creak")]; } }];
  if (a.gear === "ram") return [{ label: "파성추로 부수기", run: () => { doing("ram", 1.45); actCue = [{ at: 0.2, f: () => snd.small("swap", { gain: 0.7 }) }, { at: 0.54, f: () => { const q = w.sp.doors[i], was = q.broken; if (!inReach(i) || was) return; w.openDoor(q, w.me, "ram"); w.me.kickP -= 0.045; } }]; } }];
  if (a.gear === "picks") return [{ label: "자물쇠 따기", run: () => { if (d.tried && !d.locked) return hud.note("잠겨 있지 않다"); doing("pick", d.locked ? 5.6 : 1.4, () => { if (!inReach(i)) return; const was = d.locked; force(w, d, a, "pick"); hud.note(was ? d.wedged ? "자물쇠는 열렸지만 저쪽에 쐐기가 박혀 있다" : "자물쇠가 열렸다" : "처음부터 잠겨 있지 않았다"); }); actCue = Array.from({ length: d.locked ? 9 : 2 }, (_, k) => cue(0.12 + k * 0.095, "pickt")); } }];
  if (a.gear === "charge" && n > 0 && !w.charges.some((c) => c.door === i)) return [{ label: `폭약 붙이기 (${n}개)`, run: () => { const was = slot === 3 ? 0 : slot; doing("plant", 2.4, () => { if (far() || !plant(w, d, a)) return; back = was; take3("clicker"); hud.note("물러서서 왼쪽 단추로 터뜨린다", 3); }); actCue = [cue(0.4, "strap"), cue(0.58, "strap"), cue(0.72, "click")]; } }];
  return [];
}
/** 정찰 카메라: 봉을 든 정도와 길이, 머리를 꺾은 각, 문 밑에서 둘러보는 각 */
const cam = { t: 0, len: POLE.min, bend: 0, yaw: 0, pitch: 0, look: 0 }; let notice = new Notice();
const poling = (): boolean => slot === 3 && gadget === "pole";
/** 한 틱: 봉을 늘이고 꺾고, 들켰는지 본다. */
function camming(on: boolean): void {
  const a = w.me, D = stage.scope >= 0 ? w.sp.doors[stage.scope] : null; if (D && (a.hp <= 0 || D.broken || Math.abs(D.to) > 0.05 || Math.abs(D.open) > 0.1 || Math.hypot(a.x - D.def.x, a.z - D.def.z) > 2.2)) stage.scope = -1; if (!D && !poling()) return;
  if (D && stage.scope >= 0) { const h = underHead(D, w.sp.side(D, a.x, a.z), 0, 0); inp.yaw = wrap(inp.yaw + wrap(h.yaw - inp.yaw) * Math.min(1, DT * 6)); inp.pitch += (-0.42 - inp.pitch) * Math.min(1, DT * 6); inp.crouch = true; }
  else { cam.t = Math.min(1, cam.t + DT / 0.55); cam.len = clamp(cam.len + ((on && lmb ? 1 : 0) - (on && inp.ads ? 1 : 0)) * POLE.speed * DT, POLE.min, POLE.max); const k = (c: string) => (on && keys.has(c) ? 1 : 0), want = (k("KeyQ") - k("KeyE")) * POLE.bend; cam.bend += (want - cam.bend) * Math.min(1, DT * 5); inp.lean = 0; inp.run = false; leaned = 0; }
  const h = stage.spy; if (!h || !w.mission) return; if (notice.step(w, a, h.p, D ? 0.35 : 1)) hud.note("카메라를 들킨 것 같다", 2); if ((cam.look -= DT) <= 0) { cam.look = 0.3; lookTraps(w, h.p); }
}
/** 지금 화면에 비칠 머리. */
function spying(): typeof stage.spy { const a = w.me, D = stage.scope >= 0 ? w.sp.doors[stage.scope] : null; if (a.hp <= 0 || (D ? false : !poling() || cam.t < 0.7 || act.k !== "none")) return null; return D ? underHead(D, w.sp.side(D, a.x, a.z), cam.yaw, cam.pitch) : poleHead(w, a, cam.len, cam.bend, inp.yaw, inp.pitch); }
/** 넷째 칸에 도구를 든다. */
function take3(g: "clicker" | "robot" | "pole"): void { if (g === "pole") { Object.assign(cam, { t: 0, len: POLE.min, bend: 0 }); notice = new Notice(); } gadget = g; if (slot !== 3) { if (g !== "clicker") back = slot; slot = 3; w.me.ads = 0; w.me.reload = 0; w.letGo(); } snd.small("swap"); }
const mine = () => w.charges.filter((c) => c.by === w.me.id);
function detonate(): void { if (act.k !== "none" || pressed) return; const c = mine().sort((p, q) => dist3(w.me, doorAt(p.door)) - dist3(w.me, doorAt(q.door)))[0]; if (!c) return putAway(); snd.small("click"); pressed = 0.001; }
/** 도구를 넣고 들던 총으로 돌아간다. */
function putAway(): void { gadget = ""; const n = back === 3 ? 0 : back; slot = n; w.me.slot = held3(n); w.me.swap = 0.45; }
function drive(on: boolean): void { if (on && (!w.bot || w.bot.out || w.me.hp <= 0)) return; driving = on; waiting = false; Object.assign(w.stick, { turn: 0, go: 0, side: 0, up: 0, on }); inp.fire = inp.ads = false; snd.small(on ? "beep" : "click"); }
/** 이쪽에서는 그냥 열 수 없는 문인가. */
const stuck = (i: number): boolean => { const d = w.sp.doors[i], s = w.sp.side(d, w.me.x, w.me.z); return !d.broken && Math.abs(d.to) < 0.5 && ((d.locked && s !== d.inner) || (d.wedged && s !== d.wedge)); };
/** 열리지 않는 까닭. 잠겼는지 괴어 놓았는지는 손에 걸리는 느낌이 다르다. */
const why = (i: number): string => { const d = w.sp.doors[i]; return `${d.locked ? "잠겨 있다" : "손잡이는 도는데 꿈쩍 않는다. 저쪽에 쐐기가 박혀 있다"}. F를 길게 눌러 다른 방법을 고르세요`; };
const inReach = (i: number): boolean => { const P = doorAt(i); if (dist3(w.eye(w.me), v3(P.x, P.y, P.z)) < 2.6) return true; hud.note("문에서 멀어졌다"); return false; };
/** 문을 당기거나 민다. 안쪽의 쐐기는 먼저 뺀다. */
function tryDoor(i: number, how: "open" | "pull" | "peek"): void { const d = w.sp.doors[i], a = w.me; if (d.wedged && w.sp.side(d, a.x, a.z) === d.wedge) return unwedge(i); if (how !== "peek" && a.reload <= 0) doing("door", 0.55); if (!w.openDoor(d, a, how)) hud.note(why(i), 3); }
function unwedge(i: number): void { doing("unwedge", 0.95, () => { const d = w.sp.doors[i]; if (!inReach(i)) return; if (setWedge(w, d, w.me, false)) hud.note(d.locked && w.sp.side(d, w.me.x, w.me.z) !== d.inner ? "쐐기를 뺐다. 아직 잠겨 있다" : "쐐기를 뺐다", 1.6); }); }
function kickDoor(i: number): void { doing("kick", 0.62); actCue = [{ at: 0.39, f: () => { const d = w.sp.doors[i], was = d.broken; w.me.kickP -= 0.05; if (!inReach(i) || was) return; if (!w.openDoor(d, w.me, "kick") && !w.link) hud.note(d.def.model === "door_steel" ? "철문이라 잘 버틴다" : d.wedged ? "쐐기가 버틴다. 몇 번 더 차야 한다" : "문틀이 갈라진다. 한 번 더", 1.4); } }]; }
/** 문 밑으로 카메라를 넣는다. */
function under(i: number): void { doing("under", 0.9, () => { const d = w.sp.doors[i]; if (!inReach(i) || Math.abs(d.to) > 0.05) return; stage.scope = i; cam.yaw = cam.pitch = 0; notice = new Notice(); spot(w, d); if (d.wedged && w.sp.side(d, w.me.x, w.me.z) !== d.wedge) { d.tried = true; hud.note("문 밑에 쐐기가 박혀 있다", 2.5); } }); }
// ---- 특수 장비 키 (Y, 휠 단추): 맡은 도구를 그 자리에서 쓴다
/** 보고 있는 닫힌 문에서 쓸 도구. */
function atDoor(i: number): WheelItem | null { const d = w.sp.doors[i]; if (!w.live || d.broken || Math.abs(d.to) > 0.5) return null; return hasCam(w.me) ? { label: "문 밑으로 카메라 넣기", run: () => under(i) } : toolItems(i)[0] ?? null; }
/** 구급 키트와 사다리는 누르고 있는 동안 F와 같은 일을 한다. */
let lent = false;
function special(): void {
  const a = w.me, g = a.gear; if (g === "none") return hud.note("특수 장비가 없다. 장비실에서 고를 수 있다"); if (a.rope) return hud.note("한 손은 줄을 잡고 있다"); if (act.k !== "none" && act.k !== "nvg") return; if (tied()) return;
  if (shieldy(g)) { a.raised = !a.raised; if (a.raised && slot !== 1 && slot !== 2) { if (slot === 3) gadget = ""; swapTo(1); } return snd.small("strap"); }
  if (g === "medkit" || g === "ladder") { const f = w.focus(), ok = g === "medkit" ? f.k === "treat" : f.k === "ladder"; if (!ok) return hud.note(g === "medkit" ? "쓰러진 사람을 보고 누르고 있는다" : "2층 창 밑의 바깥에서 누르고 있는다"); lent = true; keys.add("KeyF"); return down("KeyF"); }
  if (bots(g)) { if (w.bot?.out) return hud.note("드론이 부서졌다"); if (w.bot) return botNear(w) ? down("KeyF") : drive(true); if (a.gearN <= 0) return; return gadget === "robot" && slot === 3 ? putAway() : take3("robot"); }
  if (g === "charge" && mine().length && !(gadget === "clicker" && slot === 3)) return take3("clicker");
  const f = w.focus(), it = f.k === "door" ? atDoor(f.id) : null; if (it) return it.run(); if (g === "camera") return poling() ? putAway() : take3("pole");
  hud.note(!w.live ? "지하 훈련장에서만 쓸 수 있다" : g === "slugs" && a.gearN <= 0 ? "문 파괴탄을 다 썼다" : g === "charge" && a.gearN <= 0 ? "폭약을 다 썼다" : "닫힌 문 앞에서 누르세요", 1.6);
}
function doorWheel(i: number): { title: string; items: WheelItem[] } {
  const d = w.sp.doors[i], a = w.me, shut = Math.abs(d.to) < 0.5, items: WheelItem[] = [], mySide = w.sp.side(d, a.x, a.z), inside = d.wedged && mySide === d.wedge, known = d.tried && stuck(i);
  if (shut && !d.broken) {
    const hand: WheelItem[] = [{ label: "당겨 열기", run: () => tryDoor(i, "pull") }, { label: "살짝 열기", run: () => tryDoor(i, "peek") }], kick: WheelItem = { label: "발로 차기", run: () => kickDoor(i) }, below: WheelItem[] = !hasCam(a) ? [] : [{ label: "문 밑으로 카메라 넣기", run: () => under(i) }];
    const wedge: WheelItem = inside ? { label: "쐐기 빼기", run: () => unwedge(i) } : { label: "쐐기 박기", run: () => doing("wedge", 0.9, () => { if (!inReach(i)) return; if (Math.abs(d.to) > 0.01 || Math.abs(d.open) > 0.1) return hud.note("문을 닫아야 쐐기를 박을 수 있다"); if (!setWedge(w, d, w.me, true)) { d.tried = true; hud.note("저쪽에 이미 쐐기가 박혀 있다"); } }) }, tools = w.live ? toolItems(i) : [];
    if (inside) items.push(wedge, ...below); else if (known) items.push(...tools, ...below, kick, wedge); else items.push(...hand, ...below, kick, wedge, ...tools); // 잠긴 줄 아는 문에서는 여는 도구가 먼저다
  } else if (!d.broken) items.push({ label: "닫기", run: () => void w.openDoor(d, w.me, "close") }, { label: "살짝만 열어 두기", run: () => void w.openDoor(d, w.me, "peek") });
  if (d.trap?.known && !d.trap.ring) items.unshift({ label: "함정 풀기", run: () => doing("pick", 3, () => { if (disarm(w, d)) snd.small("click"); }) }); return { title: `${d.def.name ?? "문"}${known ? d.locked ? " (잠김)" : " (막힘)" : ""}`, items };
}
/** 두 손이 이미 다른 일을 하고 있다. 총을 바꾸거나 장전하거나 던지지 못한다. */
const tied = () => w.me.rung !== undefined || driving || !!pressed || !!w.haul || !!carry || !!w.me.seat || !!grabbing || !!binning || stage.near || !!hud.wheel || stage.scope >= 0 || toss >= 0 || !!w.hold.k || (act.k !== "none" && act.k !== "nvg" && act.k !== "door" && act.k !== "slug");
/** 칸 번호를 든 것의 번호로: 넷째 칸은 섬광탄이라 총이 아니다. */
const held3 = (n: number) => (n === 4 ? 3 : n);
/** 던지는 동안 누른 무기 바꾸기는 끝나고 나서 한다. */
let later: { n: number; t: number } | null = null;
function swapTo(n: number): void { const a = w.me; if (driving || pressed) return; if (toss >= 0 && n !== slot) { later = { n, t: 1 }; return; } if (a.rope && (n === 0 || n === 2 || n === 4)) return hud.note("줄에 매달린 동안에는 권총과 투척물만 쓸 수 있다"); if (n === 3 && gadget) { gadget = ""; if (w.loose > 0) { choose(); return snd.small("swap"); } return putAway(); } if (n === 3 && w.loose <= 0 && slot !== 3) { if (mine().length) return take3("clicker"); if (bots(a.gear) && a.gearN > 0 && !w.bot) return take3("robot"); if (w.bot && !w.bot.out && bots(a.gear)) return drive(true); if (hasCam(a)) return take3("pole"); } if (n !== 3) gadget = ""; if (n === slot || toss >= 0 || a.hp <= 0) return; if (n === 3 && w.loose <= 0) return hud.note("던질 것이 없다. 장비실에서 고를 수 있다"); if (n === 3) choose(); slot = n; if (n !== 3) { a.slot = held3(n); a.swap = n === 1 || n === 2 ? 0.46 : n === 4 ? 0.4 : 0.6; } a.reload = 0; a.ads = 0; w.letGo(); snd.small("swap"); if (n === 4 && w.heldOf(a)?.id === "baton") snd.small("snick", { gain: 0.9 }, -0.24); }
/** 고른 것이 떨어졌으면 남은 것으로 바꾼다. */
function choose(): void { if (!w.left[w.pick]) { const k = (Object.keys(THROWS) as ThrowId[]).find((q) => w.left[q]); if (k) w.pick = k; } }
function throwWheel(): { title: string; items: WheelItem[] } | null {
  const l = (Object.keys(THROWS) as ThrowId[]).filter((k) => w.left[k]), more: WheelItem[] = []; if (mine().length) more.push({ label: "기폭기 들기", run: () => take3("clicker") }); if (bots(w.me.gear)) { if (w.bot) { if (!w.bot.out) more.push({ label: `${botName()} 화면 켜기`, run: () => drive(true) }); } else if (w.me.gearN > 0) more.push({ label: w.me.gear === "drone" ? "드론 띄우기" : "정찰 로봇 던지기", run: () => take3("robot") }); } if (hasCam(w.me)) more.push({ label: "폴 카메라 들기", run: () => take3("pole") }); if (!l.length && !more.length) { hud.note("던질 것이 없다. 장비실에서 고를 수 있다"); return null; } return { title: "던질 것", items: [...more, ...l.map((k) => ({ label: `${THROWS[k].kind} ${w.left[k]}개`, run: () => { gadget = ""; w.pick = k; if (slot !== 3) swapTo(3); else snd.small("swap"); } }))] };
}
/** 방독면: 두 손으로 뒤집어쓴다. */
function mask(): void { const a = w.me; if (!a.mask) return hud.note("방독면이 없다. 장비실에서 고를 수 있다"); if (act.k !== "none" || tied()) return; const on = !a.masked; snd.small("strap"); a.reload = 0; doing("nvg", 0.9, () => { w.setMask(on); }); }
function throwBang(): void { if (tied()) return; if (gadget === "clicker" && slot === 3) return detonate(); if (poling()) return; if (gadget === "robot" && slot === 3) { if (!w.live) return hud.note("지하 훈련장에서만 던질 수 있다"); toss = 0.001; tossed = false; return; } gadget = ""; if (!w.live) return hud.note("본부에서는 지하 훈련장에서만 던질 수 있다"); choose(); if (toss >= 0 || w.loose <= 0) return void (w.loose <= 0 && hud.note("던질 것이 없다")); back = slot; toss = 0.001; tossed = false; w.me.reload = 0; }

/** 내 눈에 보이는 인질범. */
const captor = () => w.actors.find((b) => b.grab >= 0 && b.hp > 0 && dist3(b, w.me) < 16 && w.sees(w.me, b, 1.2, 16));
/** 손에 든 마실 것. t는 한 모금의 때(-1은 쉬는 중), pop은 따는 때. */
let carry: (Sip & { t: number; pop: number; /** 다시 닫은 병 */ shut?: boolean }) | null = null;
const lift = (s: Sip | null) => { if (s) { carry = { ...s, t: -1, pop: s.open ? 1 : -1 }; } };
/** 다 마셨든 아니든 쓰레기통에만 버린다. */
const keepIt = () => { if (!carry) return false; hud.note("마시던 것은 쓰레기통에 버리세요"); return true; };
/** 버리는 중: 통 앞에 서서 뚜껑을 열고, 떨어뜨리고, 닫는다. */
let binning: { lid: number; x: number; z: number; item: string; left: number; pop: number; let: boolean } | null = null;
function bin(i: number): void { if (!carry || act.k !== "none" || carry.t >= 0) return; const u = w.map.def.uses[i], lid = stage.lids.findIndex((l) => Math.hypot(l.x - u.x, l.z - u.z) < 0.4); if (lid < 0) return; stage.lids[lid].yaw = Math.round(yawTo(w.me.x, w.me.z, u.x, u.z) / (Math.PI / 2)) * (Math.PI / 2); binning = { lid, x: u.x, z: u.z, item: carry.item, left: carry.left, pop: carry.pop, let: false }; act = { k: "bin", t: 0 }; actLen = 2.1; actEnd = () => { binning = null; stage.reaching = null; }; }
const smooth = (x: number, a: number, b: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
function stepBin(): void {
  const b = binning; if (!b) return; const l = stage.lids[b.lid], t = act.t, was = l.open, f = fwd(l.yaw), a = w.me; l.open = smooth(t, 0.17, 0.33) * (1 - smooth(t, 0.76, 0.91));
  const tx = b.x - f.x * 0.56 - a.x, tz = b.z - f.z * 0.56 - a.z, d = Math.hypot(tx, tz), v = Math.min(d, 1.5 * DT); if (d > 0.01 && t < 0.4) w.sp.walk(a, (tx / d) * v, (tz / d) * v, 0.22, 1.7, 0); const dy = wrap(yawTo(a.x, a.z, b.x, b.z) - inp.yaw); inp.yaw = wrap(inp.yaw + dy * Math.min(1, DT * 7)); inp.pitch += ((t < 0.86 ? -0.72 : -0.25) - inp.pitch) * DT * 6;
  if (!was && l.open) snd.small("lid", { p: l }); if (t > 0.5 && !b.let) { b.let = true; carry = null; stage.bin(b.item, over(b), v3(b.x, 0.3, b.z), b.left, b.pop > 0.5, () => snd.small(b.item === "cup" ? "cup" : "thunk", { p: l, gain: 0.7 })); } if (was && !l.open) snd.small("lidShut", { p: l });
  const h = new THREE.Vector3().setFromMatrixPosition(grip(b)), o = new THREE.Vector3().setFromMatrixPosition(over(b)); stage.reaching = { L: h, R: o, l: smooth(t, 0, 0.16) * (1 - smooth(t, 0.92, 1)), r: smooth(t, 0.24, 0.46) * (1 - smooth(t, 0.56, 0.74)) };
}
const over = (b: { lid: number; x: number; z: number }) => { const l = stage.lids[b.lid], f = fwd(l.yaw); return new THREE.Matrix4().makeTranslation(b.x - f.x * 0.03, l.y + 0.16, b.z - f.z * 0.03).multiply(new THREE.Matrix4().makeRotationY(w.me.yaw)).multiply(new THREE.Matrix4().makeRotationX(-0.25)); };
/** 뚜껑의 앞 손잡이. 손의 방향이 맞게 돌려 둔다. */
const grip = (b: { lid: number }) => stage.lidMatrix(stage.lids[b.lid]).multiply(new THREE.Matrix4().makeTranslation(-0.02, 0.04, -0.37)).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
// ---- 출렁임: 손이 끌려가며 받는 힘으로 수면이 기울고, 테두리를 넘으면 흘린다
const wave = { x: 0, z: 0, vx: 0, vz: 0, hx: 0, hz: 0, yaw: 0, om: 0, step: 0, lost: 0, told: 0, gulp: 0 };
function slosh(): void {
  const a = w.me, q = wave, om = wrap(a.yaw - q.yaw) / DT; q.yaw = a.yaw; const tw = clamp((om - q.om) * 0.02, -3, 3); q.om += (om - q.om) * 0.25; q.hx += (a.vx - q.hx) * 2.4 * DT; q.hz += (a.vz - q.hz) * 2.4 * DT; const ax = (a.vx - q.hx) * 2.4 + Math.cos(a.yaw) * tw, az = (a.vz - q.hz) * 2.4 - Math.sin(a.yaw) * tw, sp = Math.hypot(a.vx, a.vz), n = Math.floor(a.dist / (a.run ? 1.05 : 0.72));
  if (n !== q.step) { q.step = n; const k = (n % 2 ? 1 : -1) * (a.run ? 5.2 : 0.8) * Math.min(1, sp / 2.4); q.vx += Math.cos(a.yaw) * k; q.vz -= Math.sin(a.yaw) * k; }
  q.vx += (-(q.x + ax * 0.05) * 150 - q.vx * 3.2) * DT; q.vz += (-(q.z + az * 0.05) * 150 - q.vz * 3.2) * DT; q.x = clamp(q.x + q.vx * DT, -0.8, 0.8); q.z = clamp(q.z + q.vz * DT, -0.8, 0.8); const t = carry?.t ?? -1; q.gulp = t > 0.34 && t < 0.72 ? Math.max(0, Math.sin((t - 0.34) * 1.5 * Math.PI * 2 * 1.92)) : 0;
  if (!carry || carry.left <= 0 || carry.t >= 0 || act.k !== "none") return; const tilt = Math.hypot(q.x, q.z), cup = carry.item === "cup", open = cup || carry.pop > 0.5, out = !open ? 0 : cup ? Math.max(0, 0.034 * Math.tan(tilt) - 0.0105 - (1 - carry.left) * 0.06) * 55 : Math.max(0, tilt - 0.52) * 0.22 * carry.left; if (!out) return;
  const lose = Math.min(carry.left, out * DT); carry.left -= lose; q.lost += lose; if (q.lost > 0.012) { const f = fwd(a.yaw), n2 = Math.min(5, Math.ceil(q.lost / 0.012)); q.lost = 0; const c = DRINKS.find((d) => `drink_${d.id}` === carry!.item)?.liquid ?? [196, 224, 238]; stage.wet.spill(new THREE.Vector3(a.x + f.x * 0.42 + Math.cos(a.yaw) * 0.1 - q.x * 0.08, a.y + 1.24, a.z + f.z * 0.42 - Math.sin(a.yaw) * 0.1 - q.z * 0.08), { x: a.vx * 0.8 - q.x * 1.6, y: 0, z: a.vz * 0.8 - q.z * 1.6 }, n2, c); snd.small("drip", { gain: 0.5 }); if (w.t - q.told > 7) { q.told = w.t; hud.note(carry.hot ? "앗, 뜨거워!" : "흘렸다", 1.6); if (carry.hot) a.kickP += 0.03; } }
}
/** 손을 뻗어 집어 든다. */
let grabbing: { item: string; at: THREE.Matrix4; get: () => Sip | null; got?: Sip | null } | null = null;
function reach(item: string, get: () => Sip | null): void { const c = stage.canteen!; grabbing = { item, at: c.target(), get }; c.taking = true; act = { k: "reach", t: 0 }; actLen = 1.15; actEnd = () => { lift(grabbing?.got ?? get()); grabbing = null; stage.near = false; c.taking = false; }; }
function sip(): void { if (!carry || carry.t >= 0 || (!carry.shut && carry.pop >= 0 && carry.pop < 1)) return; if (carry.pop < 0) { carry.pop = 0; snd.small(carry.item === "drink_gatorace" ? "cap" : "pop"); } else if (carry.left > 0.02) carry.t = 0; else hud.note("다 마셨다. 쓰레기통에 버리세요"); }
function drinking(): void {
  if (grabbing && grabbing.got === undefined && act.t >= 0.5) { grabbing.got = grabbing.get(); snd.small("swap", { gain: 0.4 }); }
  if (!carry) return; if (carry.left > 0 && carry.pop >= 0 && carry.pop < 1) { carry.pop = Math.min(1, carry.pop + DT / (carry.item === "drink_gatorace" ? 1.15 : 0.8)); if (carry.pop >= 1) carry.open = true; }
  if (carry.t >= 0) { const was = carry.t; carry.t += DT / 1.5; if (was < 0.36 && carry.t >= 0.36) snd.small("sip"); if (carry.t > 0.34 && carry.t < 0.72) carry.left = Math.max(0, carry.left - (DT / 1.5) * 0.92 * Math.max(0, Math.sin((carry.t - 0.34) * 1.5 * Math.PI * 2 * 1.92))); if (carry.t >= 1) { carry.t = -1; if (carry.left < 0.04) carry.left = 0; } }
  if (carry.item === "drink_gatorace" && !carry.left && !carry.shut && carry.t < 0) { if (carry.pop >= 1) snd.small("cap"); carry.pop -= DT / 0.9; if (carry.pop <= 0) { carry.pop = 0; carry.shut = true; } }
}
/** 자판기 앞: 마우스나 WASD로 고르고, 왼쪽 단추로 카드를 댄다. */
let breath = 0, sprayT = -9, slide = { x: 0, y: 0 };
function vending(code: string): boolean {
  const c = stage.canteen; if (!stage.near || !c) return false;
  if (grabbing) return true; if (c.phase === "ready" && (code === "Mouse0" || code === "KeyF")) reach(`drink_${c.chosen.id}`, () => c.grab()); else if (code === "Mouse0" && c.buy()) act = { k: "card", t: 0 }, (actLen = 1.25), (actEnd = null); else if (code === "KeyF" && c.phase === "idle") stage.near = false;
  else if (c.phase === "idle") { const m = ({ KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, 1], KeyS: [0, -1] } as Record<string, [number, number]>)[code]; if (m) { c.move(...m); snd.small("ui", { gain: 0.4 }); } } return true;
}
// ---- 총에 단 빛과 레이저, 투시경
function setLamp(torch: boolean, laser: "" | "vis" | "ir"): void { w.me.torch = torch; w.me.laser = laser; snd.small("click"); }
function tapLaser(): void { const a = w.me, L = w.laserOf(a); if (!L) return hud.note(slot < 3 ? "이 총에는 레이저가 없다. 장비실에서 달 수 있다" : "지금 든 것에는 레이저가 없다"); setLamp(a.torch, a.laser ? "" : a.nv && L === "both" ? "ir" : "vis"); }
function lampWheel(): { title: string; items: WheelItem[] } | null {
  const a = w.me, L = w.laserOf(a), T = w.lampOf(a), it: WheelItem[] = []; if (T) it.push({ label: "라이트", run: () => setLamp(true, "") }); if (L) it.push({ label: "레이저", run: () => setLamp(false, "vis") }); if (T && L) it.push({ label: "라이트와 레이저", run: () => setLamp(true, "vis") }); if (L === "both") it.push({ label: "적외선 (투시경으로만 보임)", run: () => setLamp(false, "ir") });
  if (!it.length) { hud.note("이 총에는 라이트도 레이저도 없다"); return null; } it.push({ label: "모두 끄기", run: () => setLamp(false, "") }); return { title: "총에 단 장비", items: it };
}
function goggles(): void { const a = w.me; if (!w.hasNvg && !w.hasFlir) return hud.note(kit.aux !== "none" ? `${kit.aux === "flir" ? "열화상은" : "야간투시경은"} 헬멧이 있어야 쓸 수 있다` : "보조장비가 없다. 장비실에서 고를 수 있다"); if (act.k !== "none" && act.k !== "nvg") return; const on = !a.nv; if (toss < 0 && !carry && !a.seat && a.reload <= 0) doing("nvg", 0.62); setTimeout(() => { w.setNv(on); snd.small("click"); if (on) snd.small("hum"); }, TEST ? 0 : 210); }
/** 눈앞에 말을 걸 사람이 있는가 (F로도 외친다). */
const seen = () => w.mission && w.actors.some((b) => b.side !== "cop" && b.hp > 0 && !b.safe && dist3(b, w.me) < 14 && w.sees(w.me, b, 0.3, 14));
// ---- 입력
/** 짧게 눌러 한 틱 사이에 떼어도 한 발은 나간다 */ let tapped = false, /** 투척물을 쥐고 누르는 중 */ lmb = false, /** 켜고 끄는 달리기와 기울이기 */ sprint = false, leaned = 0, /** 쏘거나 겨눈 뒤 다시 달리기까지 */ calm = 0, /** 마지막으로 굴린 때 */ rolled = -999;
function down(code: string): void {
  if (ride) { if (code === "Space" || code === "Enter" || code === "KeyF") ride.skip(); return; }
  const a = w.me; if (vending(code)) return; if (code === "Enter" && w.phase === "clear") return finish(); if (a.hp <= 0) return;
  if (code === "F5") { if (w.live) hud.note("3인칭 시점은 본부에서만 볼 수 있다"); else stage.third = !stage.third; return; } if (grabbing || binning) return;
  if (/^(Digit\d|KeyG|KeyV|KeyR|KeyI|KeyY)$/.test(code) && keepIt()) return;
  if (a.rung !== undefined && /^(Digit\d|Key[GVRITJNOBFHY])$/.test(code) && code !== "KeyT") return hud.note("사다리에서는 두 손을 쓸 수 없다", 1.4);
  if (w.haul && /^(Digit\d|Key[GVRITJNLBOHZY])$/.test(code) && code !== "KeyZ" && code !== "KeyT") return hud.note("두 손으로 메고 있다. F로 내려놓으세요", 1.4);
  if (a.seat) { if (code === "KeyF") a.seat.up = true; return; }
  if (driving) { if (code === "KeyF" || code === "KeyY" || code === "Digit1" || code === "Digit2") drive(false); else if (code === "KeyZ" && w.bot?.air) w.shout(w.me); return; }
  if (stage.scope >= 0) { if (code === "KeyF" || code === "KeyY" || code === "KeyW" || code === "KeyS" || code === "KeyA" || code === "KeyD") stage.scope = -1; if (code === "KeyF" || code === "KeyY") return; }
  switch (code) {
    case "Digit4": case "KeyN": press = { code, t: 0, done: false }; break; case "Digit1": case "Digit2": case "Digit3": case "Digit5": swapTo(+code[5] - 1); break; case "KeyR": press = { code, t: 0, done: false }; if (w.gunOf(a)?.id === "m320" && w.gunOf(a)!.load > 0) { press.done = true; if (act.k === "none" && !tied() && w.swapRound()) hud.note(`${AMMO[w.gunOf(a)!.ammo].name}으로 바꿔 넣는다`, 1.6); } else startMag(); break; case "KeyQ": case "KeyE": if (!settings.leanHold) { const s = code === "KeyE" ? 1 : -1; leaned = leaned === s ? 0 : s; } break; case "ShiftLeft": if (!settings.runHold) sprint = !sprint; break; case "KeyG": throwBang(); break; case "KeyI": stage.view.look(); break; case "KeyU": if (slot >= 3 || !dial(0)) hud.note("배율 조준경이 없다", 1.2); break; case "KeyL": if (!w.lampOf(a)) hud.note("이 총에는 라이트가 없다"); else { a.torch = !a.torch; snd.small("click"); } break;
    case "KeyO": pointing = !pointing; snd.small("ui"); hud.note(pointing ? "지향 사격: 오른쪽 단추로 총을 눕혀 겨눈다" : "가늠자 조준", 1.6); break; case "KeyJ": press = { code, t: 0, done: false }; break;
    case "KeyB": if (w.heldOf(a)?.under && (w.heldOf(a)!.sub || !GUNS[w.heldOf(a)!.id].auto || !w.semi)) { if (act.k === "none" && !tied() && w.swapUnder()) { const u = w.heldOf(a)!; if (!u.sub) w.semi = true; snd.small(u.sub ? "swap" : "click", { gain: 0.7 }); hud.note(u.sub ? GUNS[u.under!.id].name : "단발", 1.1); } } else if (w.gunOf(a)!.twin) { if (act.k === "none" && !tied() && w.swapTube()) hud.note(`${AMMO[w.gunOf(a)!.ammo].name} 관`, 1.2); } else if (GUNS[w.gunOf(a)!.id].burst) { const k = w.trip ? 2 : w.semi ? 1 : 0; w.trip = k === 1; w.semi = k !== 2; snd.small("click"); hud.note(["단발", "3점사", "연발"][k], 0.9); } else if (w.gunOf(a)!.alt) { if (act.k === "none" && !tied() && w.swapRound()) hud.note(`${AMMO[w.gunOf(a)!.ammo].name}으로 바꿔 넣는다`, 1.6); } else if (GUNS[w.gunOf(a)!.id].auto && w.gunOf(a)!.id !== "spray") { w.semi = !w.semi; snd.small("click"); hud.note(w.semi ? "단발" : "연발", 0.9); } break; case "KeyZ": w.shout(a); break; case "KeyV": if (a.rope) hud.note("한 손은 줄을 잡고 있다"); else if (act.k === "none" && !tied()) w.strike(a); break; case "KeyM": hud.map = !hud.map; break; case "KeyX": if (w.mission) { if (w.squad.groups.some((g) => g.hold) || w.drops.some((g) => g.hold)) order({ k: "go" }, ""); else order({ k: "follow" }, ""); } break;
    case "Tab": if (w.mission) { const l = [0, 1, 2, ...w.actors.filter((b) => b.side === "cop" && !b.man && b.hp > 0).map((b) => 10 + b.id)].filter((p) => p === 0 || p > 9 || w.actors.some((b) => b.team === p && b.hp > 0)); w.squad.pick = l[(l.indexOf(w.squad.pick) + 1) % l.length]; snd.small("ui"); } break;
    case "KeyY": special(); break; case "KeyC": if (!settings.crouchHold) crouch = !crouch; break; case "KeyF": case "KeyT": press = { code, t: 0, done: false }; if (code === "KeyF") { if (botNear(w) && !w.haul) { press.done = true; takeBot(w); snd.small("swap"); hud.note(`${botName()}을 챙겼다`); break; } const f = w.focus(); if (w.haul && f.k !== "door") { press.done = true; putDown(); } else if (f.k === "use") { press.done = true; use(f.id); } else if (f.k === "clue") { press.done = true; readClue(w, f.id); } else if (f.k === "nook") { press.done = true; const q = f.id; if (act.k === "none") doing("door", 0.75, () => { if (!rummage(w, q)) hud.note("아무도 없다", 1.2); }); snd.small("creak", { gain: 0.5 }); } else if (f.k === "proof") { press.done = true; doing("door", 0.6); takeProof(w, f.id); snd.small("swap"); } else if (f.k === "none") { press.done = true; if (!carry && seen()) w.shout(a); } else if (f.k === "cuff" || f.k === "haul" || f.k === "rope") press.done = true; else if (f.k === "ladder") { press.done = !w.ladders.includes(f.id); if (w.me.gear !== "ladder" && !press.done) { press.done = true; climbUp(f.id); } } else if (f.k === "door") press.door = f.id; if (w.haul && f.k === "door") { press.t = -99; if (a.pitch < -0.55) { press.done = true; putDown(); } } } break;
  }
}
/** 장전 키를 길게: 탄창을 살짝 뽑아 얼마나 남았는지 본다. 쏘거나 뛰거나 장전하면 곧바로 그만둔다. */
let peek = -1; const PEEK = 1.35;
/** 장전은 누르는 순간 시작한다. 길게 누르는 것이면 되돌려 탄창을 본다. 그래서 소리는 어느 쪽인지 정해질 때까지 미룬다. */
let begun: { dry: boolean; late: boolean } | null = null;
function startMag(): void { begun = null; const a = w.me; if (slot > 2 || !w.gunOf(a) || tied()) return; peek = -1; const dry = a.dry; if (w.startReload(a)) begun = { dry, late: false }; }
function magSound(late: number): void { const g = w.gunOf(w.me), d = w.me.dry; if (!g) return; if (GUNS[g.id].single) snd.small(d ? "port" : "shell", { gain: 0.8 }, late); else snd.reload(g.id, d, late); }
function peekMag(): void { const a = w.me, g = w.gunOf(a); if (peek >= 0 || !g || slot > 2 || a.hp <= 0 || a.reload > 0 || a.swap > 0 || a.swing >= 0 || a.climb || tied()) return; peek = 0; }
function peeking(fire: boolean): void {
  if (peek < 0) return; const a = w.me, was = peek, g = w.gunOf(a); peek += DT / PEEK; if (fire || !g || a.run || a.reload > 0 || a.swap > 0 || a.swing >= 0 || a.hp <= 0 || act.k !== "none") { peek = -1; return; }
  const at = (k: number) => was < k && peek >= k, box = !GUNS[g.id].single && GUNS[g.id].mag > 10; if (at(0.27)) snd.small(box ? "unmag" : "click", { gain: 0.6 }); if (at(0.5)) { hud.wake(["ammo"], 3.2); } if (at(0.76) && box) snd.small("inmag", { gain: 0.6 }); if (peek >= 1) peek = -1;
}
function up(code: string): void {
  if (code === "KeyY" && lent) { lent = false; keys.delete("KeyF"); return up("KeyF"); }
  if (code === "KeyF" || code === "KeyH") w.letGo();
  if (press?.code !== code) return; const q = hud.wheel;
  if (q) { const it = q.pick >= 0 ? q.items[q.pick] : null; hud.wheel = null; press = null; if (it) it.run(); return; }
  if (!press.done) { if (code === "KeyR") { if (begun?.late && w.me.reload > 0) magSound(press.t); begun = null; } else if (code === "KeyJ") tapLaser(); else if (code === "Digit4") swapTo(3); else if (code === "KeyN") { if (w.me.mask && !w.hasNvg && !w.hasFlir) mask(); else goggles(); } else if (code === "KeyT") { const c = quick(aimed()); if (c) c.run(); } else { const f = w.focus(); if (f.k === "ladder") climbUp(f.id); else if (f.k === "door") { const d = w.sp.doors[f.id]; if (Math.abs(d.to) > 0.5) { if (w.me.reload <= 0) doing("door", 0.55); w.openDoor(d, w.me, "close"); } else tryDoor(f.id, keys.has("KeyS") ? "pull" : "open"); } } }
  press = null;
}
/** 사다리에 발을 얹는다. */
function climbUp(i: number): void { if (carry || w.haul || tied()) return; if (!mount(w, w.me, i)) hud.note("사다리에 사람이 있다", 1.2); }
/** 배율을 바꾼다. to가 1이면 높이고 -1이면 낮추고, 0이면 끝에서 끝으로 오간다. 배율 조준경이 아니면 거짓. */
function dial(to: -1 | 0 | 1): boolean {
  const g = w.gunOf(w.me), S = g ? fit(g.id, g.parts).scope : undefined; if (!g || !S) return false; if (S.min === S.max || w.me.reload > 0) return true; const was = powerOf(g); g.pw = S.flip ? (to ? (to > 0 ? S.max : S.min) : was > S.min ? S.min : S.max) : to ? Math.max(S.min, Math.min(S.max, Math.round(was + to))) : was > S.min ? S.min : S.max; if (g.pw !== was) { snd.small(S.flip ? "fit" : "click", { gain: 0.7 }); hud.note(S.flip ? (g.pw > 1 ? "3배" : "1배: 배율경을 젖혔다") : `${g.pw}배`, 0.9); } return true;
}
const putDown = () => { if (lay(w)) snd.small("swap", { gain: 0.6 }); };
function use(i: number): void { const u = w.map.def.uses[i]; const win = (f: () => void) => { letGo(); f(); if (document.pointerLockElement) document.exitPointerLock(); }; if (u.k === "brief") win(() => screens.brief()); else if (u.k === "gear") win(() => screens.gear(() => resume())); else if (u.k === "sit") w.sit(i); else if (u.k === "bin") bin(i); else if (u.k === "ammo") { w.equip(w.kit); snd.small("mag"); hud.note("탄약과 투척물을 채웠다"); } else if (u.k === "vend") { if (keepIt()) return; stage.near = true; slide = { x: 0, y: 0 }; } else if (u.k === "cold" || u.k === "hot") { const c = stage.canteen; if (keepIt()) return; if (c?.stage === 3) reach("cup", () => c.take()); else if (c && !c.stage) { c.pour(u.k === "hot"); doing("door", 0.6); } } else if (u.k === "book") { doing("door", 0.6); if (readBook(w)) { snd.small("page"); hud.map = true; } } else if (u.k === "power") { w.setPower(!w.power); } else if (u.k === "vent") { doing("door", 0.6); setFan(w, !w.fumes?.fan); } else if (u.k === "lamp") { w.lamp = ((w.lamp + 1) % 3) as 0; snd.small("click", { p: u }); hud.note(`훈련장 불: ${LAMP[w.lamp]}`, 1.4); } else if (u.k === "light") { w.dark = !w.dark; snd.small("click", { p: u }); } else if (u.k === "van") { if (!w.mission) win(() => screens.brief()); else if (w.phase === "clear") finish(); else hud.note("아직 임무가 끝나지 않았다"); } }
function finish(): void { if (endT) return; endT = 1; letGo(); screens.result(w, w.mission ? jot(keyOf(w.map.def.id, w.mode), markOf(w, Date.now())) : undefined); if (document.pointerLockElement) document.exitPointerLock(); }
/** 글을 쓰는 칸에서는 브라우저의 단축키(붙여넣기, 지우기)와 오른쪽 메뉴를 막지 않는다. */
const writing = (t: EventTarget | null): boolean => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
addEventListener("keydown", (e) => {
  const f = writing(e.target); if (!f && (/^(Tab|Space|Slash|Quote|Backquote|F[136789]|F10|Alt.*|Backspace)$/.test(e.code) || ((e.ctrlKey || e.metaKey) && !/^(KeyR|KeyC|F5|F12)$/.test(e.code)))) e.preventDefault();
  if (e.code === "F5" && !!w && playing()) e.preventDefault(); if (e.code === "Enter" && e.altKey && canFull()) { e.preventDefault(); settings.full = !isFull(); keep(); void full(settings.full); return; } if (e.code === "Escape" && screens.escape()) return; if (e.code === "Escape" && keysHeld && playing()) { document.exitPointerLock(); return; } /* 전체 화면에서는 Esc를 게임이 받는다 */ if (!playing() || e.repeat) return; const c = home(e.code); if (!c) return; if (c !== e.code) e.preventDefault(); keys.add(c); down(c);
});
addEventListener("keyup", (e) => { const c = home(e.code); keys.delete(c); if (w && playing()) up(c); }); addEventListener("blur", () => { if (w && playing() && !TEST) { letGo(); if (free) screens.pause(w.mission); } });
addEventListener("contextmenu", (e) => { if (!writing(e.target)) e.preventDefault(); }); addEventListener("resize", () => { fitScreen(); stage.resize(); screens.fit(); }); addEventListener("beforeunload", (e) => { if (w?.mission && w.phase === "play" && !TEST && started && !busy) e.preventDefault(); }); // 일하는 중에 실수로 창을 닫지 않게 한 번 묻는다
addEventListener("mousedown", (e) => { if (!playing()) return; if (e.button > 2 || e.button === 1) { e.preventDefault(); const c = home(`Mouse${e.button}`); if (!c.startsWith("Mouse")) (keys.add(c), down(c)); return; } if (e.button === 0) { if (vending("Mouse0")) return; if (carry) return sip(); if (slot === 3) { lmb = true; throwBang(); } else inp.fire = tapped = true; } if (e.button === 2) inp.ads = settings.adsHold ? true : !inp.ads; });
addEventListener("mouseup", (e) => { if (e.button > 2 || e.button === 1) { const c = home(`Mouse${e.button}`); keys.delete(c); if (w && playing()) up(c); return; } if (e.button === 0) inp.fire = lmb = false; if (e.button === 2 && settings.adsHold) inp.ads = false; }); addEventListener("wheel", (e) => { const q = hud.wheel; if (q?.tabs) { if (Math.abs(e.deltaY) > 3) { q.tab = ((q.tab ?? 0) + (e.deltaY > 0 ? 1 : q.tabs.length - 1)) % q.tabs.length; q.items = q.tabs[q.tab].items; q.x = q.y = 0; q.pick = -1; snd.small("ui"); } return; } if (playing() && Math.abs(e.deltaY) > 3) { if (w.me.ads > 0.4 && slot < 3 && dial(e.deltaY > 0 ? -1 : 1)) return; if (!tied() && e.timeStamp - rolled > 90) { rolled = e.timeStamp; swapTo((slot + (e.deltaY > 0 ? 1 : 4)) % 5); } } }, { passive: true });
addEventListener("mousemove", (e) => {
  if (ride) { if (playing() && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) ride.look(e.movementX * 0.0021 * settings.sens, e.movementY * 0.0021 * settings.sens * (settings.invert ? -1 : 1)); return; }
  if (playing() && stage.near && stage.canteen) { slide.x += e.movementX; slide.y += e.movementY; for (const [k, dx, dy] of [["x", 1, 0], ["y", 0, -1]] as const) if (Math.abs(slide[k]) > 55) { const s = Math.sign(slide[k]); slide = { x: 0, y: 0 }; stage.canteen.move(dx * s, dy * s); snd.small("ui", { gain: 0.3 }); } return; }
  if (driving && w.bot && playing()) { w.bot.yaw = wrap(w.bot.yaw - clamp(e.movementX, -200, 200) * 0.0021 * settings.sens); return; } if (!playing() || w.me.hp <= 0) return; if (stage.scope >= 0) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) { cam.yaw = clamp(cam.yaw - e.movementX * 0.0018 * settings.sens, -1.25, 1.25); cam.pitch = clamp(cam.pitch - e.movementY * 0.0018 * settings.sens * (settings.invert ? -1 : 1), -0.25, 0.65); } return; } let x = e.movementX, y = e.movementY; if (Math.abs(x) > 400 || Math.abs(y) > 400) return; if (hud.wheel) { hud.wheel.x = clamp(hud.wheel.x + x, -130, 130); hud.wheel.y = clamp(hud.wheel.y + y, -130, 130); return; }
  const g = w.gunOf(w.me), k = 0.0021 * settings.sens * (1 - w.me.ads * (1 - settings.adsSens / ((g ? stat(g).zoom : 1) * powerOf(g) ** 0.8))); if (settings.invert) y = -y; if (stage.looking) { stage.around.x = wrap(stage.around.x - x * k); stage.around.y = clamp(stage.around.y - y * k, -1.2, 1.1); return; } if (binning) return; inp.yaw = wrap(inp.yaw - x * k); inp.pitch = clamp(inp.pitch - y * k, -1.45, 1.45); look.x += x; look.y += y;
});

// ---- 세계의 일을 소리와 글로
function events(): void {
  const me = w.me, ear = w.eye(me), wall = (p: { x: number; y: number; z: number }) => ears.over(ear, v3(p.x, p.y, p.z));
  for (const e of w.ev) {
    if (e.only !== undefined && e.only !== me.id) continue; stage.event(w, e);
    switch (e.t) {
      case "shot": if (w.mission) { if (e.id === me.id) { if (!GUNS[e.gun].soft) startle(w, 0.035); } else if (!GUNS[e.gun].soft) { const d = dist3(ear, e.from); if (d < 18) startle(w, (w.actors[e.id]?.side === "sus" ? 0.2 : 0.05) * (1 - d / 24)); } } if (!e.quiet && !GUNS[e.gun].soft && dist3(ear, e.from) < 7 && ears.ring(ear) >= 0) snd.numbs((e.id === me.id ? 0.16 : 0.1) * GUNS[e.gun].loud); if (e.id === me.id) { snd.shot(e.gun, { gain: 0.8 }, e.quiet, e.id); if (like(e.gun) === "r870" && GUNS[e.gun].pump) snd.small("rack", { gain: 0.8 }); } else snd.shot(e.gun, { p: e.from, muffle: wall(e.from), gain: 0.9 }, e.quiet, e.id); if (e.hot) snd.small("blaze", e.id === me.id ? { gain: 1 } : { p: e.from, far: 22, gain: 1.3 }); break;
      case "down": { const v = w.actors[e.id], k = e.by >= 0 && e.by !== e.id ? w.actors[e.by] : null; if (e.id === me.id) { downed(); hud.note(k ? `${k.name}에게 쓰러졌다` : "쓰러졌다", 3); snd.small("bad"); } else hud.note(k === me ? `${josa(v.name, "을", "를")} 쓰러뜨렸다` : k ? `${k.name}의 총에 ${josa(v.name, "이", "가")} 쓰러졌다` : `${josa(v.name, "이", "가")} 쓰러졌다`, 3); break; }
      case "back": if (e.id === me.id) { slot = 0; inp.yaw = me.yaw; inp.pitch = 0; crouch = false; worn = JSON.stringify(kit); snd.small("swap"); hud.note("준비실에서 다시 시작한다", 2); } break;
      case "ping": snd.small("ping", e.id === me.id ? { gain: 1 } : { p: e.p, far: 26, muffle: wall(e.p) }); break; case "nip": snd.small("hit", { gain: 0.5 }); break;
      case "body": if (e.id !== me.id) snd.small(e.armor ? "armor" : "hit", { p: e.p, far: 9 }); break; case "hurt": startle(w, e.armor ? 0.35 : 0.5); hud.hurt(e.dir, e.dmg); if (w.link) me.kickP += 0.03; snd.small(e.armor ? "armor" : "hit", { gain: 1.2 }); break;
      case "bola": { const mine = e.id === me.id; if (e.k === "hit") { snd.small("lash", mine ? { gain: 0.8 } : { p: e.p, muffle: wall(e.p) }); if (e.to === me.id) hud.note("다리에 줄이 감겼다", 2); else if (mine && !wrapTold) { wrapTold = true; hud.note("팔은 자유롭다. 손을 보며 다가가라", 4); } } else if (e.k === "free") snd.small("bandage", { p: e.p, gain: 0.7 }); else { snd.small("lash", { p: e.p, gain: 0.5, muffle: wall(e.p) }); if (mine) hud.note(e.k === "miss" ? "빗나갔다" : "감기지 않았다", 1.2); } break; }
      case "zap": snd.zap(e.k, e.id === me.id ? { gain: 1 } : { p: e.p, muffle: wall(e.p) }); if (e.id === me.id && e.k === "hit") hud.note("감전됐다", 1.5); else if (e.by === me.id && e.k === "hit" && !zapTold) { zapTold = true; hud.note("전선이 이어진 동안 다시 쏘면 한 번 더 감전시킨다. 쓰러진 사이에 묶어라", 4); } else if (e.by === me.id && e.k === "fail") hud.note("방탄복에 막혔다", 1.6); else if (e.by === me.id && e.k === "miss") hud.note("빗나갔다", 1.2); break;
      case "say": { const a = w.actors[e.id], d = dist3(a, me), m = a !== me && wall(w.eye(a)); const far = a.side === "cop" && a !== me && !/^(groan|scream)/.test(e.c ?? "") && (d > 9 || !!m), at = a === me ? { gain: 0.6 } : far ? { gain: 0.5 } : { p: w.eye(a), muffle: m, far: e.loud ? 22 : 11 }; if (!e.c || !snd.talk(voiceOf(a, a === me), e.c, far, at)) snd.voice(e.text, a.id, e.loud, a === me ? { gain: 0.5 } : { p: w.eye(a), muffle: m }); if (a.side === "cop" || (d < (e.loud ? 16 : 8) && !(m && d > 9))) hud.say(a.name, a === me ? "#ffffff" : a.side === "cop" ? TEAM[a.team] : a.side === "civ" ? "#6fc48a" : "#e2574c", e.text); break; }
      case "radio": { const text = RADIO[e.k][e.i], box = !!e.p, man = e.k === "chief" || e.k === "clerk", d = e.p ? dist3(ear, e.p) : 0; snd.talk(e.k === "chief" ? "chief" : "hq", `${e.k}.${e.i}`, !man, e.p ? { p: e.p, far: man ? 11 : 7, muffle: wall(e.p), gain: man ? 1 : 0.55 } : { gain: 0.75 }); if (!box || d < (man ? 6 : 5)) hud.say(e.k === "chief" ? "국장" : e.k === "clerk" ? "상황 요원" : box ? "무전기" : "상황실", "#8fb8d8", text); break; }
      case "door": if (e.how === "slug") { snd.shot("r870", e.id === me.id ? { gain: 0.8 } : { p: e.p, muffle: wall(e.p), gain: 0.9 }); snd.small("rack", e.id === me.id ? { gain: 0.8 } : { p: e.p }); } else if (e.how === "pry") { snd.small("creak", { p: e.p, far: 11 }); snd.door("close", e.p, wall(e.p)); } else if (e.how === "picked") snd.small("click", { p: e.p, gain: 1.4 }); else snd.door(e.how, e.p, wall(e.p)); break; case "plate": snd.small("plate", e.id === me.id ? { gain: 1.2 } : { p: e.p, far: 20 }); break; case "frag": snd.blast(e.p, wall(e.p)); if (dist3(me, e.p) < 9) snd.deafen(clamp(1.1 - dist3(me, e.p) / 11, 0.2, 1)); break; case "cock": snd.small("rack", { p: e.p, far: 16, gain: 1.3, muffle: wall(e.p) }); break; case "flare": snd.blast(e.p, wall(e.p)); if (dist3(me, e.p) < 4) snd.deafen(0.5); break; case "blast": snd.blast(e.p, wall(e.p)); if (dist3(me, e.p) < 4) snd.deafen(0.9); break; case "hum": snd.small("roll", driving ? { gain: 0.6 } : { p: e.p, far: 7 }); break; case "mist": if (w.t - sprayT > 0.32) { sprayT = w.t; snd.small("spray", e.id === me.id ? {} : { p: e.from }); } break; case "swat": snd.small("plate", { p: e.p, gain: 1.4 }); snd.small("glass", { p: e.p }); break; case "powder": snd.small("splat", { p: e.p }); break; case "split": snd.small("empty", { p: e.p }); snd.hiss(e.p, wall(e.p), e.s ? 32 : 12); break; case "sting": snd.sting(e.p, wall(e.p)); if (dist3(me, e.p) < 3) snd.deafen(0.8); break; case "breath": snd.small("breath", { p: e.p, muffle: wall(e.p), far: 6, gain: 3 }); break; case "cough": snd.cough(e.id, e.k, e.id === me.id ? null : w.eye(w.actors[e.id]), w.actors[e.id].side === "civ" && /woman/.test(w.actors[e.id].model)); break; case "mask": if (e.id !== me.id) snd.small("strap", { p: w.eye(w.actors[e.id]), gain: 0.5 }); break; case "bang": snd.bang(e.p, wall(e.p), e.part ?? 1); if (me.blind > 0.3) { snd.deafen(me.blind); hud.bang(me.blind / 2.4); } break; case "bounce": snd.small("bounce", { p: e.p, gain: Math.min(1, e.v / 4) }); break; case "throw": snd.small("throw", { p: w.eye(w.actors[e.id]) }); break; case "glass": snd.glass(e.whole, e.p, wall(e.p)); break; case "alarm": snd.alarm(e.p, wall(e.p)); break; case "rope": snd.small(e.k === "hook" ? "hook" : "rope", e.id === me.id ? { gain: e.k === "step" ? 0.6 : 1 } : { p: e.p, far: 9 }); break; case "ladder": snd.small(e.k === "up" ? "rack" : e.k === "down" ? "creak" : "hook", e.id === me.id ? { gain: 0.4 } : { p: e.p, far: 10, gain: e.k === "step" ? 0.5 : 1 }); break; case "climb": snd.climb(e.id === me.id ? { gain: 0.8 } : { p: e.p }); break; case "land": snd.land(e.v, e.id === me.id ? { gain: 0.8 } : { p: e.p }); break;
      case "step": snd.step(e.stuff, e.run, e.id === me.id ? { gain: FEET.me } : { p: e.p, muffle: wall(v3(e.p.x, e.p.y + 0.4, e.p.z)), gain: w.actors[e.id].side === "cop" ? FEET.cop : FEET.other }, e.id !== me.id && w.actors[e.id].side === "cop"); break; case "blow": snd.small(e.hit === "none" ? "swing" : e.hit === "wall" ? (e.k === "axe" ? "chop" : e.k === "baton" ? "whack" : "knock") : e.k === "blade" ? "slash" : e.k === "axe" ? "chop" : e.k === "baton" ? "whack" : "thud", e.id === me.id ? { gain: 0.9 } : { p: e.p }); break; case "drop": snd.small("empty", { p: e.p, gain: 1.4 }); break; case "target": snd.small("ding", { p: e.p, far: 40, gain: 0.7 }); if (!e.far) hud.note(`${e.score}점`, 0.9); break;
      case "ui": if (e.k === "note" && e.text) { hud.note(e.text); snd.small("bad", { gain: 0.5 }); } else if (e.k === "order" && e.text) hud.note(e.text, 1.8); else if (e.k === "clue") { const c = w.clues[e.id!]; hud.card = { title: c.title, body: c.body, fact: c.fact, t: 5 + c.body.length * 0.07 }; snd.small("page"); } else if (e.k === "empty") snd.small("empty"); else if (e.k === "reload") { if (begun && press?.code === "KeyR" && !press.done) begun.late = true; else magSound(0); } else if (e.k === "cuff") { const b = w.actors[e.id!]; snd.small("cuff", { p: w.chest(b) }); } else if (e.k === "power") { snd.small("power"); hud.note(w.power ? "전기가 들어왔다" : "건물 안의 불이 꺼졌다"); } else if (e.k === "fan") snd.small("power", e.p ? { p: e.p } : {}); else if (e.k === "flush") snd.small("flush", e.p ? { p: e.p, far: 24, gain: 1.6 } : { gain: 0.5 }); else if (e.k === "bandage") snd.small("bandage"); else if (e.k === "clear") { hud.note("전 구역 확보. 상황 종료", 5); snd.small("ok"); snd.small("siren", { gain: 0.8 }); } else if (e.k === "fail") snd.small("bad"); break;
    }
  }
  w.ev.length = 0;
}
/** 훈련장에서 쓰러졌다: 손에 든 일을 모두 놓는다. */
function downed(): void { letGo(); if (driving) drive(false); waiting = false; stage.scope = -1; stage.third = false; toss = -1; later = null; gadget = ""; act = { k: "none", t: 0 }; actEnd = null; actCue = []; pressed = 0; peek = -1; begun = null; }
/** 쓰러졌다가 준비실로 돌아가는 동안 화면을 가린다. */
const shut = Object.assign(document.createElement("div"), { id: "shut" }); document.body.append(shut); let gloom = 0;
function goal(): string {
  if (!w.mission && below(w.me)) return `<h3>지하 훈련장</h3><p>훈련탄입니다. 쓰러지면 준비실에서 다시 시작합니다.</p>`;
  if (!w.mission) return `<h3>경찰 본부</h3><p>1. 상황실 탁자에서 <kbd>F</kbd>브리핑 보기</p><p>2. 장비실 총기대에서 <kbd>F</kbd>장비 고르기</p><p>3. 차고의 차에서 <kbd>F</kbd>출동</p><p>사격장에서 총을 쏴 볼 수 있습니다. 복도 서쪽 끝의 계단은 <b>지하 훈련장</b>입니다. <kbd>M</kbd>평면도</p>`;
  const s = w.actors.filter((a) => a.side === "sus" && a.safe).length, c = w.actors.filter((a) => a.side === "civ" && a.safe && a.hp > 0).length; if (w.phase === "clear") return `<h3 class="ok">임무 완료</h3><p>구급대가 들어온다.</p><p>차로 돌아가거나 <kbd>Enter</kbd>복귀</p>`;
  const M = missionOf(w.map.def.id, w.mode), P = w.deal?.proofs; return `<h3>${M.title}</h3><p>${M.goal}</p>${held()}<p>제압한 용의자 <b>${s}</b>${w.actors.some((q) => q.side === "civ") ? ` · 확보한 민간인 <b>${c}</b>` : ""}</p>${P ? `<p>증거 <b>${P.filter((p) => p.state === "got").length}/${P.length}</b>${P.some((p) => p.state === "lost") ? " (장부는 사라졌다)" : ""}${w.deal!.known ? "" : " · 숙박부는 1층 사무실에"}</p>` : ""}${tips < 75 ? `<p>${w.crush ? "" : "<kbd>Z</kbd>투항 외치기 "}<kbd>T</kbd>팀 명령 <kbd>M</kbd>평면도</p>` : ""}`;
}
function held(): string { const c = captor(); if (!c) return ""; const s = tension(c.brain!.grip), left = patience(w, c); return `<p>인질범 상태 <b style="color:${s === "진정" ? "#6fc48a" : s === "불안" ? "#e8b84a" : "#e2574c"}">${s}</b></p>${left < 30 ? `<p style="color:#e2574c"><b>오래 버티지 못한다: 약 ${Math.max(5, Math.ceil(left / 5) * 5)}초</b></p>` : ""}<p>총을 내리고 물러서면 가라앉는다. <kbd>Z</kbd>말 걸기</p>`; }
/** 신호를 기다리는 조가 있으면 알린다. */
function signal(): string { const l = [...w.drops, ...w.squad.groups].filter((g) => g.hold), n = l.filter((g) => g.stage === "ready").length; return !n ? "" : `<kbd>X</kbd>돌입 신호${n < l.length ? " <small>아직 자리 잡는 조가 있다</small>" : ""}`; }
function prompt(): string {
  const a = w.me; if (a.hp <= 0 || busy) return ""; if (w.hold.k === "bandage") return "붕대를 감는 중"; if (w.hold.k === "treat") return "처치하는 중. 움직이면 멈춘다"; if (w.hold.k === "raise" || w.hold.k === "fold") return w.hold.k === "raise" ? "사다리를 세우는 중" : "사다리를 접는 중"; if (a.rung !== undefined) return rungHint(w) === "top" ? "<kbd>Space</kbd>창으로 들어가기" : "<kbd>W</kbd><kbd>S</kbd>오르내리기"; if (stage.scope >= 0) return "마우스: 둘러보기 <kbd>F</kbd>카메라 빼기"; if (poling()) { const q = w.focus(); return `${q.k === "door" ? `<kbd>F</kbd>${q.label}<br>` : ""}<small>왼쪽 단추: 늘이기 · 오른쪽 단추: 줄이기 · <kbd>Q</kbd><kbd>E</kbd>옆으로 꺾기 · <kbd>4</kbd>넣기</small>`; } if (gadget === "clicker" && slot === 3) { const c = mine()[0]; return c && risk(w, c).includes(a) ? "<b>문 정면이다. 비켜서세요</b><br>왼쪽 단추: 터뜨리기" : "왼쪽 단추: 터뜨리기 <small>4: 넣기</small>"; } if (act.k === "pry" || act.k === "pick" || act.k === "plant") return `${{ pry: "문을 벌리는 중", pick: "자물쇠를 따는 중", plant: "폭약을 붙이는 중" }[act.k]} <small>움직이면 그만둔다</small>`; if (botNear(w) && !w.haul) return w.bot?.air ? "<kbd>F</kbd>드론 거두기" : "<kbd>F</kbd>로봇 줍기"; if (w.haul) { const f = w.focus(); return w.haul.to ? "내려놓는 중" : f.k === "door" && a.pitch >= -0.55 ? `<kbd>F</kbd>${f.label}<br><small>아래를 보고 F: 내려놓기</small>` : "<kbd>F</kbd>내려놓기"; } 
  const cn = stage.canteen; document.getElementById("hud")!.classList.toggle("under", stage.near); if (stage.near && cn) return grabbing ? "" : cn.phase === "idle" ? `<b>${cn.chosen.name}</b><br>왼쪽 단추: 카드 대고 뽑기 <small>마우스나 WASD로 고르기 · F 그만두기</small>` : cn.phase === "ready" ? "<kbd>F</kbd>꺼내기" : "";
  const sipping = carry ? carry.t >= 0 || (!carry.shut && carry.pop >= 0 && carry.pop < 1) ? "" : (carry.left <= 0 ? "다 마셨다 <small>쓰레기통에서 F로 버리기</small>" : `왼쪽 단추: ${carry.pop < 0 ? (carry.item === "drink_gatorace" ? "뚜껑 열기" : "따기") : "마시기"}`) : ""; if (a.seat) return a.seat.k > 0.9 && !a.seat.up ? `${sipping ? `${sipping}<br>` : ""}<kbd>F</kbd>일어나기` : ""; const f = w.focus(), l: string[] = [];
  if (a.rope) { const q = ropeHint(a), P = a.rope.pow, sig = signal(), full = settings.roped < 4, r: string[] = []; if (a.rope.s === "hang" && P >= 0) return `<div class="meter pow"><b style="width:${Math.round(P * 100)}%"></b></div>놓으면 뛰어든다`; if (q === "in") r.push(`<kbd>Space</kbd>${full ? "누르고 있다가 놓기: 창을 차고 들어가기" : "차고 들어가기"}`); else if (q === "top") r.push("<kbd>Space</kbd>옥상으로"); if (q && full) r.push("<kbd>W</kbd><kbd>S</kbd>오르내리기 <kbd>A</kbd><kbd>D</kbd>옆으로 <kbd>Q</kbd><kbd>E</kbd>내다보기 <small><kbd>Shift</kbd>빠르게</small>"); if (sig) r.push(sig); return r.join("<br>"); } if (f.k === "cuff" || f.k === "haul" || f.k === "rope") l.push(`<kbd>F</kbd>누르고 있기: ${f.label}`); else if (f.k === "ladder") l.push(w.ladders.includes(f.id) ? `<kbd>F</kbd>${f.label}${a.gear === "ladder" ? " <small>길게: 접기</small>" : ""}` : `<kbd>F</kbd>누르고 있기: ${f.label}`); else if (f.k === "door") l.push(`<kbd>F</kbd>${f.label} <small>길게: 다른 방법</small>${((q) => (q ? `<br><kbd>Y</kbd>${q.label}` : ""))(atDoor(f.id))}`); else if (f.k === "proof" || f.k === "nook" || f.k === "clue") l.push(`<kbd>F</kbd>${f.label}`); else if (f.k === "use") { const k = w.map.def.uses[f.id].k, st = cn?.stage ?? 0, tap = k === "cold" || k === "hot"; if (tap && st && st < 3) l.push("물을 받는 중"); else l.push(`<kbd>F</kbd>${tap && st === 3 ? "컵 들기" : f.label}`); } if (sipping && f.k === "none") l.push(sipping); const c = quick(cmdAim); if (c && cmdAim?.k !== "move") l.push(`<kbd>T</kbd>${c.label} <small>길게: 다른 명령</small>`); { const s = signal(); if (s) l.push(s); } if (hopAim) l.unshift(`<kbd>Space</kbd>${hopAim}`); return l.join("<br>");
}
let cmdAim: Aim | null = null, aimT = 0, hopAim = "";
function tick(): void {
  stage.looking = stage.third && playing() && keys.has("Backquote"); drinking(); w.carrying = !!carry; stage.holding = carry ? { item: carry.item, sip: carry.t > 0.1 && carry.t < 0.8, open: carry.pop > 0.5, left: carry.left, slosh: [wave.x, wave.z], gulp: wave.gulp } : null; if (w.me.seat && !w.me.seat.up && w.me.seat.k < 0.6) { const d = wrap(w.me.seat.yaw - inp.yaw); inp.yaw = wrap(inp.yaw + d * Math.min(1, DT * 6)); inp.pitch += (-0.08 - inp.pitch) * DT * 3; } const on = playing() && !ride && !hud.wheel && !stage.near && !binning, k = (c: string) => (on && keys.has(c) ? 1 : 0), scoped = stage.scope >= 0; inp.mx = scoped ? 0 : k("KeyD") - k("KeyA"); inp.mz = scoped ? 0 : k("KeyS") - k("KeyW"); if (inp.fire || tapped || inp.ads || toss >= 0) calm = 0.3; else calm -= DT; if (inp.mz > -0.3 || calm > 0) sprint = false; inp.run = (settings.runHold ? !!(k("ShiftLeft") || k("ShiftRight")) : sprint) && calm <= 0; /* 쏘거나 겨누면 달리기를 멈추고 총이 먼저 올라온다 */ if (settings.crouchHold) crouch = false; else if (inp.run && inp.mz < 0) crouch = false; inp.crouch = crouch || (settings.crouchHold && !!k("KeyC")); if (binning) inp.crouch = act.t < 0.88; inp.jump = !scoped && !!k("Space"); if (inp.jump && crouch && !w.me.climb && !w.vault(inp.yaw)) { crouch = false; inp.jump = false; keys.delete("Space"); } if (inp.run || !on) leaned = 0; inp.lean = scoped ? 0 : settings.leanHold ? k("KeyE") - k("KeyQ") : leaned;
  if (w.me.rope && w.me.rope.s !== "hang") { const r = w.me.rope, q = overQ(r), to = inward(r.a) + (r.s === "in" ? 0 : overAt(r, q).yaw), dn = r.s === "in" ? -0.12 : q > 0.1 && q < 0.72 ? -0.5 : -0.12; inp.yaw = wrap(inp.yaw + wrap(to - inp.yaw) * Math.min(1, DT * (r.s === "in" ? 5 : 12))); inp.pitch += (dn - inp.pitch) * DT * 4; } // 난간에 걸터앉아 돌아서는 대로 눈도 돈다
  if (driving) { const dir = (c: string) => (on && keys.has(c) ? 1 : 0); const air = !!w.bot?.air; w.stick.turn = air ? 0 : dir("KeyA") - dir("KeyD"); w.stick.side = air ? dir("KeyD") - dir("KeyA") : 0; w.stick.up = air ? dir("Space") - dir("KeyC") : 0; w.stick.go = dir("KeyW") - dir("KeyS"); inp.mx = inp.mz = inp.lean = 0; inp.run = inp.jump = false; if (!w.bot || w.bot.out || w.me.hp <= 0) drive(false); else if (w.me.hit > 0.9) { drive(false); hud.note(`맞았다! ${botName()} 화면을 껐다`); } }
  if (waiting && w.bot && !w.bot.fly && toss < 0) drive(true); w.hands = ["pry", "ram", "pick", "plant", "under", "wedge", "unwedge", "haul", "lift"].includes(act.k) || !!w.hold.k || !!carry || driving || stage.scope >= 0 || poling();
  if (pressed) { pressed += DT / 0.22; if (pressed >= 1) { pressed = 0; const c = mine().sort((p, q) => dist3(w.me, doorAt(p.door)) - dist3(w.me, doorAt(q.door)))[0]; if (c) blow(w, c); if (!mine().length) setTimeout(() => { if (gadget === "clicker" && !mine().length) putAway(); }, TEST ? 0 : 350); } }
  if ((act.k === "pry" || act.k === "pick" || act.k === "plant") && act.t < 0.93 && act.t > 0.05 && (Math.hypot(inp.mx, inp.mz) > 0.1 || w.me.hit > 0.9 || inp.fire)) { act = { k: "none", t: 0 }; actEnd = null; actCue = []; inp.fire = false; hud.note("하던 일을 그만두었다", 1.2); }
  w.me.tool = act.k === "pry" ? "halligan" : act.k === "ram" ? "ram" : act.k === "pick" && w.me.gear === "picks" ? "picks" : act.k === "plant" ? "charge" : ""; if (w.me.raised && (slot === 0 || slot === 4)) w.me.raised = false; // 두 손 무기나 칼로 바꾸면 방패를 멘다
  camming(on);
  const fire = (inp.fire || tapped) && !driving && slot !== 3 && !carry && toss < 0 && (act.k === "none" || act.k === "nvg") && !hud.wheel && !scoped && on && !w.me.climb; tapped = false; if (!on) inp.fire = false;
  // 누르고 있는 일
  if (press && !press.done) { press.t += DT; if (press.t > 0.24) { press.done = true; if (press.code === "KeyN" && w.me.mask) mask(); if (press.code === "KeyR") { const a = w.me; if (begun) { a.reload = 0; a.dry = begun.dry; begun = null; } const was = peek; peekMag(); if (was < 0 && peek === 0 && a.reload <= 0) peek = 0.1; } const m = press.code === "KeyR" ? null : press.code === "KeyJ" ? lampWheel() : press.code === "KeyN" ? null : press.code === "Digit4" ? throwWheel() : press.code === "KeyT" ? (w.mission && picked(w).length ? orders(aimed()) : null) : press.door !== undefined && dist3(w.eye(w.me), v3(w.sp.doors[press.door].def.x, w.sp.doors[press.door].def.y + 1.1, w.sp.doors[press.door].def.z)) < 2.6 ? doorWheel(press.door) : null; if (m) hud.wheel = { ...m, x: 0, y: 0, pick: -1 }; } }
  if (k("KeyF")) { const f = w.focus(); if (f.k === "cuff" && w.holding("cuff", f.id, w.actors[f.id].side === "sus" ? 1.7 : 1)) w.cuff(w.actors[f.id], w.me); else if (f.k === "treat" && !carry && !w.haul && act.k === "none" && toss < 0) { if (Math.hypot(inp.mx, inp.mz) > 0.1) w.letGo(); else if (w.holding("treat", f.id, TREAT)) { treat(w, w.me, w.actors[f.id]); w.letGo(); keys.delete("KeyF"); } } else if (f.k === "haul" && !carry && !w.haul && w.holding("haul", f.id, 0.55)) { hoist(w, w.actors[f.id]); snd.small("swap"); w.letGo(); keys.delete("KeyF"); } else if (f.k === "rope" && !carry && !w.haul && act.k === "none" && toss < 0) { if (w.holding("rope", f.id, 0.7)) { w.letGo(); keys.delete("KeyF"); gadget = ""; hook(w, w.me, w.anchors[f.id]); slot = 1; w.me.ads = 0; settings.roped++; keep(); } } else if (f.k === "ladder" && !carry && !w.haul && act.k === "none" && toss < 0) { const up = w.ladders.includes(f.id); if (Math.hypot(inp.mx, inp.mz) > 0.1) w.letGo(); else if (!up) { if (w.holding("raise", f.id, RAISE)) { raise(w, w.me, f.id); w.letGo(); keys.delete("KeyF"); } } else if (w.me.gear === "ladder" && press?.done && w.holding("fold", f.id, FOLD)) { if (!fold(w, w.me, f.id)) hud.note("사다리에 사람이 있다", 1.2); w.letGo(); keys.delete("KeyF"); } } else if ((w.hold.k === "rope" && f.k !== "rope") || (w.hold.k === "cuff" && f.k !== "cuff") || (w.hold.k === "haul" && f.k !== "haul") || (w.hold.k === "treat" && f.k !== "treat") || ((w.hold.k === "raise" || w.hold.k === "fold") && f.k !== "ladder")) w.letGo(); if (w.hold.k) w.me.reload = 0; } if (k("KeyH") && !w.me.rope && w.me.rung === undefined && (w.me.bleed > 0.05 || w.me.hp < 70) && w.kits > 0 && !w.haul && toss < 0 && act.k === "none") { w.me.reload = 0; if (w.holding("bandage", 0, 2.4)) w.bandage(); }
  if (w.me.masked && w.me.hp > 0 && (breath -= DT) <= 0) { breath = w.me.run ? 1.5 : 2.9; snd.small("breath"); }
  slosh(); stepBin(); if (act.k !== "none") { act = { k: act.k, t: act.t + DT / actLen }; while (actCue.length && act.t >= actCue[0].at) actCue.shift()!.f(); if (act.t >= 1) { const f = actEnd; act = { k: "none", t: 0 }; actEnd = null; f?.(); } }
  if (toss >= 0) { toss += DT / 1.05; if (!tossed && toss > 0.42 && (lmb || keys.has("KeyG"))) toss = 0.42; /* 누르고 있으면 팔을 젖힌 채 겨눈다 */ if (w.pick === "glow" && !gadget && toss > 0.16 && toss - DT / 1.05 <= 0.16) snd.small("crack"); if (toss > 0.5 && !tossed) { tossed = true; if (gadget === "robot" && w.me.gear === "drone" && !w.link) { if (!launch(w, w.me)) hud.note("띄울 자리가 없다"); gadget = ""; waiting = !!w.bot; back = back === 3 ? 0 : back; } else if (gadget === "robot") { throwBot(w, w.me, fwd(w.me.yaw, Math.min(1.3, w.me.pitch + 0.06)), inp.ads ? 3.6 : 8); gadget = ""; waiting = !!w.bot || !!w.link; back = back === 3 ? 0 : back; } else w.left[w.pick]--, w.toss(w.me, fwd(w.me.yaw, Math.min(1.3, w.me.pitch + 0.06)), inp.ads ? 4.5 : 9.5, w.pick); } if (toss >= 1) { toss = -1; if (back === 3 || slot === 3) { const n = back === 3 ? 0 : back; slot = n; w.me.slot = held3(n); } w.me.swap = 0.3; } }
  if (later && toss < 0) { const n = later.n; later = null; swapTo(n); } else if (later && (later.t -= DT) < 0) later = null;
  peeking(fire); stage.view.check = peek;
  const go = (i: Input) => { if (w.link) { w.drift(i); party.guest?.tick(w); } else { w.step(i); party.host?.tick(w); } if (!w.mission) party.hall(w, carry?.item ?? ""); }; go({ ...inp, fire, ads: inp.ads && peek < 0 && slot !== 3 && !carry && w.me.rung === undefined && (act.k === "none" || act.k === "nvg"), point: pointing || stage.third }); tips += DT; if (w.phase === "fail" && !endT && w.t - w.failT > 2.6) finish(); events();
}
/** 지금 손이 하는 일. */
const filling = () => { const c = stage.canteen; return !!c && c.stage > 0 && !carry && Math.hypot(w.me.x - 9.7, w.me.z - 8.4) < 1.7; };
function shown(): Act { if (binning && act.k === "bin") return { k: "bin", t: act.t, item: binning.item, left: binning.left, pop: binning.pop, at: over(binning), lid: grip(binning) }; if (grabbing) return { k: "reach", t: act.t, item: grabbing.item, at: grabbing.at }; if (act.k === "card" && stage.canteen) { const p = stage.canteen.reader; return { ...act, at: new THREE.Matrix4().makeTranslation(p.x, p.y, p.z) }; } if ((stage.near || filling()) && act.k === "none") return { k: "card", t: 0 }; if (carry && act.k === "none") return { k: "drink", t: Math.max(0, carry.t), item: carry.item, left: carry.left, pop: carry.pop, slosh: [wave.x, wave.z], gulp: wave.gulp, color: DRINKS.find((d) => `drink_${d.id}` === carry!.item)?.liquid }; if (w.me.swing >= 0 && toss < 0) return { k: "none", t: 0 }; if (stage.scope >= 0) return { k: "under", t: 1, bend: cam.yaw, tip: cam.pitch }; if (poling() && act.k === "none") { const e = w.eye(w.me), L = stage.spy ? Math.min(cam.len, dist3(e, stage.spy.p) + 0.05) : cam.len; return { k: "pole", t: cam.t, len: clamp((L - POLE.min) / (POLE.max - POLE.min)), bend: cam.bend }; } if (slot === 3 && gadget === "clicker") return { k: "clicker", t: pressed }; if (slot === 3 || toss >= 0) return { k: "toss", t: Math.max(0, toss), item: gadget === "robot" || waiting ? (w.me.gear === "drone" ? "lemur" : "robot") : THROWS[w.pick].model }; if (w.haul) return { k: "haul", t: clamp(w.haul.t / 0.9), at3: stage.legsOf(w.haul.id), open: w.haul.to ? 1 : 0 }; if (w.hold.k === "treat") return { k: "treat", t: w.hold.t / w.hold.need, at3: stage.chestOf(w.hold.id) }; if (w.hold.k === "cuff" || w.hold.k === "bandage" || w.hold.k === "haul") return { k: w.hold.k === "haul" ? "lift" : w.hold.k, t: w.hold.t / w.hold.need, at3: w.hold.k === "haul" ? stage.legsOf(w.hold.id) : w.hold.k === "cuff" && w.actors[w.hold.id].side === "sus" ? stage.wristsOf(w.hold.id) : undefined }; return act; }
let mark = "", zapTold = false, wrapTold = false;
let last = performance.now();
// 방장이 다른 창을 보고 있어도 세계는 돌아야 한다. 가려진 창에서는 화면의 박자가 멈추므로, 따로 도는 시계가 대신 센다
let clock: Worker | null = null;
document.addEventListener("visibilitychange", () => { clock?.terminate(); clock = null; if (!document.hidden || !w?.crew) return; try { const u = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 33)"])); clock = new Worker(u); URL.revokeObjectURL(u); clock.onmessage = () => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (busy || !w.crew || party.host?.waiting) return; acc += dt; let n = 0; while (acc >= DT && n++ < 7) { tick(); acc -= DT; } }; } catch { /* 시계를 만들 수 없는 곳 */ } });
function frame(now: number): void {
  requestAnimationFrame(frame); if (!turn(now)) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (busy || !w) return; draw(dt);
}
/** 세계가 멈추면 소리도 멈춘다. 그리기가 멎는 때(다른 창으로 갔을 때)도 있어 창이 바뀔 때마다 따로 부른다. */
function still(): void {
  const o = screens.open, stop = !!w && !w.crew && !!o && !/^(title|load|result|err)$/.test(o); snd.freeze((document.hidden && !w?.crew) || (stop && !!w.mission)); snd.hold(stop && !w.mission);
}
for (const q of ["visibilitychange", "pointerlockchange"]) document.addEventListener(q, still); addEventListener("blur", () => setTimeout(still));
function draw(dt: number): void {
  still();
  if (stage.lost && !w.crew) return;
  // 장비 창에서는 작업대만 그린다. 총 하나라 가벼우니 가장 또렷하게
  if (screens.open === "gear" && !stage.lost) { stage.setScale(1); look = { x: 0, y: 0 }; hud.el.classList.add("off"); armory.frame(dt); return; } if (bench.open) bench.close(); stage.setScale(looks().scale);
  // 창이 떠 있는 동안에는 임무를 멈춘다. 처음 화면 뒤의 본부는 움직인다
  const run = !screens.open || screens.open === "title" || ((w.crew ? !party.host?.waiting : !w.mission && party.on2) && screens.open !== "load"); if (run && (!ride || w.crew)) { acc += dt; let n = 0; while (acc >= DT && n++ < 5) { tick(); acc -= DT; } if (acc > DT) acc = 0; }
  if (stage.lost) return; if (ride) { if (!screens.open || w.crew) riding(dt); return; }
  if ((aimT -= dt) <= 0) { aimT = 0.1; cmdAim = aimed(); { const q = w.mission && w.me.hp > 0 && !w.me.seat && w.gunOf(w.me) ? inSights(w, w.me) : null; mark = q && !q.gone ? (q.side === "cop" ? "cop" : q.side === "civ" ? "civ" : q.pose === "hands" || q.pose === "kneel" || q.pose === "cuffed" ? "quit" : "") : ""; } const l = w.me.hp > 0 && !w.me.climb && !w.me.rope && w.me.rung === undefined && !w.me.air && !w.me.seat ? (w.ladders.length && downNear(w, w.me.yaw) >= 0 ? ("down" as const) : w.vault(w.me.yaw)) : null; hopAim = l === "down" ? "창을 넘어 사다리로 내려가기" : !l || l === "high" ? "" : l.pane >= 0 ? "창을 깨고 넘기" : "짚고 넘기"; } const a = w.me; snd.listen(a.x, a.y + 1.6, a.z, a.yaw); hearing(dt);
  { const l = w.crew && w.me.hp <= 0 && w.t - w.me.deadT > 2.5 && !endT ? w.actors.filter((b) => b.side === "cop" && b.hp > 0).sort((p, q) => +!!q.man - +!!p.man) : []; stage.eyes = l.includes(stage.eyes!) ? stage.eyes : l[0] ?? null; }
  { const k = !w.mission && w.me.hp <= 0 ? clamp((w.t - w.me.deadT - 1.5) / 0.9) : 0; gloom = k > gloom ? k : Math.max(k, gloom - dt * 1.8); shut.style.opacity = gloom.toFixed(2); } stage.robot = driving && !!w.bot; stage.spy = spying(); stage.frame(w, clamp(acc / DT), dt, look, shown(), w.t); look = { x: 0, y: 0 }; hud.el.classList.toggle("off", !!screens.open && screens.open !== "pause"); hud.update(w, stage, run ? dt : 0, { slot, gadget, mark, prompt: w.crew && party.host?.waiting ? `손님 ${party.host.waiting}명이 불러오는 중…` : stage.eyes ? `쓰러졌다. <b>${stage.eyes.name}</b>의 눈으로 보는 중` : run ? prompt() : "", goal: goal(), semi: w.semi, point: pointing }); pace(dt);
}
stage.fov = settings.fov; stage.blood = settings.blood; hud.calm = settings.hud === "calm"; stage.sway = settings.shake; fitScreen(); snd.volume = settings.volume; snd.musicVolume = settings.music; quality(); stage.onClip = (p, hard) => snd.small("clink", { p, far: 14, gain: hard ? 1 : 0.5 }); stage.fx.onCase = (p) => snd.small("case", { p, far: 5 });
if (TEST) Object.assign(window, { bb: { peekMag, get peek() { return peek; }, snd, party, bench, Sound, MIX, get w() { return w; }, stage, hud, screens, start, get inp() { return inp; }, down, up, tick, draw, keys, shown, doing, take3, hook: (q: World["anchors"][0]) => { hook(w, w.me, q); slot = 1; }, drive, detonate, doorWheel, rungs: { raise, fold, mount }, get ride() { return ride; }, get driving() { return driving; }, get gadget() { return gadget; }, command: (c: Cmd) => command(w, c), set: (o: { slot?: number }) => { if (o.slot !== undefined) swapTo(o.slot); }, get busy() { return busy; }, get carry() { return carry; }, set carry(v) { carry = v; }, wave, sip } });
else requestAnimationFrame(frame);
void start(TEST ? query.get("map") ?? "hq" : "hq", TEST && query.get("from") ? (query.get("from") as From) : "front").catch((e: Error) => { screens.show("err", `<div class="win"><h1>게임을 켜지 못했습니다</h1><p>${e.message}</p></div>`, () => {}); console.error(e); });
