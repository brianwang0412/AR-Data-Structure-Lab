$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$toolRoot = Join-Path $projectRoot '.tools/npm-new'
$archive = Join-Path $projectRoot 'npm-11.6.2.tgz'
New-Item -ItemType Directory -Force $toolRoot | Out-Null
if (-not (Test-Path -LiteralPath $archive)) {
  Invoke-WebRequest 'https://registry.npmjs.org/npm/-/npm-11.6.2.tgz' -OutFile $archive
}
$expected = '585F95094EE5CB2788EE11D90F2A518A7C9EF6E083FA141D0B63CA3383675A20'
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expected) {
  throw 'npm archive SHA256 mismatch. No extraction performed.'
}
tar -xzf $archive -C $toolRoot
if ($LASTEXITCODE -ne 0) { throw 'npm extraction failed' }
node (Join-Path $toolRoot 'package/bin/npm-cli.js') --version
