#!/usr/bin/env bash
# 公共工具函数，被各模块脚本 source

# 执行命令并打印结果，失败则退出（set -e 生效）
run() {
  local desc="$1"; shift
  echo "▶ $desc"
  "$NODE" "$CLI" "$@"
  echo "✅ $desc"
  echo "---"
}

# 执行命令，失败时打印警告并继续（不中断）
run_soft() {
  local desc="$1"; shift
  echo "▶ $desc"
  "$NODE" "$CLI" "$@" || echo "⚠️  $desc 返回非0，跳过"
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
create_and_get_id() {
  local label="$1"; shift
  local raw json id
  raw=$("$NODE" "$CLI" "$@" 2>/dev/null)
  json=$(echo "$raw" | extract_json)
  id=$(echo "$json" | first_id)
  echo "$json" >&2
  echo "✅ $label → id=$id" >&2
  echo "---" >&2
  echo "$id"
}
