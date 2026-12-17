param([switch]$NoBrowser,[int]$Port=43831)

$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath($PSScriptRoot).TrimEnd([IO.Path]::DirectorySeparatorChar)+[IO.Path]::DirectorySeparatorChar

$token='SVKQ_DOT_V31'
$url="http://127.0.0.1:$port/"
$listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback,$port)
try {$listener.Start()} catch {
 try {
  $probe=Invoke-WebRequest -Uri ($url+'__svkq_local') -UseBasicParsing -TimeoutSec 2
  if ($probe.Content -ceq $token) { if (!$NoBrowser) { Start-Process $url }; exit 0 }
 } catch {}
 Write-Error "Port $port is in use. Close the previous game server window, then retry."
 exit 1
}
$mime=@{'.html'='text/html; charset=utf-8';'.js'='application/javascript; charset=utf-8';'.css'='text/css; charset=utf-8';'.json'='application/json; charset=utf-8';'.jpg'='image/jpeg';'.jpeg'='image/jpeg';'.png'='image/png';'.svg'='image/svg+xml';'.glb'='model/gltf-binary';'.wasm'='application/wasm';'.woff2'='font/woff2';'.webp'='image/webp';'.ttf'='font/ttf'}
function Send-Reply($stream,[string]$code,[string]$type,[byte[]]$data,[bool]$head) {
 $nl=[string][char]13+[char]10
 $headers=("HTTP/1.1 $code","Content-Type: $type","Content-Length: $($data.Length)",'Cache-Control: no-store','X-Content-Type-Options: nosniff','Connection: close','','' -join $nl)
 $a=[Text.Encoding]::ASCII.GetBytes($headers)
 $stream.Write($a,0,$a.Length)
 if (!$head -and $data.Length) { $stream.Write($data,0,$data.Length) }
 $stream.Flush()
}
try {
 Write-Host "Su Viet Kien Quoc / Dot V3.1 - $url"
 Write-Host "Keep this window open while playing. Close it to stop."
 if (!$NoBrowser) { Start-Process $url }
 while ($true) {
  $client=$listener.AcceptTcpClient()
  try {
   $stream=$client.GetStream(); $stream.ReadTimeout=2300; $stream.WriteTimeout=10000
   $buf=[Collections.Generic.List[byte]]::new()
   while ($buf.Count -lt 16384) {
    $b=$stream.ReadByte(); if ($b -lt 0) {break}
    $buf.Add([byte]$b); $n=$buf.Count
    if ($n -ge 4 -and $buf[$n-4] -eq 13 -and $buf[$n-3] -eq 10 -and $buf[$n-2] -eq 13 -and $buf[$n-1] -eq 10) {break}
   }
   $text=[Text.Encoding]::ASCII.GetString($buf.ToArray())
   if ($text -notmatch '^(GET|HEAD) (/[^ ]*) HTTP/1\.[01]\r\n') {
    Send-Reply $stream '400 Bad Request' 'text/plain' ([byte[]]@()) $true;continue
   }
   $head=$Matches[1] -eq 'HEAD'
   $address=($Matches[2] -split '[?#]',2)[0]
   if ($address -ceq '/__svkq_local') {
    Send-Reply $stream '200 OK' 'text/plain' ([Text.Encoding]::UTF8.GetBytes($token)) $head;continue
   }
   $rel=[Uri]::UnescapeDataString($address.Substring(1))
   if ($rel -eq '') { $rel='index.html' }
   if ($rel.Contains('\') -or $rel.Contains(':') -or ($rel -split '/') -contains '..') {
    Send-Reply $stream '403 Forbidden' 'text/plain' ([byte[]]@()) $head;continue
   }
   $f=[IO.Path]::GetFullPath([IO.Path]::Combine($root,$rel))
   if (!$f.StartsWith($root,[StringComparison]::OrdinalIgnoreCase) -or ![IO.File]::Exists($f)) {
    Send-Reply $stream '404 Not Found' 'text/plain' ([byte[]]@()) $head;continue
   }
   $ext=[IO.Path]::GetExtension($f).ToLowerInvariant()
   $m=$mime[$ext]; if (!$m) {$m='application/octet-stream'}
   Send-Reply $stream '200 OK' $m ([IO.File]::ReadAllBytes($f)) $head
  } catch {
   # A client may close its own socket; continue accepting browser requests.
  } finally { $client.Dispose() }
 }
} finally { $listener.Stop() }

