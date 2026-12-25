# Run from PowerShell in the current terminal only.
$runtime = Join-Path $PSScriptRoot '..\.runtime'
$bin = Join-Path $runtime 'node-v24.24.0-win-x64'
$archive = Join-Path $runtime 'node.zip'
$expected = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
if (!(Test-Path -LiteralPath $archive) -or (Get-FileHash $archive -Algorithm SHA256).Hash -ne $expected) {
    throw 'Missing or invalid Node archive. Follow README.md.'
}
if (!(Test-Path -LiteralPath "$bin\node.exe")) {
    Expand-Archive -LiteralPath $archive -DestinationPath $runtime -ErrorAction Stop
}
$env:Path = "$bin;$env:Path"
$env:npm_config_cache = Join-Path $runtime 'cache'
$env:NG_CLI_ANALYTICS = 'false'
node -v
npm.cmd -v
