# Test the real dialog state machine on synthetic state only. Never call native screen/input APIs.
$ErrorActionPreference='Stop'
$path=(Resolve-Path "$PSScriptRoot/../src-tauri/src/desktop.ps1").Path
$tokens=$null;$errors=$null
$ast=[System.Management.Automation.Language.Parser]::ParseFile($path,[ref]$tokens,[ref]$errors)
if($errors.Count){throw 'Native source parse failed'}
$node=$ast.Find({param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq 'EnsureDialog'},$true)
if($null -eq $node){throw 'Missing actual EnsureDialog function'}
. ([ScriptBlock]::Create($node.Extent.Text))
$cal=@{baseAnchor='base';anchor='modal';open='entry'}
function Guard($reference){if($script:focusLost){throw 'Focus changed'};return @{window=1}}
function AnchorMatches($w,$point){if($point -eq 'modal'){return $script:view -eq 'modal'};return $script:view -eq 'base'}
function Click($reference,$point){if($point -ne 'entry'){throw 'Unexpected synthetic click'};$script:clicks++;if($script:openSucceeds){$script:view='modal'}}
function Start-Sleep {param([int]$Milliseconds)}
function Reset($view,$openSucceeds=$true,$focusLost=$false){$script:view=$view;$script:openSucceeds=$openSucceeds;$script:focusLost=$focusLost;$script:clicks=0}
function AssertFailure($pattern,$count) {
 $err=$null;try{EnsureDialog @{} $cal}catch{$err=$_.Exception.Message}
 if($null -eq $err -or $err -notmatch $pattern -or $script:clicks -ne $count){throw 'Unexpected synthetic stop behavior'}
}
Reset 'base';EnsureDialog @{} $cal;if($script:view -ne 'modal' -or $script:clicks -ne 1){throw 'Entry not opened exactly once'}
Reset 'modal';EnsureDialog @{} $cal;if($script:clicks -ne 0){throw 'Existing modal should not reopen'}
Reset 'unknown';AssertFailure 'Neither calibrated' 0
Reset 'base' $false;AssertFailure 'did not open' 1
Reset 'base' $true $true;AssertFailure 'Focus changed' 0
Write-Host '5 synthetic native dialog state tests passed; no real UI input or capture'
