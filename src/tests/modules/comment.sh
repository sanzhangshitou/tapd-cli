#!/usr/bin/env bash
# comment 模块测试
# 依赖：STORY_ID
echo "### comment"
run "comment count" comment count workspaceid="$WS"

# comment add 返回 { ok: true, id: "xxx" } 扁平结构，单独处理
CMT_RAW=$("$NODE" "$CLI" comment add workspaceid="$WS" \
  entry-type=stories entry-id="$STORY_ID" \
  author="$AUTHOR" description="CI 自动化测试评论 $(date +%s)" 2>/dev/null)
CMT_JSON=$(echo "$CMT_RAW" | "$NODE" -e "
  const lines=require('fs').readFileSync('/dev/stdin','utf8').split('\n');
  let buf='',depth=0,started=false;
  for(const l of lines){for(const c of l){if(c==='{'){depth++;started=true}if(c==='}')depth--;}if(started)buf+=l+'\n';if(started&&depth===0)break;}
  process.stdout.write(buf.trim());
")
COMMENT_ID=$(echo "$CMT_JSON" | "$NODE" -e "
  const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
  console.log(d.id || (d.data&&d.data.id) || '');
")
echo "$CMT_JSON"
echo "✅ comment add → id=$COMMENT_ID"
echo "---"
[ -n "$COMMENT_ID" ] || { echo "❌ comment add 未返回 id" >&2; exit 1; }

run "comment list" comment list workspaceid="$WS" entry-type=stories entry-id="$STORY_ID"

export COMMENT_ID
