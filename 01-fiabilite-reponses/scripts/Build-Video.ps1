[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$theme = Split-Path $PSScriptRoot -Parent
$work = Join-Path $theme '.media-work'
$video = Join-Path $theme 'video'
$scenesPath = Join-Path $work 'scenes.json'
if (-not (Test-Path -LiteralPath $scenesPath)) {
    throw 'Generer scenes.json avec prepare-video.mjs avant de creer la video.'
}
foreach ($tool in @('ffmpeg', 'ffprobe')) {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool absent du PATH." }
}
Add-Type -AssemblyName System.Drawing
$scenes = @(Get-Content -LiteralPath $scenesPath -Raw -Encoding UTF8 | ConvertFrom-Json)
$fonts = @{
    Small = New-Object System.Drawing.Font('Segoe UI', 19)
    Title = New-Object System.Drawing.Font('Segoe UI', 32, ([System.Drawing.FontStyle]::Bold))
    Command = New-Object System.Drawing.Font('Consolas', 18)
    Body = New-Object System.Drawing.Font('Consolas', 19)
}
$colors = @{
    Text = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#e1eaf4'))
    Muted = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#9ab7d4'))
    Green = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#8de9b2'))
    Panel = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#0d1b2b'))
}
$clips = @()
$chapters = @(';FFMETADATA1')
$seconds = 0.0
try {
    for ($index = 0; $index -lt $scenes.Count; $index++) {
        $scene = $scenes[$index]
        $stem = Join-Path $work ('scene-{0:d3}' -f ($index + 1))
        $png = "$stem.png"
        $clip = "$stem.mkv"
        Write-Host ('Rendu {0}/{1} : {2}' -f ($index + 1), $scenes.Count, $scene.title)
        $bitmap = New-Object System.Drawing.Bitmap(1920, 1080)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#07111d'))
            $graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
            $graphics.FillRectangle($colors.Panel, 45, 185, 1830, 805)
            $graphics.DrawString('GITHUB COPILOT  /  FIABILITE DES REPONSES', $fonts.Small, $colors.Muted, 55, 22)
            $graphics.DrawString($scene.title, $fonts.Title, $colors.Text, 50, 72)
            $graphics.DrawString($scene.label, $fonts.Small, $colors.Muted, 60, 142)
            $graphics.DrawString($scene.command, $fonts.Command, $colors.Green,
                (New-Object System.Drawing.RectangleF(75, 210, 1760, 105)))
            $y = 330
            foreach ($line in ($scene.body -split "`n")) {
                $graphics.DrawString($line, $fonts.Body, $colors.Text, 75, $y)
                $y += 31
            }
            $graphics.DrawString($scene.note, $fonts.Small, $colors.Muted,
                (New-Object System.Drawing.RectangleF(70, 937, 1760, 48)))
            $footer = 'RELECTURE DE TRACES REELLES  |  SANS VOIX OFF  |  {0}/{1}  |  page {2}' -f ($index + 1), $scenes.Count, $scene.page
            $graphics.DrawString($footer, $fonts.Small, $colors.Green, 55, 1020)
            $bitmap.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
            $graphics.Dispose()
            $bitmap.Dispose()
        }
        $duration = [double]$scene.durationSeconds
        if ($duration -le 0) { throw "Duree de scene invalide : $($scene.id)" }
        & ffmpeg -nostdin -hide_banner -loglevel error -y -loop 1 -framerate 24 -i $png `
            -c:v libx264 -preset veryfast -tune stillimage -crf 20 -pix_fmt yuv420p `
            -threads 2 -an -t $duration.ToString('F3', [Globalization.CultureInfo]::InvariantCulture) $clip
        if ($LASTEXITCODE -ne 0) { throw "Encodage echoue : $clip" }
        $clips += "file '$([IO.Path]::GetFileName($clip))'"
        $encodedDuration = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $clip
        if ($LASTEXITCODE -ne 0) { throw "Lecture du segment impossible : $clip" }
        $duration = [double]::Parse($encodedDuration.Trim(), [Globalization.CultureInfo]::InvariantCulture)
        $start = [int64][Math]::Round($seconds * 1000)
        $seconds += $duration
        $end = [int64][Math]::Round($seconds * 1000)
        $title = $scene.title.Replace('=', '\=').Replace(';', '\;').Replace('#', '\#')
        $chapters += @('[CHAPTER]', 'TIMEBASE=1/1000', "START=$start", "END=$end", "title=$title")
    }
    $concat = Join-Path $work 'clips.txt'
    $metadata = Join-Path $work 'chapters.txt'
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [IO.File]::WriteAllLines($concat, $clips, $utf8)
    [IO.File]::WriteAllLines($metadata, $chapters, $utf8)
    $temporary = Join-Path $video 'demo-fiabilite-copilot-fr.build.mp4'
    $output = Join-Path $video 'demo-fiabilite-copilot-fr.mp4'
    & ffmpeg -nostdin -hide_banner -loglevel error -y -f concat -safe 0 -i $concat -i $metadata `
        -map_metadata 1 -map_chapters 1 -c:v copy -an -movflags +faststart $temporary
    if ($LASTEXITCODE -ne 0) { throw 'Assemblage final echoue.' }
    Move-Item -LiteralPath $temporary -Destination $output -Force
    Write-Host ('Video muette creee : {0} ({1:N1} secondes), sans piste audio' -f $output, $seconds)
} finally {
    foreach ($font in $fonts.Values) { $font.Dispose() }
    foreach ($brush in $colors.Values) { $brush.Dispose() }
}
