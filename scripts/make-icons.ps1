Add-Type -AssemblyName System.Drawing

$ink = [System.Drawing.Color]::FromArgb(255, 0x12, 0x21, 0x2E)
$gold = [System.Drawing.Color]::FromArgb(255, 0xD8, 0xB4, 0x72)
$goldDark = [System.Drawing.Color]::FromArgb(255, 0xB9, 0x8B, 0x3E)

$outDir = "C:\Users\sacha\Documents\Claude\App Répartition Epargne\icons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-Icon {
    param(
        [int]$size,
        [string]$path,
        [bool]$maskable,
        [bool]$rounded
    )

    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit

    $bgBrush = New-Object System.Drawing.SolidBrush $ink

    if ($rounded -and -not $maskable) {
        $radius = [int]($size * 0.22)
        $path2 = New-Object System.Drawing.Drawing2D.GraphicsPath
        $d = $radius * 2
        $path2.AddArc(0, 0, $d, $d, 180, 90)
        $path2.AddArc($size - $d, 0, $d, $d, 270, 90)
        $path2.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
        $path2.AddArc(0, $size - $d, $d, $d, 90, 90)
        $path2.CloseFigure()
        $g.FillPath($bgBrush, $path2)
    } else {
        $g.FillRectangle($bgBrush, 0, 0, $size, $size)
    }

    # subtle radial-ish accent: a soft gold ring
    $ringPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(60, $goldDark.R, $goldDark.G, $goldDark.B)), ([Math]::Max(1, $size * 0.01))
    $ringMargin = $size * 0.14
    $g.DrawEllipse($ringPen, $ringMargin, $ringMargin, $size - 2*$ringMargin, $size - 2*$ringMargin)

    [single]$fontSize = $size * ($(if($maskable){0.30}else{0.36}))
    $font = New-Object System.Drawing.Font("Georgia", $fontSize, [System.Drawing.FontStyle]::Bold)
    $textBrush = New-Object System.Drawing.SolidBrush $gold
    $text = "GL"
    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $rect = New-Object System.Drawing.RectangleF 0, 0, $size, $size
    $g.DrawString($text, $font, $textBrush, $rect, $format)

    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
}

New-Icon -size 512 -path (Join-Path $outDir "icon-512.png") -maskable $false -rounded $true
New-Icon -size 512 -path (Join-Path $outDir "icon-512-maskable.png") -maskable $true -rounded $false
New-Icon -size 192 -path (Join-Path $outDir "icon-192.png") -maskable $false -rounded $true
New-Icon -size 180 -path (Join-Path $outDir "icon-180.png") -maskable $false -rounded $true
New-Icon -size 32 -path (Join-Path $outDir "favicon-32.png") -maskable $false -rounded $true

Write-Output "Icons generated."
