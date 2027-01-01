#!/usr/bin/env bash
# 게임을 조각으로 나눠 빌드하고 받기 화면과 설치 정보를 곁들여 gh-pages 가지에 올린다. 지난 판은 쌓지 않는다 (한 판이 26MB다).
#   bash tools/pages.sh            올리기
#   bash tools/pages.sh 폴더       올리지 않고 그 폴더에 만들기만 한다 (시험용)
set -euo pipefail
cd "$(dirname "$0")/.."
make() { node tools/site.mjs "$1"; }
if [ $# -gt 0 ]; then make "$1"; exit 0; fi
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
make "$d/site"
export GIT_INDEX_FILE="$d/index"
git --work-tree="$d/site" add -f -A .
c=$(git commit-tree "$(git write-tree)" -m "게임 한 판 ($(git rev-parse --short HEAD)에서 빌드)")
unset GIT_INDEX_FILE
git push --force origin "$c:refs/heads/gh-pages"
