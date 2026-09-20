#!/usr/bin/env bash
# 公共工具函数，被各模块脚本 source
set -o pipefail

# 执行命令并打印结果，失败则退出
run() {
  local desc="$1"; shift
  echo "▶ $desc"
  if ! "$NODE" "$CLI" "$@"; then
    echo "❌ $desc  命令进程失败"
    exit 1
  fi
  echo "✅ $desc"
  echo "---"
}

# 从 CLI JSON 输出提取新建记录的 id
# 支持 {data:{Story:{id}}} / {data:[{Story:{id}}]} / {id} 等格式
first_id() {
  "$NODE" -e "
    const raw = require('fs').readFileSync('/dev/stdin','utf8');
    const d = JSON.parse(raw);
    const arr = d.data;
    if (Array.isArray(arr) && arr.length) {
      const item = arr[0];
      const val = item[Object.keys(item)[0]];
      console.log(val.id || '');
    } else if (d.data && typeof d.data === 'object') {
      const val = d.data[Object.keys(d.data)[0]];
      console.log((val && val.id) || d.data.id || '');
    }
  "
}

# 从混合输出（JSON + 日志文本）中提取第一个完整 JSON 对象
extract_json() {
  "$NODE" -e "
    const lines = require('fs').readFileSync('/dev/stdin','utf8').split('\n');
    let buf='', depth=0, started=false;
    for (const l of lines) {
      for (const c of l) { if(c==='{'){depth++;started=true} if(c==='}')depth--; }
      if (started) buf += l + '\n';
      if (started && depth === 0) break;
    }
    process.stdout.write(buf.trim());
  "
}

# 新建记录并返回 id，自动处理混合输出
# 用法: SOME_ID=$(create_and_get_id <label> <cli args...>)
# 失败时（进程异常、无 JSON、无 id）直接 exit 1，避免下游拿到空 id 继续跑
create_and_get_id() {
  local label="$1"; shift
  local raw json id err_log
  err_log=$(mktemp)
  # 保留 stdout 到 raw，stderr 单独存到 err_log 用于失败诊断
  if ! raw=$("$NODE" "$CLI" "$@" 2>"$err_log"); then
    echo "❌ $label  CLI 退出非 0" >&2
    cat "$err_log" >&2
    rm -f "$err_log"
    exit 1
  fi
  json=$(echo "$raw" | extract_json)
  if [ -z "$json" ]; then
    echo "❌ $label  未从 CLI 输出中解析到 JSON" >&2
    echo "--- stdout ---" >&2; echo "$raw" >&2
    echo "--- stderr ---" >&2; cat "$err_log" >&2
    rm -f "$err_log"
    exit 1
  fi
  id=$(echo "$json" | first_id)
  if [ -z "$id" ]; then
    echo "❌ $label  未从 JSON 中提取到 id" >&2
    echo "$json" >&2
    rm -f "$err_log"
    exit 1
  fi
  rm -f "$err_log"
  echo "$json" >&2
  echo "✅ $label → id=$id" >&2
  echo "---" >&2
  echo "$id"
}
# 从 CLI JSON 输出中按字段路径取值（JSON 走 stdin）
# 支持 {data:[{Bug:{field}}}]、{data:{Bug:{field}}}、{data:{field}} 等结构
# 用法: printf '%s' "$json" | cli_field <字段名> [实体名]
cli_field() {
  local field="$1" entity="${2:-Bug}"
  "$NODE" -e '
    const field = process.argv[1], entity = process.argv[2];
    const read = require("fs").readFileSync("/dev/stdin", "utf8");
    let d;
    try { d = JSON.parse(read) } catch { process.exit(0) }
    d = d && d.data !== undefined ? d.data : d;
    let node = d;
    if (Array.isArray(node)) node = node[0];
    if (node && node[entity]) node = node[entity];
    if (node && node[field] !== undefined && node[field] !== null) {
      process.stdout.write(String(node[field]));
    }
  ' "$field" "$entity"
}

# 断言两值相等，不等则退出 1
# 用法: assert_eq <说明> <实际> <期望>
assert_eq() {
  local desc="$1" actual="$2" expected="$3"
  if [ "$actual" != "$expected" ]; then
    echo "❌ $desc  实际=\"$actual\" 期望=\"$expected\"" >&2
    exit 1
  fi
  echo "✅ $desc ($actual)" >&2
}
