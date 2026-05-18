#!/usr/bin/env bash
# task 模块测试
echo "### task"
run "task list"  task list  workspaceid="$WS" limit=3
run "task count" task count workspaceid="$WS"

TASK_ID=$(create_and_get_id "task add" \
  task add workspaceid="$WS" name="[CI烟测] task-$(date +%s)" creator="$AUTHOR")

run "task update" task update workspaceid="$WS" id="$TASK_ID" name="[CI烟测] task-updated"

export TASK_ID
