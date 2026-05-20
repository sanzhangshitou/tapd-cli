#!/usr/bin/env bash
# tcase 模块测试
# 输出：TCASE_ID CAT_ID
echo "### tcase"
run "tcase list"           tcase list           workspaceid="$WS" limit=3
run "tcase count"          tcase count          workspaceid="$WS"
run "tcase fields"         tcase fields         workspaceid="$WS"
run "tcase categories"     tcase categories     workspaceid="$WS" limit=3
run "tcase category-count" tcase category-count workspaceid="$WS"
run "tcase count-by-category" tcase count-by-category workspaceid="$WS"
run "tcase custom-fields"     tcase custom-fields     workspaceid="$WS"

CAT_ID=$(create_and_get_id "tcase add-category" \
  tcase add-category workspaceid="$WS" name="[CI烟测] cat-$(date +%s)" creator="$AUTHOR")

TCASE_ID=$(create_and_get_id "tcase add" \
  tcase add workspaceid="$WS" name="[CI烟测] tcase-$(date +%s)" \
  category_id="$CAT_ID" creator="$AUTHOR")

run "tcase update"         tcase update       workspaceid="$WS" id="$TCASE_ID" name="[CI烟测] tcase-updated"
run "tcase story-by-tcase" tcase story-by-tcase workspaceid="$WS" tcase-ids="$TCASE_ID"
run "tcase batch-add"      tcase batch-add    workspaceid="$WS" \
  names="[CI烟测]batch1,[CI烟测]batch2" category_id="$CAT_ID" creator="$AUTHOR"

# 依赖 TP_ID（testplan 模块先于 tcase 运行时导出），若无则跳过计划相关
if [ -n "$TP_ID" ]; then
  run "tcase link-plan"        tcase link-plan       workspaceid="$WS" test-plan-id="$TP_ID" tcase-ids="$TCASE_ID" creator="$AUTHOR"
  run "tcase execute"          tcase execute         workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID" result-status=pass last-executor="$AUTHOR"
  run "tcase assign"           tcase assign          workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID" executor="$AUTHOR"
  run "tcase result"           tcase result          workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID"
  run "tcase remove-from-plan" tcase remove-from-plan workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID"
else
  echo "▶ tcase link-plan / execute / assign / result / remove-from-plan [SKIP - 无 TP_ID]"
  echo "---"
fi

# unlink-story 需要 tcase 已关联 story，此处仅验证参数校验（story-id 为空时 CLI 报错退出是正常的）
# 完整联动测试需先通过 testplan link-story 建立三方关系后再解除，在集成测试中覆盖
if [ -n "$TP_ID" ] && [ -n "$STORY_ID" ]; then
  run "tcase unlink-story" tcase unlink-story workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID" story-id="$STORY_ID"
else
  echo "▶ tcase unlink-story [SKIP - 无 TP_ID 或 STORY_ID]"
  echo "---"
fi

# import-xmind 需要本地文件，CI 跳过
echo "▶ tcase import-xmind [SKIP - 需要本地 .xmind 文件]"
echo "---"

export TCASE_ID CAT_ID
