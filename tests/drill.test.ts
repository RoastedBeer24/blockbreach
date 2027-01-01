import { describe, expect, it } from "vitest";
import { Hall, type Here } from "../src/net/hall";
import { KIT, type Kit } from "../src/sim/arms";
import { inDrill, OUT } from "../src/sim/drill";
import { dist3, fwd, v3, yawTo } from "../src/sim/math";
import { blow, force, plant } from "../src/sim/tools";
import { IDLE, World, type Input } from "../src/sim/world";

const put = (w: World, x: number, z: number, yaw = 0) => Object.assign(w.me, { x, y: -3, z, px: x, py: -3, pz: z, yaw });
/** 따로 도는 두 본부. 오가는 글은 JSON을 거치고, 몇 틱 늦게 닿는다. */
function two(kit: Partial<Kit> = {}, lag = 4) {
  const a = new World("hq", { ...KIT, ...kit }, 1), b = new World("hq", { ...KIT, ...kit }, 2), A: Input = { ...IDLE }, B: Input = { ...IDLE }, mail: { at: number; f: () => void }[] = []; let t = 0;
  const post = (f: () => void) => void mail.push({ at: t + lag, f }), copy = (m: Here) => JSON.parse(JSON.stringify(m)) as Here;
  const ha: Hall = new Hall((m) => { const q = copy(m); post(() => hb.take({ ...q, from: 0, name: "가온", model: "officer" })); }), hb: Hall = new Hall((m) => { const q = copy(m); post(() => ha.take({ ...q, from: 1, name: "누리", model: "officer_b" })); }); ha.no = 0; hb.no = 1;
  const log: { w: string; e: World["ev"][0] }[] = [], run = (n: number) => { for (let i = 0; i < n; i++) { t++; while (mail[0]?.at <= t) mail.shift()!.f(); a.step(A); ha.tick(a); b.step(B); hb.tick(b); for (const [k, w] of [["a", a], ["b", b]] as const) { for (const e of w.ev) log.push({ w: k, e }); w.ev.length = 0; } } };
  return { a, b, ha, hb, A, B, run, log };
}
const aimAt = (w: World, I: Input, p: { x: number; y: number; z: number }) => { const e = w.eye(w.me); I.yaw = yawTo(e.x, e.z, p.x, p.z); I.pitch = Math.atan2(p.y - e.y, Math.hypot(p.x - e.x, p.z - e.z)); };

