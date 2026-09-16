#!/usr/bin/env bash
# story 模块测试
# 输出：STORY_ID STORY2_ID（供其他模块引用）
echo "### story"
run "story list"           story list           workspaceid="$WS" limit=3
run "story count"          story count          workspaceid="$WS"
run "story fields"         story fields         workspaceid="$WS"
run "story custom-fields"  story custom-fields  workspaceid="$WS"
run "story categories"     story categories     workspaceid="$WS" limit=3
run "story category-count" story category-count workspaceid="$WS"

STORY_ID=$(create_and_get_id "story add" \
  story add workspaceid="$WS" name="[CI烟测] story-$(date +%s)" creator="$AUTHOR")

run "story update"         story update         workspaceid="$WS" id="$STORY_ID" name="[CI烟测] story-updated"
run "story related-bugs"   story related-bugs   workspaceid="$WS" story-id="$STORY_ID"
run "story changes"        story changes        workspaceid="$WS" story-id="$STORY_ID"
run "story changes-count"  story changes-count  workspaceid="$WS" story-id="$STORY_ID"

# story link 需要两条需求
STORY2_ID=$(create_and_get_id "story add (2nd)" \
  story add workspaceid="$WS" name="[CI烟测] story2-$(date +%s)" creator="$AUTHOR")

run "story link"           story link           workspaceid="$WS" src-story-id="$STORY_ID" target-story-id="$STORY2_ID"
run "story all-links"      story all-links      workspaceid="$WS" story-id="$STORY_ID"
# 需求前后置关系（save → get → delete）
run "story save-time-relations" story save-time-relations workspaceid="$WS" story-id="$STORY_ID" dst-story-id="$STORY2_ID" src-field=due dst-field=begin current-user="$AUTHOR"
run "story time-relations"      story time-relations      workspaceid="$WS" story-id="$STORY_ID"
run "story delete-time-relations" story delete-time-relations workspaceid="$WS" story-id="$STORY_ID" dst-story-id="$STORY2_ID" current-user="$AUTHOR"
run "story copy"           story copy           workspaceid="$WS" src-story-id="$STORY_ID" dst-workspace-id="$WS"
run "story batch-update"   story batch-update   workspaceid="$WS" workitems="[{\"id\":\"$STORY_ID\",\"name\":\"[CI烟测] story-batch-updated\"}]"

# link-bug / unlink-bug 需要一个 bug，自己创建
STORY_BUG_ID=$(create_and_get_id "story: bug add (for link-bug)" \
  bug add workspaceid="$WS" title="[CI烟测] story-link-bug-$(date +%s)" reporter="$AUTHOR")
run "story link-bug"       story link-bug       workspaceid="$WS" story-id="$STORY_ID" bug-id="$STORY_BUG_ID"
run "story unlink-bug"     story unlink-bug     workspaceid="$WS" story-id="$STORY_ID" bug-id="$STORY_BUG_ID"

# 模板列表 & 模板字段
STORY_TMPL_ID=$(
  "$NODE" "$CLI" story template-list workspaceid="$WS" 2>/dev/null \
  | "$NODE" -e "
      const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
      const arr=Array.isArray(d.data)?d.data:[];
      console.log((arr[0]&&arr[0].WorkitemTemplate&&arr[0].WorkitemTemplate.id)||'');
    "
)
run "story template-list"   story template-list   workspaceid="$WS"
if [ -n "$STORY_TMPL_ID" ]; then
  run "story template-fields" story template-fields workspaceid="$WS" template-id="$STORY_TMPL_ID"
else
  echo "⚠ story template-fields 跳过（无可用模板）"
fi

export STORY_ID STORY2_ID
