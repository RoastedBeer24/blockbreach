// 빌드한 게임을 띄워 장면을 찍는다. 이 환경에는 그래픽카드가 없으므로 생김새만 본다.
//   npm run shot -- <맵> <이름> "x,y,z,yaw,pitch[,할 일]" …      할 일: 장면을 찍기 전에 돌릴 코드 (w, bb)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const [map, tag, ...shots] = process.argv.slice(2); mkdirSync("records/shots", { recursive: true });
const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const [vw, vh] = (process.env.SIZE ?? "1280x720").split("x").map(Number), p = await b.newPage({ viewport: { width: vw, height: vh } }); p.on("pageerror", (e) => console.log("오류:", String(e.stack ?? e).slice(0, 700))); p.on("console", (m) => { if (["error", "warning"].includes(m.type())) console.log("콘솔:", m.text().slice(0, 600)); });
await p.goto(`file://${process.cwd()}/dist/index.html?test&map=${map}&seed=${process.env.SEED ?? 1}`); await p.waitForFunction(() => window.bb && !window.bb.busy, null, { timeout: 90000 });
for (const [i, s] of shots.entries()) {
  // "~코드"는 자리를 그대로 두고 이어서 돌린 뒤 한 장만 그린다
  if (s[0] === "~") { await p.evaluate((code) => { const bb = window.bb, w = bb.w; new Function("w", "bb", "a", "run", code)(w, bb, w.me, (n) => { for (let i = 0; i < n; i++) { bb.tick(); if (i % 4 === 3) bb.stage.frame(w, 1, 1 / 15, { x: 0, y: 0 }, bb.shown(), w.t); } }); bb.draw(1 / 60); }, s.slice(1)); await p.screenshot({ path: `records/shots/${tag}${i}.png` }); continue; }
  const m = /^([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)(?:,([\s\S]*))?$/.exec(s), [x, y, z, yaw, pitch] = m.slice(1, 6).map(Number);
  await p.evaluate(({ x, y, z, yaw, pitch, code }) => { const bb = window.bb, w = bb.w, a = w.me; Object.assign(a, { x, y, z, px: x, py: y, pz: z, vx: 0, vz: 0 }); w.trail.length = 0; bb.inp.yaw = yaw; bb.inp.pitch = pitch; a.yaw = yaw; a.pitch = pitch; const run = (n) => { for (let i = 0; i < n; i++) bb.tick(); }; if (code) new Function("w", "bb", "a", "run", code)(w, bb, a, run); for (let i = 0; i < 12; i++) bb.draw(1 / 15); }, { x, y, z, yaw, pitch, code: m[6] });
  await p.screenshot({ path: `records/shots/${tag}${shots.length > 1 ? i : ""}.png` });
}
await b.close();
