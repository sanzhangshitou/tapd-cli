#!/usr/bin/env bash
# release 模块测试（发布计划）
# 说明：需要 token 有 newreleases 相关权限，无权限时自动跳过
# 输出：RELEASE_ID
echo "### release"

# 先探测权限，无权限整个模块跳过
_probe=$("$NODE" "$CLI" release list workspaceid="$WS" limit=1 2>&1)
if echo "$_probe" | grep -q '"status": 403\|permission'; then
  echo "⚠ release 模块跳过（token 缺少 newreleases 权限，请联系管理员授权）"
  return 0 2>/dev/null || true
fi

run "release list"   release list   workspaceid="$WS" limit=3
run "release count"  release count  workspaceid="$WS"

# 时间戳保证 name 唯一（name 有唯一约束，重跑时固定名会冲突）
_rel_ts=$(date +%s)

RELEASE_ID=$(create_and_get_id "release add" \
  release add workspaceid="$WS" \
    name="[CI烟测] release-$_rel_ts" \
    startdate="$(date +%Y-%m-%d)" \
    enddate="$(date -d '+30 days' +%Y-%m-%d 2>/dev/null || date -v+30d +%Y-%m-%d)" \
    creator="$AUTHOR")

run "release update"  release update  workspaceid="$WS" id="$RELEASE_ID" name="[CI烟测] release-updated-$_rel_ts"

export RELEASE_ID
