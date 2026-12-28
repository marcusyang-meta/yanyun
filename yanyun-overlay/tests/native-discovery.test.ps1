# Actual PowerShell visual selection logic with synthetic labels, and real WinRT OCR on static pixels.
# No foreground capture, desktop activation, clipboard write, or mouse/keyboard input.
$ErrorActionPreference='Stop'
$path=(Resolve-Path "$PSScriptRoot/../src-tauri/src/desktop.ps1").Path
$tokens=$null;$errors=$null
$ast=[System.Management.Automation.Language.Parser]::ParseFile($path,[ref]$tokens,[ref]$errors)
if($errors.Count){throw 'Native parse failed'}
$names=@('FindLabel','Center','DiscoverScreen','DiscoverConfirm','ExistingResult','AutoExchange','Await','ReadBitmap','ScreenLines')
foreach($name in $names){
 $defs=@($ast.FindAll({param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst]},$true)|Where-Object {$_.Name -eq $name})
 if($defs.Count -ne 1){throw "Missing or ambiguous function $name"}
 . ([ScriptBlock]::Create($defs[0].Extent.Text))
}
function Box($text,$x,$y,$right,$bottom){return @{text=$text;x=$x;y=$y;right=$right;bottom=$bottom;words=@()}}
$account=Box 'Account Info' 80 90 250 120
$entry=Box 'Exchange Code' 80 175 260 205
$rightHeader=Box 'Exchange Code' 850 90 1050 120
$title=Box 'Exchange Rewards' 480 220 800 260
$field=Box 'Enter redemption code' 410 320 790 350
$confirm=Box 'Confirm' 590 430 710 460
if((DiscoverScreen @($account,$entry,$rightHeader) 1280 $false).stage -ne 'entry'){throw 'Expected one left-side entry'}
if((DiscoverScreen @($account,$entry,(Box 'Exchange Code' 120 235 300 265)) 1280 $false).stage -ne 'entry-ambiguous'){throw 'Duplicated entry should stop'}
if((DiscoverScreen @($title,$field) 1280 $false).stage -ne 'dialog'){throw 'Dialog field not detected'}
if((DiscoverScreen @($title) 1280 $false).stage -ne 'dialog-field-missing'){throw 'Missing placeholder should stop'}
if($null -eq (DiscoverConfirm @($title,$confirm) $field)){throw 'Confirm not discovered'}
if($null -ne (DiscoverConfirm @($title,$confirm,(Box 'Confirm' 900 500 980 540)) $field)){throw 'Duplicate confirmation should stop'}
if((DiscoverScreen @((Box 'Settings' 100 100 200 150)) 1280 $false).stage -ne 'not-recognized'){throw 'Unknown screen should stop'}
if(@(ExistingResult @((Box 'Enter the exchange code for rewards' 10 10 200 30))).Count -ne 0){throw 'Help text must not be a result'}
Write-Host '8 synthetic native discovery checks passed'
# Real static OCR through the production bitmap/line functions.
Add-Type -AssemblyName System.Drawing,System.Windows.Forms,System.Runtime.WindowsRuntime
[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] > $null
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime] > $null
[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime] > $null
[Windows.Storage.Streams.DataWriter,Windows.Storage.Streams,ContentType=WindowsRuntime] > $null
[Windows.Graphics.Imaging.SoftwareBitmap,Windows.Foundation,ContentType=WindowsRuntime] > $null
[Windows.Graphics.Imaging.BitmapPixelFormat,Windows.Foundation,ContentType=WindowsRuntime] > $null
[Windows.Graphics.Imaging.BitmapAlphaMode,Windows.Foundation,ContentType=WindowsRuntime] > $null
[Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime] > $null
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if($null -eq $engine){throw 'OCR language unavailable on test runner'}
$asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'} | Select-Object -First 1
$script:staticPage='base'
function Guard($reference){return @{width=1280;height=800;left=0;top=0}}
function Snapshot($x,$y,$width,$height){
 $img=New-Object Drawing.Bitmap($width,$height)
 $g=[Drawing.Graphics]::FromImage($img)
 $font=New-Object Drawing.Font('Arial',32,[Drawing.FontStyle]::Regular)
 try{
  $g.Clear([Drawing.Color]::White)
  if($script:staticPage -eq 'base'){
   $g.DrawString('Account Info',$font,[Drawing.Brushes]::Black,[single]80,[single]80)
   $g.DrawString('Exchange Code',$font,[Drawing.Brushes]::Black,[single]80,[single]175)
  }else{
   $g.DrawString('Exchange Rewards',$font,[Drawing.Brushes]::Black,[single]420,[single]150)
   $g.DrawString('Enter redemption code',$font,[Drawing.Brushes]::Black,[single]410,[single]300)
   $g.DrawString('Confirm',$font,[Drawing.Brushes]::Black,[single]575,[single]440)
  }
 }finally{$font.Dispose();$g.Dispose()}
 return ,$img
}
$base=DiscoverScreen @(ScreenLines @{}) 1280 $true
if($base.stage -ne 'entry'){throw ('Static OCR entry failed: '+$base.stage)}
$script:staticPage='dialog'
$lines=@(ScreenLines @{})
$modal=DiscoverScreen $lines 1280 $true
if($modal.stage -ne 'dialog'){throw ('Static OCR modal failed: '+$modal.stage)}
if($null -eq (DiscoverConfirm $lines $modal.field)){throw 'Static OCR confirm failed'}
Write-Host '3 static bitmap OCR discovery checks passed on Windows'
# Exercise the real automatic workflow with simulated changing labels and mocked inputs.
$script:stage='base';$script:clicks=0;$script:filled=$null;$script:receipt=$null
function ScreenLines($reference) {
 if($script:stage -eq 'base'){return @($account,$entry)}
 if($script:stage -eq 'unknown'){return @()}
 if($script:stage -eq 'dialog'){return @($title,$field,$confirm)}
 if($script:stage -eq 'result'){return @((Box 'Redeemed successfully' 400 500 850 530))}
}
function Click($reference,$point){$script:clicks++;if($script:stage -eq 'base'){$script:stage='dialog'}elseif($script:stage -eq 'dialog' -and $point.y -ge $confirm.y){$script:stage='result'}}
function FillCode($reference,$code){$script:filled=$code}
function Ocr($start,$end){return $script:filled}
function Start-Sleep{param([int]$Milliseconds)}
$reply=AutoExchange @{} @{fixture=$true;code='TESTSUCCESS'}
if(-not $reply.observed -or $reply.after -ne 'Redeemed successfully' -or $script:clicks -ne 3 -or $script:filled -ne 'TESTSUCCESS'){throw 'Synthetic end-to-end automatic workflow failed'}
$script:stage='unknown';$script:clicks=0;$script:filled=$null;$err=$null
try{AutoExchange @{} @{fixture=$true;code='TESTSUCCESS'}}catch{$err=$_.Exception.Message}
if($null -eq $err -or $script:clicks -ne 0 -or $null -ne $script:filled){throw 'Unknown target must lead to zero input'}
Write-Host '2 synthetic native end-to-end checks passed including unknown target zero input'
