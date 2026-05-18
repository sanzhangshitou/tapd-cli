#!/usr/bin/env bash
# timesheet 模块测试
# 依赖：STORY_ID
echo "### timesheet"
run "timesheet list"  timesheet list  workspaceid="$WS" limit=3
run "timesheet count" timesheet count workspaceid="$WS"

TSHEET_ID=$(create_and_get_id "timesheet add" \
  timesheet add workspaceid="$WS" entity_type=story entity_id="$STORY_ID" \
  timespent=1 owner="$AUTHOR" spentdate="$(date +%Y-%m-%d)" memo="CI烟测")

run "timesheet update" timesheet update workspaceid="$WS" id="$TSHEET_ID" timespent=2 memo="CI烟测-updated"

export TSHEET_ID
