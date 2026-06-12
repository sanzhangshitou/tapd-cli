# tapd-cli 一键安装/更新脚本（Windows PowerShell）
# 用法:
#   irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex
#   $v="v1.0.2"; irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex
#   $update=$true; irm https://cnb.cool/tapd.cn/skills/tapd-cli/-/git/raw/main/install.ps1 | iex

$ErrorActionPreference = "Stop"
$RepoBase = "https://cnb.cool/tapd.cn/skills/tapd-cli/-/releases"
$Name = "tapd-cli"

function Write-Info($msg) { Write-Host "[INFO] $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "[WARN] $msg" -ForegroundColor Yellow }
function Write-Err($msg)  { Write-Host "[ERROR] $msg" -ForegroundColor Red; exit 1 }

# 兼容 1.0.3 / 1.0.3-2-gabc1234 / dev-abc1234
$VersionPattern = '^\d+\.\d+\.\d+(-\d+-g[0-9a-f]+)?|^dev-[0-9a-f]+'

function Extract-Version($exePath) {
    try {
        $output = & $exePath --version 2>&1
        $line = $output | Select-String -Pattern $VersionPattern | Select-Object -First 1
        if ($line) { return $line.Matches[0].Value }
    } catch {}
    return $null
}

function Get-Arch {
    $arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()
    switch ($arch) {
        "X64"   { return "x64" }
        "Arm64" { return "arm64" }
        default { Write-Err "不支持的 CPU 架构: $arch" }
    }
}

function Get-DefaultInstallDir { return "$env:USERPROFILE\.local\bin" }

# 自动定位现有 tapd-cli 路径（更新模式优先）
# 健全性校验：跳过 skill 仓库内副本（如 .codebuddy\skills\...）
function Get-ExistingInstallDir {
    $cmd = Get-Command $Name -ErrorAction SilentlyContinue
    if (-not $cmd) { return $null }
    $dir = Split-Path -Parent $cmd.Source
    # 跳过 skill 仓库副本路径，这些应由 skills CLI 维护
    $skipPatterns = @('\\skills\\tapd-cli\\scripts', '\\.codebuddy\\', '\\.claude\\', '\\.cursor\\', '\\.gemini\\', '\\.windsurf\\')
    foreach ($p in $skipPatterns) {
        if ($dir -like "*$p*") { return $null }
    }
    return $dir
}

function Main {
    $isUpdate = ($update -eq $true)

    # 自动检测旧 CLI：若存在则切换为更新模式
    if (-not $isUpdate) {
        $existingDir = Get-ExistingInstallDir
        if ($existingDir) {
            $existingBin = Join-Path $existingDir "$Name.exe"
            $existingVer = (Extract-Version $existingBin)
            if (-not $existingVer) { $existingVer = "unknown" }
            Write-Info "检测到已安装的 tapd-cli（$existingVer @ $existingBin）"
            Write-Info "已自动切换为更新模式，将就地升级当前安装"
            $isUpdate = $true
        }
    }

    if ($isUpdate) { Write-Info "更新模式" }

    Write-Info "检测系统环境..."
    $arch = Get-Arch
    if ($arch -ne "x64") { Write-Err "Windows 仅提供 x64 二进制" }

    # 选择安装目录
    if ($isUpdate) {
        $existing = Get-ExistingInstallDir
        $dir = if ($existing) { $existing } else { Get-DefaultInstallDir }
    } else {
        $dir = Get-DefaultInstallDir
    }

    Write-Info "系统: windows | 架构: $arch | 安装目录: $dir"

    $filename = "$Name-windows-$arch.exe"
    if ($v -and $v -ne "") {
        $url = "$RepoBase/download/$v/$filename"
        Write-Info "目标版本: $v"
    } else {
        $url = "$RepoBase/download/latest/$filename"
        Write-Info "目标版本: latest"
    }

    $target = Join-Path $dir "$Name.exe"

    # ===== 1. 下载到临时文件 =====
    $tmpFile = [System.IO.Path]::GetTempFileName() + ".exe"
    Write-Info "下载 $url ..."
    try {
        $wc = New-Object System.Net.WebClient
        $wc.DownloadFile($url, $tmpFile)
    } catch {
        Remove-Item -Force $tmpFile -ErrorAction SilentlyContinue
        Write-Err "下载失败: $_"
    }

    # 文件大小检查
    $size = (Get-Item $tmpFile).Length
    if ($size -lt 1048576) {
        Remove-Item -Force $tmpFile -ErrorAction SilentlyContinue
        Write-Err "下载文件过小（${size}B），疑似版本不存在或网络异常"
    }

    # ===== 2. --version 校验 =====
    Write-Info "校验新版本..."
    $newVer = (Extract-Version $tmpFile)
    if (-not $newVer) {
        Remove-Item -Force $tmpFile -ErrorAction SilentlyContinue
        Write-Err "新版本无法启动（--version 校验失败），已中止替换，旧版本保留"
    }
    Write-Info "新版本号: $newVer"

    # ===== 3. 读取旧版本（用于显示版本变化） =====
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $oldVer = $null
    if (Test-Path $target) {
        $oldVer = (Extract-Version $target)
    }

    # ===== 4. 替换（Windows 锁定 .exe 处理） =====
    # 清理上次更新残留的 *.old
    $oldPath = "$target.old"
    if (Test-Path $oldPath) {
        try { Remove-Item -Force $oldPath -ErrorAction Stop } catch {}
    }

    if (Test-Path $target) {
        # 当前 exe 可能正在运行 → rename 旧文件到 *.old（运行中允许 rename，不允许 delete）
        try {
            Rename-Item -Path $target -NewName "$Name.exe.old" -Force
        } catch {
            Remove-Item -Force $tmpFile -ErrorAction SilentlyContinue
            Write-Err "无法重命名旧 exe（可能权限不足）：$_"
        }
    }

    try {
        Move-Item -Path $tmpFile -Destination $target -Force
    } catch {
        # 替换失败：尝试还原旧文件
        if (Test-Path $oldPath) {
            Rename-Item -Path $oldPath -NewName "$Name.exe" -Force -ErrorAction SilentlyContinue
        }
        Remove-Item -Force $tmpFile -ErrorAction SilentlyContinue
        Write-Err "替换失败，旧版本已还原：$_"
    }

    Write-Info "安装成功: $target"
    if ($oldVer -and $oldVer -ne $newVer) {
        Write-Info "版本: $oldVer → $newVer"
    } else {
        Write-Info "版本: $newVer"
    }

    # ===== 5. PATH 配置（仅全新安装） =====
    if (-not $isUpdate) {
        $userPath = [Environment]::GetEnvironmentVariable("Path", "User")
        if ($userPath -notlike "*$dir*") {
            [Environment]::SetEnvironmentVariable("Path", "$dir;$userPath", "User")
            Write-Info "已将 $dir 写入用户 PATH"
        }
        $env:Path = "$dir;$env:Path"
    }

    Write-Host ""
    Write-Info "运行 'tapd-cli --help' 开始使用"
    if (Test-Path "$target.old") {
        Write-Warn "旧版本仍保留为 $target.old（下次更新会自动清理）"
    }
}

Main