describe("지하 훈련장", () => {
  it("본부 복도에서 계단으로 걸어 내려가고 다시 올라온다", () => {
    const w = new World("hq", KIT, 1); for (const d of w.sp.doors) { d.to = 1; d.broken = true; }
    for (const to of [v3(2.3, -3, 9.6), v3(8.3, -3, 8), v3(3, -3, 17), v3(18, -3, 15.8), v3(18, -3, 3.5), v3(2.5, 0, 9.2)]) { const p = w.nav.path(w.me, to, () => 0); expect(p, JSON.stringify(to)).toBeTruthy(); Object.assign(w.me, { x: to.x, y: to.y, z: to.z }); }
    const m = w.me, I: Input = { ...IDLE }; Object.assign(m, { x: 1, y: 0, z: 8.67, px: 1, pz: 8.67 });
    const via = [[-2, 8.67], [-2, 11.9], [-0.6, 11.9], [-0.6, 8.67], [1, 8.67]]; let low = 9; for (const l of [via, [[-0.6, 8.67], [-0.6, 11.9], [-2, 11.9], [-2, 8.67], [1, 8.67]]]) { for (const [x, z] of l) for (let i = 0; i < 600 && Math.hypot(m.x - x, m.z - z) > 0.15; i++) { I.yaw = yawTo(m.x, m.z, x, z); I.mz = -1; w.step(I); w.ev.length = 0; } low = Math.min(low, m.y); if (l === via) expect(m.y).toBeCloseTo(-3, 1); }
    expect(low).toBeCloseTo(-3, 1); expect(m.y).toBeCloseTo(0, 1);
  });
  it("훈련장에서만 쏘고 넘고, 준비실과 위층에서는 총을 내린다", () => {
    const w = new World("hq", KIT, 1); expect(w.safe).toBe(true); put(w, 2.3, 9); expect(w.safe).toBe(true); put(w, 8, 12); expect(w.safe).toBe(false); expect(w.live).toBe(true);
    const n = w.gunOf(w.me)!.load; for (let i = 0; i < 30; i++) w.step({ ...IDLE, fire: i > 20 }); expect(w.gunOf(w.me)!.load).toBe(n - 1); expect(w.stats.shots).toBe(1);
  });
  it("두 방향의 표적이 맞으면 넘어갔다가 다시 선다", () => {
    const w = new World("hq", KIT, 1); for (const turn of [0, 1]) { const i = w.targets.findIndex((q) => q.y < -1 && q.turn === turn), q = w.targets[i]; const s = [1.5, -1.5].map((k) => v3(q.x + (turn ? k : 0), -3, q.z + (turn ? 0 : k))).find((p) => w.sp.clear(v3(p.x, -1.4, p.z), v3(q.x, -1.7, q.z)))!; put(w, s.x, s.z); const e = w.eye(w.me), l = dist3(e, v3(q.x, -1.8, q.z)); w.shoot(w.me, v3((q.x - e.x) / l, (-1.8 - e.y) / l, (q.z - e.z) / l)); expect(q.up).toBe(0); for (let k = 0; k < 150; k++) w.step(IDLE); expect(q.up).toBe(1); }
  });
  it("남을 쏘면 그 사람이 다치고, 쓰러지면 준비실에서 온전히 다시 일어난다", () => {
    const t = two(); put(t.a, 8, 12.6); put(t.b, 8.1, 7.8, Math.PI); t.run(30); const body = t.ha.seen.get(1)!.a!; aimAt(t.a, t.A, t.a.chest(body)); t.B.yaw = Math.PI; t.A.ads = true; t.run(40);
    for (let i = 0; i < 40 && t.b.me.hp > 0; i++) { t.A.fire = i % 2 === 0; t.run(6); } t.A.fire = false; expect(t.b.me.hp).toBe(0); expect(t.a.me.hp).toBe(100); expect(t.b.phase).toBe("play"); t.run(20);
    expect(body.hp).toBe(0); expect(body.rag).toBeTruthy(); const d = t.log.filter((q) => q.e.t === "down"); expect(d.map((q) => q.w).sort()).toEqual(["a", "b"]); for (const q of d) if (q.e.t === "down") expect(q.e.by).toBe(q.w === "a" ? t.a.me.id : t.hb.seen.get(0)!.a!.id);
    t.run(OUT * 60 + 30); const m = t.b.me; expect([m.hp, m.pose, m.bleed, m.legs]).toEqual([100, "stand", 0, 0]); expect(t.b.map.def.rooms[t.b.roomOf(m)].id).toBe("ready"); expect(t.b.gunOf(m)!.load).toBeGreaterThan(20); expect(body.hp).toBe(100); expect(body.rag).toBeNull(); expect(dist3(body, m)).toBeLessThan(0.1);
  });
  it("준비실에 있는 사람과 위층의 사람은 맞지 않는다", () => {
    const t = two(); for (const [x, z, y] of [[2.3, 9, -3], [14, 2, 0]]) { put(t.b, x, z); t.b.me.y = t.b.me.py = y; put(t.a, 8, 12); t.run(20); const body = t.ha.seen.get(1)!.a!; for (let i = 0; i < 20; i++) { t.a.ev.push({ t: "harm", to: body.id, h: { ammo: "556", zone: "chest", front: true, k: 1, p: v3(0, 0, 0), d: v3(0, 0, 1) } } as never); t.run(3); } expect(t.b.me.hp).toBe(100); }
  });
  it("근접 공격, 테이저, 줄, 최루액도 통한다", () => {
    const t = two({ stun: "bola" }); put(t.a, 8, 12.6); put(t.b, 8, 11.7); t.run(20); const body = () => t.ha.seen.get(1)!.a!; aimAt(t.a, t.A, t.a.chest(body())); t.run(5); t.a.strike(t.a.me); t.run(40); expect(t.b.me.hp).toBeLessThan(100); expect(t.b.me.hp).toBeGreaterThan(0);
    put(t.a, 7.2, 12.6); put(t.b, 7.2, 8); t.run(20); aimAt(t.a, t.A, { x: body().x, y: -2.5, z: body().z }); t.a.me.slot = 2; t.run(60); t.A.fire = true; t.run(3); t.A.fire = false; t.run(20); const said = t.log.filter((q) => q.w === "b" && q.e.t === "bola"); expect(said.length).toBeGreaterThan(0); expect(t.b.me.wrap > 0).toBe(said.some((q) => q.e.t === "bola" && q.e.k === "hit")); expect(body().wrap > 0).toBe(t.b.me.wrap > 0);
    const u = two({ vest: "soft" }); put(u.a, 7.2, 12.6); put(u.b, 7.2, 9); u.run(20); const q = u.ha.seen.get(1)!.a!; aimAt(u.a, u.A, u.a.chest(q)); u.a.me.slot = 2; u.run(60); for (let i = 0; i < 5 && !u.b.me.zap; i++) { u.A.fire = true; u.run(3); u.A.fire = false; u.run(20); u.a.gunOf(u.a.me)!.load = 1; } expect(u.b.me.zap).toBeTruthy(); u.run(5); expect(q.zap?.by).toBe(u.a.me.id); u.run(60 * 9); expect(u.b.me.zap).toBeUndefined(); expect(q.zap).toBeUndefined();
  });
  it("문이 같이 부서지고, 늦게 온 사람에게도 그렇게 보이고, 모두 나가면 고쳐진다", () => {
    const t = two({ tool: "charge" }); put(t.a, 9.3, 16.6); put(t.b, 9.3, 14.3); t.run(20); const i = t.a.sp.doors.findIndex((d) => d.def.name === "작업실 문"); const d = t.a.sp.doors[i]; expect(d.locked).toBe(true); t.b.me.x = 3.1; t.run(20); put(t.a, 3.1, 14.7); expect(plant(t.a, d, t.a.me)).toBe(true); t.run(10); expect(t.b.charges.map((c) => c.door)).toEqual([i]); blow(t.a, t.a.charges[0]); t.run(12); expect(t.b.sp.doors[i].broken).toBe(true); expect(t.b.me.blind).toBeGreaterThan(0); expect(t.log.some((q) => q.w === "b" && q.e.t === "blast")).toBe(true); expect(t.b.charges.length).toBe(0);
    const c = new World("hq", KIT, 3), hc = new Hall(() => {}); hc.no = 2; c.step(IDLE); hc.tick(c); t.ha.again(); const was = (t.ha as unknown as { send: (m: Here) => void }).send; (t.ha as unknown as { send: (m: Here) => void }).send = (m) => { hc.take({ ...(JSON.parse(JSON.stringify(m)) as Here), from: 0 }); was(m); }; t.run(6); expect(c.sp.doors[i].broken).toBe(true);
    for (const w of [t.a, t.b]) Object.assign(w.me, { x: 3, y: 0, z: 9.2, py: 0 }); t.run(20); for (const w of [t.a, t.b]) { expect(w.sp.doors[i].broken).toBe(false); expect(w.sp.doors[i].locked).toBe(true); }
    void force;
  });
  it("던진 섬광탄은 서로의 눈을 멀게 하고, 가스는 둘 다 맵다", () => {
    const t = two({ bangs: 2, cs: 1, mask: false }); put(t.a, 7.2, 12.6); put(t.b, 7.2, 8); t.run(20); t.a.toss(t.a.me, fwd(0, -0.3), 4, "bang"); t.run(130); expect(t.b.me.blind).toBeGreaterThan(0); t.run(200); t.a.toss(t.a.me, fwd(0, -0.3), 4, "cs"); t.run(60 * 12); expect(t.b.gas.any).toBe(true); expect(t.b.me.gas).toBeGreaterThan(0.1); expect(t.a.me.gas).toBeGreaterThan(0.1);
  });
  it("모든 방이 이어져 있고, 표적과 다시 일어설 자리는 막히지 않는다", () => {
    const w = new World("hq", KIT, 1); for (const q of w.targets) if (q.y < 0) { expect(w.sp.fits(q.x, q.y, q.z, 0.2, 1.7), `${q.x},${q.z}`).toBe(true); expect(inDrill(w, q)).toBe(true); expect(w.sp.doors.every((d) => d.def.y > -1 || Math.hypot(d.def.x - q.x, d.def.z - q.z) > 1.05), `문 앞 ${q.x},${q.z}`).toBe(true); }
  });
  it("훈련장의 불은 꺼져 있고, 누가 바꾸든 모두에게 같다", () => {
    const t = two(); expect(t.a.lamp).toBe(0); put(t.a, 8, 12.6); put(t.b, 8, 8); t.run(20); expect(t.a.me.torch).toBe(true); t.b.lamp = 2; t.run(12); expect(t.a.lamp).toBe(2); t.a.lamp = 1; t.run(12); expect(t.b.lamp).toBe(1);
    const D = t.a.map.def, dr = D.rooms.filter((r) => r.id.startsWith("t_")); for (const l of D.lamps) { const inn = dr.some((r) => l.y > r.y && l.y < r.y + r.h && r.rects.some((q) => l.x > q[0] && l.x < q[2] && l.z > q[1] && l.z < q[3])); expect(l.ch, `${l.x},${l.y},${l.z}`).toBe(inn ? 0 : 1); }
  });
});
