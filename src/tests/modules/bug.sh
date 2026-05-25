#!/usr/bin/env bash
# bug 模块测试
# 输出：BUG_ID
echo "### bug"
run "bug list"   bug list   workspaceid="$WS" limit=3
run "bug count"  bug count  workspaceid="$WS"
run "bug fields" bug fields workspaceid="$WS"
run "bug custom-fields" bug custom-fields workspaceid="$WS"

BUG_ID=$(create_and_get_id "bug add" \
  bug add workspaceid="$WS" title="[CI烟测] bug-$(date +%s)" reporter="$AUTHOR")

run "bug update"           bug update          workspaceid="$WS" id="$BUG_ID" title="[CI烟测] bug-updated"
run "bug link-tcase"       bug link-tcase      workspaceid="$WS" bug-id="$BUG_ID"
run "bug changes"          bug changes         workspaceid="$WS" bug-id="$BUG_ID"
run "bug changes-count"    bug changes-count   workspaceid="$WS" bug-id="$BUG_ID"
run "bug related-stories"  bug related-stories workspaceid="$WS" bug-id="$BUG_ID"
run "bug copy"             bug copy            workspaceid="$WS" src-bug-id="$BUG_ID" dst-workspace-id="$WS"

export BUG_ID
