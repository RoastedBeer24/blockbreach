import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// 한 파일로 뽑는다. 내려받아 두 번 누르면 바로 열린다 (서버가 필요 없다).
/** 이 판의 이름: 소스 전체의 지문. 함께할 두 사람이 같은 판인지 견준다. */
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.(ts|css|json|pack)$/.test(e.name) ? [`${d}/${e.name}`] : []));
const hash = createHash("sha256"); for (const f of files("src")) hash.update(f).update(readFileSync(f));
/** 녹음된 소리의 묶음. 이 저장소는 공개라 소리 파일을 두지 않고, 옆에 받아 둔 비공개 저장소에서 읽는다. 없으면 비운다. */
const box = process.env.SOUNDS ?? "../blockbreach-sounds/pack", sounds = { name: "sounds", resolveId: (id: string) => (id === "virtual:sounds" ? "\0sounds" : id === "virtual:voices" ? "\0voices" : null), load(id: string) { if (id === "\0voices") { const v: Record<string, string> = {}, d = `${box}/voice`; if (existsSync(d)) for (const w of readdirSync(d).sort()) for (const f of readdirSync(`${d}/${w}`).sort()) if (f.endsWith(".ogg")) v[`${w}/${f.slice(0, -4)}`] = readFileSync(`${d}/${w}/${f}`).toString("base64"); return `export default ${JSON.stringify(v)}`; } if (id !== "\0sounds") return null; const r: Record<string, string[]> = {}; if (existsSync(box)) for (const f of readdirSync(box).sort()) { const k = /^(\w+)-\d+\.mp3$/.exec(f)?.[1]; if (k) (r[k] ??= []).push(readFileSync(`${box}/${f}`).toString("base64")); } if (!Object.keys(r).length) console.warn("녹음된 소리가 없어 만든 소리로 빌드한다 (blockbreach-sounds)"); return `export default ${JSON.stringify(r)}`; } };
export default defineConfig({
  define: { __BUILD__: JSON.stringify(hash.digest("hex").slice(0, 8)) },
  base: "./",
  plugins: [sounds, viteSingleFile()],
  build: { target: "es2022", chunkSizeWarningLimit: 30000, assetsInlineLimit: 100_000_000 },
});
