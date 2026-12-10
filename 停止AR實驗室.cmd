@echo off
setlocal
set "AR_DSLAB_STOP_FILE=%~f0"
set "AR_DSLAB_STOP_ROOT=%~dp0"
powershell.exe -NoLogo -NoProfile -Command "$text = [IO.File]::ReadAllText($env:AR_DSLAB_STOP_FILE); $marker = '# AR_DSLAB_STOP_POWERSHELL'; & ([scriptblock]::Create($text.Substring($text.LastIndexOf($marker) + $marker.Length)))"
set "AR_DSLAB_STOP_EXIT=%ERRORLEVEL%"
pause
exit /b %AR_DSLAB_STOP_EXIT%

# AR_DSLAB_STOP_POWERSHELL
$ErrorActionPreference = 'Stop'
$client = $null
$url = 'http://127.0.0.1:4174/'

function Get-LabListenerIds {
    $lines = @(& (Join-Path $env:SystemRoot 'System32\netstat.exe') -ano -p TCP)
    if ($LASTEXITCODE -ne 0) { throw '無法讀取連接埠資訊，未停止任何程序。' }
    foreach ($line in $lines) {
        $fields = $line.Trim() -split '\s+'
        if ($fields.Count -ge 5 -and $fields[0] -eq 'TCP' -and
            $fields[1] -eq '127.0.0.1:4174' -and $fields[2] -eq '0.0.0.0:0' -and
            $fields[4] -match '^\d+$') {
            [int]$fields[4]
        }
    }
}

function Normalize-LabSource([string]$source) {
    return ($source -replace "\r\n?", "`n").Trim()
}

try {
    Write-Host 'AR Data Structure Lab'
    Write-Host '正在確認本專案的背景伺服器...'
    $listenerIds = @(Get-LabListenerIds | Sort-Object -Unique)
    if ($listenerIds.Count -eq 0) {
        Write-Host '網站伺服器已停止，沒有需要結束的背景程序。'
        exit 0
    }
    if ($listenerIds.Count -ne 1) { throw '連接埠對應多個程序，為避免誤關已取消。' }
    $serverId = $listenerIds[0]
    $root = [IO.Path]::GetFullPath($env:AR_DSLAB_STOP_ROOT)
    $indexPath = Join-Path $root 'dist\index.html'
    $startPath = Join-Path $root '啟動AR實驗室.cmd'
    if (-not (Test-Path -LiteralPath $indexPath -PathType Leaf) -or
        -not (Test-Path -LiteralPath $startPath -PathType Leaf)) {
        throw '請將停止器與原有啟動器留在同一個完整專案根目錄，未停止任何程序。'
    }

    # Confirm this port serves the exact local build, not an unrelated website.
    Add-Type -AssemblyName System.Net.Http
    $handler = New-Object System.Net.Http.HttpClientHandler
    $handler.UseProxy = $false
    $handler.AllowAutoRedirect = $false
    $client = New-Object System.Net.Http.HttpClient($handler)
    $client.Timeout = [TimeSpan]::FromSeconds(3)
    $response = $null
    try {
        $response = $client.GetAsync($url).GetAwaiter().GetResult()
        $html = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        $expectedHtml = [IO.File]::ReadAllText($indexPath)
        if ([int]$response.StatusCode -ne 200 -or
            -not [string]::Equals($html.Trim(), $expectedHtml.Trim(), [StringComparison]::Ordinal)) {
            throw '4174 上的網頁不是此專案目前的 dist，為避免誤關已取消。'
        }
    } finally {
        if ($response) { $response.Dispose() }
    }

    # Match the Node launch payload against the existing starter; no PID file is written.
    $startSource = [IO.File]::ReadAllText($startPath)
    $sourceMatch = [regex]::Match($startSource, '(?ms)^[ \t]*\$serverSource[ \t]*=[ \t]*@''\r?\n(?<code>.*?)\r?\n''@')
    if (-not $sourceMatch.Success) { throw '無法核對原有啟動器格式，未停止任何程序。' }
    $info = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $serverId) -ErrorAction Stop
    if (-not $info -or $info.Name -ine 'node.exe' -or -not $info.CommandLine) {
        throw '連接埠程序不是可核對的 Node 伺服器，未停止任何程序。'
    }
    $payloadMatch = [regex]::Match($info.CommandLine, "Buffer\.from\('(?<data>[A-Za-z0-9+/=]+)','base64'\)")
    if (-not $payloadMatch.Success) {
        throw '此伺服器不是由「啟動AR實驗室.cmd」建立，為避免誤關已取消。請在原啟動終端使用 Ctrl+C。'
    }
    $actualSource = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payloadMatch.Groups['data'].Value))
    if (-not [string]::Equals((Normalize-LabSource $actualSource), (Normalize-LabSource $sourceMatch.Groups['code'].Value), [StringComparison]::Ordinal)) {
        throw '程序的啟動內容與本專案啟動器不符，未停止任何程序。'
    }
    $process = Get-Process -Id $serverId -ErrorAction Stop
    # Pin the verified process handle, and recheck identity before terminating it.
    $null = $process.Handle
    $currentIds = @(Get-LabListenerIds | Sort-Object -Unique)
    $currentInfo = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $serverId) -ErrorAction Stop
    if ($currentIds.Count -ne 1 -or $currentIds[0] -ne $serverId -or
        -not $currentInfo -or $currentInfo.CreationDate -ne $info.CreationDate -or
        $currentInfo.CommandLine -cne $info.CommandLine -or $process.HasExited) {
        throw '確認期間程序狀態已改變，已取消停止，請重新執行。'
    }

    $process.Kill()
    if (-not $process.WaitForExit(5000)) { throw '等待程序停止逾時，請檢查後重試。' }
    Write-Host ('已停止本專案背景伺服器，PID：' + $serverId) -ForegroundColor Green
    Write-Host '已開啟的網頁不會自動關閉；若相機仍運作，請按頁面的 Stop 或關閉該分頁。'
    Write-Host '下次需要使用時，雙擊「啟動AR實驗室.cmd」即可。'
    exit 0
} catch {
    Write-Host ('停止未完成：' + $_.Exception.Message) -ForegroundColor Red
    Write-Host '未使用任何依程序名稱大量關閉的操作。'
    exit 1
} finally {
    if ($client) { $client.Dispose() }
}

