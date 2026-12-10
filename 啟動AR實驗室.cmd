@echo off
setlocal
set "AR_DSLAB_LAUNCHER=%~f0"
set "AR_DSLAB_ROOT=%~dp0"
powershell.exe -NoLogo -NoProfile -Command "$text = [System.IO.File]::ReadAllText($env:AR_DSLAB_LAUNCHER); $marker = '# AR_DSLAB_POWERSHELL'; & ([scriptblock]::Create($text.Substring($text.LastIndexOf($marker) + $marker.Length)))"
set "AR_DSLAB_EXIT=%ERRORLEVEL%"
if not "%AR_DSLAB_EXIT%"=="0" pause
exit /b %AR_DSLAB_EXIT%

# AR_DSLAB_POWERSHELL
$ErrorActionPreference = 'Stop'
$url = 'http://127.0.0.1:4174/'
$client = $null

function Find-LabNode {
    $candidates = New-Object 'System.Collections.Generic.List[string]'
    $command = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($command) { $candidates.Add($command.Source) }
    $candidates.Add((Join-Path $env:AR_DSLAB_ROOT 'node.exe'))
    $candidates.Add((Join-Path $env:AR_DSLAB_ROOT '.tools\node\node.exe'))
    if ($env:ProgramFiles) { $candidates.Add((Join-Path $env:ProgramFiles 'nodejs\node.exe')) }
    if (${env:ProgramFiles(x86)}) { $candidates.Add((Join-Path ${env:ProgramFiles(x86)} 'nodejs\node.exe')) }
    if ($env:LOCALAPPDATA) { $candidates.Add((Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')) }
    try {
        if (Get-Command Get-AppxPackage -ErrorAction SilentlyContinue) {
            foreach ($package in @(Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' -ErrorAction SilentlyContinue | Sort-Object Version -Descending)) {
                if ($package.InstallLocation) { $candidates.Add((Join-Path $package.InstallLocation 'dependencies\node\bin\node.exe')) }
            }
        }
    } catch { }
    # Existing bundled Node on this PC; package discovery above handles newer installations.
    $candidates.Add('C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1205-1369-0_26.1205.1369.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe')
    foreach ($candidate in $candidates) {
        if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
        try {
            $reported = (& $candidate --version 2>&1 | Out-String).Trim()
            if ($LASTEXITCODE -eq 0 -and $reported -match '^v(\d+)\.(\d+)\.(\d+)$') {
                $version = [version]($reported.Substring(1))
                if ($version -ge [version]'22.12.0') { return $candidate }
            }
        } catch { }
    }
    throw '找不到可用的 Node.js（需要 22.12 以上，建議使用本專案已驗證的 Node.js 24）。請安裝後重新開啟啟動器。'
}

function Get-LabState {
    $response = $null
    try {
        $response = $client.GetAsync($url).GetAwaiter().GetResult()
        if ([int]$response.StatusCode -ne 200) { return 'Unexpected' }
        $html = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if ([string]::Equals($html.Trim(), $expectedHtml.Trim(), [StringComparison]::Ordinal)) { return 'Ready' }
        return 'Unexpected'
    } catch {
        return 'Unavailable'
    } finally {
        if ($response) { $response.Dispose() }
    }
}

try {
    $root = [System.IO.Path]::GetFullPath($env:AR_DSLAB_ROOT)
    $indexPath = Join-Path $root 'dist\index.html'
    if (-not (Test-Path -LiteralPath $indexPath -PathType Leaf)) {
        throw '找不到 dist\index.html。請將啟動器留在完整專案的根目錄；啟動器不會自動安裝或重新建置。'
    }
    $expectedHtml = [System.IO.File]::ReadAllText($indexPath)
    Add-Type -AssemblyName System.Net.Http
    $handler = New-Object System.Net.Http.HttpClientHandler
    $handler.UseProxy = $false
    $handler.AllowAutoRedirect = $false
    $client = New-Object System.Net.Http.HttpClient($handler)
    $client.Timeout = [TimeSpan]::FromSeconds(2)
    Write-Host 'AR Data Structure Lab'
    Write-Host '正在確認本機網站是否已啟動...'
    $state = Get-LabState
    if ($state -eq 'Unexpected') {
        throw '4174 連接埠已有其他或不同版本的網站使用。啟動器不會關閉它；請先確認並停止該服務，再重試。'
    }
    if ($state -ne 'Ready') {
        if (-not (Test-Path -LiteralPath (Join-Path $root 'node_modules\vite\package.json') -PathType Leaf)) {
            throw '找不到專案的 Vite 套件。請先完成相依套件安裝；啟動器不會自動安裝或修改套件。'
        }
        $node = Find-LabNode
        # The preview API skips config compilation and reads the existing dist only.
        $serverSource = @'
import('vite').then(({ preview }) => preview({
    configFile: false,
    envFile: false,
    root: process.cwd(),
    base: './',
    logLevel: 'error',
    preview: { host: '127.0.0.1', port: 4174, strictPort: true, open: false }
  })).catch((error) => {
  console.error(error);
  process.exit(1);
});
'@
        $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($serverSource))
        $bootstrap = "eval(Buffer.from('$encoded','base64').toString('utf8'))"
        $arguments = '--input-type=module --eval "' + $bootstrap + '"'
        Write-Host '正在背景啟動現有 dist，不重新建置...'
        $server = Start-Process -FilePath $node -ArgumentList $arguments -WorkingDirectory $root -WindowStyle Hidden -PassThru
        Write-Host ('Server PID: ' + $server.Id)
        $watch = [Diagnostics.Stopwatch]::StartNew()
        $ready = $false
        while ($watch.Elapsed.TotalSeconds -lt 45) {
            $state = Get-LabState
            if ($state -eq 'Ready') { $ready = $true; break }
            if ($state -eq 'Unexpected') { throw '4174 連接埠回應的不是本專案頁面，已取消開啟瀏覽器。' }
            $server.Refresh()
            if ($server.HasExited) { throw '本機預覽服務未能啟動，可能是 4174 已被占用或 Node.js 無法執行。請檢查後重試。' }
            Start-Sleep -Milliseconds 250
        }
        if (-not $ready) { throw '等待網站就緒超過 45 秒，沒有開啟瀏覽器。請確認服務狀態後重試。' }
    } else {
        Write-Host '已找到相同的專案頁面，沿用現有伺服器。'
    }
    Write-Host ('網站已確認可連線：' + $url)
    Write-Host '正在開啟預設瀏覽器...'
    try {
        Start-Process -FilePath $url -ErrorAction Stop | Out-Null
    } catch {
        throw ('網站已就緒，但無法自動開啟瀏覽器。請手動開啟 ' + $url + '。原因：' + $_.Exception.Message)
    }
    Write-Host '啟動完成。網站在背景運行；相機仍需在頁面按 Start Camera。'
    exit 0
} catch {
    Write-Host ''
    Write-Host ('啟動失敗：' + $_.Exception.Message) -ForegroundColor Red
    exit 1
} finally {
    if ($client) { $client.Dispose() }
}

