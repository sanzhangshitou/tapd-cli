#!/usr/bin/env bash
# build.sh — 将 tapd-cli 打包成独立可执行二进制（Node.js SEA）
# 目标文件: dist/tapd-cli-bin（无需目标机器安装 Node.js）

set -e
cd "$(dirname "${BASH_SOURCE[0]}")"

# 版本号由 scripts/get-version.sh 动态生成（脱离 package.json）
VERSION=$(sh scripts/get-version.sh)
echo "▶ 0/3  注入版本号: $VERSION"

echo "▶ 1/3  esbuild: 打包 TS → CJS bundle..."
mkdir -p skills/tapd-cli/scripts
./node_modules/.bin/esbuild src/index.ts \
  --bundle \
  --platform=node \
  --format=cjs \
  --define:__TAPD_CLI_VERSION__="\"$VERSION\"" \
  --outfile=skills/tapd-cli/scripts/tapd-cli.cjs \
  --minify

echo "▶ 2/3  node SEA: 生成 blob..."
mkdir -p dist
node --experimental-sea-config sea-config.json

echo "▶ 3/3  postject: 注入二进制..."
cp "$(which node)" dist/tapd-cli-bin
npx --yes postject dist/tapd-cli-bin NODE_SEA_BLOB dist/tapd-cli-sea.blob \
  --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2
chmod +x dist/tapd-cli-bin

echo ""
echo "✅ 完成：dist/tapd-cli-bin"
ls -lh dist/tapd-cli-bin
