#!/usr/bin/env bash
# build.sh — 将 tapd-cli 打包成独立可执行二进制（Node.js SEA）
# 目标文件: dist/tapd-cli-bin（无需目标机器安装 Node.js）

set -e
cd "$(dirname "${BASH_SOURCE[0]}")"

echo "▶ 1/4  esbuild: 打包 TS → CJS bundle..."
mkdir -p skills/tapd-cli/scripts
./node_modules/.bin/esbuild src/index.ts \
  --bundle \
  --platform=node \
  --format=cjs \
  --outfile=skills/tapd-cli/scripts/tapd-cli.cjs \
  --minify

echo "▶ 2/4  node SEA: 生成 blob..."
mkdir -p dist
node --experimental-sea-config sea-config.json

echo "▶ 3/4  postject: 注入二进制..."
cp "$(which node)" dist/tapd-cli-bin
npx --yes postject dist/tapd-cli-bin NODE_SEA_BLOB dist/tapd-cli-sea.blob \
  --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2
chmod +x dist/tapd-cli-bin

echo "▶ 4/4  打包压缩产物..."
tar czf dist/tapd-cli-bin.tar.gz -C dist tapd-cli-bin
zip -j dist/tapd-cli-bin.zip dist/tapd-cli-bin

echo ""
echo "✅ 完成："
ls -lh dist/tapd-cli-bin dist/tapd-cli-bin.tar.gz dist/tapd-cli-bin.zip
