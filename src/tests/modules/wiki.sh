#!/usr/bin/env bash
# wiki 模块测试
echo "### wiki"
run "wiki list"  wiki list  workspaceid="$WS" limit=3
run "wiki count" wiki count workspaceid="$WS"

WIKI_ID=$(create_and_get_id "wiki add" \
  wiki add workspaceid="$WS" name="[CI烟测] wiki-$(date +%s)" creator="$AUTHOR" \
  markdown_description="# CI Test")

run "wiki update" wiki update workspaceid="$WS" id="$WIKI_ID" name="[CI烟测] wiki-updated"

export WIKI_ID
