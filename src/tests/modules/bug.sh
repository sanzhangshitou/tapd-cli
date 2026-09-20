#!/usr/bin/env bash
# bug 模块测试
# 输出：BUG_ID
echo "### bug"
run "bug list"           bug list           workspaceid="$WS" limit=3
run "bug count"          bug count          workspaceid="$WS"
run "bug fields"         bug fields         workspaceid="$WS"
run "bug custom-fields"  bug custom-fields  workspaceid="$WS"

BUG_ID=$(create_and_get_id "bug add" \
  bug add workspaceid="$WS" title="[CI烟测] bug-$(date +%s)" reporter="$AUTHOR")

run "bug update"           bug update          workspaceid="$WS" id="$BUG_ID" title="[CI烟测] bug-updated"
# 回归：bug update 必须支持 iteration_id（原生 API 支持，官方文档未列）
# 依赖 iteration 模块提供 ITER_ID；未提供时跳过，避免误报
if [ -n "$ITER_ID" ]; then
  run "bug update iteration_id" bug update workspaceid="$WS" id="$BUG_ID" iteration_id="$ITER_ID"
  BUG_ITER=$("$NODE" "$CLI" bug list workspaceid="$WS" id="$BUG_ID" fields=iteration_id 2>/dev/null \
    | extract_json | cli_field iteration_id)
  assert_eq "bug update iteration_id 回读一致" "$BUG_ITER" "$ITER_ID"
else
  echo "⚠ bug update iteration_id 跳过（未获取到 ITER_ID）"
fi
run "bug link-tcase"       bug link-tcase      workspaceid="$WS" bug-id="$BUG_ID"
run "bug changes"          bug changes         workspaceid="$WS" bug-id="$BUG_ID"
run "bug changes-count"    bug changes-count   workspaceid="$WS" bug-id="$BUG_ID"
run "bug related-stories"  bug related-stories workspaceid="$WS" bug-id="$BUG_ID"
run "bug copy"             bug copy            workspaceid="$WS" src-bug-id="$BUG_ID" dst-workspace-id="$WS"

# link-bug / unlink-bug / all-links 需要第二个 bug
BUG2_ID=$(create_and_get_id "bug add (2nd)" \
  bug add workspaceid="$WS" title="[CI烟测] bug2-$(date +%s)" reporter="$AUTHOR")

run "bug link-bug"         bug link-bug        workspaceid="$WS" bug-id="$BUG_ID" relate-bugs="$BUG2_ID"
run "bug all-links"        bug all-links       workspaceid="$WS" bug-id="$BUG_ID"
run "bug unlink-bug"       bug unlink-bug      workspaceid="$WS" bug-id="$BUG_ID" link-ids="$BUG2_ID"
run "bug batch-update"     bug batch-update    workspaceid="$WS" workitems="[{\"id\":\"$BUG_ID\",\"title\":\"[CI烟测] bug-batch-updated\"}]"

# 模板列表 & 模板字段
BUG_TMPL_ID=$(
  "$NODE" "$CLI" bug template-list workspaceid="$WS" 2>/dev/null \
  | "$NODE" -e "
      const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
      const arr=Array.isArray(d.data)?d.data:[];
      console.log((arr[0]&&arr[0].WorkitemTemplate&&arr[0].WorkitemTemplate.id)||'');
    "
)
run "bug template-list"   bug template-list   workspaceid="$WS"
if [ -n "$BUG_TMPL_ID" ]; then
  run "bug template-fields" bug template-fields workspaceid="$WS" template-id="$BUG_TMPL_ID"
else
  echo "⚠ bug template-fields 跳过（无可用模板）"
fi

export BUG_ID
