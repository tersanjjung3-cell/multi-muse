$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$rootDir = Split-Path -Parent $PSScriptRoot
$assetsDir = Join-Path $rootDir 'assets'
New-Item -ItemType Directory -Force -Path $assetsDir | Out-Null

function New-MuseBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear([System.Drawing.Color]::Transparent)

  $pad = [float]($size * 0.06)
  $rectSize = [float]($size - $pad * 2)
  $radius = [float]($size * 0.24)

  # Rounded square path
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $radius * 2
  $path.AddArc($pad, $pad, $d, $d, 180, 90)
  $path.AddArc($pad + $rectSize - $d, $pad, $d, $d, 270, 90)
  $path.AddArc($pad + $rectSize - $d, $pad + $rectSize - $d, $d, $d, 0, 90)
  $path.AddArc($pad, $pad + $rectSize - $d, $d, $d, 90, 90)
  $path.CloseFigure()

  # Violet -> Indigo gradient background
  $p1 = New-Object System.Drawing.PointF($pad, $pad)
  $p2 = New-Object System.Drawing.PointF([float]($pad + $rectSize), [float]($pad + $rectSize))
  $c1 = [System.Drawing.Color]::FromArgb(255, 139, 92, 246)
  $c2 = [System.Drawing.Color]::FromArgb(255, 79, 70, 229)
  $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($p1, $p2, $c1, $c2)
  $g.FillPath($bgBrush, $path)

  # Subtle glossy border
  $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(75, 255, 255, 255), [Math]::Max(1, [float]($size * 0.02)))
  $g.DrawPath($borderPen, $path)

  # Stylized "M" ribbon path representing Multi Muse
  $mPenWidth = [Math]::Max(2.0, [float]($size * 0.115))
  $mPen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, $mPenWidth)
  $mPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $mPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $mPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

  $mPoints = [System.Drawing.PointF[]]@(
    (New-Object System.Drawing.PointF([float]($size * 0.26), [float]($size * 0.72))),
    (New-Object System.Drawing.PointF([float]($size * 0.26), [float]($size * 0.34))),
    (New-Object System.Drawing.PointF([float]($size * 0.50), [float]($size * 0.56))),
    (New-Object System.Drawing.PointF([float]($size * 0.74), [float]($size * 0.34))),
    (New-Object System.Drawing.PointF([float]($size * 0.74), [float]($size * 0.72)))
  )
  $g.DrawLines($mPen, $mPoints)

  # Small multi-agent orbit dots at top-right & bottom-center
  $dotRadius = [float]($size * 0.055)
  $cyanBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 52, 211, 153))
  $amberBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 251, 191, 36))
  $g.FillEllipse($cyanBrush, [float]($size * 0.72 - $dotRadius), [float]($size * 0.20 - $dotRadius), $dotRadius * 2, $dotRadius * 2)
  $g.FillEllipse($amberBrush, [float]($size * 0.50 - $dotRadius * 0.85), [float]($size * 0.76 - $dotRadius * 0.85), $dotRadius * 1.7, $dotRadius * 1.7)

  $cyanBrush.Dispose()
  $amberBrush.Dispose()
  $mPen.Dispose()
  $borderPen.Dispose()
  $bgBrush.Dispose()
  $path.Dispose()
  $g.Dispose()
  return $bmp
}

# Save 256x256 PNG
$pngPath = Join-Path $assetsDir 'icon.png'
$bmp256 = New-MuseBitmap 256
$bmp256.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp256.Dispose()

# Package multi-resolution PNG frames into standard ICO
$sizes = @(16, 32, 48, 256)
$frames = @()
foreach ($sz in $sizes) {
  $b = New-MuseBitmap $sz
  $ms = New-Object System.IO.MemoryStream
  $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $frames += ,@($sz, $ms.ToArray())
  $ms.Dispose()
  $b.Dispose()
}

$icoPath = Join-Path $assetsDir 'icon.ico'
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)

# ICONDIR header: reserved(0), type(1=icon), count
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$frames.Count)

$offset = 6 + (16 * $frames.Count)
foreach ($frame in $frames) {
  $sz = [int]$frame[0]
  $bytes = [byte[]]$frame[1]
  $dim = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }
  $bw.Write($dim)              # width
  $bw.Write($dim)              # height
  $bw.Write([byte]0)           # color count
  $bw.Write([byte]0)           # reserved
  $bw.Write([uint16]1)         # planes
  $bw.Write([uint16]32)        # bit count
  $bw.Write([uint32]$bytes.Length)
  $bw.Write([uint32]$offset)
  $offset += $bytes.Length
}

foreach ($frame in $frames) {
  $bw.Write([byte[]]$frame[1])
}

$bw.Flush()
$bw.Dispose()
$fs.Dispose()

Write-Output "Generated $pngPath and $icoPath"
