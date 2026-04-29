param(
    [int]$Port = 8010,
    [string]$IP = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Get-LocalIPv4Candidates {
    $configs = Get-NetIPConfiguration -ErrorAction SilentlyContinue |
        Where-Object { $_.IPv4Address -and $_.NetAdapter.Status -eq "Up" }

    $rows = @()
    foreach ($cfg in $configs) {
        $isVirtual = ($cfg.InterfaceDescription + " " + $cfg.InterfaceAlias) -match "Virtual|VMware|VirtualBox|Hyper-V|vEthernet|Loopback|TAP|TUN|Tunnel|VPN|Radmin|Wintun|WireGuard|ZeroTier|Tailscale|Clash|Meta"
        foreach ($addr in $cfg.IPv4Address) {
            $ipText = $addr.IPAddress
            if ($ipText -match "^(127\.|169\.254\.)") { continue }
            $rows += [pscustomobject]@{
                IP = $ipText
                Interface = $cfg.InterfaceAlias
                HasGateway = [bool]$cfg.IPv4DefaultGateway
                IsVirtual = $isVirtual
            }
        }
    }
    return $rows
}

function Get-CompetitionIP {
    if ($IP) { return $IP }

    $candidates = Get-LocalIPv4Candidates
    $preferred = $candidates |
        Where-Object { $_.HasGateway -and -not $_.IsVirtual } |
        Select-Object -First 1
    if ($preferred) { return $preferred.IP }

    $fallback = $candidates | Where-Object { -not $_.IsVirtual } | Select-Object -First 1
    if ($fallback) { return $fallback.IP }

    $any = $candidates | Select-Object -First 1
    if ($any) { return $any.IP }

    throw "没有找到可用的局域网 IPv4 地址。请先连接 Wi-Fi 或有线网络。"
}

function Find-FreePort([int]$StartPort) {
    for ($p = $StartPort; $p -le ($StartPort + 20); $p++) {
        $used = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
        if (-not $used) { return $p }
    }
    throw "从 $StartPort 到 $($StartPort + 20) 都被占用了，请关闭其他本地服务后再试。"
}

function Get-PythonCommand {
    $python = Get-Command python -ErrorAction SilentlyContinue
    if ($python) { return @{ File = $python.Source; Args = @() } }

    $py = Get-Command py -ErrorAction SilentlyContinue
    if ($py) { return @{ File = $py.Source; Args = @("-3") } }

    throw "没有找到 Python。请先安装 Python 3，或把 Python 加到 PATH。"
}

function Encode-Url([string]$Value) {
    return [System.Uri]::EscapeDataString($Value)
}

$Port = Find-FreePort $Port
$LocalIP = Get-CompetitionIP
$CourseUrl = "http://$LocalIP`:$Port/index.html"
$ControlUrl = "http://127.0.0.1:$Port/competition.html?url=$(Encode-Url $CourseUrl)"
$Python = Get-PythonCommand

Clear-Host
Write-Host ""
Write-Host "比赛网站已准备启动" -ForegroundColor Cyan
Write-Host "项目目录: $Root"
Write-Host "手机访问: $CourseUrl" -ForegroundColor Green
Write-Host "控制页面: $ControlUrl"
Write-Host ""
Write-Host "请让手机和电脑连接同一个 Wi-Fi。"
Write-Host "如果 Windows 防火墙弹窗，请允许 Python 访问专用网络。"
Write-Host "不要关闭这个窗口；关闭窗口后手机就打不开了。"
Write-Host ""

$candidates = Get-LocalIPv4Candidates
if ($candidates.Count -gt 1) {
    Write-Host "检测到的本机地址:"
    $candidates | ForEach-Object {
        Write-Host ("  {0}  ({1})" -f $_.IP, $_.Interface)
    }
    Write-Host ""
}

Start-Process $ControlUrl

Push-Location $Root
try {
    & $Python.File @($Python.Args + @("-m", "http.server", "$Port", "--bind", "0.0.0.0", "--directory", "$Root"))
}
finally {
    Pop-Location
}
