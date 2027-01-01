import { describe, expect, it } from "vitest";
import { LINES, RADIO } from "../src/sim/talk";
import { CAST } from "../src/sim/cast";
import { EN, EN_RADIO } from "../src/ui/script";
import { KIT } from "../src/sim/arms";
import { command } from "../src/sim/squad";
import { IDLE, World } from "../src/sim/world";

describe("말과 무전", () => {
  it("자막마다 영어 대사가 있다", () => { for (const [a, b] of [[LINES, EN], [RADIO, EN_RADIO]] as const) for (const k of Object.keys(a)) expect((b as Record<string, string[]>)[k]?.length, k).toBe((a as Record<string, readonly string[]>)[k].length); });
  it("모든 갈래를 누군가 말한다", () => { const all = new Set(Object.values(CAST).flat() as string[]); for (const k of Object.keys(LINES)) if (k !== "breath") expect(all.has(k), k).toBe(true); });
  it("임무가 시작되면 상황실이 말하고, 전기가 끊기면 확인해 준다", () => { const w = new World("house", { ...KIT }, 3); const got: string[] = []; const run = (s: number) => { for (let i = 0; i < s * 60; i++) { w.step({ ...IDLE }); for (const e of w.ev) if (e.t === "radio") got.push(e.k); w.ev.length = 0; } }; run(8); expect(got).toContain("startHouse"); w.setPower(false); run(14); expect(got).toContain("powerOff"); expect(got.filter((k) => k === "startHouse").length).toBe(1); });
  it("무전은 서로 겹치지 않는다", () => { const w = new World("motel", { ...KIT }, 4); w.god = true; let till = -9, bad = 0; for (let i = 0; i < 60 * 60; i++) { if (i === 600) command(w, { k: "follow" }); w.step({ ...IDLE }); for (const e of w.ev) if (e.t === "radio") { if (w.t < till - 0.01) bad++; } till = w.radio.till; w.ev.length = 0; } expect(bad).toBe(0); });
  it("본부의 무전기에서 다른 차들의 말이 흘러나오고, 다가가면 국장이 말한다", () => { const w = new World("hq", { ...KIT }, 1), got: string[] = []; const run = (s: number) => { for (let i = 0; i < s * 60; i++) { w.step({ ...IDLE }); for (const e of w.ev) if (e.t === "radio") got.push(e.k); w.ev.length = 0; } }; run(60); expect(got.filter((k) => /^st/.test(k)).length).toBeGreaterThan(1); const c = w.actors.find((a) => a.model === "chief")!; w.me.x = w.me.px = c.x; w.me.z = w.me.pz = c.z + 1.4; run(12); expect(got).toContain("chief"); });
});
