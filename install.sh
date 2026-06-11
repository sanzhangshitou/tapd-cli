#!/bin/sh
set -e

# tapd-cli 一键安装脚本（macOS / Linux）
# 用法:
#   curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh
#   curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh -s v1.0.2

REPO_BASE="https://cnb.cool/tapd.cn/skills/tapd-cli/-/releases"
NAME="tapd-cli"
INSTALL_DIR=""
VERSION=""

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
NC='\033[0m'

info()  { printf "${GREEN}[INFO]${NC} %s\n" "$1"; }
warn()  { printf "${YELLOW}[WARN]${NC} %s\n" "$1"; }
error() { printf "${RED}[ERROR]${NC} %s\n" "$1"; exit 1; }

detect_install_dir() {
  if [ -n "$INSTALL_DIR" ]; then return; fi
  # 默认优先用户级目录，避免污染系统目录；可用 -d 显式指定
  INSTALL_DIR="$HOME/.local/bin"
}

detect_os() {
  os="$(uname -s)"
  case "$os" in
    Linux*)  echo "linux" ;;
    Darwin*) echo "darwin" ;;
    MINGW*|MSYS*|CYGWIN*)
      error "Windows 请使用 PowerShell 安装：irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex"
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
      -h|--help)
        cat <<EOF
tapd-cli 一键安装脚本

用法:
  install.sh [版本号] [选项]

选项:
  -d, --dir <目录>          指定安装目录（默认 ~/.local/bin）
  -h, --help                显示帮助

示例:
  curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh
  curl -fsSL https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.sh | sh -s v1.0.2
EOF
        exit 0 ;;
      *) VERSION="$1"; shift ;;
    esac
  done
}

add_to_path() {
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
  info "检测系统环境..."
  os=$(detect_os)
  arch=$(detect_arch)
  detect_install_dir
  info "系统: $os | 架构: $arch | 安装目录: $INSTALL_DIR"

  filename="${NAME}-${os}-${arch}"
  if [ -n "$VERSION" ]; then
    url="${REPO_BASE}/download/${VERSION}/${filename}"
    info "安装指定版本: $VERSION"
  else
    url="${REPO_BASE}/download/latest/${filename}"
    info "安装最新版本（latest）"
  fi

  info "下载 $url ..."
  tmp_file=$(mktemp)
  if ! curl -fsSL "$url" -o "$tmp_file"; then
    rm -f "$tmp_file"
    error "下载失败，请检查版本号是否存在 / 网络是否通畅"
  fi

  mkdir -p "$INSTALL_DIR" 2>/dev/null || sudo mkdir -p "$INSTALL_DIR"
  target="${INSTALL_DIR}/${NAME}"
  if mv "$tmp_file" "$target" 2>/dev/null; then
    chmod +x "$target"
  else
    info "需要管理员权限来写入 $INSTALL_DIR"
    sudo mv "$tmp_file" "$target"
    sudo chmod +x "$target"
  fi

  info "安装成功：$target"
  ver_str=$("$target" --version 2>&1 | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+' | head -1)
  info "版本: ${ver_str:-unknown}"
  add_to_path "$INSTALL_DIR"
  echo ""
  info "运行 'tapd-cli --help' 开始使用"
}

main "$@"
