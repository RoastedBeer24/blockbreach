// 총과 장비를 게임의 셰이더로 찍는다: node tools/studio.mjs 이름 "모델:yaw,pitch,zoom" …   결과 records/shots/<이름>N.png
import { mkdirSync } from "node:fs"; import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"), [tag, ...l] = process.argv.slice(2); mkdirSync("records/shots", { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), [vw, vh] = (process.env.SIZE ?? "1200x520").split("x").map(Number), p = await b.newPage({ viewport: { width: vw, height: vh } }); p.on("pageerror", (e) => console.log("오류", String(e.stack).slice(0, 500)));
await p.goto(`file://${process.cwd()}/dist/index.html?test&map=hq`); await p.waitForFunction(() => window.bb && !window.bb.busy, null, { timeout: 90000 }); await p.addStyleTag({ content: "#hud{display:none}" });
for (const [i, s] of l.entries()) { const [m, a] = s.split(":"), [y, q, z, mv, ax, ay, az] = a.split(","); await p.evaluate(({ m, y, q, z, mv, at }) => window.bb.stage.studio(m, y, q, z, mv, at), { m, y: +y, q: +q, z: +(z ?? 1), mv: mv ? Object.fromEntries(mv.split("+").map((e) => { const [n, x, Y, Z] = e.split("/"); return [n, [+x, +Y, +Z]]; })) : {}, at: [+(ax ?? 0), +(ay ?? 0), +(az ?? 0)] }); await p.screenshot({ path: `records/shots/${tag}${i}.png` }); }
await b.close();
