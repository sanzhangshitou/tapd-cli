/**
 * 编译时由 esbuild --define 注入的全局常量。
 *
 * `__TAPD_CLI_VERSION__`：tapd-cli 版本号字符串。
 *
 * 注入来源（优先级，由 scripts/get-version.sh 决定）：
 *   1) 环境变量 TAPD_CLI_VERSION       ← CI 发版时由 release tag 注入
 *   2) git describe --tags --match v*  ← 本地开发，命中最近的 v* tag
 *   3) dev-<sha> / dev-unknown         ← 兜底
 *
 * 不再依赖 package.json#version。
 */
declare const __TAPD_CLI_VERSION__: string
