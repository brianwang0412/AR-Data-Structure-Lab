$ErrorActionPreference = 'Stop'
$project = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$setup = Join-Path $project 'release\AR-Data-Structure-Lab-1.0.0-test.1-Setup.exe'
if (-not (Test-Path -LiteralPath $setup -PathType Leaf)) { throw 'Setup.exe does not exist' }
$setupSha256 = (Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant()
$fixture = Join-Path $project ('.tools\installer-validation-' + [Guid]::NewGuid().ToString('N'))
$empty = Join-Path $fixture '空白測試 目錄'
$occupied = Join-Path $fixture '已有資料'
New-Item -ItemType Directory -Path $empty, $occupied -Force | Out-Null
$sentinel = Join-Path $occupied 'keep.txt'
Set-Content -LiteralPath $sentinel -Value 'Do not delete or overwrite this user file.' -Encoding utf8
$before = (Get-FileHash -LiteralPath $sentinel -Algorithm SHA256).Hash
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ARDataStructureLabTest'
$registryBefore = if (Test-Path -LiteralPath $key) { (Get-ItemProperty -LiteralPath $key | ConvertTo-Json -Compress) } else { $null }
$cases = @(
  @{name='empty Unicode and spaces'; path=$empty; expected=0},
  @{name='new dedicated directory'; path=(Join-Path $fixture 'new folder'); expected=0},
  @{name='occupied directory'; path=$occupied; expected=2},
  @{name='regular file is not a directory'; path=$sentinel; expected=2},
  @{name='drive root'; path=[IO.Path]::GetPathRoot($project); expected=2},
  @{name='network path'; path='\\localhost\ARLab-not-a-share\test'; expected=2},
  @{name='too long'; path=(Join-Path $fixture ('a' * 181)); expected=2}
)
$link = Join-Path $fixture 'redirected'
New-Item -ItemType Junction -Path $link -Target $occupied | Out-Null
$cases += @{name='junction ancestor'; path=(Join-Path $link 'child'); expected=2}
$cases += @{name='silent installation disabled'; args=@('/S'); expected=2}
$cases += @{name='validation without target fails closed'; args=@('/S','/VALIDATEONLY'); expected=2}
$results = @()
foreach ($case in $cases) {
  # /S cannot install: .onInit rejects silent mode unless VALIDATEONLY already exited.
  # Explicit TARGET bypasses NSIS /D sanitization, so invalid inputs cannot test a fallback.
  $arguments = if ($case.ContainsKey('args')) { $case.args } else { @('/S','/VALIDATEONLY',('/TARGET="' + $case.path + '"')) }
  $process = Start-Process -FilePath $setup -ArgumentList $arguments -PassThru -WindowStyle Hidden
  if (-not $process.WaitForExit(30000)) {
    $process.Kill()
    throw "Read-only validation timed out: $($case.name)"
  }
  $results += [pscustomobject]@{name=$case.name; expected=$case.expected; actual=$process.ExitCode; status=$(if ($process.ExitCode -eq $case.expected) {'PASS'} else {'FAIL'})}
}
$registryAfter = if (Test-Path -LiteralPath $key) { (Get-ItemProperty -LiteralPath $key | ConvertTo-Json -Compress) } else { $null }
if ($registryBefore -cne $registryAfter) { throw 'Installer unexpectedly changed its uninstall registry key' }
if ((Get-FileHash -LiteralPath $sentinel -Algorithm SHA256).Hash -ne $before) { throw 'User sentinel changed' }
if ((Get-ChildItem -LiteralPath $empty -Force).Count -ne 0) { throw 'Read-only validation wrote files' }
if (Test-Path -LiteralPath (Join-Path $fixture 'new folder')) { throw 'Read-only validation created installation directory' }
if ((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash.ToLowerInvariant() -ne $setupSha256) { throw 'Setup changed during validation' }
$report = @{timestampUtc=[DateTime]::UtcNow.ToString('o'); setupSha256=$setupSha256; scope='Read-only final installer validation, not installation'; results=$results; registryUnchanged=$true; sentinelUnchanged=$true; noInstallationFilesCreated=$true; successfulInstallation='NOT RUN'; uninstall='NOT RUN'}
$report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $project 'Documentation\desktop-installer-tests.json') -Encoding utf8
$results | Format-Table name,expected,actual,status
if ($results.status -contains 'FAIL') { throw 'Installer path validation failed' }
