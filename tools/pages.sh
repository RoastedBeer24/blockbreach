#!/usr/bin/env bash
# 빌드한 게임에 설치 정보와 아이콘을 곁들여 gh-pages 가지에 올린다. 지난 판은 쌓지 않는다 (한 판이 14MB다).
#   bash tools/pages.sh            올리기
#   bash tools/pages.sh 폴더       올리지 않고 그 폴더에 만들기만 한다 (시험용)
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f dist/index.html ] || { echo "먼저 npm run build"; exit 1; }
# 녹음된 소리와 더빙(비공개 저장소)이 빠진 채로 올리지 않는다
[ "$(wc -c < dist/index.html)" -gt 20000000 ] || [ -n "${NOSOUND:-}" ] || { echo "녹음된 소리가 빠졌다. ../blockbreach-sounds를 받아 두고 다시 빌드한다 (그래도 올리려면 NOSOUND=1)"; exit 1; }
make() {
  mkdir -p "$1"; cp tools/app/manifest.webmanifest tools/app/*.png "$1/"; touch "$1/.nojekyll"
  node -e '
    const fs = require("fs"), [src, out] = process.argv.slice(1), html = fs.readFileSync(src, "utf8"), v = require("crypto").createHash("sha256").update(html).update(fs.readFileSync("tools/app/manifest.webmanifest")).digest("hex").slice(0, 12);
    if (!html.includes("</title>")) throw new Error("title이 없다");
    fs.writeFileSync(out + "/index.html", html.replace("</title>", () => "</title>\n<link rel=\"manifest\" href=\"manifest.webmanifest\"><meta name=\"theme-color\" content=\"#05070c\"><link rel=\"icon\" href=\"icon-192.png\"><link rel=\"apple-touch-icon\" href=\"icon-192.png\">"));
    fs.writeFileSync(out + "/sw.js", fs.readFileSync("tools/app/sw.js", "utf8").replace("__VERSION__", v)); console.log("판 " + v);
  ' dist/index.html "$1"
}
if [ $# -gt 0 ]; then make "$1"; exit 0; fi
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
make "$d/site"
export GIT_INDEX_FILE="$d/index"
git --work-tree="$d/site" add -f -A .
c=$(git commit-tree "$(git write-tree)" -m "게임 한 판 ($(git rev-parse --short HEAD)에서 빌드)")
unset GIT_INDEX_FILE
git push --force origin "$c:refs/heads/gh-pages"
