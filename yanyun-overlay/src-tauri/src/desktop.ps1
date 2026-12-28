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
 if($p.action -notin @('redeem','auto') -or $p.code -cnotmatch '^[A-Za-z0-9_-]{4,64}$'){throw 'Invalid request'}
 if($p.fixture -and $p.code -cnotin @('TESTSUCCESS','TESTALREADY','TESTEXPIRED','TESTUNKNOWN')){throw 'Offline test accepts only fixture codes'}
 $cal=$p.calibration
 if($p.first){Start-Sleep -Seconds 2}
 if($p.action -eq 'auto'){
  if($p.first){$reference=[pscustomobject](WindowInfo)}else{$reference=$p.reference}
  if($null -eq $reference){throw 'TARGET_MISSING'}
  [void](Guard $reference)
 }else{
 $reference=$cal.inputStart
 $w=Guard $reference
 foreach($point in @($cal.open,$cal.baseAnchor,$cal.inputEnd,$cal.submit,$cal.anchor,$cal.resultStart,$cal.resultEnd)){
  foreach($k in @('hwnd','pid','width','height')){if($point.$k -ne $reference.$k){throw 'Mixed calibration windows'}}
  [void](Position $w $point)
 }
 $inputWidth=[int]($cal.inputEnd.x-$reference.x);$inputHeight=[int]($cal.inputEnd.y-$reference.y)
 if($inputWidth -lt 40 -or $inputHeight -lt 16 -or $inputWidth*$inputHeight -gt 250000){throw 'Invalid input area'}
 if($cal.submit.x -ge $reference.x -and $cal.submit.x -le $cal.inputEnd.x -and $cal.submit.y -ge $reference.y -and $cal.submit.y -le $cal.inputEnd.y){throw 'Input and submit overlap'}
 $inputCenter=@{x=[int]($reference.x+$inputWidth/2);y=[int]($reference.y+$inputHeight/2)}
 }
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
  # Enlarge small OCR crops for clearer glyphs. This does not change click coordinates.
  if($height -le 80 -and $width*2 -le [Windows.Media.Ocr.OcrEngine]::MaxImageDimension -and $height*2 -le [Windows.Media.Ocr.OcrEngine]::MaxImageDimension){
   $larger=New-Object Drawing.Bitmap(($width*2),($height*2))
   $g=[Drawing.Graphics]::FromImage($larger)
   try{$g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic;$g.DrawImage($img,0,0,$larger.Width,$larger.Height)}
   finally{$g.Dispose();$img.Dispose()}
   $img=$larger
  }
  return (ReadBitmap $img).Text.Trim()
 }
 function ReadBitmap($img) {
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
   return $result
  } finally {if($null -ne $bitmap){$bitmap.Dispose()};$writer.Dispose();$stream.Dispose();$mem.Dispose();$img.Dispose()}
 }

 # OCR lines are transformed to bounding boxes; no screen images or full OCR text leave this process.
 function ScreenLines($reference) {
  $w=Guard $reference
  if($w.width -lt 100 -or $w.height -lt 100 -or $w.width*$w.height -gt 24000000){throw 'WINDOW_SIZE_UNSUPPORTED'}
  $max=[double][Windows.Media.Ocr.OcrEngine]::MaxImageDimension
  $scale=[Math]::Min(1.0,$max/[Math]::Max($w.width,$w.height))
  $img=Snapshot $w.left $w.top $w.width $w.height
  if($scale -lt 1){
   $resized=New-Object Drawing.Bitmap([int][Math]::Floor($w.width*$scale),[int][Math]::Floor($w.height*$scale))
   $gfx=[Drawing.Graphics]::FromImage($resized)
   try{$gfx.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic;$gfx.DrawImage($img,0,0,$resized.Width,$resized.Height)}
   finally{$gfx.Dispose();$img.Dispose()}
   $sx=$w.width/[double]$resized.Width;$sy=$w.height/[double]$resized.Height;$img=$resized
  }else{$sx=1.0;$sy=1.0}
  $r=ReadBitmap $img
  [void](Guard $reference)
  foreach($line in $r.Lines){
   $words=@($line.Words);if(-not $words.Count){continue}
   $left=[double]::PositiveInfinity;$top=[double]::PositiveInfinity;$right=0.0;$bottom=0.0
   $wordBoxes=@(foreach($word in $words){
    $rc=$word.BoundingRect
    $left=[Math]::Min($left,$rc.X*$sx);$top=[Math]::Min($top,$rc.Y*$sy)
    $right=[Math]::Max($right,($rc.X+$rc.Width)*$sx);$bottom=[Math]::Max($bottom,($rc.Y+$rc.Height)*$sy)
    @{text=$word.Text.Trim();x=[int]($rc.X*$sx);y=[int]($rc.Y*$sy);right=[int](($rc.X+$rc.Width)*$sx);bottom=[int](($rc.Y+$rc.Height)*$sy)}
   })
   @{text=($line.Text -replace '\s+',' ').Trim();x=[int]$left;y=[int]$top;right=[int]$right;bottom=[int]$bottom;words=$wordBoxes}
  }
 }
 function FindLabel($lines,$regex) {
  $hits=@($lines|Where-Object {$_.text -match $regex})
  if($hits.Count -eq 1){return $hits[0]}
  return $null
 }
 function Center($box) {return @{x=[int](($box.x+$box.right)/2);y=[int](($box.y+$box.bottom)/2)}}
 function DiscoverScreen($lines,$width,$fixture) {
  $dialog=FindLabel $lines '^(Exchange Rewards|\u5151\u6362\u5956\u52b1|\u5151\u63db\u734e\u52f5)$'
  if($dialog){
   $field=FindLabel $lines '^(Please enter the redemption code(?:, young wanderer\.?)?|Enter redemption code|\u8bf7\u8f93\u5165\u5151\u6362\u7801|\u8acb\u8f38\u5165\u5151\u63db\u78bc)$'
   if($field -and $field.y -gt $dialog.bottom){return @{stage='dialog';point=(Center $field);field=$field;dialog=$dialog}}
   return @{stage='dialog-field-missing'}
  }
  $account=FindLabel $lines '^(Account Info|\u8d26\u53f7\u4fe1\u606f|\u5e33\u865f\u8cc7\u8a0a)$'
  if($account){
   $hits=@($lines|Where-Object {$_.text -match '^(Exchange Code|\u5151\u6362\u7801|\u5151\u63db\u78bc)(?:\s*(?:>>|\u00bb))?$' -and $_.y -gt $account.bottom -and ($fixture -or $_.x -lt $width*0.65) })
   if($hits.Count -eq 1){
    $row=$hits[0]
    if($fixture){return @{stage='entry';point=(Center $row)}}
    # Prefer a recognized explicit arrow in the same row. A visible row label is the only fallback; never extrapolate an arrow location.
    $arrows=@(foreach($line in $lines){foreach($word in $line.words){
     if($word.text -match '^(>>|\u00bb)$' -and $word.x -gt $row.right -and $word.right -lt $width*0.75 -and [Math]::Abs((($word.y+$word.bottom)/2)-(($row.y+$row.bottom)/2)) -lt [Math]::Max(12,($row.bottom-$row.y))){$word}
    }})
    if($arrows.Count -eq 1){return @{stage='entry';point=(Center $arrows[0])}}
    if($arrows.Count -gt 1){return @{stage='entry-ambiguous'}}
    return @{stage='entry';point=(Center $row)}
   }
   return @{stage='entry-ambiguous'}
  }
  $other=FindLabel $lines '^(Other|\u5176\u4ed6)$'
  $display=FindLabel $lines '^(Display|\u753b\u9762|\u986f\u793a)$'
  $audio=FindLabel $lines '^(Audio|\u97f3\u9891|\u97f3\u8a0a)$'
  if($other -and $display -and $audio){return @{stage='settings-other';point=(Center $other)}}
  $settings=FindLabel $lines '^(Settings|\u8bbe\u7f6e|\u8a2d\u5b9a)$'
  $character=FindLabel $lines '^(Character|\u89d2\u8272)$'
  $shop=FindLabel $lines '^(Shop|\u5546\u57ce)$'
  if($settings -and $character -and $shop){return @{stage='menu-settings';point=(Center $settings)}}
  return @{stage='not-recognized'}
 }
 function DiscoverConfirm($lines,$field) {
  $title=FindLabel $lines '^(Exchange Rewards|\u5151\u6362\u5956\u52b1|\u5151\u63db\u734e\u52f5)$'
  $confirm=FindLabel $lines '^(Confirm|\u786e\u8ba4|\u78ba\u8a8d)$'
  if($null -eq $confirm){
   $buttons=@(foreach($line in $lines){foreach($word in $line.words){if($word.text -match '^(Confirm|\u786e\u8ba4|\u78ba\u8a8d)$'){$word}}})
   if($buttons.Count -eq 1){$confirm=$buttons[0]}
  }
  if($title -and $confirm -and $confirm.y -ge $field.y-6 -and ($confirm.y -ge $field.bottom -or $confirm.x -ge $field.right)){return (Center $confirm)}
  return $null
 }
 function ExistingResult($lines) {
  return @($lines|Where-Object {$_.text -match '(?i)\b(?:redeemed successfully|redemption successful|successfully redeemed|exchange successful|already redeemed|already used|already claimed|previously redeemed|code (?:has )?expired|expired (?:gift |redemption )?code|invalid (?:gift |redemption )?code|code is invalid|verification required|captcha|too many requests|rate limit|network error|redemption failed)\b|\u5151\u6362\u6210\u529f|\u9886\u53d6\u6210\u529f|\u5df2\u5151\u6362\u8fc7|\u5df2\u7ecf\u5151\u6362|\u5df2\u9886\u53d6\u8fc7|\u5df2\u7ecf\u9886\u53d6|\u5151\u6362\u7801\u5df2\u4f7f\u7528|\u5151\u6362\u7801(?:\u5df2\u8fc7\u671f|\u65e0\u6548|\u5df2\u5931\u6548)|\u9a8c\u8bc1\u7801|\u9a8c\u8bc1\u5931\u8d25|\u9891\u7e41|\u7f51\u7edc\u5f02\u5e38|\u5151\u6362\u5931\u8d25'}|ForEach-Object {$_.text})
 }
 function FillCode($reference,$code) {
  Chord $reference 65
  [Windows.Forms.Clipboard]::SetText([string]$code)
  Chord $reference 86
 }
 function AutoExchange($reference,$payload) {
  $w=Guard $reference
  $lines=@(ScreenLines $reference)
  $until=(Get-Date).AddSeconds(10)
  while(@(ExistingResult $lines).Count -gt 0){
   $old=@(ExistingResult $lines)
   if(($old -join ' ') -match '(?i)verification|captcha|too many|rate limit|network error|failed|\u9a8c\u8bc1|\u9891\u7e41|\u7f51\u7edc\u5f02\u5e38|\u5151\u6362\u5931\u8d25'){throw 'EXISTING_RESTRICTION'}
   if((Get-Date) -ge $until){throw 'PREVIOUS_RESULT_NOT_CLEARED'}
   Start-Sleep -Milliseconds 500;$lines=@(ScreenLines $reference)
  }
  $seen=@{}
  for($i=0;$i -lt 4;$i++){
   $target=DiscoverScreen $lines $w.width $payload.fixture
   if($target.stage -eq 'dialog-field-missing'){
    for($j=0;$j -lt 5;$j++){
     Start-Sleep -Milliseconds 400;$lines=@(ScreenLines $reference)
     $target=DiscoverScreen $lines $w.width $payload.fixture
     if($target.stage -eq 'dialog'){break}
    }
   }
   if($target.stage -eq 'dialog'){break}
   if($target.stage -notin @('entry','settings-other','menu-settings')){
    $reason='SCREEN_'+$target.stage.ToUpperInvariant()
    # Only the self-contained fixture, in a disposable hosted CI run, may log fixture OCR diagnostics.
    if($payload.fixture -and $env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted' -and $reference.title -match '^Yanyun Offline Redemption Fixture'){
     $reason+='; synthetic OCR: '+(($lines|ForEach-Object {$_.text}) -join ' | ')
    }
    throw $reason
   }
   if($seen.ContainsKey($target.stage)){throw ('TRANSITION_NOT_CONFIRMED_'+$target.stage)}
   $seen[$target.stage]=$true
   Click $reference $target.point
   # Wait for a new recognized state without repeating the click.
   for($j=0;$j -lt 5;$j++){
    Start-Sleep -Milliseconds 400;$lines=@(ScreenLines $reference)
    $next=DiscoverScreen $lines $w.width $payload.fixture
    if($next.stage -ne $target.stage -and $next.stage -in @('dialog','entry','settings-other','menu-settings')){break}
   }
  }
  if($target.stage -ne 'dialog'){throw 'DIALOG_NOT_CONFIRMED'}
  if(@(ExistingResult $lines).Count){throw 'EXISTING_RESULT_AFTER_OPEN'}
  $field=$target.field
  $start=@{x=[Math]::Max(0,$field.x-8);y=[Math]::Max(0,$field.y-8)}
  $end=@{x=[Math]::Min($w.width-1,$field.right+8);y=[Math]::Min($w.height-1,$field.bottom+8)}
  Click $reference $target.point
  FillCode $reference $payload.code
  Start-Sleep -Milliseconds 350
  $typed=''
  for($read=0;$read -lt 4;$read++){
   $typed=Ocr $start $end
   if(($typed -replace '\s','') -ceq [string]$payload.code){break}
   Start-Sleep -Milliseconds 250
  }
  if(($typed -replace '\s','') -cne [string]$payload.code){
   $reason='INPUT_NOT_VERIFIED'
   if($payload.fixture -and $env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted' -and $reference.title -match '^Yanyun Offline Redemption Fixture'){
    $reason+='; synthetic input OCR=['+$typed+']; crop='+($start.x)+','+($start.y)+'-'+($end.x)+','+($end.y)
   }
   throw $reason
  }
  $lines=@(ScreenLines $reference)
  $confirm=DiscoverConfirm $lines $field
  if($null -eq $confirm){throw 'CONFIRM_NOT_IDENTIFIED'}
  if(@(ExistingResult $lines).Count){throw 'EXISTING_RESULT_BEFORE_CONFIRM'}
  if(((Ocr $start $end) -replace '\s','') -cne [string]$payload.code){throw 'INPUT_NOT_VERIFIED'}
  Click $reference $confirm
  $deadline=(Get-Date).AddSeconds(10)
  $debug=@()
  do {
   Start-Sleep -Milliseconds 350;$lines=@(ScreenLines $reference)
   $results=@(ExistingResult $lines|Select-Object -Unique)
   if($payload.fixture -and $env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_ENVIRONMENT -eq 'github-hosted' -and $reference.title -match '^Yanyun Offline Redemption Fixture' -and $debug.Count -lt 3){$debug+=((($lines|ForEach-Object {$_.text}) -join ' | '))}
   if($results.Count -gt 1){throw 'AMBIGUOUS_NEW_RESULT'}
   if($results.Count -eq 1){
    $reply=@{observed=$true;before='';after=$results[0];window=$reference}
    if($payload.fixture){
     $a=FindLabel $lines '^Attempts:\s*[0-9]+
 }
 if($p.action -eq 'auto'){
  Reply (AutoExchange $reference $p)
  exit 0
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
;$o=FindLabel $lines '^Opened:\s*[0-9]+
 }
 if($p.action -eq 'auto'){
  Reply (AutoExchange $reference $p)
  exit 0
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

     if($a -and $o){$reply.fixtureCounts=@{attempts=$a.text;opens=$o.text}}
    }
    return $reply
   }
  }while((Get-Date) -lt $deadline)
  if($debug.Count){throw ('RESULT_NOT_VERIFIED; synthetic OCR samples: '+($debug -join ' /// '))}
  throw 'RESULT_NOT_VERIFIED'
 }
 if($p.action -eq 'auto'){
  Reply (AutoExchange $reference $p)
  exit 0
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
