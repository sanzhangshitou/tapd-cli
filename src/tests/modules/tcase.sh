#!/usr/bin/env bash
# tcase 模块测试
# 输出：TCASE_ID CAT_ID
echo "### tcase"
run "tcase list"           tcase list           workspaceid="$WS" limit=3
run "tcase count"          tcase count          workspaceid="$WS"
run "tcase fields"         tcase fields         workspaceid="$WS"
run "tcase categories"     tcase categories     workspaceid="$WS" limit=3
run "tcase category-count" tcase category-count workspaceid="$WS"

# count-by-category 和 custom-fields 在部分 workspace 可能无权限
run_soft "tcase count-by-category" tcase count-by-category workspaceid="$WS"
run_soft "tcase custom-fields"     tcase custom-fields     workspaceid="$WS"

CAT_ID=$(create_and_get_id "tcase add-category" \
  tcase add-category workspaceid="$WS" name="[CI烟测] cat-$(date +%s)" creator="$AUTHOR")

TCASE_ID=$(create_and_get_id "tcase add" \
  tcase add workspaceid="$WS" name="[CI烟测] tcase-$(date +%s)" \
  category_id="$CAT_ID" creator="$AUTHOR")

run "tcase update"         tcase update       workspaceid="$WS" id="$TCASE_ID" name="[CI烟测] tcase-updated"
run "tcase story-by-tcase" tcase story-by-tcase workspaceid="$WS" tcase-ids="$TCASE_ID"
run "tcase batch-add"      tcase batch-add    workspaceid="$WS" \
  names="[CI烟测]batch1,[CI烟测]batch2" category_id="$CAT_ID" creator="$AUTHOR"

# import-xmind 需要本地文件，CI 跳过
echo "▶ tcase import-xmind [SKIP - 需要本地 .xmind 文件]"
echo "---"

export TCASE_ID CAT_ID
