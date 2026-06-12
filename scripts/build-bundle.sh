#!/bin/sh
# build-bundle.sh — 用 esbuild 把 src/ 打成单文件 cjs，并注入版本号
# 由 npm run build:bundle / compile:prepare 调用

set -e
cd "$(dirname "$0")/.."

VERSION=$(sh scripts/get-version.sh)
echo "▶ 注入版本号: $VERSION"

./node_modules/.bin/esbuild src/index.ts \
  --bundle \
  --platform=node \
  --format=cjs \
  --define:__TAPD_CLI_VERSION__="\"$VERSION\"" \
  --outfile=skills/tapd-cli/scripts/tapd-cli.cjs \
  --minify
