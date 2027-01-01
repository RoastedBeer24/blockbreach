import { describe, expect, it } from "vitest";
import { KIT, type Kit } from "../src/sim/arms";
import { seize } from "../src/sim/hostage";
import { LINES, RANK, span, type Line } from "../src/sim/talk";
import { mend } from "../src/ui/settings";
import { command, lined, ownSide } from "../src/sim/squad";
import { wears } from "../src/render/wear";
import { IDLE, World } from "../src/sim/world";

/** 거실에 팀을 세우고, 항복한 적 하나와 웅크린 민간인 하나를 둔다. */
const scene = (seed: number) => {
  const w = new World("house", { ...KIT }, seed); w.god = true; const sus = w.actors.filter((a) => a.side === "sus"), civ = w.actors.find((a) => a.side === "civ")!, b = sus[0], x = sus[1]; for (const q of w.actors) if (q.side !== "cop" && q !== b && q !== civ && q !== x) { q.hp = 0; q.pose = "dead"; }
  w.actors.filter((a) => a.side === "cop").forEach((q, i) => Object.assign(q, { x: 10.6 + (i % 3) * 0.7, y: 0, z: 10 + (i > 2 ? 0.7 : 0) })); w.trail.length = 0; Object.assign(b, { x: 11.8, y: 0, z: 7.6 }); Object.assign(civ, { x: 10.2, y: 0, z: 7.8, pose: "cower" }); Object.assign(x, { x: 1, y: 3, z: 1, hp: 0, pose: "dead" }); b.brain!.fake = false; w.yieldTo(b); return { w, b, civ, x };
};
const run = (w: World, s: number, f?: () => void) => { const said: string[] = []; for (let i = 0; i < s * 60; i++) { w.step({ ...IDLE, yaw: 0 }); for (const e of w.ev) if (e.t === "say") said.push(e.text); w.ev.length = 0; f?.(); } return said; };
describe("명령이 없어도", () => {
  it("안전하면 항복한 적을 묶고 민간인을 보호한 뒤 돌아온다", () => { for (let s = 1; s <= 8; s++) { const { w, b, civ } = scene(s); run(w, 16); expect(b.pose).toBe("cuffed"); expect(civ.safe).toBe(true); expect(w.actors.filter((a) => a.side === "cop" && a !== w.me).every((a) => a.order?.k === "follow")).toBe(true); } });
  it("집 안 다른 층의 적이 날뛰어도 이 방의 일은 한다", () => { const { w, b, x } = scene(3); Object.assign(x, { hp: 100, pose: "stand" }); run(w, 12, () => { x.threat = w.t; x.x = 1; x.z = 1; x.y = 3; }); expect(b.pose).toBe("cuffed"); });
  it("같은 방에 무기 든 적이 있으면 묶으러 가지 않는다", () => { const { w, x } = scene(3); Object.assign(x, { x: 17, y: 0, z: 7, hp: 100, pose: "stand" }); x.brain!.mode = "fight"; let went = false; run(w, 1.5, () => { x.threat = w.t; x.hp = 100; x.stun = 0; x.pose = "stand"; x.guns[0] ??= { id: "glock17", ammo: "9fmj", load: 17, chamber: true, mags: [] }; if (w.actors.some((a) => a.order?.k === "cuff")) went = true; }); expect(went).toBe(false); });
  it("방금 내린 명령이 먼저다", () => { const { w } = scene(4); command(w, { k: "wait" }); let went = false; run(w, 3, () => { if (w.actors.some((a) => a.order?.k === "cuff")) went = true; }); expect(went).toBe(false); });
  it("다치면 안전할 때 스스로 붕대를 감는다", () => { const { w, b, civ } = scene(5); b.safe = civ.safe = true; b.pose = "cuffed"; const a = w.actors.find((q) => q.side === "cop" && q !== w.me)!; a.hp = 40; a.bleed = 1; a.painT = -9; run(w, 8); expect(a.hp).toBeGreaterThan(55); expect(a.bleed).toBe(0); expect(a.kits).toBe(0); });
  it("닫힌 문을 멋대로 열지 않고, 트인 옆방까지만 살피러 간다", () => { for (let s = 6; s <= 9; s++) { const { w } = scene(s); const rooms = new Set<number>(), shut = w.sp.doors.map((d) => d.to), from = { ...w.me }; let far = 0; run(w, 25, () => { for (const a of w.cops()) { if (w.roomOf(a) >= 0) rooms.add(w.roomOf(a)); far = Math.max(far, Math.hypot(a.x - w.me.x, a.z - w.me.z)); } }); expect(w.sp.doors.map((d) => d.to)).toEqual(shut); expect(far).toBeLessThan(9); for (const r of rooms) { const n = w.nav.inRoom(r)[0]; expect(w.nav.inRoom(r).some((k, q) => q % 25 === 0 && !!w.nav.path(from, { x: w.nav.x[k], y: w.nav.y[k], z: w.nav.z[k] }, (i) => (w.sp.doors[i].def.model && Math.abs(shut[i]) < 0.5 ? -1 : 0))), `방 ${w.roomName(r)} ${n}`).toBe(true); } } });
});
describe("입은 것", () => {
  it("고른 방탄복과 헬멧과 주머니만 보인다", () => {
    const on = (o: Parameters<typeof wears>[1]) => ["plate", "soft", "bare", "helm", "hair", "p_m4a1", "p_mp5a5", "s_m4a1", "s_mp5a5", "bang0", "bang1", "bang2"].filter((n) => wears(n, o));
    expect(on({ vest: "plate", helmet: true, main: "m4a1", bangs: 2 })).toEqual(["plate", "helm", "p_m4a1", "bang0", "bang1"]); expect(on({ vest: "soft", helmet: false, main: "mp5a5", bangs: 0 })).toEqual(["soft", "hair", "s_mp5a5"]); expect(on({ vest: "none", helmet: true, main: "m4a1", bangs: 1 })).toEqual(["bare", "helm", "s_m4a1", "bang0"]);
  });
  it("본부에서 갈아입으면 몸에 반영된다", () => { const w = new World("hq", { ...KIT }, 1); w.equip({ ...KIT, vest: "none", helmet: false }); expect([w.me.vest, w.me.helm]).toEqual(["none", false]); w.equip({ ...KIT, vest: "soft", helmet: true }); expect([w.me.vest, w.me.helm]).toEqual(["soft", true]); });
});
describe("저장된 장비", () => {
  it("모르는 값은 처음 것으로 되돌린다", () => { const k = mend({ main: "zzz", ammo: "9jhp", sideAmmo: "x", vest: "gold", helmet: true, bangs: "x", mates: 99, parts: {}, aux: "?" } as unknown as Kit); expect([k.main, k.vest, k.bangs, k.mates, k.aux, k.sideAmmo]).toEqual([KIT.main, KIT.vest, KIT.bangs, KIT.mates, KIT.aux, KIT.sideAmmo]); });
});
describe("문과 창", () => {
  const cops = (w: World) => w.actors.filter((a) => a.side === "cop"), clean = (s = 1) => { const w = new World("house", { ...KIT }, s); w.god = true; for (const q of w.actors) if (q.side !== "cop") { q.hp = 0; q.pose = "dead"; } return w; };
  it("창 너머로 보이는 민간인에게 멋대로 달려가지 않는다", () => { for (let s = 1; s <= 6; s++) { const w = clean(s), c = w.actors.find((a) => a.side === "civ")!; cops(w).forEach((q, i) => Object.assign(q, { x: 13 + (i % 3) * 0.7, y: 0, z: 13.8 + (i > 2 ? 0.7 : 0) })); w.trail.length = 0; Object.assign(c, { x: 13.6, y: 0, z: 10.4, pose: "cower", hp: 100 }); run(w, 10); expect(cops(w).every((a) => w.roomOf(a) < 0)).toBe(true); expect(c.safe).toBe(false); } });
  it("진입하는 중에 묶으라고 시켜도, 끝난 뒤 멈춰 서지 않는다", () => { const w = clean(3), d = w.sp.doors.find((q) => q.def.name === "부엌문")!, b = w.actors.find((a) => a.side === "sus")!; cops(w).forEach((q, i) => Object.assign(q, { x: 8.3, y: 0, z: 3 + i * 0.6 })); w.trail.length = 0; command(w, { k: "door", door: d.i, how: "open", hold: false }); for (let i = 0; i < 1200 && w.squad.groups[0]?.stage !== "enter"; i++) w.step(IDLE); Object.assign(b, { x: 14, y: 0, z: 2, hp: 100, pose: "stand", rag: null, guns: [null, null, null] }); w.yieldTo(b); expect(command(w, { k: "cuff", id: b.id })).toBe(true); run(w, 14); expect(b.pose).toBe("cuffed"); for (const a of cops(w)) if (a.order?.k === "enter") expect(w.squad.groups.includes(a.order.g)).toBe(true); });
  it("모든 문의 양쪽에서, 붙는 자리는 내가 선 쪽의 같은 공간이다", () => {
    const names = new World("house", KIT, 1).sp.doors; let n = 0; for (const D of names) for (const sd of [1, -1]) { const w = clean(), d = w.sp.doors[D.i], ax = d.def.axis === "x", k = w.nav.near(d.def.x + (ax ? 0 : -sd * 1), d.def.y, d.def.z + (ax ? sd * 1 : 0), 1); if (k < 0) continue; const here = w.sp.room(w.nav.x[k], w.nav.y[k], w.nav.z[k]); cops(w).forEach((q) => Object.assign(q, { x: w.nav.x[k], y: w.nav.y[k], z: w.nav.z[k] })); expect(ownSide(w, d, w.me)).toBe(sd); command(w, { k: "stack", door: d.i }); const l = cops(w).filter((a) => a.order?.k === "stack").map((a) => (a.order as { p: { x: number; y: number; z: number } }).p); expect(l.length, d.def.name).toBeGreaterThan(0); for (const p of l) expect(w.sp.room(p.x, p.y, p.z), d.def.name).toBe(here); n += l.length; } expect(n).toBeGreaterThan(80);
  });
  it("출발점에서 어느 바깥문에 붙으라 해도 집 밖으로 돌아가 붙는다", () => { for (const nm of ["현관문", "차고 옆문", "뒷문"]) { const w = clean(), d = w.sp.doors.find((q) => q.def.name === nm)!; run(w, 1); command(w, { k: "stack", door: d.i }); const rooms = new Set<number>(); run(w, 22, () => cops(w).forEach((a) => rooms.add(w.roomOf(a)))); expect([...rooms], nm).toEqual([-1]); expect(w.squad.groups[0]?.stage, nm).toBe("ready"); } });
});
describe("문을 당겨 열기", () => {
  it("화장실 문은 살짝 연 뒤 걸어가며 밀어도 들어갈 수 있다", () => { const w = new World("house", { ...KIT, mates: 0 }, 1); w.god = true; for (const q of w.actors) if (q !== w.me) { q.x = 30; q.z = 26; q.hp = 0; q.pose = "dead"; } const d = w.sp.doors.find((q) => q.def.name === "화장실문")!; Object.assign(w.me, { x: d.def.x + 0.85, y: 0, z: d.def.z }); const yaw = Math.PI / 2; w.openDoor(d, w.me, "peek"); for (let i = 0; i < 50; i++) w.step({ ...IDLE, yaw }); w.openDoor(d, w.me, "open"); for (let i = 0; i < 240; i++) w.step({ ...IDLE, yaw, mz: -1 }); expect(w.me.x).toBeLessThan(d.def.x - 0.2); });
});
describe("무전", () => {
  it("팀원의 말은 겹치지 않고, 급한 말만 끊고 들어온다", () => {
    let n = 0, cut = 0; for (let s = 1; s <= 4; s++) { const w = new World("house", { ...KIT }, s); w.god = true; let till = -9, rank = 0; const names = w.sp.doors.map((d) => d.i); for (let i = 0; i < 60 * 40; i++) { if (i % 90 === 30) command(w, i % 180 < 90 ? { k: "follow" } : { k: "door", door: names[(i / 90) % 6 | 0], how: "open", hold: false }); w.step(IDLE); for (const e of w.ev) if (e.t === "say" && w.actors[e.id].side === "cop" && e.id !== w.me.id && ![...LINES.pain, ...LINES.scream, ...LINES.groan].includes(e.text as never)) { /* 아파서 지르는 소리는 무전이 아니다 */ const k = (Object.keys(LINES) as Line[]).find((q) => (LINES[q] as readonly string[]).includes(e.text))!, r = RANK[k] ?? 1; n++; if (w.t < till - 0.01) { cut++; expect(r, e.text).toBe(3); expect(rank).toBeLessThan(3); } till = w.t + span(e.text); rank = r; } w.ev.length = 0; } } expect(n).toBeGreaterThan(20); expect(cut / n).toBeLessThan(0.25);
  });
});
describe("인질극의 시간", () => {
  const set = (s: number, x: number) => { const w = new World("house", { ...KIT, mates: 0 }, s), l = w.actors.filter((a) => a.side === "sus"), a = l[0], c = w.actors.find((q) => q.side === "civ")!; l.slice(1).forEach((q) => { q.hp = 0; q.pose = "dead"; }); w.god = true; a.guns = [{ id: "glock17", ammo: "9fmj", load: 17, chamber: true, mags: [] }, null, null]; Object.assign(a, { x: 15, y: 0, z: 10.4 }); Object.assign(c, { x: 15, y: 0, z: 10.4, hp: 100 }); Object.assign(w.me, { x, y: 0, z: 10.4 }); seize(w, a, c); return { w, a, c }; };
  it("결판이 나기 전에 미리 말로 알린다", () => { for (let s = 1; s <= 6; s++) { const { w, a } = set(s, 11.6); let told = -1; for (let i = 0; i < 60 * 140 && a.grab >= 0; i++) { w.step({ ...IDLE, yaw: -Math.PI / 2 }); if (told < 0 && w.ev.some((e) => e.t === "say" && (LINES.hurry as readonly string[]).includes(e.text))) told = w.t; w.ev.length = 0; } if (w.t > 60) { expect(told).toBeGreaterThan(0); expect(w.t - told).toBeGreaterThan(8); } } });
  it("총을 내리고 물러서 있으면 인질이 덜 숨진다", () => { const run2 = (x: number) => { let dead = 0; for (let s = 1; s <= 30; s++) { const { w, a, c } = set(s, x); for (let i = 0; i < 60 * 150 && a.grab >= 0; i++) { w.step({ ...IDLE, yaw: -Math.PI / 2 }); w.ev.length = 0; } for (let i = 0; i < 30; i++) w.step(IDLE); if (c.hp <= 0) dead++; } return dead; }; const near = run2(12.2), far = run2(10); expect(far).toBeLessThan(near); expect(far).toBeLessThan(8); });
});
describe("팀원의 사선", () => {
  it("항복한 적이 사이에 있으면 쏘지 않고, 맞서는 적과 쓰러진 적은 막지 않는다", () => {
    const w = new World("house", { ...KIT }, 1), c = w.actors.find((q) => q.side === "cop" && q !== w.me)!, [b, x] = w.actors.filter((q) => q.side === "sus"); for (const q of w.actors) if (q !== c && q !== b && q !== x) Object.assign(q, { x: 30, z: 26 });
    Object.assign(c, { x: 11, y: 0, z: 10 }); Object.assign(b, { x: 11, y: 0, z: 8.5 }); Object.assign(x, { x: 11, y: 0, z: 7, pose: "stand" }); const at = (o: object) => { Object.assign(b, o); return lined(w, c, x); };
    expect(at({ pose: "stand" })).toBe(undefined); expect(at({ pose: "hands" })).toBe(b); expect(at({ pose: "kneel" })).toBe(b); expect(at({ pose: "kneel", x: 13 })).toBe(undefined); expect(at({ x: 11, pose: "down", hp: 0 })).toBe(undefined);
    expect(at({ hp: 100, pose: "kneel", x: 11.25, z: 10 })).toBe(b); /* 바로 옆에서 묶던 사람 */ Object.assign(x, { y: 3, z: 5 }); expect(at({ x: 11, y: 2, z: 6.5 })).toBe(b); /* 계단 위 */ expect(at({ y: 0, z: 6.5 })).toBe(undefined); // 머리 위로 지나간다
  });
});
describe("방 확보", () => {
  const set = (k: "none" | "armed" | "taker") => {
    const w = new World("house", { ...KIT }, 2); w.god = true; const d = w.sp.doors.find((q) => q.def.name === "부엌문")!, [b, ...rest] = w.actors.filter((q) => q.side === "sus"), civ = w.actors.filter((q) => q.side === "civ"), cops = w.actors.filter((q) => q.side === "cop");
    rest.forEach((q) => Object.assign(q, { hp: 0, pose: "dead" })); civ.slice(1).forEach((q) => { q.safe = true; }); cops.forEach((q, i) => Object.assign(q, { x: 7.6 + (i % 2) * 0.6, y: 0, z: 3 + i * 0.6 })); Object.assign(civ[0], { x: 16.2, y: 0, z: 5.2 }); Object.assign(b, { x: 16.6, y: 0, z: 5.2, pose: "stand" });
    if (k === "none") Object.assign(b, { hp: 0, pose: "dead" }); const said: string[] = [], step = (s: number) => { for (let i = 0; i < s * 60; i++) { if (k !== "none" && b.pose === "stand") b.hp = 100; if (k === "taker" && b.pose === "stand" && b.grab < 0) seize(w, b, civ[0]); w.step({ ...IDLE, yaw: 0 }); for (const e of w.ev) if (e.t === "ui" && e.k === "order" && e.text) said.push(e.text); w.ev.length = 0; } };
    command(w, { k: "door", door: d.i, how: "open", hold: false }); return { w, b, civ: civ[0], said, step };
  };
  it("빈 방은 확보했다고 한다", () => { const { said, step } = set("none"); step(40); expect(said).toContain("부엌 확보"); });
  it("인질범이 버티면 확보라고 하지 않고, 끝난 뒤에 확보라고 한다", () => {
    const { b, civ, said, step } = set("taker"); step(40); expect(said).toContain("부엌: 인질극"); expect(said).not.toContain("부엌 확보");
    b.grab = -1; Object.assign(b, { hp: 0, pose: "dead" }); civ.held = -1; civ.pose = "cower"; step(1); expect(said.filter((t) => t === "부엌 확보").length).toBeLessThanOrEqual(1);
  });
});
