# Encoding: UTF-8 BOM

# ─── Default Ziele ────────────────────────────────────────────────────────────
function Get-DefaultZiele {
    return @(
        @{ Id="perf-1"; System="Performance"; Name="G1: Drive SAP Services Portfolio"; Weight=50; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="perf-2"; System="Performance"; Name="G2: Drive Innovation Adoption";    Weight=15; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="perf-3"; System="Performance"; Name="G3: Learning & Knowledge Sharing"; Weight=35; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-1";   System="T2"; Name="1. Teilprojekt-Ergebnisverantwortung ubernehmen";      Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-2";   System="T2"; Name="2. Eigenstandig ohne standige Rucksprachen arbeiten";  Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-3";   System="T2"; Name="3. Regelmagige Projektstatusupdates liefern";          Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-4";   System="T2"; Name="4. Kundenanforderung in Losungsansatz ubersetzen";     Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-5";   System="T2"; Name="5. Prozessverbesserung vorschlagen und umsetzen";      Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-6";   System="T2"; Name="6. Kollaborative Beziehungen aufbauen";                Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-7";   System="T2"; Name="7. Konstruktives Feedback kommunizieren und annehmen"; Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-8";   System="T2"; Name="8. Kundenseitiges Element eigenstandig liefern";       Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-9";   System="T2"; Name="9. Tool-Kompetenz vertiefen (MANDI, FELIPE, BTM)";    Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-10";  System="T2"; Name="10. Branchen-/Technologietrends zeigen";              Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-11";  System="T2"; Name="11. AI-/Procurement-AI-Lernpfade + BTM nutzen";       Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-12";  System="T2"; Name="12. Zertifizierung aufrechterhalten";                 Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-13";  System="T2"; Name="13. Interne Knowledge-Sharing-Session halten";        Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-14";  System="T2"; Name="14. Angrenzendes Themengebiet erlernen";              Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
        @{ Id="t2-15";  System="T2"; Name="15. Onboarding-/interne Dokumentation verbessern";    Weight=0; LinkedThemen=@(); LinkedSections=@(); Notes="" }
    )
}

# ─── Settings window state ────────────────────────────────────────────────────
$script:settingsWindow   = $null
$script:editAccent       = "#5599FF"
$script:editThemenConfig = @{}
$script:editZiele        = @()

# ─── Helper: brush from hex string ────────────────────────────────────────────
function New-Brush { param([string]$Hex)
    try { return New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString($Hex)) }
    catch { return New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.Colors]::Transparent) }
}

# ─── Helper: small icon button ────────────────────────────────────────────────
function New-SettingsIconBtn {
    param([string]$Content, [int]$Col)
    $btn                     = New-Object System.Windows.Controls.Button
    $btn.Content             = $Content
    $btn.FontSize            = 9
    $btn.Background          = "Transparent"
    $btn.Foreground          = "#777777"
    $btn.BorderThickness     = [System.Windows.Thickness]::new(0)
    $btn.Cursor              = "Hand"
    $btn.VerticalAlignment   = "Center"
    $btn.HorizontalAlignment = "Center"
    $btn.Padding             = [System.Windows.Thickness]::new(2)
    [System.Windows.Controls.Grid]::SetColumn($btn, $Col)
    return $btn
}

