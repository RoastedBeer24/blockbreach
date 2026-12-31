// 총마다 손을 쥐는 모양을 셈해 src/render/grasps.json에 적는다: npm run grasp. 총이나 손 모델, rig.ts의 자리를 고치면 다시 돌린다.
import { writeFileSync } from "node:fs";
import { check, grasp, handShapes, shapes } from "../src/render/grasp";
import type { Hold } from "../src/render/hands";
import { RAW } from "../src/render/rig";
import type { GunId } from "../src/sim/arms";
import { hidden, STOCK } from "../src/sim/parts";
const out: Record<string, Pick<Hold, "at" | "c">> = {}, put = (k: string, h: Hold, S: ReturnType<typeof shapes>, s: "R" | "L") => { out[k] = { at: h.at, c: h.c }; console.log(k.padEnd(18), Object.entries(check(S, s, h)).map(([n, v]) => `${n} ${v.min.toFixed(1)}/${v.mean.toFixed(1)}`).join("  ")); };
const LOOSE = /^(shell|trigger|mag|s\d|r\d|c\d|cartL|cartR)$/;
for (const [g, r] of Object.entries(RAW.RIG)) {
  const off = hidden(g, STOCK[g as GunId] ?? {}); let S = shapes(g, (b) => off.has(b) || LOOSE.test(b)); const R = grasp(S, "R", r.right, { keep: g === "strongarm" ? [] : ["index"] }); put(`${g}.right`, R, S, "R");
  if (g === "strongarm") continue; if (/glock17|taser7/.test(g)) S = [...S, ...handShapes("R", R)]; put(`${g}.left`, grasp(S, "L", r.left), S, "L");
  if (/m4a1|mp5a5|glock17/.test(g)) { const m = shapes(g, (b) => b !== "mag"); put(`${g}.mag`, grasp(m, "L", r.spots.mag), m, "L"); }
}
for (const k of ["vfg", "afg"]) { const off = hidden("m4a1", { ...STOCK.m4a1, grip: k }), S = shapes("m4a1", (b) => off.has(b) || LOOSE.test(b)); put(`grip.${k}`, grasp(S, "L", RAW.GRIPS[k]), S, "L"); }
writeFileSync("src/render/grasps.json", JSON.stringify(out) + "\n");
