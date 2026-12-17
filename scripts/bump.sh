#!/bin/bash
# 更新版本號。用法：scripts/bump.sh [patch|minor]（預設 patch）
# patch：每次 commit +1；minor：新增一個大功能（例如新刀種）時 +1，patch 歸 0
set -e
cd "$(dirname "$0")/.."
f=src/version.js
cur=$(grep -oE "[0-9]+\.[0-9]+\.[0-9]+" "$f")
IFS=. read -r MA MI PA <<< "$cur"
case "${1:-patch}" in
  minor) MI=$((MI + 1)); PA=0 ;;
  patch) PA=$((PA + 1)) ;;
  *) echo "用法：$0 [patch|minor]"; exit 1 ;;
esac
new="$MA.$MI.$PA"
sed "s/$cur/$new/" "$f" > "$f.tmp" && mv "$f.tmp" "$f"  # macOS 與 Windows（Git Bash）都能用
echo "$cur -> $new"