# ─── Tab 1: Farbe ─────────────────────────────────────────────────────────────
function Build-ColorTab {
    $scroll = New-Object System.Windows.Controls.ScrollViewer
    $scroll.VerticalScrollBarVisibility = "Auto"

    $sp        = New-Object System.Windows.Controls.StackPanel
    $sp.Margin = [System.Windows.Thickness]::new(4, 8, 4, 4)

    $hdr            = New-Object System.Windows.Controls.TextBlock
    $hdr.Text       = "Akzentfarbe"
    $hdr.FontSize   = 12
    $hdr.FontWeight = "SemiBold"
    $hdr.Foreground = "#AAAAAA"
    $hdr.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 10)
    $sp.Children.Add($hdr) | Out-Null

    $presetLbl          = New-Object System.Windows.Controls.TextBlock
    $presetLbl.Text     = "Voreinstellungen:"
    $presetLbl.FontSize = 11
    $presetLbl.Foreground = "#777777"
    $presetLbl.Margin   = [System.Windows.Thickness]::new(0, 0, 0, 6)
    $sp.Children.Add($presetLbl) | Out-Null

    $swatchWrap        = New-Object System.Windows.Controls.WrapPanel
    $swatchWrap.Margin = [System.Windows.Thickness]::new(0, 0, 0, 14)
    $sp.Children.Add($swatchWrap) | Out-Null

    # Hex input row
    $hexGrid = New-Object System.Windows.Controls.Grid
    $hexGrid.Margin = [System.Windows.Thickness]::new(0, 0, 0, 12)
    $hgc1 = New-Object System.Windows.Controls.ColumnDefinition; $hgc1.Width = [System.Windows.GridLength]::Auto
    $hgc2 = New-Object System.Windows.Controls.ColumnDefinition; $hgc2.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $hgc3 = New-Object System.Windows.Controls.ColumnDefinition; $hgc3.Width = [System.Windows.GridLength]::Auto
    $hexGrid.ColumnDefinitions.Add($hgc1); $hexGrid.ColumnDefinitions.Add($hgc2); $hexGrid.ColumnDefinitions.Add($hgc3)

    $hexLbl                    = New-Object System.Windows.Controls.TextBlock
    $hexLbl.Text               = "Hex:"
    $hexLbl.Foreground         = "#AAAAAA"
    $hexLbl.FontSize           = 12
    $hexLbl.VerticalAlignment  = "Center"
    $hexLbl.Margin             = [System.Windows.Thickness]::new(0, 0, 8, 0)
    [System.Windows.Controls.Grid]::SetColumn($hexLbl, 0)

    $hexBorder                  = New-Object System.Windows.Controls.Border
    $hexBorder.Background       = New-Brush "#2A2A2A"
    $hexBorder.CornerRadius     = [System.Windows.CornerRadius]::new(4)
    $hexBorder.BorderBrush      = New-Brush "#555555"
    $hexBorder.BorderThickness  = [System.Windows.Thickness]::new(1)
    [System.Windows.Controls.Grid]::SetColumn($hexBorder, 1)

    $hexInput                          = New-Object System.Windows.Controls.TextBox
    $hexInput.Background               = "Transparent"
    $hexInput.Foreground               = "#EEEEEE"
    $hexInput.FontSize                 = 12
    $hexInput.BorderThickness          = [System.Windows.Thickness]::new(0)
    $hexInput.Padding                  = [System.Windows.Thickness]::new(8, 4, 8, 4)
    $hexInput.VerticalContentAlignment = "Center"
    $hexInput.MaxLength                = 7
    $hexBorder.Child                   = $hexInput

    $previewSwatch              = New-Object System.Windows.Controls.Border
    $previewSwatch.Width        = 28
    $previewSwatch.Height       = 28
    $previewSwatch.CornerRadius = [System.Windows.CornerRadius]::new(4)
    $previewSwatch.Margin       = [System.Windows.Thickness]::new(8, 0, 0, 0)
    [System.Windows.Controls.Grid]::SetColumn($previewSwatch, 2)

    $hexGrid.Children.Add($hexLbl)       | Out-Null
    $hexGrid.Children.Add($hexBorder)    | Out-Null
    $hexGrid.Children.Add($previewSwatch)| Out-Null
    $sp.Children.Add($hexGrid) | Out-Null

    $prevLbl            = New-Object System.Windows.Controls.TextBlock
    $prevLbl.Text       = "Vorschau (Abschnitt-Header):"
    $prevLbl.FontSize   = 11
    $prevLbl.Foreground = "#777777"
    $prevLbl.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 4)
    $sp.Children.Add($prevLbl) | Out-Null

    $previewLabel            = New-Object System.Windows.Controls.TextBlock
    $previewLabel.Text       = "HEUTE (3)"
    $previewLabel.FontSize   = 11
    $previewLabel.FontWeight = "Bold"
    $previewLabel.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 16)
    $sp.Children.Add($previewLabel) | Out-Null

    $scroll.Content = $sp

    # Wire swatches
    $presets = @("#5599FF","#FF6B6B","#4ECDC4","#7B68EE","#66BB6A","#FFD93D","#FF4444")
    foreach ($hex in $presets) {
        $btn                 = New-Object System.Windows.Controls.Button
        $btn.Width           = 28
        $btn.Height          = 28
        $btn.Margin          = [System.Windows.Thickness]::new(0, 0, 6, 6)
        $btn.Background      = New-Brush $hex
        $btn.BorderThickness = [System.Windows.Thickness]::new(2)
        $btn.BorderBrush     = New-Brush "#00000000"
        $btn.Cursor          = "Hand"
        $btn.ToolTip         = $hex
        $btn.Tag             = $hex

        $capturedHex    = $hex
        $capturedInput  = $hexInput
        $capturedSwatch = $previewSwatch
        $capturedLabel  = $previewLabel
        $capturedWrap   = $swatchWrap
        $btn.Add_Click({
            $script:editAccent         = $capturedHex
            $capturedInput.Text        = $capturedHex
            $capturedSwatch.Background = New-Brush $capturedHex
            $capturedLabel.Foreground  = New-Brush $capturedHex
            foreach ($child in $capturedWrap.Children) {
                $child.BorderBrush = New-Brush (if ($child.Tag -eq $capturedHex) { "#FFFFFF" } else { "#00000000" })
            }
        }.GetNewClosure())

        $swatchWrap.Children.Add($btn) | Out-Null
    }

    $hexInput.Text = $script:editAccent
    try {
        $previewSwatch.Background = New-Brush $script:editAccent
        $previewLabel.Foreground  = New-Brush $script:editAccent
    } catch {}

    $capturedSwatch2 = $previewSwatch
    $capturedLabel2  = $previewLabel
    $hexInput.Add_TextChanged({
        $h = $hexInput.Text.Trim()
        if ($h -match "^#[0-9A-Fa-f]{6}$") {
            try {
                $capturedSwatch2.Background = New-Brush $h
                $capturedLabel2.Foreground  = New-Brush $h
                $script:editAccent          = $h
            } catch {}
        }
    }.GetNewClosure())

    return $scroll
}

