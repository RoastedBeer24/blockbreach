// 총마다 손을 쥐는 모양을 셈해 src/render/grasps.json에 적는다: npm run grasp. 총이나 손 모델, rig.ts의 자리를 고치면 다시 돌린다.
import { writeFileSync } from "node:fs";
import { check, cyl, grasp, handShapes, shapes } from "../src/render/grasp";
import type { Hold } from "../src/render/hands";
import { RAW } from "../src/render/rig";
import type { GunId } from "../src/sim/arms";
import { hidden, STOCK } from "../src/sim/parts";
const out: Record<string, Pick<Hold, "at" | "c">> = {}, put = (k: string, h: Hold, S: ReturnType<typeof shapes>, s: "R" | "L") => { out[k] = { at: h.at, c: h.c }; console.log(k.padEnd(18), Object.entries(check(S, s, h)).map(([n, v]) => `${n} ${v.min.toFixed(1)}/${v.mean.toFixed(1)}`).join("  ")); };
const LOOSE = /^(shell|trigger|mag|s\d|r\d|c\d|cartL|cartR|shell2)$/;
for (const [g, r] of Object.entries(RAW.RIG)) {
  const off = hidden(g, g === "mp7" ? { ...STOCK.mp7, grip: undefined } : STOCK[g as GunId] ?? {}); let S = shapes(g, (b) => off.has(b) || LOOSE.test(b)); const R = grasp(S, "R", r.right, { keep: /^(strongarm|hawk|baton|spray)$/.test(g) ? [] : g === "r870" || g === "r870bb" ? ["index", "thumb"] : ["index"] }); if (g === "m590m" || g === "garand" || g === "m500" || g === "sawn") Object.assign(R, { at: out["r870.right"].at, c: out["r870.right"].c }); /* 손목 자리가 870과 같다. 따로 셈하면 엄지가 솟아 조준기를 가린다 */ put(`${g}.right`, R, S, "R");
  if (/^(strongarm|hawk|baton|spray)$/.test(g)) continue; if (/glock1|taser7|bola|p320|usp45|staccato|deagle|fiveseven|m1911|python|^m10$|uzi/.test(g)) S = [...S, ...handShapes("R", R)]; put(`${g}.left`, grasp(S, "L", r.left), S, "L");
  if (/m4a1|mp5|glock17|vks|hk416|rattler|mp7|p90|p320|usp45|sr25|ump45|m590m|staccato|k2|g36c|deagle|thompson|scarh|x95|fiveseven|m1911|vector|glock18|uzi|wasr10|aa12|minimi|pkm/.test(g)) { const m = shapes(g, (b) => b !== "mag" && !(g === "p90" && b === "body")); /* P90의 탄창은 몸통에 얹혀 있어, 몸통까지 재야 손끝이 파고들지 않는다 */ put(`${g}.mag`, grasp(m, "L", r.spots.mag), m, "L"); }
}
for (const k of ["vfg", "afg", "fold", "stub", "kvfg", "gvfg", "tvfg", "masterkey", "m320", "m320on"]) { const g = k === "fold" ? "mp7" : k === "stub" ? "ump45" : k === "kvfg" ? "ksg" : k === "gvfg" ? "g36c" : k === "tvfg" ? "x95" : "m4a1", off = hidden(g, { ...STOCK[g], grip: k.replace("on", "") }), S = shapes(g, (b) => b === "gln" || b === "gln2" || b === "mkshell" || off.has(b) || LOOSE.test(b)); put(`grip.${k}`, grasp(S, "L", RAW.GRIPS[k]), S, "L"); }
// 마실 것: 비치는 병과 벌어진 컵은 원통으로 잰다
const round = (r0: number, r1: number, h: number) => Array.from({ length: 24 }, (_, i) => { const k = Math.floor(i / 4) / 6, r = r0 + (r1 - r0) * k; return box(r, (h * Math.floor(i / 4)) / 6, h / 6, (i % 4) * 45); });
const box = (r: number, y: number, h: number, deg: number) => cyl(r, y, y + h, deg);
for (const [k, S] of Object.entries({ can: round(3.3, 3.3, 12.2), slim: round(2.65, 2.65, 13.4), tall: round(3.3, 3.3, 15.8), bottle: round(3.46, 3.46, 13), cup: round(2.75, 3.95, 7.6) })) put(`drink.${k}`, grasp(S, "R", RAW.DRINK[k]), S, "R");
writeFileSync("src/render/grasps.json", JSON.stringify(out) + "\n");
