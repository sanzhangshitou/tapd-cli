#!/bin/sh
# get-version.sh — 输出 tapd-cli 的版本号（脱离 package.json）
#
# 优先级：
#   1) 环境变量 TAPD_CLI_VERSION         ← CI 发版时 export "$NEW_TAG"
#   2) git describe --tags --match 'v*'  ← 本地开发，命中最近的语义化 release tag
#   3) dev-<sha>                         ← 没 tag 时兜底
#
# 输出去掉 v 前缀后的版本号字符串
# 例如：1.0.3  /  1.0.3-2-gabc1234  /  dev-abc1234  /  dev-unknown

set -e
cd "$(dirname "$0")/.."

if [ -n "$TAPD_CLI_VERSION" ]; then
  v="$TAPD_CLI_VERSION"
elif v=$(git describe --tags --match 'v*' --always 2>/dev/null); then
  # describe 命中 v* tag → 类似 v1.0.3 / v1.0.3-2-gabc
  # 命中 short sha（无 tag）→ 类似 abc1234
  case "$v" in
    v*) ;;                # 已是 v 前缀，下面统一去掉
    *) v="dev-$v" ;;      # 是 sha，加 dev- 前缀以示区分
  esac
else
  v="dev-unknown"
fi

# 统一去掉 v 前缀
echo "${v#v}"
