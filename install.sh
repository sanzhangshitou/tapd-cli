#!/bin/sh
set -e

# tapd-cli 一键安装/更新脚本（macOS / Linux）
# 用法:
#   curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh
#   curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh -s v1.0.2
#   curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh -s -- --update

REPO_BASE="https://cnb.cool/tapd.cn/skills/tapd-cli/-/releases"
NAME="tapd-cli"
INSTALL_DIR=""
VERSION=""
UPDATE_MODE=0

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
NC='\033[0m'

info()  { printf "${GREEN}[INFO]${NC} %s\n" "$1"; }
warn()  { printf "${YELLOW}[WARN]${NC} %s\n" "$1"; }
error() { printf "${RED}[ERROR]${NC} %s\n" "$1" >&2; exit 1; }

# 从 `cli --version` 输出中提取版本号字符串
# 兼容：1.0.3 / 1.0.3-2-gabc1234 / dev-abc1234
extract_version() {
  "$1" --version 2>&1 | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9]+-g[0-9a-f]+)?|^dev-[0-9a-f]+' | head -1
}

# 自动定位现有 tapd-cli 路径（更新模式优先）
# 健全性校验：跳过 skill 仓库内副本（如 ~/.codebuddy/skills/...、~/.claude/skills/...）
detect_existing_install_dir() {
  if existing=$(command -v "$NAME" 2>/dev/null); then
    # 跟随软链到真实路径
    real=$(readlink -f "$existing" 2>/dev/null || echo "$existing")
    real_dir=$(dirname "$real")
    # 跳过 skill 仓库副本路径，这些应由 skills CLI 维护
    case "$real_dir" in
      */skills/tapd-cli/scripts*|*/.codebuddy/*|*/.claude/*|*/.cursor/*|*/.gemini/*|*/.windsurf/*)
        return 1
        ;;
    esac
    echo "$real_dir"
    return 0
  fi
  return 1
}

detect_install_dir() {
  if [ -n "$INSTALL_DIR" ]; then return; fi
  # 更新模式：优先使用现有安装路径
  if [ "$UPDATE_MODE" = "1" ]; then
    if dir=$(detect_existing_install_dir); then
      INSTALL_DIR="$dir"
      return
    fi
  fi
  # 默认用户级目录
  INSTALL_DIR="$HOME/.local/bin"
}

detect_os() {
  os="$(uname -s)"
  case "$os" in
    Linux*)  echo "linux" ;;
    Darwin*) echo "darwin" ;;
    MINGW*|MSYS*|CYGWIN*)
      error "Windows 请使用 PowerShell：irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex"
      ;;
    *) error "不支持的操作系统: $os" ;;
  esac
}

detect_arch() {
  arch="$(uname -m)"
  if [ "$(uname -s)" = "Darwin" ] && [ "$arch" = "x86_64" ]; then
    if sysctl -n hw.optional.arm64 2>/dev/null | grep -q "1"; then
      arch="arm64"
    fi
  fi
  case "$arch" in
    x86_64|amd64) echo "x64" ;;
    aarch64|arm64) echo "arm64" ;;
    *) error "不支持的 CPU 架构: $arch" ;;
  esac
}

parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      -d|--dir) INSTALL_DIR="$2"; shift 2 ;;
      -u|--update) UPDATE_MODE=1; shift ;;
      -h|--help)
        cat <<EOF
tapd-cli 一键安装/更新脚本

用法:
  install.sh [版本号] [选项]

选项:
  -d, --dir <目录>          指定安装目录（默认 ~/.local/bin）
  -u, --update              更新模式（自动定位现有安装路径，跳过 PATH 配置）
  -h, --help                显示帮助

示例:
  # 全新安装最新版
  curl -fsSL .../install.sh | sh

  # 安装指定版本
  curl -fsSL .../install.sh | sh -s v1.0.2

  # 更新到最新版（自动定位现有路径）
  curl -fsSL .../install.sh | sh -s -- --update
EOF
        exit 0 ;;
      *) VERSION="$1"; shift ;;
    esac
  done
}

add_to_path() {
  # 更新模式跳过 PATH 配置（路径已存在 PATH 中）
  [ "$UPDATE_MODE" = "1" ] && return 0

  target_dir="$1"
  case ":$PATH:" in
    *":$target_dir:"*) return ;;
  esac
  shell_profile=""
  if [ -n "$ZSH_VERSION" ] || [ "$(basename "${SHELL:-}")" = "zsh" ]; then
    shell_profile="$HOME/.zshrc"
  elif [ -n "$BASH_VERSION" ] || [ "$(basename "${SHELL:-}")" = "bash" ]; then
    [ -f "$HOME/.bashrc" ] && shell_profile="$HOME/.bashrc" || shell_profile="$HOME/.profile"
  else
    shell_profile="$HOME/.profile"
  fi
  path_line="export PATH=\"$target_dir:\$PATH\""
  if ! grep -qF "$target_dir" "$shell_profile" 2>/dev/null; then
    echo "" >> "$shell_profile"
    echo "# tapd-cli" >> "$shell_profile"
    echo "$path_line" >> "$shell_profile"
    info "已将 $target_dir 添加到 $shell_profile"
  fi
  warn "请运行以下命令使 PATH 配置生效（或重新打开终端）："
  warn "  source $shell_profile"
}

main() {
  parse_args "$@"

  # ===== 自动检测旧 CLI：若存在则切换为更新模式 =====
  # 仅在用户未显式 -d 指定目录时生效，避免覆盖意图
  if [ "$UPDATE_MODE" != "1" ] && [ -z "$INSTALL_DIR" ]; then
    if existing_dir=$(detect_existing_install_dir); then
      existing_bin="${existing_dir}/${NAME}"
      existing_ver=$(extract_version "$existing_bin" || echo unknown)
      [ -z "$existing_ver" ] && existing_ver=unknown
      info "检测到已安装的 tapd-cli（${existing_ver} @ ${existing_bin}）"
      info "已自动切换为更新模式，将就地升级当前安装"
      UPDATE_MODE=1
    fi
  fi

  if [ "$UPDATE_MODE" = "1" ]; then
    info "更新模式"
  fi

  info "检测系统环境..."
  os=$(detect_os)
  arch=$(detect_arch)
  detect_install_dir
  info "系统: $os | 架构: $arch | 安装目录: $INSTALL_DIR"

  filename="${NAME}-${os}-${arch}"
  if [ -n "$VERSION" ]; then
    url="${REPO_BASE}/download/${VERSION}/${filename}"
    info "目标版本: $VERSION"
  else
    url="${REPO_BASE}/download/latest/${filename}"
    info "目标版本: latest"
  fi

  # ===== 1. 下载到临时文件（中途失败保留旧版本） =====
  tmp_file=$(mktemp)
  trap 'rm -f "$tmp_file"' EXIT INT TERM
  info "下载 $url ..."
  if ! curl -fsSL "$url" -o "$tmp_file"; then
    error "下载失败，请检查版本号是否存在 / 网络是否通畅"
  fi

  # 文件大小检查（< 1MB 视为下载异常）
  size=$(wc -c < "$tmp_file")
  if [ "$size" -lt 1048576 ]; then
    error "下载文件过小（${size}B），疑似版本不存在或网络异常"
  fi

  chmod +x "$tmp_file"

  # ===== 2. 替换前 --version 校验（失败则放弃替换） =====
  info "校验新版本..."
  new_ver=$(extract_version "$tmp_file" || true)
  if [ -z "$new_ver" ]; then
    error "新版本无法启动（--version 校验失败），已中止替换，旧版本保留"
  fi
  info "新版本号: $new_ver"

  # ===== 3. 准备目标路径 =====
  mkdir -p "$INSTALL_DIR" 2>/dev/null || sudo mkdir -p "$INSTALL_DIR"
  target="${INSTALL_DIR}/${NAME}"
  old_ver=""
  if [ -x "$target" ]; then
    old_ver=$(extract_version "$target" || true)
  fi

  # ===== 4. 原子替换 =====
  if mv "$tmp_file" "$target" 2>/dev/null; then
    chmod +x "$target"
    trap - EXIT INT TERM
  else
    info "需要管理员权限来写入 $INSTALL_DIR"
    if ! sudo mv "$tmp_file" "$target"; then
      error "替换失败，旧版本保留"
    fi
    sudo chmod +x "$target"
    trap - EXIT INT TERM
  fi

  info "安装成功：$target"
  if [ -n "$old_ver" ] && [ "$old_ver" != "$new_ver" ]; then
    info "版本: $old_ver → $new_ver"
  else
    info "版本: $new_ver"
  fi
  add_to_path "$INSTALL_DIR"
  echo ""
  info "运行 'tapd-cli --help' 开始使用"
}

main "$@"
