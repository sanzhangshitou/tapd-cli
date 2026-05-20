#!/usr/bin/env bash
# testplan 模块测试
# 依赖：STORY_ID ITER_ID
# 注意：部分接口在测试 workspace 权限不足（403），统一用 run_soft 容错
echo "### testplan"
run "testplan list"  testplan list  workspaceid="$WS" limit=3
run "testplan count" testplan count workspaceid="$WS"
run_soft "testplan fields" testplan fields workspaceid="$WS"

TP_JSON=$("$NODE" "$CLI" testplan add workspaceid="$WS" \
  name="[CI烟测] plan-$(date +%s)" creator="$AUTHOR" 2>/dev/null) || true
echo "$TP_JSON"
TP_ID=$(echo "$TP_JSON" | extract_json | first_id) || true
echo "testplan add → id=$TP_ID"
echo "---"

run      "testplan update"     testplan update     workspaceid="$WS" id="$TP_ID" name="[CI烟测] plan-updated"
run      "testplan progress"   testplan progress   workspaceid="$WS" id="$TP_ID"
run      "testplan tcases"     testplan tcases     workspaceid="$WS" id="$TP_ID"
run      "testplan bugs"       testplan bugs       workspaceid="$WS" id="$TP_ID"
run      "testplan stories"    testplan stories    workspaceid="$WS" id="$TP_ID"
run      "testplan link-story" testplan link-story workspaceid="$WS" id="$TP_ID" story-id="$STORY_ID" creator="$AUTHOR"

if [ -n "$ITER_ID" ]; then
  run_soft "testplan by-iteration" testplan by-iteration workspaceid="$WS" iteration-id="$ITER_ID"
else
  echo "▶ testplan by-iteration [SKIP - 无迭代数据]"
  echo "---"
fi

export TP_ID
