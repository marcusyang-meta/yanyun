$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
function Reply($data) { [Console]::WriteLine(($data | ConvertTo-Json -Compress -Depth 8)) }
try {
 $p = $env:YANYUN_DESKTOP_PAYLOAD | ConvertFrom-Json
 if($p.fixture -isnot [bool]){throw 'Missing explicit target mode'}
 Add-Type -AssemblyName System.Drawing,System.Windows.Forms,System.Runtime.WindowsRuntime
 Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Desktop {
 [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X,Y; }
 [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left,Top,Right,Bottom; }
 [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
 [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr w,out RECT r);
 [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr w,ref POINT p);
 [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
 [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr w,uint flag);
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr w,out uint pid);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr w,System.Text.StringBuilder title,int max);
 [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
 [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int key);
 [DllImport("user32.dll")] public static extern void mouse_event(uint flags,uint dx,uint dy,uint data,UIntPtr extra);
 [DllImport("user32.dll")] public static extern void keybd_event(byte vk,byte scan,uint flags,UIntPtr extra);
}
'@
 [void][Desktop]::SetThreadDpiAwarenessContext([IntPtr](-4))
 function WindowInfo {
  $w=[Desktop]::GetForegroundWindow()
  if($w -eq [IntPtr]::Zero){throw 'No foreground window'}
  $title=New-Object System.Text.StringBuilder 512
  [void][Desktop]::GetWindowText($w,$title,$title.Capacity)
  # Limit to the game or deliberately named offline test window.
  $isFixture = $title.ToString() -match 'Yanyun Offline Redemption Fixture'
  if($p.fixture){
   if(-not $isFixture){throw 'Offline test requires the supplied fixture window'}
  } elseif($isFixture -or $title.ToString() -notmatch 'Where\s*Winds\s*Meet|\u71d5\u4e91\u5341\u516d\u58f0'){
   throw 'Open the game redemption window first'
  }
  [uint32]$processId=0
  [void][Desktop]::GetWindowThreadProcessId($w,[ref]$processId)
  $rect=New-Object Desktop+RECT
  $origin=New-Object Desktop+POINT
  if(-not [Desktop]::GetClientRect($w,[ref]$rect) -or -not [Desktop]::ClientToScreen($w,[ref]$origin)){throw 'Window not available'}
  return @{hwnd=$w.ToInt64();pid=[long]$processId;title=$title.ToString();width=$rect.Right;height=$rect.Bottom;left=$origin.X;top=$origin.Y}
 }
 function Guard($reference) {
  if(([Desktop]::GetAsyncKeyState(27) -band 0x8000) -ne 0){throw 'Stopped with Escape'}
  $w=WindowInfo
  foreach($k in @('hwnd','pid','width','height')){if($w[$k] -ne $reference.$k){throw 'Window/focus/size changed; stopped'}}
  return $w
 }
 function Position($w,$point) {
  if($point.x -lt 0 -or $point.y -lt 0 -or $point.x -ge $w.width -or $point.y -ge $w.height){throw 'Point outside client'}
  $pos=New-Object Desktop+POINT;$pos.X=$w.left+[int]$point.x;$pos.Y=$w.top+[int]$point.y
  if([Desktop]::GetAncestor([Desktop]::WindowFromPoint($pos),2).ToInt64() -ne $w.hwnd){throw 'Point is obstructed; stopped'}
  return $pos
 }
 function Snapshot($x,$y,$width,$height) {
  $img=New-Object System.Drawing.Bitmap($width,$height)
  $gfx=[Drawing.Graphics]::FromImage($img)
  try{$gfx.CopyFromScreen($x,$y,0,0,$img.Size);return ,$img}
  catch{$img.Dispose();throw}
  finally{$gfx.Dispose()}
 }
 function Signature($w,$point,$requireTexture=$true) {
  $pos=Position $w $point
  if($point.x -lt 32 -or $point.y -lt 32 -or ($point.x+32) -ge $w.width -or ($point.y+32) -ge $w.height){throw 'Anchor too close to edge'}
  $img=Snapshot ($pos.X-32) ($pos.Y-32) 65 65
  try {
   $rgb=New-Object System.Collections.Generic.List[int]
   for($y=0;$y -lt 9;$y++){for($x=0;$x -lt 9;$x++){
    $c=$img.GetPixel($x*8,$y*8);$rgb.Add(($c.R -shl 16) -bor ($c.G -shl 8) -bor $c.B)
   }}
   if($requireTexture -and ($rgb | Select-Object -Unique | Measure-Object).Count -lt 5){throw 'Featureless screen anchor; choose a stable visible title'}
   return ,$rgb.ToArray()
  } finally {$img.Dispose()}
 }
 function AnchorMatches($w,$point) {
  $sig=Signature $w $point $false
  if($point.signature.Count -ne 81){throw 'Missing visual calibration'}
  $sum=0
  for($i=0;$i -lt 81;$i++){
   foreach($shift in @(0,8,16)){ $sum += [Math]::Abs((($sig[$i] -shr $shift) -band 255)-(([int]$point.signature[$i] -shr $shift)-band 255)) }
  }
  return ($sum/243) -le 20
 }
 function GuardButton($w,$point) {
  if(-not (AnchorMatches $w $point)){throw 'Redemption screen changed; stopped'}
 }
 # Re-open the dialog only from the separately calibrated entry screen.
 # No guessed coordinates, no retries of the open click or confirm click.
 function EnsureDialog($reference,$cal) {
  $w=Guard $reference
  if(AnchorMatches $w $cal.anchor){return}
  if(-not (AnchorMatches $w $cal.baseAnchor)){throw 'Neither calibrated screen is visible; stopped'}
  Click $reference $cal.open
  for($i=0;$i -lt 15;$i++){
   Start-Sleep -Milliseconds 200
   $w=Guard $reference
   if(AnchorMatches $w $cal.anchor){return}
  }
  throw 'Exchange dialog did not open; stopped'
 }
 function Click($reference,$point) {
  $w=Guard $reference;$pos=Position $w $point
  if(-not [Desktop]::SetCursorPos($pos.X,$pos.Y)){throw 'Cannot position cursor'}
  Start-Sleep -Milliseconds 90
  $w=Guard $reference;[void](Position $w $point)
  [Desktop]::mouse_event(2,0,0,0,[UIntPtr]::Zero)
  [Desktop]::mouse_event(4,0,0,0,[UIntPtr]::Zero)
 }
 function Chord($reference,[byte]$key) {
  [void](Guard $reference)
  [Desktop]::keybd_event(17,0,0,[UIntPtr]::Zero)
  try {
   [void](Guard $reference)
   [Desktop]::keybd_event($key,0,0,[UIntPtr]::Zero)
   [Desktop]::keybd_event($key,0,2,[UIntPtr]::Zero)
  } finally {[Desktop]::keybd_event(17,0,2,[UIntPtr]::Zero)}
 }
 if($p.action -eq 'capture'){
  if($p.step -notin @('open','baseAnchor','inputStart','inputEnd','submit','anchor','resultStart','resultEnd')){throw 'Invalid calibration step'}
  Start-Sleep -Seconds 5
  $w=WindowInfo
  $cursor=New-Object Desktop+POINT
  if(-not [Desktop]::GetCursorPos([ref]$cursor)){throw 'Cursor unavailable'}
  $w.x=$cursor.X-$w.left;$w.y=$cursor.Y-$w.top
  [void](Position $w $w)
  if($p.step -in @('anchor','baseAnchor')){$w.signature=Signature $w $w}
  Reply $w
  exit 0
 }
 if($p.action -ne 'redeem' -or $p.code -cnotmatch '^[A-Za-z0-9_-]{4,64}$'){throw 'Invalid request'}
 if($p.fixture -and $p.code -cnotin @('TESTSUCCESS','TESTALREADY','TESTEXPIRED','TESTUNKNOWN')){throw 'Offline test accepts only fixture codes'}
 $cal=$p.calibration;$reference=$cal.inputStart
 if($p.first){Start-Sleep -Seconds 5}
 $w=Guard $reference
 foreach($point in @($cal.open,$cal.baseAnchor,$cal.inputEnd,$cal.submit,$cal.anchor,$cal.resultStart,$cal.resultEnd)){
  foreach($k in @('hwnd','pid','width','height')){if($point.$k -ne $reference.$k){throw 'Mixed calibration windows'}}
  [void](Position $w $point)
 }
 $inputWidth=[int]($cal.inputEnd.x-$reference.x);$inputHeight=[int]($cal.inputEnd.y-$reference.y)
 if($inputWidth -lt 40 -or $inputHeight -lt 16 -or $inputWidth*$inputHeight -gt 250000){throw 'Invalid input area'}
 if($cal.submit.x -ge $reference.x -and $cal.submit.x -le $cal.inputEnd.x -and $cal.submit.y -ge $reference.y -and $cal.submit.y -le $cal.inputEnd.y){throw 'Input and submit overlap'}
 $inputCenter=@{x=[int]($reference.x+$inputWidth/2);y=[int]($reference.y+$inputHeight/2)}
 # Built-in Windows OCR, local-only. The in-memory image stream is never uploaded.
 [Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] > $null
 [Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime] > $null
 [Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime] > $null
 [Windows.Storage.Streams.DataWriter,Windows.Storage.Streams,ContentType=WindowsRuntime] > $null
 [Windows.Graphics.Imaging.SoftwareBitmap,Windows.Foundation,ContentType=WindowsRuntime] > $null
 [Windows.Graphics.Imaging.BitmapPixelFormat,Windows.Foundation,ContentType=WindowsRuntime] > $null
 [Windows.Graphics.Imaging.BitmapAlphaMode,Windows.Foundation,ContentType=WindowsRuntime] > $null
 [Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime] > $null
 $engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
 if($null -eq $engine){throw 'Windows OCR language unavailable'}
 $asTask=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'} | Select-Object -First 1
 if($null -eq $asTask){throw 'Windows OCR async support unavailable'}
 function Await($operation,$type) {
  $task=$asTask.MakeGenericMethod($type).Invoke($null,@($operation))
  if(-not $task.Wait(5000)){throw 'OCR timed out'}
  return $task.Result
 }
 function Ocr($start,$end) {
  $w=Guard $reference
  $a=Position $w $start;[void](Position $w $end)
  $width=[int]($end.x-$start.x);$height=[int]($end.y-$start.y)
  if($width -lt 40 -or $height -lt 16 -or $width*$height -gt 2000000){throw 'Invalid OCR area'}
  $img=Snapshot $a.X $a.Y $width $height
  $mem=New-Object IO.MemoryStream
  $stream=[Windows.Storage.Streams.InMemoryRandomAccessStream]::new()
  $writer=[Windows.Storage.Streams.DataWriter]::new($stream)
  $bitmap=$null
  try {
   $img.Save($mem,[Drawing.Imaging.ImageFormat]::Bmp)
   $writer.WriteBytes($mem.ToArray())
   [void](Await ($writer.StoreAsync()) ([uint32]))
   [void]$writer.DetachStream();$stream.Seek(0)
   $decoder=Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
   $bitmap=Await ($decoder.GetSoftwareBitmapAsync([Windows.Graphics.Imaging.BitmapPixelFormat]::Bgra8,[Windows.Graphics.Imaging.BitmapAlphaMode]::Ignore)) ([Windows.Graphics.Imaging.SoftwareBitmap])
   $result=Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
   return $result.Text.Trim()
  } finally {if($null -ne $bitmap){$bitmap.Dispose()};$writer.Dispose();$stream.Dispose();$mem.Dispose();$img.Dispose()}
 }
 # An existing toast must disappear before a new code may be submitted.
 $before=Ocr $cal.resultStart $cal.resultEnd
 function StopForRestriction($text) {
 if($text -match 'captcha|verification|too many|try again|rate limit|network|failed|\u9a8c\u8bc1\u7801|\u9a8c\u8bc1\u5931\u8d25|\u9891\u7e41|\u7a0d\u540e|\u7f51\u7edc\u5f02\u5e38|\u5151\u6362\u5931\u8d25'){throw 'Existing restriction/error prompt; stopped'}
 }
 StopForRestriction $before
 $deadline=(Get-Date).AddSeconds(8)
 while($before -and (Get-Date) -lt $deadline){
  Start-Sleep -Milliseconds 500;$before=Ocr $cal.resultStart $cal.resultEnd;StopForRestriction $before
 }
 if($before){throw 'Previous result did not clear'}
 EnsureDialog $reference $cal
 if(Ocr $cal.resultStart $cal.resultEnd){throw 'Result area not empty after opening the exchange dialog; stopped'}
 $w=Guard $reference;GuardButton $w $cal.anchor
 Click $reference $inputCenter
 Chord $reference 65
 [Windows.Forms.Clipboard]::SetText([string]$p.code)
 Chord $reference 86
 Start-Sleep -Milliseconds 300
 $typed=Ocr $cal.inputStart $cal.inputEnd
 if(($typed -replace '\s','') -cne [string]$p.code){throw 'Input OCR could not confirm the exact code; no submit'}
 $w=Guard $reference;GuardButton $w $cal.anchor
 Click $reference $cal.submit
 $until=(Get-Date).AddSeconds(10)
 do {
  Start-Sleep -Milliseconds 350
  $after=Ocr $cal.resultStart $cal.resultEnd
  if($after -and $after -ne $before -and $after -match 'redeem|expired|claimed|successful|invalid|\u5151\u6362|\u9886\u53d6|\u5df2\u4f7f\u7528|error|failed|verification|captcha|network|\u9891\u7e41|\u7f51\u7edc|\u9a8c\u8bc1\u7801'){
   Reply @{observed=$true;before=$before;after=$after};exit 0
  }
 }while((Get-Date) -lt $until)
 Reply @{observed=$false;reason='No new readable redemption result; check in-game status before continuing'}
} catch {Reply @{observed=$false;reason=$_.Exception.Message};exit 0}
