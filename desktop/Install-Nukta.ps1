[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Wheelhouse,
    [string]$Destination = (Join-Path $env:LOCALAPPDATA 'Programs\Nukta'),
    [string]$Python = 'python.exe',
    [switch]$Audio
)
$ErrorActionPreference = 'Stop'
$source = Split-Path $PSScriptRoot -Parent
$wheels = (Resolve-Path -LiteralPath $Wheelhouse).Path
$app = [IO.Path]::GetFullPath($Destination)
if (Test-Path -LiteralPath $app) { throw 'Choose a new installation folder. Existing installations are preserved.' }
if (!(Test-Path -LiteralPath "$source\frontend\dist\index.html")) { throw 'Run npm.cmd run build in frontend before installing.' }
if ($app.StartsWith('\\') -or $wheels.StartsWith('\\')) { throw 'Use local folders.' }
& $Python -c "import sys,tkinter; assert sys.version_info >= (3,12)"
if ($LASTEXITCODE) { throw 'Install Python 3.12 or later with Tk.' }
foreach ($folder in @('backend\app','frontend','desktop','docs')) {
    New-Item -ItemType Directory -Path (Join-Path $app $folder) -Force | Out-Null
}
Get-ChildItem -LiteralPath "$source\backend\app" -File | Where-Object { $_.Extension -in '.py','.ps1' } |
    Copy-Item -Destination "$app\backend\app"
foreach ($file in @('requirements.txt','requirements-audio.txt')) {
    Copy-Item -LiteralPath "$source\backend\$file" -Destination "$app\backend"
}
Copy-Item -LiteralPath "$source\frontend\dist" -Destination "$app\frontend" -Recurse
Copy-Item -LiteralPath "$PSScriptRoot\Nukta.cmd" -Destination "$app\desktop"
foreach ($file in @('WINDOWS_DESKTOP.md','DEPENDENCY_LICENSES.md','SECURITY_AND_PRIVACY.md')) {
    Copy-Item -LiteralPath "$source\docs\$file" -Destination "$app\docs"
}
& $Python -m venv "$app\backend\.venv"
if ($LASTEXITCODE) { throw 'Could not create the application environment.' }
$runtime = "$app\backend\.venv\Scripts\python.exe"
$packages = @('-r',"$app\backend\requirements.txt")
if ($Audio) { $packages += @('-r',"$app\backend\requirements-audio.txt") }
& $runtime -m pip install --disable-pip-version-check --no-index --only-binary=:all: --find-links $wheels @packages
if ($LASTEXITCODE) { throw 'Supply a complete local wheelhouse for this Python and Windows version.' }
& $runtime -m pip check
if ($LASTEXITCODE) { throw 'Dependency check failed.' }
Write-Output "Installed. Open $app\desktop\Nukta.cmd"
