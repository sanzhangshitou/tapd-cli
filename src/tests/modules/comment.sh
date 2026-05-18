#!/usr/bin/env bash
# comment 模块测试
# 依赖：STORY_ID
echo "### comment"
run "comment count" comment count workspaceid="$WS"

# comment add 输出混合了日志文本，需要 extract_json
COMMENT_RAW=$("$NODE" "$CLI" comment add workspaceid="$WS" \
  entry-type=stories entry-id="$STORY_ID" \
  author="$AUTHOR" description="CI 自动化测试评论 $(date +%s)" 2>/dev/null)
COMMENT_JSON=$(echo "$COMMENT_RAW" | extract_json)
echo "$COMMENT_JSON"
COMMENT_ID=$(echo "$COMMENT_JSON" | "$NODE" -e \
  "const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8')); console.log(d.id||'')")
echo "✅ comment add → id=$COMMENT_ID"
echo "---"

run "comment list" comment list workspaceid="$WS" entry-type=stories entry-id="$STORY_ID"

export COMMENT_ID
