import { expect, it } from "vitest";
import { KIT, type Kit } from "../src/sim/arms";
import { v3 } from "../src/sim/math";
import { hasKit, patient, SAVE, savable, treat } from "../src/sim/medic";
import { command } from "../src/sim/squad";
import { score } from "../src/sim/score";
import { IDLE, World, type Actor } from "../src/sim/world";
const set = (k: Partial<Kit> = {}) => { const w = new World("house", { ...KIT, ...k }, 4); for (const a of w.actors) if (a.side !== "cop") Object.assign(a, { x: 30, z: 26, safe: true, pose: a.side === "sus" ? "cuffed" : "cower", guns: [null, null, null] }); return w; };
const fell = (w: World, b: Actor, zone: "chest" | "head" = "belly" as never) => { b.hp = 4; b.vest = "none"; w.wound(b, w.actors.find((a) => a.side === "sus")!, "9fmj", zone, true, 0.4, w.chest(b), v3(0, 0, 1)); };
const run = (w: World, s: number, until?: () => boolean) => { for (let i = 0; i < s * 60 && !until?.(); i++) { w.step({ ...IDLE, yaw: w.me.yaw, pitch: w.me.pitch }); w.ev.length = 0; } };
it("쓰러진 대원은 키트로 살아나 비틀거리며 일어선다", () => {
  const w = set({ tool: "medkit" }), b = w.actors.find((a) => a.name === "모건")!, had = b.guns[0]!.id; for (const a of w.actors) if (a.side === "cop" && a !== w.me && a !== b) a.order = { k: "idle", yaw: 0 }; fell(w, b); expect(b.pose).toBe("down"); run(w, 2); expect(savable(w, b)).toBe(true); expect(w.stats.mates).toBe(1);
  Object.assign(w.me, { x: b.x, y: b.y, z: b.z + 0.9, yaw: 0, pitch: -0.9 }); expect(patient(w)).toBe(b.id); expect(w.focus().k).toBe("treat"); expect(treat(w, w.me, b)).toBe(true); expect([b.pose, b.rag, w.stats.mates, w.stats.saved, w.me.gearN]).toEqual(["stand", null, 0, 1, 2]); expect(b.guns[0]!.id).toBe(had);
  run(w, 4); expect(b.zap).toBeUndefined(); expect(b.hp).toBeGreaterThan(20); expect(w.able(b)).toBe(true); expect(treat(w, w.me, b)).toBe(false); expect(score(w).rows.some((r) => r[0] === "살린 사람")).toBe(true);
});
it("머리를 맞았거나 너무 늦으면 살릴 수 없고, 키트가 없으면 할 수 없다", () => {
  const w = set({ tool: "medkit" }), [a, b] = w.actors.filter((q) => q.side === "cop" && !q.man); fell(w, a, "head"); expect(a.pose).toBe("dead"); fell(w, b); run(w, 2); w.me.gearN = 0; expect(hasKit(w.me)).toBe(false); expect(treat(w, w.me, b)).toBe(false); w.me.gearN = 1; w.t = b.deadT + SAVE + 1; run(w, 0.1); expect(b.pose).toBe("dead"); expect(savable(w, b)).toBe(false);
});
it("키트를 맡은 팀원은 명령을 받거나 스스로 가서 살린다", () => {
  for (const own of [false, true]) { const w = set({ crew: { 카터: { main: "m4a1", ammo: "556jhp", vest: "plate", helmet: true, tool: "medkit", parts: {} } } }), b = w.actors.find((a) => a.name === "베크")!; run(w, 1); for (let i = 0; i < w.map.def.rooms.length; i++) w.squad.seen.add(i); fell(w, b); run(w, 1.2); if (!own) expect(command(w, { k: "treat", id: b.id })).toBe(true); run(w, 25, () => !!b.saved); expect(b.saved, own ? "스스로" : "명령").toBe(true); run(w, 3); expect(b.pose).toBe("stand"); }
});
it("혼자 하는 나는 쓰러지면 끝이다", () => { const w = set(); fell(w, w.me); expect(w.me.pose).toBe("dead"); expect(w.phase).toBe("fail"); });
