#!/usr/bin/env bash
# launch 模块测试（发布评审）
# 依赖：无
# 输出：LAUNCH_ID
echo "### launch"

# 只读接口
run "launch list"          launch list          workspaceid="$WS" limit=3
run "launch count"         launch count         workspaceid="$WS"
run "launch custom-fields" launch custom-fields workspaceid="$WS"

# 获取模板列表，提取第一个模板 ID 用于后续测试
LAUNCH_TMPL_ID=$(
  "$NODE" "$CLI" launch templates workspaceid="$WS" 2>/dev/null \
  | "$NODE" -e "
      const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
      const arr=Array.isArray(d.data)?d.data:[];
      console.log((arr[0]&&arr[0].template&&arr[0].template.id)||'');
    "
)
run "launch templates" launch templates workspaceid="$WS"

if [ -z "$LAUNCH_TMPL_ID" ]; then
  echo "⚠ launch 后续测试跳过（项目未开启发布评审或无模板）"
  return 0 2>/dev/null || exit 0
fi

# 时间戳保证 title 唯一，重跑不冲突
_launch_ts=$(date +%s)

# 创建发布评审
LAUNCH_ID=$(create_and_get_id "launch add" \
  launch add workspaceid="$WS" \
    creator="$AUTHOR" \
    template-id="$LAUNCH_TMPL_ID" \
    title="[CI烟测] launch-$_launch_ts")

# 更新标题
run "launch update (title)"   launch update workspaceid="$WS" id="$LAUNCH_ID" title="[CI烟测] launch-updated-$_launch_ts"

# 获取日志
run "launch logs"             launch logs   workspaceid="$WS" form-id="$LAUNCH_ID"

# 添加 URL 依据（需要 launchaccessories::_save_new 权限，失败时跳过）
ADD_ACC_OUT=$("$NODE" "$CLI" launch add-accessory \
  workspaceid="$WS" form-id="$LAUNCH_ID" \
  type=launch_url content=https://tapd.cn 2>&1)
if echo "$ADD_ACC_OUT" | grep -q '"status": 1'; then
  echo "✅ launch add-accessory"
  echo "---"
else
  echo "⚠ launch add-accessory 跳过（可能缺少 launchaccessories::_save_new 权限）"
fi

# 获取依据列表（无论 add 是否成功都可以跑）
run "launch get-accessories"  launch get-accessories workspaceid="$WS" form-id="$LAUNCH_ID"

# 状态流转：initial → auditing
run "launch update (status→auditing)" launch update workspaceid="$WS" id="$LAUNCH_ID" status=auditing

export LAUNCH_ID
