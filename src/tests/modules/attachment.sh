#!/usr/bin/env bash
# attachment 模块测试
# 依赖：STORY_ID
echo "### attachment"
run "attachment list"      attachment list      workspaceid="$WS" limit=3
run "attachment by-entity" attachment by-entity workspaceid="$WS" entry-id="$STORY_ID"

# upload / upload-image / download / get-image 需要本地文件，CI 跳过
echo "▶ attachment upload / upload-image / download / get-image [SKIP - 需要本地文件]"
echo "---"
