// 넷째 묶음의 총: 클립과 핑 소리, 3점사, 두 탄창관, 실제로 달 수 있는 부품
import { describe, expect, it } from "vitest";
import { MODELS } from "../src/art/model";
import { fits870, GUNS, KIT, type GunId, type Kit } from "../src/sim/arms";
import { clean, SLOTS } from "../src/sim/parts";
import { pinched } from "./tools";
import { IDLE, World } from "../src/sim/world";
const make = (k: Partial<Kit>, map: "hq" | "house" = "hq", seed = 3) => { const w = new World(map, { ...KIT, mates: 0, ...k }, seed); if (map === "hq") Object.assign(w.me, { x: 21.1, z: 7.4, px: 21.1, pz: 7.4 }); return w; };
const run = (w: World, n: number, i: (k: number) => object = () => ({})) => { const ev: World["ev"] = []; for (let k = 0; k < n; k++) { w.step({ ...IDLE, ...i(k) }); ev.push(...w.ev); w.ev.length = 0; } return ev; };
describe("M1 개런드", () => {
  it("여덟 발째에만 핑 소리가 나고, 약실에 남는 발이 없다", () => { const w = make({ main: "garand", ammo: "3006ball" }), g = w.me.guns[0]!; const ev = run(w, 400, (k) => ({ fire: k % 2 === 0 && g.load > 0 })); expect(ev.filter((e) => e.t === "shot").length).toBe(8); expect(ev.filter((e) => e.t === "ping").length).toBe(1); expect(ev.findIndex((e) => e.t === "ping")).toBeGreaterThan(ev.map((e) => e.t).lastIndexOf("shot")); w.startReload(w.me); run(w, 240); expect(g.load).toBe(8); expect(g.mags.length).toBe(7); });
  it("남은 채로 갈면 클립째 버린다", () => { const w = make({ main: "garand", ammo: "3006ball" }), g = w.me.guns[0]!; g.load = 5; const n = g.mags.length; expect(w.startReload(w.me)).toBe(true); run(w, 260); expect(g.load).toBe(8); expect(g.mags).toEqual(Array(n - 1).fill(8)); });
  it("가까이 숨은 적이 소리를 듣고 나온다. 멀면 듣지 못한다", () => { const near = pinched(4), far = pinched(40); expect(near).toBeGreaterThan(4); expect(far).toBe(0); });
  it("개머리판 주머니는 클립을 둘 더 준다", () => { expect(make({ main: "garand", ammo: "3006ball", parts: { garand: { stock: "sack" } } }).me.guns[0]!.mags.length).toBe(GUNS.garand.mags + 2); });
});
describe("K2", () => {
  it("3점사는 누르고 있어도 세 발에서 멈추고, 빨리 떼도 세 발이 나간다", () => { const w = make({ main: "k2", ammo: "556jhp" }); w.trip = true; const n = (ev: World["ev"]) => ev.filter((e) => e.t === "shot").length; expect(n(run(w, 60, () => ({ fire: true })))).toBe(3); run(w, 10); expect(n(run(w, 60, (k) => ({ fire: k < 1 })))).toBe(3); w.semi = true; w.trip = false; run(w, 10); expect(n(run(w, 60, () => ({ fire: true })))).toBe(1); w.semi = false; run(w, 10); expect(n(run(w, 60, () => ({ fire: true })))).toBeGreaterThan(8); });
  it("레일 덮개가 있어야 조준경과 라이트를 단다", () => { expect(clean("k2", { optic: "t2", light: "m600", stock: "fold" })).toEqual({ stock: "fold" }); expect(clean("k2", { rail: "kit", optic: "t2", light: "m600" })).toEqual({ rail: "kit", optic: "t2", light: "m600" }); });
});
describe("KSG", () => {
  it("두 관에 다른 탄이 들고, 바꿔도 탄이 사라지지 않는다", () => { const w = make({ main: "ksg", ammo: "buck" }), g = w.me.guns[0]!, all = () => g.load + g.mags[0] + g.twin!.load + g.twin!.spare, n = all(); expect([g.ammo, g.twin!.ammo]).toEqual(["buck", "slug"]); expect(w.swapTube()).toBe(true); expect([g.ammo, g.load, all()]).toEqual(["slug", 7, n]); run(w, 60); const one = run(w, 5, () => ({ fire: true })).find((e) => e.t === "shot"); expect(one && one.t === "shot" && one.ends.length).toBeLessThan(4); expect(all()).toBe(n - 1); w.startReload(w.me); run(w, 80); expect(g.load).toBe(7); w.swapTube(); expect(g.ammo).toBe("buck"); });
  it("문 파괴탄은 쓰지 못한다", () => expect(fits870("slugs", "ksg")).toBe(false));
});
describe("부품", () => {
  it("레일이 없는 총에는 조준경, 라이트, 레이저 자리가 없다", () => { for (const g of ["garand", "thompson"] as GunId[]) expect(SLOTS[g]!.filter((s) => ["optic", "light", "laser", "rail"].includes(s.slot))).toEqual([]); });
  it("G36C의 탄창은 비쳐 쏘는 만큼 실탄이 준다", () => expect(MODELS.g36c.bones.filter((b) => /^s\d$/.test(b.name)).length).toBe(5));
});
