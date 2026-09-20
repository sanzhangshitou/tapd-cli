#!/usr/bin/env bash
# notify 模块测试（企业微信机器人通知）
# 依赖：无
#
# 上游未配置 TAPD_WECOM_WEBHOOK 时只跑参数校验用例（不需要真实 webhook），
# 配置了才额外验证「真的能发出去」，避免 CI 里因为缺密钥整条流水线挂掉。
echo "### notify"

# ===== 1. 参数校验（不发网络请求）=====
run "notify --help" notify wecom --help

# 缺少 webhook：应报错退出
if TAPD_WECOM_WEBHOOK= "$NODE" "$CLI" notify wecom "x" >/dev/null 2>&1; then
  echo "❌ 缺少 webhook 时应报错退出" >&2
  exit 1
fi
echo "✅ 缺少 webhook 正确报错"
echo "---"

# 缺少正文：应报错退出
if [ -n "${TAPD_WECOM_WEBHOOK:-}" ] && "$NODE" "$CLI" notify wecom >/dev/null 2>&1; then
  echo "❌ 缺少正文时应报错退出" >&2
  exit 1
fi
echo "✅ 缺少正文正确报错"
echo "---"

# 非 https：应报错退出
if TAPD_WECOM_WEBHOOK='http://example.com/hook' "$NODE" "$CLI" notify wecom "x" >/dev/null 2>&1; then
  echo "❌ 非 https webhook 时应报错退出" >&2
  exit 1
fi
echo "✅ 非 https webhook 正确报错"
echo "---"

# ===== 2. 真实发送（仅当配置了 webhook）=====
if [ -z "${TAPD_WECOM_WEBHOOK:-}" ]; then
  echo "⚠  未设置 TAPD_WECOM_WEBHOOK，跳过真实发送用例"
  echo "---"
  return 0 2>/dev/null || exit 0
fi

NOTIFY_TS=$(date +%s)
run "notify wecom (markdown)" notify wecom \
  "[CI烟测] tapd-cli notify-$NOTIFY_TS" webhook="$TAPD_WECOM_WEBHOOK"
run "notify wecom (text)" notify wecom \
  "[CI烟测] tapd-cli notify text-$NOTIFY_TS" msgtype=text webhook="$TAPD_WECOM_WEBHOOK"
run "notify check" notify check webhook="$TAPD_WECOM_WEBHOOK"
