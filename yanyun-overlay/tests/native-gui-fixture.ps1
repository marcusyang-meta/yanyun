# Optional isolated hosted-runner GUI smoke. Never run against a user's desktop or game.
$ErrorActionPreference='Stop'
if($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted'){
 Write-Host 'GUI_SMOKE: SKIPPED (not a disposable GitHub-hosted runner)';exit 0
}
$edge=Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe'
if(-not (Test-Path -LiteralPath $edge)){Write-Host 'GUI_SMOKE: SKIPPED (Edge unavailable)';exit 0}
$profile=Join-Path $env:RUNNER_TEMP ('overlay-fixture-'+[Guid]::NewGuid())
$fixture=[Uri]::new((Resolve-Path "$PSScriptRoot/../samples/offline-redemption.html").Path).AbsoluteUri
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class FixtureWindow {
 [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
}
'@
$browser=Start-Process -FilePath $edge -ArgumentList @("--user-data-dir=`"$profile`"","--app=$fixture",'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-sync','--disable-extensions','--force-renderer-accessibility','--window-size=1100,860') -PassThru
$target=$null
try{
 for($i=0;$i -lt 15;$i++){
  $matches=@(Get-Process -Name msedge -ErrorAction SilentlyContinue|Where-Object {$_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match '^Yanyun Offline Redemption Fixture'})
  if($matches.Count -eq 1){$target=$matches[0];break}
  Start-Sleep -Seconds 1
 }
 if($null -eq $target){Write-Host 'GUI_SMOKE: SKIPPED (no unique interactive fixture window)';exit 0}
 [void][FixtureWindow]::SetForegroundWindow($target.MainWindowHandle)
 Start-Sleep -Seconds 1
 if([FixtureWindow]::GetForegroundWindow() -ne $target.MainWindowHandle){Write-Host 'GUI_SMOKE: SKIPPED (runner does not allow foreground interaction)';exit 0}
 $reference=$null;$scriptPath=(Resolve-Path "$PSScriptRoot/../src-tauri/src/desktop.ps1").Path
 $codes=@('TESTSUCCESS','TESTALREADY','TESTEXPIRED','TESTUNKNOWN')
 $expected=@('Redeemed successfully','Already redeemed','Code has expired','Verification required')
 for($i=0;$i -lt $codes.Count;$i++){
  if([FixtureWindow]::GetForegroundWindow() -ne $target.MainWindowHandle){throw 'Fixture lost focus; stopped without further input'}
  $env:YANYUN_DESKTOP_PAYLOAD=@{action='auto';fixture=$true;first=($i -eq 0);reference=$reference;code=$codes[$i]}|ConvertTo-Json -Compress -Depth 5
  $raw=& powershell.exe -NoProfile -NonInteractive -STA -File $scriptPath
  if($LASTEXITCODE -ne 0){throw 'Unexpected native exit'}
  $response=$raw|ConvertFrom-Json
  if(-not $response.observed -or $response.after -ne $expected[$i]){
   try{
    Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
    $fixtureRoot=[System.Windows.Automation.AutomationElement]::FromHandle($target.MainWindowHandle)
    $inputCondition=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::NameProperty,'Gift code')
    $edit=$fixtureRoot.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$inputCondition)
    if($null -ne $edit){
     $value=$edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern).Current.Value
     Write-Host ('GUI_SMOKE: fixture field exact synthetic value=' + ($value -ceq $codes[$i]) + '; length=' + $value.Length)
    }else{Write-Host 'GUI_SMOKE: fixture field not accessible'}
   }catch{Write-Host 'GUI_SMOKE: fixture value check unavailable'}
   throw ("Synthetic step "+($i+1)+" failed: "+$response.reason)
  }
  $reference=$response.window
  Write-Host ("GUI_SMOKE: fixture step "+($i+1)+" observed "+$response.after)
  if($response.fixtureCounts){Write-Host ('GUI_SMOKE: OCR counters '+$response.fixtureCounts.attempts+'; '+$response.fixtureCounts.opens)}
 }
 if($response.fixtureCounts -and $response.fixtureCounts.attempts -match '^Attempts:\s*4
 Write-Host 'GUI_SMOKE: PASS (four real local fixture submissions; fourth verification stops batch by classifier)'
}finally{
 if($null -ne $target -and -not $target.HasExited){[void]$target.CloseMainWindow()}
 Remove-Item Env:YANYUN_DESKTOP_PAYLOAD -ErrorAction SilentlyContinue
}
 -and $response.fixtureCounts.opens -match '^Opened:\s*4
 Write-Host 'GUI_SMOKE: PASS (four real local fixture submissions; fourth verification stops batch by classifier)'
}finally{
 if($null -ne $target -and -not $target.HasExited){[void]$target.CloseMainWindow()}
 Remove-Item Env:YANYUN_DESKTOP_PAYLOAD -ErrorAction SilentlyContinue
}
){
  Write-Host 'GUI_SMOKE: verified both counters by OCR'
 }else{
  Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
  $root=[System.Windows.Automation.AutomationElement]::FromHandle($target.MainWindowHandle)
  foreach($name in @('Opened: 4','Attempts: 4')){
   $condition=New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::NameProperty,$name)
   $element=$root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$condition)
   if($null -eq $element){throw ('Fixture counter not independently verified: '+$name)}
   Write-Host ('GUI_SMOKE: verified '+$name)
  }
 }
 Write-Host 'GUI_SMOKE: PASS (four real local fixture submissions; fourth verification stops batch by classifier)'
}finally{
 if($null -ne $target -and -not $target.HasExited){[void]$target.CloseMainWindow()}
 Remove-Item Env:YANYUN_DESKTOP_PAYLOAD -ErrorAction SilentlyContinue
}
