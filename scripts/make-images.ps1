# Renders QRaft's PNG icons and Open Graph preview images with
# System.Drawing (Windows PowerShell 5.1). The geometry matches
# public/logo-mark.svg (64x64 design grid).
#   powershell -ExecutionPolicy Bypass -File scripts/make-images.ps1
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$pub = Join-Path $root 'public'
$og = Join-Path $pub 'og'
New-Item -ItemType Directory -Force $og | Out-Null

function C([string]$hex) { [System.Drawing.ColorTranslator]::FromHtml($hex) }

function RoundRect([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  if ($r -le 0) { $p.AddRectangle((New-Object System.Drawing.RectangleF $x, $y, $w, $h)); return $p }
  $d = 2 * $r
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function BgBrush([float]$x, [float]$y, [float]$w, [float]$h) {
  New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.RectangleF $x, $y, $w, $h), (C '#1f1c18'), (C '#2a2621'), 45
}

# Foreground of the mark: three finder eyes, sails, mast and raft.
function DrawGlyph($g) {
  $white = New-Object System.Drawing.SolidBrush (C '#f3ede1')
  foreach ($o in @(@(10, 10), @(36, 10), @(10, 36))) {
    $ring = RoundRect $o[0] $o[1] 18 18 5
    $ring.AddPath((RoundRect ($o[0] + 4) ($o[1] + 4) 10 10 2), $false)
    $ring.FillMode = 'Alternate'
    $g.FillPath($white, $ring)
    $g.FillPath($white, (RoundRect ($o[0] + 6.5) ($o[1] + 6.5) 5 5 1.2))
  }
  $sail = New-Object System.Drawing.Drawing2D.GraphicsPath
  $sail.AddPolygon([System.Drawing.PointF[]]@((New-Object System.Drawing.PointF 46, 33), (New-Object System.Drawing.PointF 56, 47), (New-Object System.Drawing.PointF 46, 47)))
  $g.FillPath((New-Object System.Drawing.SolidBrush (C '#c8401f')), $sail)
  $jib = New-Object System.Drawing.Drawing2D.GraphicsPath
  $jib.AddPolygon([System.Drawing.PointF[]]@((New-Object System.Drawing.PointF 44, 37), (New-Object System.Drawing.PointF 44, 47), (New-Object System.Drawing.PointF 37, 47)))
  $g.FillPath((New-Object System.Drawing.SolidBrush (C '#0093c9')), $jib)
  $g.FillRectangle($white, 44, 33, 2, 15)
  $raft = New-Object System.Drawing.Drawing2D.GraphicsPath
  $raft.AddPolygon([System.Drawing.PointF[]]@((New-Object System.Drawing.PointF 35, 49), (New-Object System.Drawing.PointF 57, 49), (New-Object System.Drawing.PointF 54.5, 54), (New-Object System.Drawing.PointF 37.5, 54)))
  $g.FillPath($white, $raft)
}

function NewCanvas([int]$w, [int]$h) {
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.TextRenderingHint = 'AntiAliasGridFit'
  return @($bmp, $g)
}

function Icon([int]$size, [string]$file, [bool]$fullBleed, [float]$glyphScale) {
  $bmp, $g = NewCanvas $size $size
  $s = $size / 64.0
  $g.ScaleTransform($s, $s)
  if ($fullBleed) { $g.FillRectangle((BgBrush 0 0 64 64), 0, 0, 64, 64) }
  else { $g.FillPath((BgBrush 0 0 64 64), (RoundRect 0 0 64 64 14)) }
  $g.TranslateTransform(32, 32)
  $g.ScaleTransform($glyphScale, $glyphScale)
  $g.TranslateTransform(-33, -32)
  DrawGlyph $g
  $bmp.Save((Join-Path $pub $file), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

Icon 192 'icon-192.png' $false 1.0
Icon 512 'icon-512.png' $false 1.0
Icon 512 'icon-maskable-512.png' $true 0.72
Icon 180 'apple-touch-icon.png' $true 0.85

# Open Graph images (1200x630), one per page.
$pages = @(
  @('home', 'Free QR codes that never expire', 'No sign-up, no tracking, verified to scan'),
  @('url-qr-code-generator', 'URL QR code generator', 'A direct link, no redirect, never expires'),
  @('text-qr-code-generator', 'Text QR code generator', 'Any text, readable offline'),
  @('wifi-qr-code-generator', 'Wi-Fi QR code generator', 'Guests join in one scan'),
  @('vcard-qr-code-generator', 'Contact card QR code', 'vCard for business cards and badges'),
  @('email-qr-code-generator', 'Email QR code generator', 'Opens a pre-filled email'),
  @('sms-qr-code-generator', 'SMS QR code generator', 'Opens a pre-filled text message'),
  @('phone-qr-code-generator', 'Phone number QR code', 'Call in one scan'),
  @('calendar-event-qr-code-generator', 'Calendar event QR code', 'Add an event in one scan'),
  @('location-qr-code-generator', 'Location QR code', 'Open a map at exact coordinates'),
  @('scan-qr-code', 'Scan QR codes safely', 'Look-alike link warnings, never auto-opens'),
  @('batch-qr-code-generator', 'Batch QR codes from CSV', 'Hundreds of verified codes in a ZIP'),
  @('privacy-and-data', 'Privacy and your data', 'Everything stays on your device')
)
foreach ($p in $pages) {
  $bmp, $g = NewCanvas 1200 630
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush (New-Object System.Drawing.Rectangle 0, 0, 1200, 630), (C '#1b1a18'), (C '#2c2722'), 30
  $g.FillRectangle($bg, 0, 0, 1200, 630)
  $state = $g.Save()
  $g.TranslateTransform(80, 84)
  $g.ScaleTransform(2.1, 2.1)
  $g.FillPath((BgBrush 0 0 64 64), (RoundRect 0 0 64 64 14))
  DrawGlyph $g
  $g.Restore($state)
  $white = New-Object System.Drawing.SolidBrush (C '#f3ede1')
  $teal = New-Object System.Drawing.SolidBrush (C '#ff8a66')
  $soft = New-Object System.Drawing.SolidBrush (C '#d9cfbb')
  $brandFont = New-Object System.Drawing.Font 'Rockwell Extra Bold', 46, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $g.DrawString('QR', $brandFont, $white, 236, 110)
  $qrW = $g.MeasureString('QR', $brandFont).Width
  $g.DrawString('aft', $brandFont, $teal, 236 + $qrW - 14, 110)
  $titleFont = New-Object System.Drawing.Font 'Rockwell Extra Bold', 68, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $subFont = New-Object System.Drawing.Font 'Courier New', 36, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
  $smallFont = New-Object System.Drawing.Font 'Courier New', 28, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
  $g.DrawString($p[1], $titleFont, $white, (New-Object System.Drawing.RectangleF 76, 262, 1080, 190))
  $g.DrawString($p[2], $subFont, $soft, 80, 448)
  $pill = RoundRect 80 520 720 60 30
  $g.FillPath((New-Object System.Drawing.SolidBrush (C '#b8361a')), $pill)
  $dot = [string][char]0x00B7
  $g.DrawString("Free  $dot  No sign-up  $dot  Never expires", $smallFont, $white, 106, 531)
  $bmp.Save((Join-Path $og "$($p[0]).png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
Write-Output 'Images written.'
