import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// 한 파일로 뽑는다. 내려받아 두 번 누르면 바로 열린다 (서버가 필요 없다).
/** 이 판의 이름: 소스 전체의 지문. 함께할 두 사람이 같은 판인지 견준다. */
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.(ts|css|json|pack)$/.test(e.name) ? [`${d}/${e.name}`] : []));
const hash = createHash("sha256"); for (const f of files("src")) hash.update(f).update(readFileSync(f));
/** 무거운 자료의 묶음들. 한 파일로 뽑을 때는 글로 넣고, 누리집에 올릴 때(SITE=1)는 조각 파일로 떼어 낸다 (tools/app/boot.js가 받는다).
 *  녹음은 이 저장소가 공개라 두지 않고, 옆에 받아 둔 비공개 저장소에서 읽는다. 없으면 비운다. */
const box = process.env.SOUNDS ?? "../blockbreach-sounds/pack", site = !!process.env.SITE, ls = (d: string, x: RegExp) => (existsSync(d) ? readdirSync(d).sort().filter((f) => x.test(f)) : []), b64 = (f: string) => readFileSync(f).toString("base64");
const PARTS: Record<string, { /** 켜기 전에 꼭 있어야 한다 */ must: boolean; make: () => Record<string, string | string[]> }> = {
  models: { must: true, make: () => Object.fromEntries(ls("src/art/model", /\.pack$/).map((f) => [f.slice(0, -5), readFileSync(`src/art/model/${f}`, "utf8")])) },
  baked: { must: true, make: () => Object.fromEntries([...ls("src/assets", /\.png$/).map((f) => [f.slice(0, -4), `data:image/png;base64,${b64(`src/assets/${f}`)}`]), ...ls("src/assets/brief", /\.jpg$/).map((f) => [`brief/${f.slice(0, -4)}`, `data:image/jpeg;base64,${b64(`src/assets/brief/${f}`)}`])]) },
  sounds: { must: false, make: () => { const r: Record<string, string[]> = {}; for (const f of ls(box, /^\w+-\d+\.mp3$/)) (r[f.split("-")[0]] ??= []).push(b64(`${box}/${f}`)); if (!Object.keys(r).length) console.warn("녹음된 소리가 없어 만든 소리로 빌드한다 (blockbreach-sounds)"); return r; } },
  voices: { must: false, make: () => Object.fromEntries((existsSync(`${box}/voice`) ? readdirSync(`${box}/voice`).sort() : []).flatMap((v) => ls(`${box}/voice/${v}`, /\.ogg$/).map((f) => [`${v}/${f.slice(0, -4)}`, b64(`${box}/voice/${v}/${f}`)]))) },
  music: { must: false, make: () => Object.fromEntries(ls(`${box}/music`, /\.ogg$/).map((f) => [f.slice(0, -4), b64(`${box}/music/${f}`)])) },
};
const parts = {
  name: "parts", resolveId: (id: string) => (id.startsWith("virtual:") && PARTS[id.slice(8)] ? `\0part:${id.slice(8)}` : null),
  load(id: string) { const k = id.startsWith("\0part:") ? id.slice(6) : ""; if (!k) return null; if (!site) return `export default ${JSON.stringify(PARTS[k].make())}; export const later = null;`; return PARTS[k].must ? `export default globalThis.BB_PARTS.data.${k}; export const later = null;` : `export default {}; export const later = () => globalThis.BB_PARTS.late("${k}");`; },
  generateBundle(this: { emitFile(f: { type: "asset"; fileName: string; source: string }): void }) { if (!site) return; const list = Object.entries(PARTS).map(([n, q]) => { const t = JSON.stringify(q.make()), f = `parts/${n}-${createHash("sha256").update(t).digest("hex").slice(0, 12)}.json`; this.emitFile({ type: "asset", fileName: f, source: t }); return { n, f, s: Buffer.byteLength(t), must: q.must }; }); this.emitFile({ type: "asset", fileName: "parts.json", source: JSON.stringify(list) }); },
};
export default defineConfig({
  define: { __BUILD__: JSON.stringify(hash.digest("hex").slice(0, 8)) },
  base: "./",
  plugins: site ? [parts] : [parts, viteSingleFile()],
  build: { target: "es2022", chunkSizeWarningLimit: 30000, assetsInlineLimit: 100_000_000, modulePreload: false },
});
