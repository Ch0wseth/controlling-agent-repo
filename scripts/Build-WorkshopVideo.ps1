#!/usr/bin/env pwsh
# Copyright (c) Microsoft Corporation. All rights reserved.
# SPDX-License-Identifier: MIT
#Requires -Version 7.4
<#
.SYNOPSIS
Builds a silent walkthrough from the workshop's recorded evidence.
.PARAMETER Theme
Workshop theme number, from 02 to 06. Run prepare-workshop-videos.mjs first.
.EXAMPLE
pwsh -File scripts\Build-WorkshopVideo.ps1 -Theme 02
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('02', '03', '04', '05', '06')]
    [string]$Theme
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-WorkshopVideo {
    [CmdletBinding()]
    param([Parameter(Mandatory)][string]$Number)

    #region Inputs
    $root = Split-Path $PSScriptRoot -Parent
    $folders = @{
        '02' = '02-harnais-validation'; '03' = '03-controle-actions'
        '04' = '04-securite-droits'; '05' = '05-deploiement-automatisation'
        '06' = '06-mcp-integrations-copilot'
    }
    $themePath = Join-Path $root $folders[$Number]
    $work = Join-Path $themePath '.media-work'
    [void][IO.Directory]::CreateDirectory($work)
    $scenes = @(Get-Content -LiteralPath (Join-Path $themePath 'video\scenes.json') -Raw -Encoding utf8 | ConvertFrom-Json)
    if ($scenes.Count -eq 0) { throw 'No scenes to render.' }
    foreach ($tool in @('ffmpeg', 'ffprobe')) {
        if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is required." }
    }
    Add-Type -AssemblyName System.Drawing
    $fonts = @{
        Small = [Drawing.Font]::new('Segoe UI', 19)
        Title = [Drawing.Font]::new('Segoe UI', 32, [Drawing.FontStyle]::Bold)
        Command = [Drawing.Font]::new('Consolas', 18)
        Body = [Drawing.Font]::new('Consolas', 19)
    }
    $brushes = @{}
    foreach ($entry in @{ Text = '#e1eaf4'; Muted = '#9ab7d4'; Green = '#8de9b2'; Panel = '#0d1b2b' }.GetEnumerator()) {
        $brushes[$entry.Key] = [Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($entry.Value))
    }
    $clips = [Collections.Generic.List[string]]::new()
    $chapters = [Collections.Generic.List[string]]::new()
    $chapters.Add(';FFMETADATA1')
    $seconds = 0.0
    $temporary = Join-Path $themePath "video\demo-$Number-copilot-fr.build.mp4"
    #endregion
    try {
        #region Scene rendering
        for ($index = 0; $index -lt $scenes.Count; $index++) {
            $scene = $scenes[$index]
            if (($scene.body -split "`n").Count -gt 19 -or $scene.durationSeconds -le 0) { throw "Invalid scene: $($scene.id)" }
            $stem = Join-Path $work ('scene-{0:d3}' -f ($index + 1))
            $bitmap = [Drawing.Bitmap]::new(1920, 1080)
            $graphics = [Drawing.Graphics]::FromImage($bitmap)
            try {
                $graphics.Clear([Drawing.ColorTranslator]::FromHtml('#07111d'))
                $graphics.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
                $graphics.FillRectangle($brushes.Panel, 45, 185, 1830, 805)
                $graphics.DrawString("GITHUB COPILOT  /  $($scene.header)", $fonts.Small, $brushes.Muted, 55, 22)
                $graphics.DrawString($scene.title, $fonts.Title, $brushes.Text, 50, 72)
                $graphics.DrawString($scene.label, $fonts.Small, $brushes.Muted, 60, 142)
                $graphics.DrawString($scene.command, $fonts.Command, $brushes.Green, [Drawing.RectangleF]::new(75, 210, 1760, 105))
                $y = 330
                foreach ($line in ($scene.body -split "`n")) {
                    $graphics.DrawString($line, $fonts.Body, $brushes.Text, 75, $y)
                    $y += 31
                }
                $graphics.DrawString($scene.note, $fonts.Small, $brushes.Muted, [Drawing.RectangleF]::new(70, 937, 1760, 48))
                $footer = 'TRACES REELLES  |  SANS PISTE AUDIO  |  {0}/{1}  |  page {2}' -f ($index + 1), $scenes.Count, $scene.page
                $graphics.DrawString($footer, $fonts.Small, $brushes.Green, 55, 1020)
                $bitmap.Save("$stem.png", [Drawing.Imaging.ImageFormat]::Png)
            } finally { $graphics.Dispose(); $bitmap.Dispose() }
            & ffmpeg -nostdin -hide_banner -loglevel error -y -loop 1 -framerate 24 -i "$stem.png" `
                -c:v libx264 -preset veryfast -tune stillimage -crf 20 -pix_fmt yuv420p -threads 1 -an `
                -t ([double]$scene.durationSeconds).ToString('F3', [Globalization.CultureInfo]::InvariantCulture) "$stem.mkv"
            if ($LASTEXITCODE -ne 0) { throw "Scene encoding failed: $($scene.id)" }
            $clips.Add("file '$([IO.Path]::GetFileName("$stem.mkv"))'")
            $duration = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "$stem.mkv"
            if ($LASTEXITCODE -ne 0) { throw "Scene inspection failed: $($scene.id)" }
            $start = [int64][Math]::Round($seconds * 1000)
            $seconds += [double]::Parse($duration.Trim(), [Globalization.CultureInfo]::InvariantCulture)
            $end = [int64][Math]::Round($seconds * 1000)
            $title = $scene.title.Replace('=', '\=').Replace(';', '\;').Replace('#', '\#')
            foreach ($line in @('[CHAPTER]', 'TIMEBASE=1/1000', "START=$start", "END=$end", "title=$title")) { $chapters.Add($line) }
            Write-Host "Theme $Number : scene $($index + 1)/$($scenes.Count)"
        }
        #endregion
        #region Final assembly
        $concat = Join-Path $work 'clips.txt'
        $metadata = Join-Path $work 'chapters.txt'
        [IO.File]::WriteAllLines($concat, $clips, [Text.UTF8Encoding]::new($false))
        [IO.File]::WriteAllLines($metadata, $chapters, [Text.UTF8Encoding]::new($false))
        & ffmpeg -nostdin -hide_banner -loglevel error -y -f concat -safe 0 -i $concat -i $metadata `
            -map_metadata 1 -map_chapters 1 -c:v copy -an -movflags +faststart $temporary
        if ($LASTEXITCODE -ne 0) { throw 'Final assembly failed.' }
        Move-Item -LiteralPath $temporary -Destination (Join-Path $themePath "video\demo-$Number-copilot-fr.mp4") -Force
        Write-Host "Theme $Number : silent video complete, $seconds seconds."
        #endregion
    } finally {
        foreach ($font in $fonts.Values) { $font.Dispose() }
        foreach ($brush in $brushes.Values) { $brush.Dispose() }
        if (Test-Path -LiteralPath $temporary) { Remove-Item -LiteralPath $temporary -Force }
    }
}

if ($MyInvocation.InvocationName -ne '.') {
    try { Invoke-WorkshopVideo -Number $Theme; exit 0 }
    catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }
}
