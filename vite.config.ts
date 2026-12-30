import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// 한 파일로 뽑는다. 내려받아 두 번 누르면 바로 열린다 (서버가 필요 없다).
export default defineConfig({
  base: "./",
  plugins: [viteSingleFile()],
  build: { target: "es2022", chunkSizeWarningLimit: 30000, assetsInlineLimit: 100_000_000 },
});
