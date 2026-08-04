# Encoding: UTF-8 BOM

# ─── Task row builders ────────────────────────────────────────────────────────
function Get-DueBadge {
    param([string]$DueDate)
    if ($DueDate -eq "") { return $null }
    $today = (Get-Date).ToString("yyyy-MM-dd")
    if ($DueDate -lt $today) { return @{ Text = " !! $DueDate"; Color = "#FF4444" } }
    if ($DueDate -eq $today) { return @{ Text = " ! heute";    Color = "#FFD93D" } }
    return @{ Text = " $DueDate"; Color = "#555555" }
}

$script:HintTypes = @("TaskType", "Budgethinweis", "Projektplanung")

# ─── Hint popup helpers ───────────────────────────────────────────────────────
function New-PopupBorder {
    param([double]$MaxWidth = 300)
    $border = New-Object System.Windows.Controls.Border
    $border.Background      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#F0222222"))
    $border.BorderBrush     = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#60FFFFFF"))
    $border.BorderThickness = [System.Windows.Thickness]::new(1)
    $border.CornerRadius    = [System.Windows.CornerRadius]::new(6)
    $border.Padding         = [System.Windows.Thickness]::new(10, 8, 10, 8)
    $border.MaxWidth        = $MaxWidth
    $fx = New-Object System.Windows.Media.Effects.DropShadowEffect
    $fx.BlurRadius = 12; $fx.ShadowDepth = 2; $fx.Opacity = 0.7
    $fx.Color = [System.Windows.Media.Colors]::Black
    $border.Effect = $fx
    return $border
}

function New-AnchoredPopup {
    param([System.Windows.UIElement]$Anchor, [bool]$StaysOpen = $false)
    $popup = New-Object System.Windows.Controls.Primitives.Popup
    $popup.PlacementTarget    = $Anchor
    $popup.Placement          = [System.Windows.Controls.Primitives.PlacementMode]::Left
    $popup.StaysOpen          = $StaysOpen
    $popup.AllowsTransparency = $true
    return $popup
}

# Read-only popup — single click when hints exist
function New-HintReadPopup {
    param([array]$Hints, [System.Windows.Controls.Button]$Anchor)
    $popup  = New-AnchoredPopup -Anchor $Anchor
    $border = New-PopupBorder -MaxWidth 300
    $sp     = New-Object System.Windows.Controls.StackPanel
    foreach ($hint in $Hints) {
        $htb              = New-Object System.Windows.Controls.TextBlock
        $htb.Text         = $hint
        $htb.Foreground   = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#DDDDDD"))
        $htb.FontSize     = 11
        $htb.TextWrapping = "Wrap"
        $htb.Margin       = [System.Windows.Thickness]::new(0, 1, 0, 1)
        $sp.Children.Add($htb) | Out-Null
    }
    $border.Child = $sp
    $popup.Child  = $border
    return $popup
}

