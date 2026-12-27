#!/usr/bin/env bash
# 发布新版本到 GitHub Releases（应用内更新源）
# 用法: GH_TOKEN=xxx ./scripts/release.sh <version>   例如 1.0.1
set -euo pipefail
V="${1:?usage: release.sh <version>}"
OWNER=plxlaaa; REPO=purechat
API="https://api.github.com/repos/$OWNER/$REPO"
[ -n "${GH_TOKEN:-}" ] || { echo 'GH_TOKEN required'; exit 1; }
AUTH="Authorization: Bearer $GH_TOKEN"
REL=$(curl -sf -X POST -H "$AUTH" -H 'Accept: application/vnd.github+json' "$API/releases" \
  -d "{\"tag_name\":\"v$V\",\"name\":\"PureChat v$V\",\"body\":\"安装：下载 PureChat-Setup-$V.exe 运行。已安装用户可在 设置 → 更新 中应用内升级。\"}")
UP=$(echo "$REL" | jq -r '.upload_url' | sed 's/{?name,label}//')
for f in "release/PureChat-Setup-$V.exe" "release/PureChat-Setup-$V.exe.blockmap" "release/latest.yml"; do
  [ -f "$f" ] || { echo "missing $f — run npm run dist:win first"; exit 1; }
  curl -sf -X POST -H "$AUTH" -H 'Content-Type: application/octet-stream' \
    --data-binary @"$f" "$UP?name=$(basename "$f")" | jq -r '.name + " uploaded"'
done
echo "release v$V published: https://github.com/$OWNER/$REPO/releases/tag/v$V"
