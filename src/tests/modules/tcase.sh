#!/usr/bin/env bash
# tcase 模块测试
# 依赖：TP_ID STORY_ID
# 输出：TCASE_ID CAT_ID
echo "### tcase"
run "tcase list"           tcase list           workspaceid="$WS" limit=3
run "tcase count"          tcase count          workspaceid="$WS"
run "tcase fields"         tcase fields         workspaceid="$WS"
run "tcase categories"     tcase categories     workspaceid="$WS" limit=3
run "tcase category-count" tcase category-count workspaceid="$WS"
run "tcase custom-fields"  tcase custom-fields  workspaceid="$WS"

CAT_ID=$(create_and_get_id "tcase add-category" \
  tcase add-category workspaceid="$WS" name="[CI烟测] cat-$(date +%s)" creator="$AUTHOR")

run "tcase count-by-category" tcase count-by-category workspaceid="$WS" category-id="$CAT_ID"

TCASE_ID=$(create_and_get_id "tcase add" \
  tcase add workspaceid="$WS" name="[CI烟测] tcase-$(date +%s)" \
  category_id="$CAT_ID" creator="$AUTHOR")

run "tcase update"         tcase update         workspaceid="$WS" id="$TCASE_ID" name="[CI烟测] tcase-updated"
run "tcase story-by-tcase" tcase story-by-tcase workspaceid="$WS" tcase-ids="$TCASE_ID"
run "tcase batch-add"      tcase batch-add      workspaceid="$WS" \
  names="[CI烟测]batch1,[CI烟测]batch2" category_id="$CAT_ID" creator="$AUTHOR"

[ -n "$TP_ID" ] || { echo "❌ tcase: TP_ID 未设置" >&2; exit 1; }
run "tcase link-plan"        tcase link-plan        workspaceid="$WS" test-plan-id="$TP_ID" tcase-ids="$TCASE_ID" creator="$AUTHOR"
run "tcase execute"          tcase execute          workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID" result-status=pass last-executor="$AUTHOR"
run "tcase assign"           tcase assign           workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID" executor="$AUTHOR"
run "tcase result"           tcase result           workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID"
run "tcase remove-from-plan" tcase remove-from-plan workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID"

[ -n "$STORY_ID" ] || { echo "❌ tcase: STORY_ID 未设置" >&2; exit 1; }
# 先建立 story↔tcase 关联，作为 get-tcase / unlink-story 的前置条件
run "story add-tcase"   story add-tcase  workspaceid="$WS" story-id="$STORY_ID" tcase-id="$TCASE_ID"
run "story get-tcase"   story get-tcase  workspaceid="$WS" story-id="$STORY_ID"
run "story get-tcase (no plan)" story get-tcase workspaceid="$WS" story-id="$STORY_ID" include-test-plan=0
run "tcase unlink-story" tcase unlink-story workspaceid="$WS" test-plan-id="$TP_ID" tcase-id="$TCASE_ID" story-id="$STORY_ID"

run "tcase import-xmind" tcase import-xmind workspaceid="$WS" \
  file="$DIR/assets/test.xmind" creator="$AUTHOR"

export TCASE_ID CAT_ID
