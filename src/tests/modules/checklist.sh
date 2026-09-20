#!/usr/bin/env bash
# checklist 模块测试（依赖: STORY_ID）
echo "### checklist"
run "checklist list" checklist list workspaceid="$WS" limit=3

CHECKLIST_ID=$(create_and_get_id "checklist add" \
  checklist add workspaceid="$WS" name="[CI烟测] checklist-$(date +%s)" \
  relate-entity-type=story relate-entity-id="$STORY_ID" owner="$AUTHOR")

run "checklist update" checklist update workspaceid="$WS" id="$CHECKLIST_ID" status=done

run "checklist delete" checklist delete workspaceid="$WS" id="$CHECKLIST_ID" current-user="$AUTHOR"

export CHECKLIST_ID
