#!/usr/bin/env bash
# testplan 模块测试
# 依赖：STORY_ID ITER_ID
echo "### testplan"
run "testplan list"   testplan list   workspaceid="$WS" limit=3
run "testplan count"  testplan count  workspaceid="$WS"
run "testplan fields" testplan fields workspaceid="$WS"

TP_ID=$(create_and_get_id "testplan add" \
  testplan add workspaceid="$WS" name="[CI烟测] plan-$(date +%s)" creator="$AUTHOR")

run "testplan update"       testplan update       workspaceid="$WS" id="$TP_ID" name="[CI烟测] plan-updated"
run "testplan details"      testplan details      workspaceid="$WS" id="$TP_ID"
run "testplan progress"     testplan progress     workspaceid="$WS" id="$TP_ID"
run "testplan tcases"       testplan tcases       workspaceid="$WS" id="$TP_ID"
run "testplan bugs"         testplan bugs         workspaceid="$WS" id="$TP_ID"
run "testplan stories"      testplan stories      workspaceid="$WS" id="$TP_ID"
run "testplan link-story"   testplan link-story   workspaceid="$WS" id="$TP_ID" story-id="$STORY_ID" creator="$AUTHOR"
run "testplan unlink-story" testplan unlink-story workspaceid="$WS" plan-id="$TP_ID" story-ids="$STORY_ID" creator="$AUTHOR"

[ -n "$ITER_ID" ] || { echo "❌ testplan: ITER_ID 未设置" >&2; exit 1; }
run "testplan by-iteration" testplan by-iteration workspaceid="$WS" iteration-id="$ITER_ID"

export TP_ID