# ─── Tab 2: Themen ────────────────────────────────────────────────────────────
function Rebuild-ThemenTab {
    param($ThemenList, [array]$OrderedNames)
    $ThemenList.Children.Clear()

    foreach ($thema in $OrderedNames) {
        $cfg      = $script:editThemenConfig[$thema]
        $isHidden = -not $cfg.Visible
        $color    = $cfg.Color

        $outer = New-Object System.Windows.Controls.StackPanel

        $row        = New-Object System.Windows.Controls.Grid
        $row.Margin = [System.Windows.Thickness]::new(0, 2, 0, 2)
        $row.Height = 32

        foreach ($w in @(24, 24, 28, 0, 28)) {
            $cd = New-Object System.Windows.Controls.ColumnDefinition
            $cd.Width = if ($w -eq 0) { [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star) } `
                        else { [System.Windows.GridLength]::new($w) }
            $row.ColumnDefinitions.Add($cd) | Out-Null
        }

        $upBtn = New-SettingsIconBtn -Content [string][char]0x25B2 -Col 0
        $dnBtn = New-SettingsIconBtn -Content [string][char]0x25BC -Col 1

        $eyeContent         = if ($isHidden) { "○" } else { "●" }
        $eyeBtn             = New-SettingsIconBtn -Content $eyeContent -Col 2
        $eyeBtn.Foreground  = if ($isHidden) { "#555555" } else { "#AAAAAA" }

        $nameTb                   = New-Object System.Windows.Controls.TextBlock
        $nameTb.Text              = $thema
        $nameTb.Foreground        = if ($isHidden) { "#555555" } else { "#CCCCCC" }
        $nameTb.FontSize          = 12
        $nameTb.VerticalAlignment = "Center"
        $nameTb.Margin            = [System.Windows.Thickness]::new(6, 0, 4, 0)
        [System.Windows.Controls.Grid]::SetColumn($nameTb, 3)

        $swatchBg            = if ($color -ne "") { try { New-Brush $color } catch { New-Brush "#2A2A2A" } } else { New-Brush "#2A2A2A" }
        $swatchBtn           = New-Object System.Windows.Controls.Button
        $swatchBtn.Width             = 22
        $swatchBtn.Height            = 22
        $swatchBtn.VerticalAlignment = "Center"
        $swatchBtn.BorderThickness   = [System.Windows.Thickness]::new(1)
        $swatchBtn.BorderBrush       = New-Brush "#555555"
        $swatchBtn.Cursor            = "Hand"
        $swatchBtn.ToolTip           = "Farbe waehlen"
        $swatchBtn.Tag               = $thema
        $swatchBtn.Background        = $swatchBg
        [System.Windows.Controls.Grid]::SetColumn($swatchBtn, 4)

        # Inline color picker (collapsed)
        $cpRow            = New-Object System.Windows.Controls.Grid
        $cpRow.Visibility = "Collapsed"
        $cpRow.Margin     = [System.Windows.Thickness]::new(28, 2, 0, 4)
        $cpc1 = New-Object System.Windows.Controls.ColumnDefinition; $cpc1.Width = [System.Windows.GridLength]::Auto
        $cpc2 = New-Object System.Windows.Controls.ColumnDefinition; $cpc2.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
        $cpc3 = New-Object System.Windows.Controls.ColumnDefinition; $cpc3.Width = [System.Windows.GridLength]::Auto
        $cpRow.ColumnDefinitions.Add($cpc1); $cpRow.ColumnDefinitions.Add($cpc2); $cpRow.ColumnDefinitions.Add($cpc3)

        $cpLbl                  = New-Object System.Windows.Controls.TextBlock
        $cpLbl.Text             = "Hex:"
        $cpLbl.Foreground       = "#777777"
        $cpLbl.FontSize         = 11
        $cpLbl.VerticalAlignment= "Center"
        $cpLbl.Margin           = [System.Windows.Thickness]::new(0, 0, 6, 0)
        [System.Windows.Controls.Grid]::SetColumn($cpLbl, 0)

        $cpInput                  = New-Object System.Windows.Controls.TextBox
        $cpInput.Text             = $color
        $cpInput.Background       = New-Brush "#2A2A2A"
        $cpInput.Foreground       = "#EEEEEE"
        $cpInput.BorderBrush      = New-Brush "#555555"
        $cpInput.BorderThickness  = [System.Windows.Thickness]::new(1)
        $cpInput.FontSize         = 11
        $cpInput.Padding          = [System.Windows.Thickness]::new(6, 2, 6, 2)
        [System.Windows.Controls.Grid]::SetColumn($cpInput, 1)

        $cpClear                  = New-Object System.Windows.Controls.Button
        $cpClear.Content          = "X"
        $cpClear.Background       = "Transparent"
        $cpClear.Foreground       = "#AA4444"
        $cpClear.BorderThickness  = [System.Windows.Thickness]::new(0)
        $cpClear.FontSize         = 10
        $cpClear.Cursor           = "Hand"
        $cpClear.Padding          = [System.Windows.Thickness]::new(6, 2, 0, 2)
        [System.Windows.Controls.Grid]::SetColumn($cpClear, 2)

        $cpRow.Children.Add($cpLbl)   | Out-Null
        $cpRow.Children.Add($cpInput) | Out-Null
        $cpRow.Children.Add($cpClear) | Out-Null

        $capturedCpRow = $cpRow
        $swatchBtn.Add_Click({
            $capturedCpRow.Visibility = if ($capturedCpRow.Visibility -eq "Visible") { "Collapsed" } else { "Visible" }
        }.GetNewClosure())

        $capturedThema  = $thema
        $capturedSwatch = $swatchBtn
        $cpInput.Add_TextChanged({
            $h = $cpInput.Text.Trim()
            if ($h -match "^#[0-9A-Fa-f]{6}$") {
                try {
                    $capturedSwatch.Background = New-Brush $h
                    $script:editThemenConfig[$capturedThema].Color = $h
                } catch {}
            }
        }.GetNewClosure())

        $capturedThema2  = $thema
        $capturedSwatch2 = $swatchBtn
        $capturedCpInput = $cpInput
        $cpClear.Add_Click({
            $capturedCpInput.Text = ""
            $capturedSwatch2.Background = New-Brush "#2A2A2A"
            $script:editThemenConfig[$capturedThema2].Color = ""
        }.GetNewClosure())

        $capturedThema3 = $thema
        $capturedName   = $nameTb
        $capturedEye    = $eyeBtn
        $eyeBtn.Add_Click({
            $cfg3 = $script:editThemenConfig[$capturedThema3]
            if ($cfg3.Visible) {
                $cfg3.Visible            = $false
                $capturedEye.Content     = "○"
                $capturedEye.Foreground  = "#555555"
                $capturedName.Foreground = "#555555"
            } else {
                $cfg3.Visible            = $true
                $capturedEye.Content     = "●"
                $capturedEye.Foreground  = "#AAAAAA"
                $capturedName.Foreground = "#CCCCCC"
            }
        }.GetNewClosure())

        $capturedThema4 = $thema
        $capturedList   = $ThemenList
        $upBtn.Add_Click({
            $ordered = @()
            foreach ($child in $capturedList.Children) {
                if ($child -is [System.Windows.Controls.StackPanel] -and $null -ne $child.Tag) { $ordered += $child.Tag }
            }
            $idx = [System.Array]::IndexOf($ordered, $capturedThema4)
            if ($idx -gt 0) {
                $tmp = $ordered[$idx - 1]; $ordered[$idx - 1] = $ordered[$idx]; $ordered[$idx] = $tmp
                Rebuild-ThemenTab -ThemenList $capturedList -OrderedNames $ordered
            }
        }.GetNewClosure())

        $dnBtn.Add_Click({
            $ordered = @()
            foreach ($child in $capturedList.Children) {
                if ($child -is [System.Windows.Controls.StackPanel] -and $null -ne $child.Tag) { $ordered += $child.Tag }
            }
            $idx = [System.Array]::IndexOf($ordered, $capturedThema4)
            if ($idx -ge 0 -and $idx -lt ($ordered.Count - 1)) {
                $tmp = $ordered[$idx + 1]; $ordered[$idx + 1] = $ordered[$idx]; $ordered[$idx] = $tmp
                Rebuild-ThemenTab -ThemenList $capturedList -OrderedNames $ordered
            }
        }.GetNewClosure())

        foreach ($ctrl in @($upBtn, $dnBtn, $eyeBtn, $nameTb, $swatchBtn)) {
            $row.Children.Add($ctrl) | Out-Null
        }

        $outer.Tag = $thema
        $outer.Children.Add($row)   | Out-Null
        $outer.Children.Add($cpRow) | Out-Null
        $ThemenList.Children.Add($outer) | Out-Null
    }
}

function Build-ThemenTab {
    $mainGrid = New-Object System.Windows.Controls.Grid
    $gr1 = New-Object System.Windows.Controls.RowDefinition; $gr1.Height = [System.Windows.GridLength]::Auto
    $gr2 = New-Object System.Windows.Controls.RowDefinition; $gr2.Height = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $gr3 = New-Object System.Windows.Controls.RowDefinition; $gr3.Height = [System.Windows.GridLength]::Auto
    $mainGrid.RowDefinitions.Add($gr1); $mainGrid.RowDefinitions.Add($gr2); $mainGrid.RowDefinitions.Add($gr3)
    $mainGrid.Margin = [System.Windows.Thickness]::new(0, 8, 0, 0)

    $hdr            = New-Object System.Windows.Controls.TextBlock
    $hdr.Text       = "Themen-Chips konfigurieren"
    $hdr.FontSize   = 12
    $hdr.FontWeight = "SemiBold"
    $hdr.Foreground = "#AAAAAA"
    $hdr.Margin     = [System.Windows.Thickness]::new(4, 0, 4, 8)
    [System.Windows.Controls.Grid]::SetRow($hdr, 0)

    $scroll = New-Object System.Windows.Controls.ScrollViewer
    $scroll.VerticalScrollBarVisibility = "Auto"
    [System.Windows.Controls.Grid]::SetRow($scroll, 1)

    $themenList        = New-Object System.Windows.Controls.StackPanel
    $themenList.Margin = [System.Windows.Thickness]::new(4, 0, 4, 0)
    $scroll.Content    = $themenList

    $footerTb              = New-Object System.Windows.Controls.TextBlock
    $footerTb.Text         = "●/○ = ein-/ausblenden   Farbfeld = eigene Chip-Farbe"
    $footerTb.FontSize     = 10
    $footerTb.Foreground   = "#555555"
    $footerTb.TextWrapping = "Wrap"
    $footerTb.Margin       = [System.Windows.Thickness]::new(4, 6, 4, 0)
    [System.Windows.Controls.Grid]::SetRow($footerTb, 2)

    $mainGrid.Children.Add($hdr)      | Out-Null
    $mainGrid.Children.Add($scroll)   | Out-Null
    $mainGrid.Children.Add($footerTb) | Out-Null

    $todos     = Parse-Todos -FilePath $todosFile
    $rawThemen = Parse-Themen -FilePath $todosFile -AllTasks $todos.AllTasks
    $allNames  = @($rawThemen | ForEach-Object { $_.Thema })

    $orderedNames = @()
    foreach ($n in $allNames) {
        if (-not $script:editThemenConfig.ContainsKey($n)) {
            $script:editThemenConfig[$n] = @{ Visible=$true; Color="" }
        }
        $orderedNames += $n
    }

    Rebuild-ThemenTab -ThemenList $themenList -OrderedNames $orderedNames
    return $mainGrid
}

# ─── Tab 3: Ziele ─────────────────────────────────────────────────────────────
function New-ZielCard {
    param($Ziel, [array]$ThemenNames, [array]$FilteredSections, $AllTodos, $ZieleList)

    $linkedDone = 0; $linkedTotal = 0; $seen = @{}
    foreach ($sec in $Ziel.LinkedSections) {
        foreach ($t in $AllTodos.AllTasks.Values) {
            if ($t.Section -eq $sec -and -not $seen.ContainsKey($t.Number)) {
                $seen[$t.Number] = $true; $linkedTotal++
                if ($t.IsDone) { $linkedDone++ }
            }
        }
    }

    $outer                  = New-Object System.Windows.Controls.Border
    $outer.Background       = New-Brush "#1A2020"
    $outer.BorderBrush      = New-Brush "#333333"
    $outer.BorderThickness  = [System.Windows.Thickness]::new(1)
    $outer.CornerRadius     = [System.Windows.CornerRadius]::new(4)
    $outer.Margin           = [System.Windows.Thickness]::new(0, 0, 0, 6)
    $outer.Padding          = [System.Windows.Thickness]::new(10, 8, 10, 8)

    $cardSP = New-Object System.Windows.Controls.StackPanel

    # Header row
    $hdrGrid        = New-Object System.Windows.Controls.Grid
    $hdrGrid.Cursor = "Hand"
    foreach ($w in @(0, 1, 0, 0)) {
        $hc = New-Object System.Windows.Controls.ColumnDefinition
        $hc.Width = if ($w -eq 1) { [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star) } else { [System.Windows.GridLength]::Auto }
        $hdrGrid.ColumnDefinitions.Add($hc) | Out-Null
    }

    $badgeBg  = if ($Ziel.System -eq "Performance") { "#3A3A00" } elseif ($Ziel.System -eq "T2") { "#1A1A3A" } else { "#002A2A" }
    $badgeTxt = if ($Ziel.System -eq "Performance") { "PERF" }    elseif ($Ziel.System -eq "T2") { "T2" }      else { "?" }
    $badgeFg  = if ($Ziel.System -eq "Performance") { "#FFD93D" } elseif ($Ziel.System -eq "T2") { "#7B68EE" } else { "#5599FF" }

    $badge                   = New-Object System.Windows.Controls.Border
    $badge.Background        = New-Brush $badgeBg
    $badge.CornerRadius      = [System.Windows.CornerRadius]::new(3)
    $badge.Padding           = [System.Windows.Thickness]::new(5, 2, 5, 2)
    $badge.Margin            = [System.Windows.Thickness]::new(0, 0, 8, 0)
    $badge.VerticalAlignment = "Center"
    $badgeTb                 = New-Object System.Windows.Controls.TextBlock
    $badgeTb.Text            = $badgeTxt
    $badgeTb.FontSize        = 9
    $badgeTb.Foreground      = $badgeFg
    $badge.Child             = $badgeTb
    [System.Windows.Controls.Grid]::SetColumn($badge, 0)

    $nameTb                   = New-Object System.Windows.Controls.TextBlock
    $nameTb.Text              = $Ziel.Name
    $nameTb.Foreground        = "#CCCCCC"
    $nameTb.FontSize          = 11
    $nameTb.TextWrapping      = "Wrap"
    $nameTb.VerticalAlignment = "Center"
    [System.Windows.Controls.Grid]::SetColumn($nameTb, 1)

    $progTb                   = New-Object System.Windows.Controls.TextBlock
    $progTb.Text              = if ($linkedTotal -gt 0) { "$linkedDone/$linkedTotal" } else { "" }
    $progTb.FontSize          = 10
    $progTb.Foreground        = if ($linkedTotal -gt 0 -and $linkedDone -eq $linkedTotal) { "#66BB6A" } else { "#888888" }
    $progTb.VerticalAlignment = "Center"
    $progTb.Margin            = [System.Windows.Thickness]::new(8, 0, 4, 0)
    [System.Windows.Controls.Grid]::SetColumn($progTb, 2)

    $arrowTb                   = New-Object System.Windows.Controls.TextBlock
    $arrowTb.Text              = [string][char]0x25B8
    $arrowTb.FontSize          = 9
    $arrowTb.Foreground        = "#666666"
    $arrowTb.VerticalAlignment = "Center"
    [System.Windows.Controls.Grid]::SetColumn($arrowTb, 3)

    $hdrGrid.Children.Add($badge)   | Out-Null
    $hdrGrid.Children.Add($nameTb)  | Out-Null
    $hdrGrid.Children.Add($progTb)  | Out-Null
    $hdrGrid.Children.Add($arrowTb) | Out-Null
    $cardSP.Children.Add($hdrGrid)  | Out-Null

    # Collapsible body
    $body            = New-Object System.Windows.Controls.StackPanel
    $body.Margin     = [System.Windows.Thickness]::new(0, 8, 0, 0)
    $body.Visibility = "Collapsed"

    if ($Ziel.System -eq "Performance" -and $Ziel.Weight -gt 0) {
        $wTb            = New-Object System.Windows.Controls.TextBlock
        $wTb.Text       = "Gewichtung: $($Ziel.Weight)%"
        $wTb.Foreground = "#777777"; $wTb.FontSize = 10
        $wTb.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 8)
        $body.Children.Add($wTb) | Out-Null
    }

    # Linked Themen
    $tLbl            = New-Object System.Windows.Controls.TextBlock
    $tLbl.Text       = "Verknuepfte Themen:"; $tLbl.Foreground = "#777777"; $tLbl.FontSize = 10
    $tLbl.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 4)
    $body.Children.Add($tLbl) | Out-Null
    $tWrap        = New-Object System.Windows.Controls.WrapPanel
    $tWrap.Margin = [System.Windows.Thickness]::new(0, 0, 0, 8)
    foreach ($thema in $ThemenNames) {
        $cb           = New-Object System.Windows.Controls.CheckBox
        $cb.Content   = $thema; $cb.Foreground = "#AAAAAA"; $cb.FontSize = 11
        $cb.IsChecked = $Ziel.LinkedThemen -contains $thema
        $cb.Margin    = [System.Windows.Thickness]::new(0, 2, 12, 2)
        $capturedZ = $Ziel; $capturedT = $thema
        $cb.Add_Checked({   if ($capturedZ.LinkedThemen -notcontains $capturedT) { $capturedZ.LinkedThemen = @($capturedZ.LinkedThemen) + @($capturedT) } }.GetNewClosure())
        $cb.Add_Unchecked({ $capturedZ.LinkedThemen = @($capturedZ.LinkedThemen | Where-Object { $_ -ne $capturedT }) }.GetNewClosure())
        $tWrap.Children.Add($cb) | Out-Null
    }
    $body.Children.Add($tWrap) | Out-Null

    # Linked Sections
    $sLbl            = New-Object System.Windows.Controls.TextBlock
    $sLbl.Text       = "Verknuepfte Projektabschnitte:"; $sLbl.Foreground = "#777777"; $sLbl.FontSize = 10
    $sLbl.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 4)
    $body.Children.Add($sLbl) | Out-Null
    $sWrap        = New-Object System.Windows.Controls.WrapPanel
    $sWrap.Margin = [System.Windows.Thickness]::new(0, 0, 0, 8)
    foreach ($sec in $FilteredSections) {
        $cb           = New-Object System.Windows.Controls.CheckBox
        $cb.Content   = $sec; $cb.Foreground = "#AAAAAA"; $cb.FontSize = 11
        $cb.IsChecked = $Ziel.LinkedSections -contains $sec
        $cb.Margin    = [System.Windows.Thickness]::new(0, 2, 12, 2)
        $capturedZ2 = $Ziel; $capturedS = $sec
        $cb.Add_Checked({   if ($capturedZ2.LinkedSections -notcontains $capturedS) { $capturedZ2.LinkedSections = @($capturedZ2.LinkedSections) + @($capturedS) } }.GetNewClosure())
        $cb.Add_Unchecked({ $capturedZ2.LinkedSections = @($capturedZ2.LinkedSections | Where-Object { $_ -ne $capturedS }) }.GetNewClosure())
        $sWrap.Children.Add($cb) | Out-Null
    }
    $body.Children.Add($sWrap) | Out-Null

    # Progress bar
    if ($linkedTotal -gt 0) {
        $barOuter              = New-Object System.Windows.Controls.Border
        $barOuter.Background   = New-Brush "#333333"
        $barOuter.Height       = 4
        $barOuter.CornerRadius = [System.Windows.CornerRadius]::new(2)
        $barOuter.Margin       = [System.Windows.Thickness]::new(0, 0, 0, 8)
        $barInner              = New-Object System.Windows.Controls.Border
        $barInner.Background   = New-Brush (if ($linkedDone -eq $linkedTotal) { "#66BB6A" } else { "#5599FF" })
        $barInner.CornerRadius = [System.Windows.CornerRadius]::new(2)
        $barInner.HorizontalAlignment = "Left"
        $capturedPct = [math]::Round(($linkedDone / [math]::Max(1, $linkedTotal)) * 100)
        $capturedBar = $barInner
        $barOuter.Add_SizeChanged({ $capturedBar.Width = ($barOuter.ActualWidth * $capturedPct / 100) }.GetNewClosure())
        $barOuter.Child = $barInner
        $body.Children.Add($barOuter) | Out-Null
    }

    # Notes
    $nLbl            = New-Object System.Windows.Controls.TextBlock
    $nLbl.Text       = "Notizen:"; $nLbl.Foreground = "#777777"; $nLbl.FontSize = 10
    $nLbl.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 2)
    $nBox                 = New-Object System.Windows.Controls.TextBox
    $nBox.Text            = $Ziel.Notes
    $nBox.AcceptsReturn   = $true
    $nBox.Background      = New-Brush "#2A2A2A"
    $nBox.Foreground      = "#EEEEEE"
    $nBox.BorderBrush     = New-Brush "#555555"
    $nBox.BorderThickness = [System.Windows.Thickness]::new(1)
    $nBox.FontSize        = 11
    $nBox.Padding         = [System.Windows.Thickness]::new(6, 4, 6, 4)
    $nBox.MinHeight       = 40
    $nBox.TextWrapping    = "Wrap"
    $nBox.Margin          = [System.Windows.Thickness]::new(0, 0, 0, 8)
    $capturedZ3 = $Ziel
    $nBox.Add_TextChanged({ $capturedZ3.Notes = $nBox.Text }.GetNewClosure())
    $body.Children.Add($nLbl) | Out-Null
    $body.Children.Add($nBox) | Out-Null

    if ($Ziel.System -eq "Custom") {
        $delBtn                     = New-Object System.Windows.Controls.Button
        $delBtn.Content             = "Ziel entfernen"
        $delBtn.Background          = "Transparent"
        $delBtn.Foreground          = "#AA4444"
        $delBtn.BorderThickness     = [System.Windows.Thickness]::new(0)
        $delBtn.FontSize            = 10
        $delBtn.Cursor              = "Hand"
        $delBtn.HorizontalAlignment = "Left"
        $capturedZ4   = $Ziel
        $capturedList = $ZieleList
        $delBtn.Add_Click({
            $script:editZiele = @($script:editZiele | Where-Object { $_.Id -ne $capturedZ4.Id })
            Rebuild-ZieleTab -ZieleList $capturedList
        }.GetNewClosure())
        $body.Children.Add($delBtn) | Out-Null
    }

    $capturedBody  = $body
    $capturedArrow = $arrowTb
    $hdrGrid.Add_MouseLeftButtonDown({
        param($s, $e)
        if ($capturedBody.Visibility -eq "Visible") {
            $capturedBody.Visibility = "Collapsed"
            $capturedArrow.Text      = [string][char]0x25B8
        } else {
            $capturedBody.Visibility = "Visible"
            $capturedArrow.Text      = [string][char]0x25BE
        }
        $e.Handled = $true
    }.GetNewClosure())

    $cardSP.Children.Add($body) | Out-Null
    $outer.Child = $cardSP
    return $outer
}

function Rebuild-ZieleTab {
    param($ZieleList)
    $ZieleList.Children.Clear()

    $todos        = Parse-Todos -FilePath $todosFile
    $rawThemen    = Parse-Themen -FilePath $todosFile -AllTasks $todos.AllTasks
    $themenNames  = @($rawThemen | ForEach-Object { $_.Thema })
    $allSections  = @($todos.AllTasks.Values | ForEach-Object { $_.Section } | Select-Object -Unique | Sort-Object)
    $filteredSecs = @($allSections | Where-Object { $_ -notlike "Heute*" -and $_ -ne "Themen" -and $_ -ne "" })

    $t2Stufe1  = @("t2-1","t2-2","t2-3","t2-4","t2-5")
    $t2Stufe2  = @("t2-6","t2-7","t2-8","t2-9","t2-10")
    $perfGroup = @(); $stufe1Group = @(); $stufe2Group = @(); $stufe3Group = @(); $customGroup = @()

    foreach ($z in $script:editZiele) {
        if     ($z.System -eq "Performance")          { $perfGroup   += $z }
        elseif ($z.System -eq "T2" -and $t2Stufe1 -contains $z.Id) { $stufe1Group += $z }
        elseif ($z.System -eq "T2" -and $t2Stufe2 -contains $z.Id) { $stufe2Group += $z }
        elseif ($z.System -eq "T2")                   { $stufe3Group += $z }
        else                                           { $customGroup += $z }
    }

    function Add-SectionHeader { param($Text, $Color)
        $tb = New-Object System.Windows.Controls.TextBlock
        $tb.Text = $Text; $tb.FontSize = 11; $tb.FontWeight = "SemiBold"
        $tb.Foreground = $Color; $tb.Margin = [System.Windows.Thickness]::new(0, 10, 0, 4)
        $ZieleList.Children.Add($tb) | Out-Null
    }

    Add-SectionHeader "Performance Management 2026" "#FFD93D"
    foreach ($z in $perfGroup) { $ZieleList.Children.Add((New-ZielCard -Ziel $z -ThemenNames $themenNames -FilteredSections $filteredSecs -AllTodos $todos -ZieleList $ZieleList)) | Out-Null }

    if ($stufe1Group.Count -gt 0) {
        Add-SectionHeader "T2 Entwicklung - Stufe 1 (Kernsignale)" "#7B68EE"
        foreach ($z in $stufe1Group) { $ZieleList.Children.Add((New-ZielCard -Ziel $z -ThemenNames $themenNames -FilteredSections $filteredSecs -AllTodos $todos -ZieleList $ZieleList)) | Out-Null }
    }
    if ($stufe2Group.Count -gt 0) {
        Add-SectionHeader "T2 Entwicklung - Stufe 2 (Argumente starken)" "#7B68EE"
        foreach ($z in $stufe2Group) { $ZieleList.Children.Add((New-ZielCard -Ziel $z -ThemenNames $themenNames -FilteredSections $filteredSecs -AllTodos $todos -ZieleList $ZieleList)) | Out-Null }
    }
    if ($stufe3Group.Count -gt 0) {
        Add-SectionHeader "T2 Entwicklung - Stufe 3 (Gesamtbild abrunden)" "#7B68EE"
        foreach ($z in $stufe3Group) { $ZieleList.Children.Add((New-ZielCard -Ziel $z -ThemenNames $themenNames -FilteredSections $filteredSecs -AllTodos $todos -ZieleList $ZieleList)) | Out-Null }
    }
    if ($customGroup.Count -gt 0) {
        Add-SectionHeader "Eigene Ziele" "#5599FF"
        foreach ($z in $customGroup) { $ZieleList.Children.Add((New-ZielCard -Ziel $z -ThemenNames $themenNames -FilteredSections $filteredSecs -AllTodos $todos -ZieleList $ZieleList)) | Out-Null }
    }
}

function Build-ZieleTab {
    $mainGrid = New-Object System.Windows.Controls.Grid
    $gr1 = New-Object System.Windows.Controls.RowDefinition; $gr1.Height = [System.Windows.GridLength]::Auto
    $gr2 = New-Object System.Windows.Controls.RowDefinition; $gr2.Height = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $gr3 = New-Object System.Windows.Controls.RowDefinition; $gr3.Height = [System.Windows.GridLength]::Auto
    $mainGrid.RowDefinitions.Add($gr1); $mainGrid.RowDefinitions.Add($gr2); $mainGrid.RowDefinitions.Add($gr3)
    $mainGrid.Margin = [System.Windows.Thickness]::new(0, 8, 0, 0)

    $hdr            = New-Object System.Windows.Controls.TextBlock
    $hdr.Text       = "Ziel-Verknuepfungen"
    $hdr.FontSize   = 12; $hdr.FontWeight = "SemiBold"
    $hdr.Foreground = "#AAAAAA"; $hdr.Margin = [System.Windows.Thickness]::new(4, 0, 4, 8)
    [System.Windows.Controls.Grid]::SetRow($hdr, 0)

    $scroll = New-Object System.Windows.Controls.ScrollViewer
    $scroll.VerticalScrollBarVisibility = "Auto"
    [System.Windows.Controls.Grid]::SetRow($scroll, 1)

    $zieleList        = New-Object System.Windows.Controls.StackPanel
    $zieleList.Margin = [System.Windows.Thickness]::new(4, 0, 4, 0)
    $scroll.Content   = $zieleList

    $addBtn                     = New-Object System.Windows.Controls.Button
    $addBtn.Content             = "+ Ziel hinzufuegen"
    $addBtn.HorizontalAlignment = "Left"
    $addBtn.Background          = "Transparent"
    $addBtn.Foreground          = "#5599FF"
    $addBtn.BorderThickness     = [System.Windows.Thickness]::new(0)
    $addBtn.FontSize            = 11; $addBtn.Cursor = "Hand"
    $addBtn.Padding             = [System.Windows.Thickness]::new(0, 8, 0, 0)
    [System.Windows.Controls.Grid]::SetRow($addBtn, 2)

    $capturedZieleList = $zieleList
    $addBtn.Add_Click({
        $newZiel = @{
            Id             = "custom-$(Get-Random)"
            System         = "Custom"
            Name           = "Neues Ziel"
            Weight         = 0
            LinkedThemen   = @()
            LinkedSections = @()
            Notes          = ""
        }
        $script:editZiele = @($script:editZiele) + @($newZiel)
        Rebuild-ZieleTab -ZieleList $capturedZieleList
    }.GetNewClosure())

    $mainGrid.Children.Add($hdr)    | Out-Null
    $mainGrid.Children.Add($scroll) | Out-Null
    $mainGrid.Children.Add($addBtn) | Out-Null

    Rebuild-ZieleTab -ZieleList $zieleList
    return $mainGrid
}

# ─── Settings window ──────────────────────────────────────────────────────────
function New-SettingsWindow {
    param([System.Windows.Window]$ParentWindow)

    $script:editAccent = if ($script:cfg.AccentColor) { $script:cfg.AccentColor } else { "#5599FF" }

    $script:editThemenConfig = @{}
    if ($script:cfg.ThemenConfig) {
        foreach ($k in $script:cfg.ThemenConfig.Keys) {
            $val = $script:cfg.ThemenConfig[$k]
            $script:editThemenConfig[$k] = @{
                Visible = if ($null -ne $val.Visible) { [bool]$val.Visible } else { $true }
                Color   = if ($val.Color) { $val.Color } else { "" }
            }
        }
    }

    $script:editZiele = @()
    if ($script:cfg.ZieleLinks -and $script:cfg.ZieleLinks.Count -gt 0) {
        foreach ($id in $script:cfg.ZieleLinks.Keys) {
            $entry = $script:cfg.ZieleLinks[$id]
            $script:editZiele += @{
                Id             = $id
                System         = if ($entry.System)         { $entry.System }          else { "Custom" }
                Name           = if ($entry.Title)          { $entry.Title }           else { $id }
                Weight         = if ($entry.Weight)         { $entry.Weight }          else { 0 }
                LinkedThemen   = if ($entry.LinkedThemen)   { @($entry.LinkedThemen) } else { @() }
                LinkedSections = if ($entry.LinkedSections) { @($entry.LinkedSections) } else { @() }
                Notes          = if ($entry.Notes)          { $entry.Notes }           else { "" }
            }
        }
    }
    if ($script:editZiele.Count -eq 0) { $script:editZiele = Get-DefaultZiele }

    $sw                    = New-Object System.Windows.Window
    $sw.Title              = "Einstellungen"
    $sw.Width              = 500
    $sw.Height             = 580
    $sw.WindowStyle        = "None"
    $sw.AllowsTransparency = $true
    $sw.Background         = "Transparent"
    $sw.ShowInTaskbar      = $false
    $sw.ResizeMode         = "NoResize"

    $screen   = [System.Windows.SystemParameters]::WorkArea
    $sw.Left  = $ParentWindow.Left - 520
    $sw.Top   = $ParentWindow.Top
    if ($sw.Left -lt $screen.Left) { $sw.Left = $ParentWindow.Left + $ParentWindow.ActualWidth + 16 }
    if ($sw.Top + $sw.Height -gt $screen.Bottom) { $sw.Top = $screen.Bottom - $sw.Height - 10 }

    $outerBorder                  = New-Object System.Windows.Controls.Border
    $outerBorder.Background       = New-Brush "#E8202020"
    $outerBorder.CornerRadius     = [System.Windows.CornerRadius]::new(12)
    $outerBorder.Padding          = [System.Windows.Thickness]::new(16)
    $outerBorder.Margin           = [System.Windows.Thickness]::new(8)
    $outerBorder.BorderBrush      = New-Brush "#40FFFFFF"
    $outerBorder.BorderThickness  = [System.Windows.Thickness]::new(1)
    $shadow            = New-Object System.Windows.Media.Effects.DropShadowEffect
    $shadow.BlurRadius = 15; $shadow.ShadowDepth = 3; $shadow.Opacity = 0.5
    $shadow.Color      = [System.Windows.Media.Colors]::Black
    $outerBorder.Effect = $shadow
    $sw.Content         = $outerBorder

    $mainGrid = New-Object System.Windows.Controls.Grid
    $r1 = New-Object System.Windows.Controls.RowDefinition; $r1.Height = [System.Windows.GridLength]::Auto
    $r2 = New-Object System.Windows.Controls.RowDefinition; $r2.Height = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $r3 = New-Object System.Windows.Controls.RowDefinition; $r3.Height = [System.Windows.GridLength]::Auto
    $mainGrid.RowDefinitions.Add($r1); $mainGrid.RowDefinitions.Add($r2); $mainGrid.RowDefinitions.Add($r3)
    $outerBorder.Child = $mainGrid

    # Title bar
    $titleGrid        = New-Object System.Windows.Controls.Grid
    $titleGrid.Margin = [System.Windows.Thickness]::new(0, 0, 0, 12)
    [System.Windows.Controls.Grid]::SetRow($titleGrid, 0)

    $titleTb            = New-Object System.Windows.Controls.TextBlock
    $titleTb.Text       = [string][char]0x2699 + "  Einstellungen"
    $titleTb.FontSize   = 15; $titleTb.FontWeight = "Bold"
    $titleTb.Foreground = "White"; $titleTb.VerticalAlignment = "Center"

    $closeBtn                     = New-Object System.Windows.Controls.Button
    $closeBtn.Content             = "X"
    $closeBtn.HorizontalAlignment = "Right"
    $closeBtn.Background          = "Transparent"
    $closeBtn.Foreground          = "#99FFFFFF"
    $closeBtn.BorderThickness     = [System.Windows.Thickness]::new(0)
    $closeBtn.FontSize            = 14; $closeBtn.Cursor = "Hand"
    $closeBtn.Padding             = [System.Windows.Thickness]::new(4, 0, 0, 0)

    $titleGrid.Children.Add($titleTb)  | Out-Null
    $titleGrid.Children.Add($closeBtn) | Out-Null
    $mainGrid.Children.Add($titleGrid) | Out-Null

    $capturedSw = $sw
    $titleGrid.Add_MouseLeftButtonDown({ $capturedSw.DragMove() }.GetNewClosure())

    # TabControl
    $tabs                  = New-Object System.Windows.Controls.TabControl
    $tabs.Background       = "Transparent"
    $tabs.BorderThickness  = [System.Windows.Thickness]::new(0)
    $tabs.Foreground       = "White"
    [System.Windows.Controls.Grid]::SetRow($tabs, 1)

    $tabStyle  = New-Object System.Windows.Style([System.Windows.Controls.TabItem])
    $tabStyle.Setters.Add((New-Object System.Windows.Setter([System.Windows.Controls.Control]::BackgroundProperty, (New-Brush "#2A2A2A")))) | Out-Null
    $tabStyle.Setters.Add((New-Object System.Windows.Setter([System.Windows.Controls.Control]::ForegroundProperty, (New-Brush "#AAAAAA")))) | Out-Null
    $tabStyle.Setters.Add((New-Object System.Windows.Setter([System.Windows.Controls.Control]::BorderThicknessProperty, [System.Windows.Thickness]::new(0)))) | Out-Null
    $tabStyle.Setters.Add((New-Object System.Windows.Setter([System.Windows.Controls.Control]::PaddingProperty, [System.Windows.Thickness]::new(12,6,12,6)))) | Out-Null
    $tabStyle.Setters.Add((New-Object System.Windows.Setter([System.Windows.Controls.Control]::FontSizeProperty, 12.0))) | Out-Null
    $trig          = New-Object System.Windows.Trigger
    $trig.Property = [System.Windows.Controls.TabItem]::IsSelectedProperty
    $trig.Value    = $true
    $trig.Setters.Add((New-Object System.Windows.Setter([System.Windows.Controls.Control]::BackgroundProperty, (New-Brush "#404040")))) | Out-Null
    $trig.Setters.Add((New-Object System.Windows.Setter([System.Windows.Controls.Control]::ForegroundProperty, (New-Brush "#FFFFFF")))) | Out-Null
    $tabStyle.Triggers.Add($trig) | Out-Null
    $styleRes = New-Object System.Windows.ResourceDictionary
    $styleRes[([System.Windows.Controls.TabItem])] = $tabStyle
    $tabs.Resources = $styleRes

    $colorTab         = New-Object System.Windows.Controls.TabItem
    $colorTab.Header  = "Farbe"
    $colorTab.Content = Build-ColorTab

    $themenTab         = New-Object System.Windows.Controls.TabItem
    $themenTab.Header  = "Themen"
    $themenTab.Content = Build-ThemenTab

    $zieleTab         = New-Object System.Windows.Controls.TabItem
    $zieleTab.Header  = "Ziele"
    $zieleTab.Content = Build-ZieleTab

    $tabs.Items.Add($colorTab)  | Out-Null
    $tabs.Items.Add($themenTab) | Out-Null
    $tabs.Items.Add($zieleTab)  | Out-Null
    $mainGrid.Children.Add($tabs) | Out-Null

    # Save / Cancel bar
    $btnGrid        = New-Object System.Windows.Controls.Grid
    $btnGrid.Margin = [System.Windows.Thickness]::new(0, 12, 0, 0)
    [System.Windows.Controls.Grid]::SetRow($btnGrid, 2)
    $bc1 = New-Object System.Windows.Controls.ColumnDefinition; $bc1.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $bc2 = New-Object System.Windows.Controls.ColumnDefinition; $bc2.Width = [System.Windows.GridLength]::Auto
    $bc3 = New-Object System.Windows.Controls.ColumnDefinition; $bc3.Width = [System.Windows.GridLength]::Auto
    $btnGrid.ColumnDefinitions.Add($bc1); $btnGrid.ColumnDefinitions.Add($bc2); $btnGrid.ColumnDefinitions.Add($bc3)

    $cancelBtn                 = New-Object System.Windows.Controls.Button
    $cancelBtn.Content         = "Abbrechen"
    $cancelBtn.Background      = "Transparent"
    $cancelBtn.Foreground      = "#888888"
    $cancelBtn.BorderThickness = [System.Windows.Thickness]::new(1)
    $cancelBtn.BorderBrush     = New-Brush "#555555"
    $cancelBtn.FontSize        = 11; $cancelBtn.Cursor = "Hand"
    $cancelBtn.Padding         = [System.Windows.Thickness]::new(12, 6, 12, 6)
    $cancelBtn.Margin          = [System.Windows.Thickness]::new(0, 0, 8, 0)
    [System.Windows.Controls.Grid]::SetColumn($cancelBtn, 1)

    $saveBtn                 = New-Object System.Windows.Controls.Button
    $saveBtn.Content         = "Speichern"
    $saveBtn.Background      = New-Brush "#335599"
    $saveBtn.Foreground      = "#AACCFF"
    $saveBtn.BorderThickness = [System.Windows.Thickness]::new(0)
    $saveBtn.FontSize        = 11; $saveBtn.Cursor = "Hand"
    $saveBtn.Padding         = [System.Windows.Thickness]::new(14, 6, 14, 6)
    [System.Windows.Controls.Grid]::SetColumn($saveBtn, 2)

    $btnGrid.Children.Add($cancelBtn) | Out-Null
    $btnGrid.Children.Add($saveBtn)   | Out-Null
    $mainGrid.Children.Add($btnGrid)  | Out-Null

    $capturedSw2 = $sw
    $closeBtn.Add_Click({  $capturedSw2.Close() }.GetNewClosure())
    $cancelBtn.Add_Click({ $capturedSw2.Close() }.GetNewClosure())

    $saveBtn.Add_Click({
        $script:cfg.AccentColor  = $script:editAccent
        $script:cfg.ThemenConfig = $script:editThemenConfig
        $newZieleLinks = @{}
        foreach ($z in $script:editZiele) {
            $newZieleLinks[$z.Id] = @{
                Title          = $z.Name
                System         = $z.System
                Weight         = $z.Weight
                LinkedThemen   = @($z.LinkedThemen)
                LinkedSections = @($z.LinkedSections)
                Notes          = $z.Notes
            }
        }
        $script:cfg.ZieleLinks = $newZieleLinks
        Save-Config $script:cfg
        Update-Widget
        $capturedSw2.Close()
    }.GetNewClosure())

    return $sw
}

# ─── Entry point ─────────────────────────────────────────────────────────────
function Open-SettingsPanel {
    param([System.Windows.Window]$Parent)
    if ($script:settingsWindow -and $script:settingsWindow.IsLoaded) {
        $script:settingsWindow.Activate()
        return
    }
    $script:settingsWindow       = New-SettingsWindow -ParentWindow $Parent
    $script:settingsWindow.Owner = $Parent
    $script:settingsWindow.Show()
}
