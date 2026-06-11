# tapd-cli 一键安装脚本（Windows PowerShell）
# 用法:
#   irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex
#   $v="v1.0.2"; irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex

$ErrorActionPreference = "Stop"
$RepoBase = "https://cnb.cool/tapd.cn/skills/tapd-cli/-/releases"
$Name = "tapd-cli"

function Write-Info($msg) { Write-Host "[INFO] $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Write-Err($msg)  { Write-Host "[ERROR] $msg" -ForegroundColor Red; exit 1 }

function Get-Arch {
    $arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()
    switch ($arch) {
        "X64"   { return "x64" }
        "Arm64" { return "arm64" }
        default { Write-Err "不支持的 CPU 架构: $arch" }
    }
}

function Get-InstallDir { return "$env:USERPROFILE\.local\bin" }

function Main {
    Write-Info "检测系统环境..."
    $arch = Get-Arch
    if ($arch -ne "x64") { Write-Err "Windows 仅提供 x64 二进制" }

    $dir = Get-InstallDir
    Write-Info "系统: windows | 架构: $arch | 安装目录: $dir"

    $filename = "$Name-windows-$arch.exe"
    if ($v -and $v -ne "") {
        $url = "$RepoBase/download/$v/$filename"
        Write-Info "安装指定版本: $v"
    } else {
        $url = "$RepoBase/download/latest/$filename"
        Write-Info "安装最新版本（latest）"
    }

    $target = Join-Path $dir "$Name.exe"
    Write-Info "下载 $url ..."

    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }

    try {
        $wc = New-Object System.Net.WebClient
        $wc.DownloadFile($url, $target)
    } catch {
        Write-Err "下载失败: $_"
    }

    Write-Info "安装成功: $target"

    $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if ($userPath -notlike "*$dir*") {
        [Environment]::SetEnvironmentVariable("Path", "$dir;$userPath", "User")
        Write-Info "已将 $dir 写入用户 PATH"
    }
    $env:Path = "$dir;$env:Path"

    try {
        $versionLine = (& $target --version 2>&1) | Select-String -Pattern '^\d+\.\d+\.\d+' | Select-Object -First 1
        if ($versionLine) { Write-Info "版本: $($versionLine.Line)" } else { Write-Info "版本: unknown" }
    } catch {
        Write-Warn "未能调用 --version，可能需要重新打开终端"
    }

    Write-Host ""
    Write-Info "运行 'tapd-cli --help' 开始使用"
}

Main
