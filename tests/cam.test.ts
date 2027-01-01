// 정찰 카메라: 머리가 벽을 뚫지 않고, 문 너머를 보고, 오래 내밀면 들키고, 가진 사람만 쓴다
import { describe, expect, it } from "vitest";
import { MODELS } from "../src/art/model";
import { KIT } from "../src/sim/arms";
import { lookTraps, Notice, POLE, poleHead, underHead } from "../src/sim/cam";
import { dist3, v3 } from "../src/sim/math";
import { command } from "../src/sim/squad";
import { World } from "../src/sim/world";
const make = (kit: Partial<typeof KIT> = {}, seed = 5) => { const w = new World("house", { ...KIT, mates: 4, ...kit }, seed, "front"); w.god = true; return w; };
describe("정찰 카메라", () => {
  it("봉의 머리는 벽과 닫힌 문을 뚫지 않는다", () => {
    const w = make(), a = w.me; let n = 0; for (let i = 0; i < w.nav.x.length; i += 97) { Object.assign(a, { x: w.nav.x[i], y: w.nav.y[i], z: w.nav.z[i] }); for (let k = 0; k < 6; k++) { a.yaw = k * 1.1; a.pitch = (k % 3) * 0.4 - 0.4; const h = poleHead(w, a, POLE.max, 0), e = w.eye(a), o = v3(e.x + Math.cos(a.yaw) * 0.12, e.y - 0.1, e.z - Math.sin(a.yaw) * 0.12), r = dist3(h.p, o); expect(r).toBeLessThan(POLE.max + 0.01); if (r < 0.2) continue; expect(w.sp.ray(o, v3((h.p.x - o.x) / r, (h.p.y - o.y) / r, (h.p.z - o.z) / r), r)).toBeNull(); n++; } } expect(n).toBeGreaterThan(200);
  });
  it("판은 내가 선 쪽의 반대편 바닥에서 안을 본다", () => { const w = make(); for (const d of w.sp.doors) for (const s of [1, -1]) { const h = underHead(d, s, 0, 0); expect(w.sp.side(d, h.p.x, h.p.z)).toBe(-s); expect(h.p.y - d.def.y).toBeLessThan(0.2); const f = v3(-Math.sin(h.yaw), 0, -Math.cos(h.yaw)); expect(w.sp.side(d, h.p.x + f.x, h.p.z + f.z)).toBe(-s); } });
  it("적의 눈앞에 내밀면 들키고, 등 뒤에서는 들키지 않는다", () => {
    const w = make(), b = w.actors.find((q) => q.side === "sus" && q.pose === "stand")!; for (const q of w.actors) if (q.side === "sus" && q !== b) q.hp = 0; const at = (k: number) => { const e = w.eye(b), y = b.yaw + k; return v3(e.x - Math.sin(y) * 0.5, e.y, e.z - Math.cos(y) * 0.5); }, run = (p: ReturnType<typeof v3>) => { const N = new Notice(); for (let i = 0; i < 120; i++) if (N.step(w, w.me, p, 1)) return true; return false; };
    expect(run(at(0))).toBe(true); expect(run(at(Math.PI))).toBe(false);
  });
  it("카메라로 본 함정은 알게 된다", () => { const w = make(), d = w.sp.doors[0]; d.trap = { k: "alarm", side: 1, known: false, ring: 0 }; lookTraps(w, underHead(d, 1, 0, 0).p); expect(d.trap.known).toBe(false); lookTraps(w, underHead(d, -1, 0, 0).p); expect(d.trap.known).toBe(true); });
  it("처음 구성에서는 베크가 들고, 아무도 없으면 살피라는 명령을 받지 않는다", () => {
    const w = make(); expect(w.actors.find((a) => a.name === "베크")!.gear).toBe("camera"); expect(command(w, { k: "task", what: "peek", door: 0 })).toBe(true); expect(w.actors.find((a) => a.order?.k === "chore")!.name).toBe("베크");
    const v = make({ mates: 1 }); expect(command(v, { k: "task", what: "peek", door: 0 })).toBe(false);
  });
});
describe("탄창", () => {
  it("속이 비치는 탄창만 실탄의 뼈를 가진다 (쏘는 만큼 사라진다)", () => { const has = (g: string) => MODELS[g].bones.filter((b) => /^s\d$/.test(b.name)).length, full = (g: string) => MODELS[g].bones.filter((b) => /^s\d$/.test(b.name)).every((b) => MODELS[g].boxes.some((q) => q.bone === b.name)); for (const g of ["ump45", "p90"]) { expect(has(g)).toBe(5); expect(full(g)).toBe(true); } for (const g of ["m4a1", "rattler", "hk416", "vks"]) expect(has(g)).toBe(0); });
});
