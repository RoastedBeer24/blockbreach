import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// 한 파일로 뽑는다. 내려받아 두 번 누르면 바로 열린다 (서버가 필요 없다).
/** 이 판의 이름: 소스 전체의 지문. 함께할 두 사람이 같은 판인지 견준다. */
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.(ts|css|json|pack)$/.test(e.name) ? [`${d}/${e.name}`] : []));
const hash = createHash("sha256"); for (const f of files("src")) hash.update(f).update(readFileSync(f));
export default defineConfig({
  define: { __BUILD__: JSON.stringify(hash.digest("hex").slice(0, 8)) },
  base: "./",
  plugins: [viteSingleFile()],
  build: { target: "es2022", chunkSizeWarningLimit: 30000, assetsInlineLimit: 100_000_000 },
});
