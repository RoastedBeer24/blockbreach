#!/usr/bin/env bash
# 빌드한 게임 한 파일을 gh-pages 가지에 올린다. 지난 판은 쌓지 않는다 (한 판이 14MB다).
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f dist/index.html ] || { echo "먼저 npm run build"; exit 1; }
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
mkdir "$d/site"; cp dist/index.html "$d/site/"; touch "$d/site/.nojekyll"
export GIT_INDEX_FILE="$d/index"
git --work-tree="$d/site" add -f index.html .nojekyll
c=$(git commit-tree "$(git write-tree)" -m "게임 한 파일 ($(git rev-parse --short HEAD)에서 빌드)")
git push --force origin "$c:refs/heads/gh-pages"
