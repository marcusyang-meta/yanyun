param(
    [Parameter(Mandatory = $true)]
    [string]$Source,
    [string]$Destination = (Join-Path $env:APPDATA 'dev.yanyun.codeoverlay\companion\packet-runtime'),
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$required = @(
    'tools\p2-session-service.cjs',
    'tools\p1-live-pipeline.cjs',
    'tools\p2-read-state.py',
    'tools\p2-discover.ps1',
    'tools\list-game-processes.ps1',
    'runtime\node.exe',
    'runtime\python\python.exe',
    'runtime\wireshark\tshark.exe',
    'config\client-build.json',
    'config\win64rh-builds.json'
)

if (-not (Test-Path -LiteralPath $Source -PathType Container)) {
    throw "Packet runtime source directory not found: $Source"
}
$sourceRoot = (Resolve-Path -LiteralPath $Source).Path
$destinationRoot = [System.IO.Path]::GetFullPath($Destination).TrimEnd('\', '/')
if ($destinationRoot.Length -le 3) {
    throw "Refusing to use a drive root as the destination: $destinationRoot"
}
if ($destinationRoot.Equals($sourceRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Source and destination must be different directories.'
}
if ($sourceRoot.StartsWith($destinationRoot + [System.IO.Path]::DirectorySeparatorChar, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Destination must not contain the source runtime directory.'
}
foreach ($relative in $required) {
    if (-not (Test-Path -LiteralPath (Join-Path $sourceRoot $relative) -PathType Leaf)) {
        throw "Not a complete packet runtime; missing $relative"
    }
}
if (-not (Test-Path -LiteralPath (Join-Path $sourceRoot 'NOTICE.txt') -PathType Leaf)) {
    throw 'Refusing to stage a runtime without its NOTICE.txt and license material.'
}

if (Test-Path -LiteralPath $destinationRoot) {
    if (-not $Force) {
        throw "Destination already exists: $destinationRoot. Use -Force to replace it."
    }
    Remove-Item -LiteralPath $destinationRoot -Recurse -Force
}
$parent = Split-Path -Parent $destinationRoot
if ($parent) {
    New-Item -ItemType Directory -Force -Path $parent | Out-Null
}
Copy-Item -LiteralPath $sourceRoot -Destination $destinationRoot -Recurse -Force
foreach ($relative in $required) {
    if (-not (Test-Path -LiteralPath (Join-Path $destinationRoot $relative) -PathType Leaf)) {
        throw "Staged runtime is incomplete; missing $relative"
    }
}

# Windows PowerShell 5.1 reads BOM-less UTF-8 scripts as the system ANSI code
# page. The distributed p2-discover.ps1 contains Chinese adapter-name regexes;
# without a BOM its parser fails before any capture can start. Preserve the
# script text and add a UTF-8 BOM to non-ASCII .ps1 files in the staged copy.
foreach ($script in Get-ChildItem -LiteralPath (Join-Path $destinationRoot 'tools') -Filter '*.ps1' -File) {
    $bytes = [System.IO.File]::ReadAllBytes($script.FullName)
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) {
        continue
    }
    if (-not ($bytes | Where-Object { $_ -gt 0x7F })) {
        continue
    }
    try {
        $text = (New-Object System.Text.UTF8Encoding($false, $true)).GetString($bytes)
    } catch {
        continue
    }
    [System.IO.File]::WriteAllText($script.FullName, $text, (New-Object System.Text.UTF8Encoding($true)))
}

# Keep decoded events on disk even for encounters without a battle-state
# clock. This patches only the staged copy; the source handoff stays intact.
$runtimePatch = Join-Path $PSScriptRoot 'patch-packet-runtime.mjs'
$stagedNode = Join-Path $destinationRoot 'runtime\node.exe'
if (-not (Test-Path -LiteralPath $runtimePatch -PathType Leaf)) {
    throw "Missing runtime patch helper: $runtimePatch"
}
& $stagedNode $runtimePatch (Join-Path $destinationRoot 'tools\p1-live-pipeline.cjs')
if ($LASTEXITCODE -ne 0) {
    throw 'Unable to apply the session-ledger patch to the staged packet runtime.'
}

Write-Host "Packet runtime staged at: $destinationRoot"
Write-Host 'The overlay restart is required if it was already open.'
$npcap = Join-Path $env:SystemRoot 'System32\Npcap\wpcap.dll'
if (-not (Test-Path -LiteralPath $npcap -PathType Leaf)) {
    Write-Warning 'Npcap was not found (System32\Npcap\wpcap.dll). Install Npcap separately before live capture.'
}
Write-Host 'The reference runtime is GPL-3.0-or-later; keep its NOTICE, COPYING and component licenses with it.'