# Adds one hint-row (ComboBox + TextBox + delete-btn) to $RowsPanel
function Add-HintRow {
    param(
        [System.Windows.Controls.StackPanel]$RowsPanel,
        [string]$TypeVal = "",
        [string]$TextVal = ""
    )

    $rowGrid = New-Object System.Windows.Controls.Grid
    $rowGrid.Margin = [System.Windows.Thickness]::new(0, 2, 0, 2)
    $rc1 = New-Object System.Windows.Controls.ColumnDefinition; $rc1.Width = [System.Windows.GridLength]::new(110)
    $rc2 = New-Object System.Windows.Controls.ColumnDefinition; $rc2.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $rc3 = New-Object System.Windows.Controls.ColumnDefinition; $rc3.Width = [System.Windows.GridLength]::Auto
    $rowGrid.ColumnDefinitions.Add($rc1)
    $rowGrid.ColumnDefinitions.Add($rc2)
    $rowGrid.ColumnDefinitions.Add($rc3)

    # ComboBox — override system brush keys so the internal template picks up dark colors
    $dd = New-Object System.Windows.Controls.ComboBox
    $dd.FontSize    = 11
    $dd.Margin      = [System.Windows.Thickness]::new(0, 0, 4, 0)
    $dd.Foreground  = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#EEEEEE"))
    $dd.BorderBrush = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#555555"))
    $darkBrush      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#2A2A2A"))
    $dd.Background  = $darkBrush
    $dd.Resources[[System.Windows.SystemColors]::WindowBrushKey]          = $darkBrush
    $dd.Resources[[System.Windows.SystemColors]::ControlBrushKey]         = $darkBrush
    $dd.Resources[[System.Windows.SystemColors]::HighlightBrushKey]       = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#3355AA"))
    $dd.Resources[[System.Windows.SystemColors]::ControlTextBrushKey]     = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#EEEEEE"))
    $dd.Resources[[System.Windows.SystemColors]::HighlightTextBrushKey]   = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#FFFFFF"))
    $dd.Resources[[System.Windows.SystemColors]::WindowTextBrushKey]      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#000000"))
    $dd.Foreground  = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#000000"))

    $itemStyle = New-Object System.Windows.Style([System.Windows.Controls.ComboBoxItem])
    $bgSetter = New-Object System.Windows.Setter([System.Windows.Controls.Control]::BackgroundProperty,
        (New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#2A2A2A"))))
    $fgSetter = New-Object System.Windows.Setter([System.Windows.Controls.Control]::ForegroundProperty,
        (New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#EEEEEE"))))
    $itemStyle.Setters.Add($bgSetter) | Out-Null
    $itemStyle.Setters.Add($fgSetter) | Out-Null
    $dd.ItemContainerStyle = $itemStyle

    foreach ($ht in $script:HintTypes) { $dd.Items.Add($ht) | Out-Null }
    if ($TypeVal -ne "" -and $script:HintTypes -contains $TypeVal) {
        $dd.SelectedItem = $TypeVal
    } else {
        $dd.SelectedIndex = 0
    }
    [System.Windows.Controls.Grid]::SetColumn($dd, 0)

    $tx = New-Object System.Windows.Controls.TextBox
    $tx.Text        = $TextVal
    $tx.FontSize    = 11
    $tx.Background  = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#2A2A2A"))
    $tx.Foreground  = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#EEEEEE"))
    $tx.BorderBrush = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#555555"))
    $tx.Padding     = [System.Windows.Thickness]::new(4, 2, 4, 2)
    $tx.Margin      = [System.Windows.Thickness]::new(0, 0, 4, 0)
    $tx.IsReadOnly  = $false
    $tx.Focusable   = $true
    $tx.Add_PreviewMouseDown({ param($s, $e) $s.Focus() | Out-Null })
    [System.Windows.Controls.Grid]::SetColumn($tx, 1)

    $delBtn = New-Object System.Windows.Controls.Button
    $delBtn.Content         = "x"
    $delBtn.FontSize        = 10
    $delBtn.Background      = "Transparent"
    $delBtn.BorderThickness = [System.Windows.Thickness]::new(0)
    $delBtn.Foreground      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#AA4444"))
    $delBtn.Cursor          = "Hand"
    $delBtn.Padding         = [System.Windows.Thickness]::new(4, 0, 0, 0)
    $delBtn.VerticalAlignment = "Center"
    [System.Windows.Controls.Grid]::SetColumn($delBtn, 2)

    $capturedGrid  = $rowGrid
    $capturedPanel = $RowsPanel
    $delBtn.Add_Click({ $capturedPanel.Children.Remove($capturedGrid) | Out-Null }.GetNewClosure())

    $rowGrid.Children.Add($dd)     | Out-Null
    $rowGrid.Children.Add($tx)     | Out-Null
    $rowGrid.Children.Add($delBtn) | Out-Null
    $RowsPanel.Children.Add($rowGrid) | Out-Null
}

# Edit popup — double-click; table with Dropdown + TextBox rows
function New-HintEditPopup {
    param([array]$Hints, [System.Windows.Controls.Button]$Anchor, [string]$TaskNumber, [string]$TaskSection)

    $popup  = New-AnchoredPopup -Anchor $Anchor -StaysOpen $true
    $border = New-PopupBorder -MaxWidth 360

    $root          = New-Object System.Windows.Controls.StackPanel
    $root.MinWidth = 300

    # Title bar
    $titleRow = New-Object System.Windows.Controls.Grid
    $c1 = New-Object System.Windows.Controls.ColumnDefinition; $c1.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $c2 = New-Object System.Windows.Controls.ColumnDefinition; $c2.Width = [System.Windows.GridLength]::Auto
    $titleRow.ColumnDefinitions.Add($c1); $titleRow.ColumnDefinitions.Add($c2)

    $titleTb            = New-Object System.Windows.Controls.TextBlock
    $titleTb.Text       = "Hints bearbeiten"
    $titleTb.FontSize   = 11
    $titleTb.FontWeight = "SemiBold"
    $titleTb.Foreground = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#AAAAAA"))
    $titleTb.Margin     = [System.Windows.Thickness]::new(0, 0, 0, 8)
    [System.Windows.Controls.Grid]::SetColumn($titleTb, 0)

    $closeEditBtn                 = New-Object System.Windows.Controls.Button
    $closeEditBtn.Content         = "x"
    $closeEditBtn.FontSize        = 10
    $closeEditBtn.Background      = "Transparent"
    $closeEditBtn.BorderThickness = [System.Windows.Thickness]::new(0)
    $closeEditBtn.Foreground      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#888888"))
    $closeEditBtn.Cursor          = "Hand"
    $closeEditBtn.Padding         = [System.Windows.Thickness]::new(4, 0, 0, 4)
    $closeEditBtn.VerticalAlignment = "Top"
    [System.Windows.Controls.Grid]::SetColumn($closeEditBtn, 1)

    $titleRow.Children.Add($titleTb)      | Out-Null
    $titleRow.Children.Add($closeEditBtn) | Out-Null
    $root.Children.Add($titleRow) | Out-Null

    # Rows container
    $rowsPanel        = New-Object System.Windows.Controls.StackPanel
    $rowsPanel.Margin = [System.Windows.Thickness]::new(0, 0, 0, 8)
    $root.Children.Add($rowsPanel) | Out-Null

    # Populate existing hints
    foreach ($hint in $Hints) {
        $colonIdx = $hint.IndexOf(":")
        if ($colonIdx -gt 0) {
            $t = $hint.Substring(0, $colonIdx).Trim()
            $v = $hint.Substring($colonIdx + 1).Trim()
        } else {
            $t = $script:HintTypes[0]; $v = $hint.Trim()
        }
        Add-HintRow -RowsPanel $rowsPanel -TypeVal $t -TextVal $v
    }
    if ($Hints.Count -eq 0) { Add-HintRow -RowsPanel $rowsPanel }

    # Bottom bar
    $bottomRow = New-Object System.Windows.Controls.Grid
    $bc1 = New-Object System.Windows.Controls.ColumnDefinition; $bc1.Width = [System.Windows.GridLength]::Auto
    $bc2 = New-Object System.Windows.Controls.ColumnDefinition; $bc2.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $bc3 = New-Object System.Windows.Controls.ColumnDefinition; $bc3.Width = [System.Windows.GridLength]::Auto
    $bottomRow.ColumnDefinitions.Add($bc1); $bottomRow.ColumnDefinitions.Add($bc2); $bottomRow.ColumnDefinitions.Add($bc3)

    $addRowBtn                 = New-Object System.Windows.Controls.Button
    $addRowBtn.Content         = "+ Zeile"
    $addRowBtn.FontSize        = 10
    $addRowBtn.Background      = "Transparent"
    $addRowBtn.BorderThickness = [System.Windows.Thickness]::new(0)
    $addRowBtn.Foreground      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#5599FF"))
    $addRowBtn.Cursor          = "Hand"
    $addRowBtn.Padding         = [System.Windows.Thickness]::new(0, 4, 0, 0)
    [System.Windows.Controls.Grid]::SetColumn($addRowBtn, 0)
    $capturedRowsPanel = $rowsPanel
    $addRowBtn.Add_Click({
        param($s, $e)
        Add-HintRow -RowsPanel $capturedRowsPanel
    }.GetNewClosure())

    $saveBtn                 = New-Object System.Windows.Controls.Button
    $saveBtn.Content         = "Speichern"
    $saveBtn.FontSize        = 11
    $saveBtn.Background      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#335599"))
    $saveBtn.Foreground      = New-Object System.Windows.Media.SolidColorBrush([System.Windows.Media.ColorConverter]::ConvertFromString("#AACCFF"))
    $saveBtn.BorderThickness = [System.Windows.Thickness]::new(0)
    $saveBtn.Cursor          = "Hand"
    $saveBtn.Padding         = [System.Windows.Thickness]::new(10, 4, 10, 4)
    [System.Windows.Controls.Grid]::SetColumn($saveBtn, 2)

    $capturedPopup   = $popup
    $capturedRows    = $rowsPanel
    $capturedTaskNum = $TaskNumber
    $capturedTaskSec = $TaskSection
    $saveBtn.Add_Click({
        $newHints = @()
        foreach ($rowGrid in $capturedRows.Children) {
            $dd = $rowGrid.Children | Where-Object { $_ -is [System.Windows.Controls.ComboBox] } | Select-Object -First 1
            $tx = $rowGrid.Children | Where-Object { $_ -is [System.Windows.Controls.TextBox]  } | Select-Object -First 1
            if ($dd -and $tx -and $tx.Text.Trim() -ne "") {
                $newHints += "$($dd.SelectedItem): $($tx.Text.Trim())"
            }
        }
        Set-TaskHints -TaskNumber $capturedTaskNum -TaskSection $capturedTaskSec -Hints $newHints
        $capturedPopup.IsOpen = $false
        Update-Widget
    }.GetNewClosure())

    $bottomRow.Children.Add($addRowBtn) | Out-Null
    $bottomRow.Children.Add($saveBtn)   | Out-Null
    $root.Children.Add($bottomRow) | Out-Null

    $capturedPopup2 = $popup
    $closeEditBtn.Add_Click({ $capturedPopup2.IsOpen = $false }.GetNewClosure())

    $border.Child = $root
    $popup.Child  = $border
    return $popup
}

# ─── Task row ─────────────────────────────────────────────────────────────────
function New-TaskRow {
    param(
        [hashtable]$Task,
        [string]$AccentColor,
        [string]$TextColor    = "#CCCCCC",
        [string]$Category     = "",
        [bool]$ShowDueBadge   = $false,
        [bool]$ShowHintIcon   = $false
    )

    $grid = New-Object System.Windows.Controls.Grid
    $isSubtask  = $Task.Number -match "\."
    $leftMargin = if ($isSubtask) { 16 } else { 0 }
    $grid.Margin = [System.Windows.Thickness]::new($leftMargin, 2, 0, 2)

    # Columns: 0=Checkbox(24), 1=HintIcon(Auto), 2=Text(*)
    $col0 = New-Object System.Windows.Controls.ColumnDefinition; $col0.Width = [System.Windows.GridLength]::new(24)
    $col1 = New-Object System.Windows.Controls.ColumnDefinition; $col1.Width = [System.Windows.GridLength]::Auto
    $col2 = New-Object System.Windows.Controls.ColumnDefinition; $col2.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $grid.ColumnDefinitions.Add($col0)
    $grid.ColumnDefinitions.Add($col1)
    $grid.ColumnDefinitions.Add($col2)

    # Checkbox
    $cb = New-Object System.Windows.Controls.CheckBox
    $cb.IsChecked        = $Task.IsDone
    $cb.VerticalAlignment = "Center"
    $cb.Tag              = $Task.Number
    [System.Windows.Controls.Grid]::SetColumn($cb, 0)

    # Hint icon (col 1) — only when ShowHintIcon is requested
    $hintBtn = $null
    if ($ShowHintIcon) {
        $hintBtn = New-Object System.Windows.Controls.Button
        $hintBtn.Content         = [string][char]0x24D8  # ⓘ
        $hintBtn.FontSize        = 11
        $hintBtn.Background      = "Transparent"
        $hintBtn.BorderThickness = [System.Windows.Thickness]::new(0)
        $hintBtn.Cursor          = "Hand"
        $hintBtn.Padding         = [System.Windows.Thickness]::new(2, 0, 4, 0)
        $hintBtn.VerticalAlignment = "Center"
        [System.Windows.Controls.Grid]::SetColumn($hintBtn, 1)

        $hasHints = $Task.Hints -and $Task.Hints.Count -gt 0
        $hintBtn.Foreground = New-Object System.Windows.Media.SolidColorBrush(
            [System.Windows.Media.ColorConverter]::ConvertFromString($(if ($hasHints) { "#5599FF" } else { "#FFFFFF" }))
        )

        $readPopup = New-HintReadPopup -Hints $Task.Hints -Anchor $hintBtn
        $editPopup = New-HintEditPopup -Hints $Task.Hints -Anchor $hintBtn -TaskNumber $Task.Number -TaskSection $Task.Section
        $hintBtn.Tag = @{ Read = $readPopup; Edit = $editPopup; HasHints = $hasHints }

        # Single click → read popup (only when hints exist); double click → edit popup
        $hintBtn.Add_Click({
            param($s, $e)
            $tag = $s.Tag
            if ($tag.HasHints) {
                $tag.Read.IsOpen = -not $tag.Read.IsOpen
            }
            $e.Handled = $true
        }.GetNewClosure())
        $hintBtn.Add_MouseDoubleClick({
            param($s, $e)
            $tag = $s.Tag
            $tag.Read.IsOpen = $false
            $tag.Edit.IsOpen = -not $tag.Edit.IsOpen
            $e.Handled = $true
        }.GetNewClosure())

        $grid.Children.Add($hintBtn) | Out-Null
    }

    # Text block (col 2)
    $tb = New-Object System.Windows.Controls.TextBlock
    $tb.TextWrapping    = "Wrap"
    $tb.VerticalAlignment = "Center"
    $tb.Margin          = [System.Windows.Thickness]::new(4, 0, 0, 0)
    [System.Windows.Controls.Grid]::SetColumn($tb, 2)

    $displayText = "$($Task.Number): $($Task.Text)"
    if ($Category -ne "") { $displayText = "$displayText [$Category]" }

    if ($Task.IsDone) {
        $run = New-Object System.Windows.Documents.Run($displayText)
        $run.TextDecorations = [System.Windows.TextDecorations]::Strikethrough
        $run.Foreground      = "#666666"
        $tb.Inlines.Add($run) | Out-Null
    } elseif ($ShowDueBadge -and $Task.DueDate -ne "") {
        $badge   = Get-DueBadge -DueDate $Task.DueDate
        $runMain = New-Object System.Windows.Documents.Run($displayText)
        $runMain.Foreground = $TextColor
        $tb.Inlines.Add($runMain) | Out-Null
        if ($badge) {
            $runBadge          = New-Object System.Windows.Documents.Run($badge.Text)
            $runBadge.FontSize = 10
            $brush             = New-Object System.Windows.Media.SolidColorBrush
            $brush.Color       = [System.Windows.Media.ColorConverter]::ConvertFromString($badge.Color)
            $runBadge.Foreground = $brush
            $tb.Inlines.Add($runBadge) | Out-Null
        }
    } else {
        $tb.Text       = $displayText
        $tb.Foreground = $TextColor
    }
    $tb.FontSize = 12

    $taskNum     = $Task.Number
    $taskSection = $Task.Section
    $cb.Add_Checked(  { Set-TaskDone -TaskNumber $taskNum -TaskSection $taskSection; Update-Widget }.GetNewClosure())
    $cb.Add_Unchecked({ Set-TaskOpen -TaskNumber $taskNum -TaskSection $taskSection; Update-Widget }.GetNewClosure())

    $grid.Children.Add($cb) | Out-Null
    $grid.Children.Add($tb) | Out-Null

    return @{ Grid = $grid; CheckBox = $cb; TextBlock = $tb; HintBtn = $hintBtn }
}

function Update-TaskRow {
    param(
        [hashtable]$CachedRow,
        [hashtable]$Task,
        [string]$Category     = "",
        [bool]$ShowDueBadge   = $false
    )
    $cb = $CachedRow.CheckBox
    $tb = $CachedRow.TextBlock

    $cb.IsEnabled = $false
    $cb.IsChecked = $Task.IsDone
    $cb.IsEnabled = $true

    $displayText = "$($Task.Number): $($Task.Text)"
    if ($Category -ne "") { $displayText = "$displayText [$Category]" }

    $tb.Inlines.Clear()
    if ($Task.IsDone) {
        $run = New-Object System.Windows.Documents.Run($displayText)
        $run.TextDecorations = [System.Windows.TextDecorations]::Strikethrough
        $run.Foreground      = "#666666"
        $tb.Inlines.Add($run) | Out-Null
    } elseif ($ShowDueBadge -and $Task.DueDate -ne "") {
        $badge   = Get-DueBadge -DueDate $Task.DueDate
        $runMain = New-Object System.Windows.Documents.Run($displayText)
        $runMain.Foreground = "#CCCCCC"
        $tb.Inlines.Add($runMain) | Out-Null
        if ($badge) {
            $runBadge          = New-Object System.Windows.Documents.Run($badge.Text)
            $runBadge.FontSize = 10
            $brush             = New-Object System.Windows.Media.SolidColorBrush
            $brush.Color       = [System.Windows.Media.ColorConverter]::ConvertFromString($badge.Color)
            $runBadge.Foreground = $brush
            $tb.Inlines.Add($runBadge) | Out-Null
        }
    } else {
        $run            = New-Object System.Windows.Documents.Run($displayText)
        $run.Foreground = "#CCCCCC"
        $tb.Inlines.Add($run) | Out-Null
    }

    # Rebuild hint popups in Tag so click handler picks up fresh data
    if ($CachedRow.HintBtn) {
        $btn      = $CachedRow.HintBtn
        $hasHints = $Task.Hints -and $Task.Hints.Count -gt 0
        $btn.Foreground = New-Object System.Windows.Media.SolidColorBrush(
            [System.Windows.Media.ColorConverter]::ConvertFromString($(if ($hasHints) { "#5599FF" } else { "#FFFFFF" }))
        )
        $btn.Tag = @{
            Read      = (New-HintReadPopup -Hints $Task.Hints -Anchor $btn)
            Edit      = (New-HintEditPopup -Hints $Task.Hints -Anchor $btn -TaskNumber $Task.Number -TaskSection $Task.Section)
            HasHints  = $hasHints
        }
    }
}

function New-ParentLabel {
    param([hashtable]$Task, [string]$AccentColor)

    $grid = New-Object System.Windows.Controls.Grid
    $grid.Margin = [System.Windows.Thickness]::new(0, 2, 0, 0)

    $col1 = New-Object System.Windows.Controls.ColumnDefinition; $col1.Width = [System.Windows.GridLength]::new(24)
    $col2 = New-Object System.Windows.Controls.ColumnDefinition; $col2.Width = [System.Windows.GridLength]::new(1, [System.Windows.GridUnitType]::Star)
    $grid.ColumnDefinitions.Add($col1)
    $grid.ColumnDefinitions.Add($col2)

    $marker = New-Object System.Windows.Controls.TextBlock
    $marker.Text               = [char]0x25B8
    $marker.Foreground         = $AccentColor
    $marker.FontSize           = 10
    $marker.VerticalAlignment  = "Center"
    $marker.HorizontalAlignment = "Center"
    [System.Windows.Controls.Grid]::SetColumn($marker, 0)

    $tb = New-Object System.Windows.Controls.TextBlock
    $tb.Text          = "$($Task.Number): $($Task.Text)"
    $tb.Foreground    = "#999999"
    $tb.FontSize      = 11
    $tb.FontStyle     = "Italic"
    $tb.TextWrapping  = "Wrap"
    $tb.VerticalAlignment = "Center"
    $tb.Margin        = [System.Windows.Thickness]::new(4, 0, 0, 0)
    [System.Windows.Controls.Grid]::SetColumn($tb, 1)

    $grid.Children.Add($marker) | Out-Null
    $grid.Children.Add($tb)     | Out-Null
    return $grid
}

# Read-only row for Themen task list (no checkbox)
function New-ThemenTaskRow {
    param([hashtable]$Task)
    $depth  = ($Task.Number.ToCharArray() | Where-Object { $_ -eq '.' }).Count
    $leftMargin = $depth * 12
    $bullet = if ($Task.IsDone) { [string][char]0x2713 } else { [string][char]0x25CB }

    $tb = New-Object System.Windows.Controls.TextBlock
    $tb.Text         = "$bullet $($Task.Number): $($Task.Text)"
    $tb.FontSize     = 11
    $tb.TextWrapping = "Wrap"
    $tb.Margin       = [System.Windows.Thickness]::new($leftMargin, 1, 0, 1)
    $tb.Foreground   = if ($Task.IsDone) { "#446644" } else { "#AAAAAA" }
    if ($Task.IsDone) { $tb.TextDecorations = [System.Windows.TextDecorations]::Strikethrough }
    return $tb
}

function Get-TaskDepth { param([string]$Num)
    return ($Num.ToCharArray() | Where-Object { $_ -eq '.' }).Count
}

function Get-ParentNum { param([string]$Num)
    $idx = $Num.LastIndexOf('.')
    if ($idx -ge 0) { return $Num.Substring(0, $idx) } else { return "" }
}

function New-ThemenGroup {
    param([hashtable]$Task, [hashtable]$AllTaskMap, [hashtable]$ChildMap)

    $num        = $Task.Number
    $children   = if ($ChildMap.ContainsKey($num)) { $ChildMap[$num] } else { @() }
    $hasChildren = $children.Count -gt 0

    $container        = New-Object System.Windows.Controls.StackPanel
    $container.Margin = [System.Windows.Thickness]::new(0, 1, 0, 1)

    $headerGrid            = New-Object System.Windows.Controls.Grid
    $headerGrid.Background = "Transparent"
    if ($hasChildren) { $headerGrid.Cursor = "Hand" }

    $arrow            = New-Object System.Windows.Controls.TextBlock
    $arrow.Text       = if ($hasChildren) { [string][char]0x25B8 } else { [string][char]0x2022 }
    $arrow.FontSize   = 9
    $arrow.Foreground = "#666666"
    $arrow.VerticalAlignment = "Center"
    $arrow.Margin     = [System.Windows.Thickness]::new(0, 0, 4, 0)

    $depth  = Get-TaskDepth $num
    $label  = New-Object System.Windows.Controls.TextBlock
    $label.FontSize    = if ($depth -eq 0) { 11 } elseif ($depth -eq 1) { 11 } else { 10 }
    $label.FontWeight  = if ($depth -eq 0) { "SemiBold" } else { "Normal" }
    $label.TextWrapping = "Wrap"
    $label.VerticalAlignment = "Center"
    $label.Text = "#$num $($Task.Text)"
    if ($Task.IsDone) {
        $label.Foreground    = "#446644"
        $label.TextDecorations = [System.Windows.TextDecorations]::Strikethrough
    } else {
        $label.Foreground = if ($depth -eq 0) { "#CCCCCC" } else { "#AAAAAA" }
    }

    # Hint icon in Themen view
    $hintSP = New-Object System.Windows.Controls.StackPanel
    $hintSP.Orientation = "Horizontal"
    $hintSP.Children.Add($arrow) | Out-Null
    $hintSP.Children.Add($label) | Out-Null

    $hasHints = $Task.Hints -and $Task.Hints.Count -gt 0
    $themeHintBtn = New-Object System.Windows.Controls.Button
    $themeHintBtn.Content         = [string][char]0x24D8
    $themeHintBtn.FontSize        = 10
    $themeHintBtn.Background      = "Transparent"
    $themeHintBtn.BorderThickness = [System.Windows.Thickness]::new(0)
    $themeHintBtn.Foreground      = New-Object System.Windows.Media.SolidColorBrush(
        [System.Windows.Media.ColorConverter]::ConvertFromString($(if ($hasHints) { "#5599FF" } else { "#FFFFFF" }))
    )
    $themeHintBtn.Cursor          = "Hand"
    $themeHintBtn.Padding         = [System.Windows.Thickness]::new(4, 0, 0, 0)
    $themeHintBtn.VerticalAlignment = "Center"

    $themeReadPopup = New-HintReadPopup -Hints $Task.Hints -Anchor $themeHintBtn
    $themeEditPopup = New-HintEditPopup -Hints $Task.Hints -Anchor $themeHintBtn -TaskNumber $Task.Number -TaskSection $Task.Section
    $themeHintBtn.Tag = @{ Read = $themeReadPopup; Edit = $themeEditPopup; HasHints = $hasHints }

    $themeHintBtn.Add_Click({
        param($s, $e)
        $tag = $s.Tag
        if ($tag.HasHints) {
            $tag.Read.IsOpen = -not $tag.Read.IsOpen
        }
        $e.Handled = $true
    }.GetNewClosure())
    $themeHintBtn.Add_MouseDoubleClick({
        param($s, $e)
        $tag = $s.Tag
        $tag.Read.IsOpen = $false
        $tag.Edit.IsOpen = -not $tag.Edit.IsOpen
        $e.Handled = $true
    }.GetNewClosure())
    $hintSP.Children.Add($themeHintBtn) | Out-Null

    $headerGrid.Children.Add($hintSP) | Out-Null

    $childPanel        = New-Object System.Windows.Controls.StackPanel
    $childPanel.Margin = [System.Windows.Thickness]::new(12, 0, 0, 0)
    $childPanel.Visibility = "Collapsed"

    $openChildren = @($children | Where-Object { -not $_.IsDone } | Sort-Object { ConvertTo-TaskSortKey $_.Number })
    $doneChildren = @($children | Where-Object {  $_.IsDone      } | Sort-Object { ConvertTo-TaskSortKey $_.Number })
    foreach ($child in ($openChildren + $doneChildren)) {
        $childGroup = New-ThemenGroup -Task $child -AllTaskMap $AllTaskMap -ChildMap $ChildMap
        $childPanel.Children.Add($childGroup) | Out-Null
    }

    if ($hasChildren) {
        $capturedArrow = $arrow
        $capturedPanel = $childPanel
        $headerGrid.Add_MouseLeftButtonDown({
            param($s, $e)
            if ($capturedPanel.Visibility -eq "Visible") {
                $capturedPanel.Visibility = "Collapsed"
                $capturedArrow.Text = [string][char]0x25B8
            } else {
                $capturedPanel.Visibility = "Visible"
                $capturedArrow.Text = [string][char]0x25BE
            }
            $e.Handled = $true
        }.GetNewClosure())
    }

    $container.Children.Add($headerGrid) | Out-Null
    $container.Children.Add($childPanel) | Out-Null
    return $container
}

function Get-TasksWithParents {
    param([array]$Tasks, [hashtable]$AllTasks)
    $result        = @()
    $addedParents  = @{}
    foreach ($t in $Tasks) {
        if ($t.Number -match "^(\d+)\.") {
            $parentNum = $Matches[1]
            if (-not $addedParents[$parentNum]) {
                $parentInList = $false
                foreach ($existing in $Tasks) { if ($existing.Number -eq $parentNum) { $parentInList = $true; break } }
                if (-not $parentInList -and $AllTasks.ContainsKey($parentNum)) {
                    $parent = $AllTasks[$parentNum].Clone()
                    $parent.IsParentLabel = $true
                    $result += $parent
                }
                $addedParents[$parentNum] = $true
            }
        }
        $result += $t
    }
    return $result
}
