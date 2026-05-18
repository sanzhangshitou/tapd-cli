#!/usr/bin/env bash
# iteration 模块测试
# 输出：ITER_ID（供 testplan by-iteration 使用）
echo "### iteration"
run "iteration list" iteration list workspaceid="$WS" limit=3

ITER_ID=$("$NODE" "$CLI" iteration list workspaceid="$WS" limit=1 2>/dev/null | \
  "$NODE" -e "
    const d=JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'));
    const a=d.data;
    console.log(Array.isArray(a)&&a[0] ? (a[0].Iteration||a[0][Object.keys(a[0])[0]]).id : '');
  ")

export ITER_ID
