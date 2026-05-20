#!/usr/bin/env bash
# comment 模块测试
# 依赖：STORY_ID
echo "### comment"
run "comment count" comment count workspaceid="$WS"

COMMENT_ID=$(create_and_get_id "comment add" \
  comment add workspaceid="$WS" \
  entry-type=stories entry-id="$STORY_ID" \
  author="$AUTHOR" description="CI 自动化测试评论 $(date +%s)")

run "comment list" comment list workspaceid="$WS" entry-type=stories entry-id="$STORY_ID"

export COMMENT_ID
