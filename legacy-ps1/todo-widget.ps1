# Encoding: UTF-8 BOM
Add-Type -AssemblyName PresentationFramework
Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName WindowsBase

$scriptDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$widgetRoot = Split-Path -Parent $scriptDir
$todosFile  = Join-Path $widgetRoot "todos.md"
$configFile = Join-Path $widgetRoot "todo-widget.config.json"

. "$scriptDir\todo-widget-config.ps1"
. "$scriptDir\todo-widget-parser.ps1"
. "$scriptDir\todo-widget-actions.ps1"
. "$scriptDir\todo-widget-ui.ps1"
. "$scriptDir\todo-widget-settings.ps1"

$script:cfg = Load-Config

# ─── XAML ─────────────────────────────────────────────────────────────────────
$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="ToDo Widget"
        Width="400" Height="600" MinWidth="300" MinHeight="60"
        WindowStyle="None" AllowsTransparency="True"
        Background="Transparent"
        Topmost="True" ShowInTaskbar="False"
        ResizeMode="CanResizeWithGrip">
    <Border Background="#E8202020" CornerRadius="12" Padding="16" Margin="8"
            BorderBrush="#40FFFFFF" BorderThickness="1">
        <Border.Effect>
            <DropShadowEffect BlurRadius="15" ShadowDepth="3" Opacity="0.5" Color="Black"/>
        </Border.Effect>
        <Grid>
            <Grid.RowDefinitions>
                <RowDefinition Height="Auto"/>
                <RowDefinition Height="*"/>
                <RowDefinition Height="Auto"/>
                <RowDefinition Height="Auto"/>
            </Grid.RowDefinitions>

            <!-- Header (fixed) -->
            <Grid Grid.Row="0" Margin="0,0,0,12">
                <Grid.ColumnDefinitions>
                    <ColumnDefinition Width="*"/>
                    <ColumnDefinition Width="Auto"/>
                    <ColumnDefinition Width="Auto"/>
                </Grid.ColumnDefinitions>
                <StackPanel Grid.Column="0" Orientation="Horizontal" HorizontalAlignment="Left">
                    <Button Content="_" Background="Transparent" Foreground="#99FFFFFF"
                            BorderThickness="0" FontSize="14" Cursor="Hand"
                            Name="CollapseBtn" Padding="4,0" Margin="0,0,8,0"/>
                    <TextBlock Text="Today's ToDos" FontSize="16" FontWeight="Bold"
                               Foreground="White" VerticalAlignment="Center"/>
                </StackPanel>
                <Button Grid.Column="1" Content="&#x2699;"
                        Background="Transparent" Foreground="#AAAAAA"
                        BorderThickness="0" FontSize="16" Cursor="Hand"
                        Name="SettingsBtn" Padding="6,0"/>
                <Button Grid.Column="2" Content="X"
                        Background="Transparent" Foreground="#99FFFFFF"
                        BorderThickness="0" FontSize="14" Cursor="Hand"
                        Name="CloseBtn" Padding="4,0"/>
            </Grid>

            <!-- Scrollable content area -->
            <ScrollViewer Grid.Row="1" VerticalScrollBarVisibility="Auto"
                          HorizontalScrollBarVisibility="Disabled"
                          Name="ContentScroller">
            <StackPanel Name="ContentPanel">

            <!-- Themen Strip (collapsed by default) -->
            <Grid Name="ThemenToggle" Margin="0,0,0,4" Cursor="Hand"
                  Background="Transparent">
                <StackPanel Orientation="Horizontal">
                    <TextBlock Text="&#x25B8;" FontSize="10" FontWeight="Bold"
                               Foreground="#888888" Name="ThemenArrow"
                               VerticalAlignment="Center" Margin="0,0,4,0"/>
                    <TextBlock Name="ThemenHeader" Text="THEMEN" FontSize="11" FontWeight="Bold"
                               Foreground="#888888" VerticalAlignment="Center"/>
                </StackPanel>
            </Grid>
            <StackPanel Name="ThemenPanel" Margin="0,0,0,12" Visibility="Collapsed"/>

            <!-- Overdue Header -->
            <TextBlock Name="OverdueHeader" FontSize="11" FontWeight="Bold"
                       Foreground="#FF4444" Margin="0,0,0,6"
                       Visibility="Collapsed"/>
            <!-- Overdue Items -->
            <StackPanel Name="OverduePanel" Margin="0,0,0,14"/>

            <!-- Heute Header -->
            <TextBlock Name="HeuteHeader" FontSize="11" FontWeight="Bold"
                       Foreground="#FF6B6B" Margin="0,0,0,6"
                       Visibility="Collapsed"/>
            <!-- Heute Items -->
            <StackPanel Name="HeutePanel" Margin="0,0,0,14"/>

            <!-- Due Today Header -->
            <TextBlock Name="DueTodayHeader" FontSize="11" FontWeight="Bold"
                       Foreground="#4ECDC4" Margin="0,0,0,6"
                       Visibility="Collapsed"/>
            <!-- Due Today Items -->
            <StackPanel Name="DueTodayPanel" Margin="0,0,0,14"/>

            <!-- Due This Week Header -->
            <TextBlock Name="DueWeekHeader" FontSize="11" FontWeight="Bold"
                       Foreground="#7B68EE" Margin="0,0,0,6"
                       Visibility="Collapsed"/>
            <!-- Due This Week Items -->
            <StackPanel Name="DueWeekPanel" Margin="0,0,0,14"/>

            <!-- Done Today Header -->
            <TextBlock Name="DoneHeader" FontSize="11" FontWeight="Bold"
                       Foreground="#66BB6A" Margin="0,0,0,6"
                       Visibility="Collapsed"/>
            <!-- Done Today Items -->
            <StackPanel Name="DonePanel" Margin="0,0,0,14"/>

            <!-- Without Due Date Toggle Header -->
            <Grid Name="NoDueDateToggle" Margin="0,0,0,6" Cursor="Hand"
                  Visibility="Collapsed" Background="Transparent">
                <StackPanel Orientation="Horizontal">
                    <TextBlock Text="&#x25B8;" FontSize="11" FontWeight="Bold"
                               Foreground="#888888" Name="NoDueDateArrow"
                               VerticalAlignment="Center" Margin="0,0,4,0"/>
                    <TextBlock Name="NoDueDateHeader" Text="WITHOUT DUE DATE" FontSize="11" FontWeight="Bold"
                               Foreground="#888888" VerticalAlignment="Center"/>
                </StackPanel>
            </Grid>
            <!-- Without Due Date Items (collapsed by default) -->
            <StackPanel Name="NoDueDatePanel" Margin="0,0,0,14" Visibility="Collapsed"/>

            </StackPanel>
            </ScrollViewer>

            <!-- Secretary Chat (fixed at bottom) -->
            <StackPanel Grid.Row="2" Margin="0,8,0,0" Name="ChatPanel">
                <Grid>
                    <Grid.ColumnDefinitions>
                        <ColumnDefinition Width="*"/>
                        <ColumnDefinition Width="Auto"/>
                        <ColumnDefinition Width="Auto"/>
                    </Grid.ColumnDefinitions>
                    <Border Grid.Column="0" Background="#30FFFFFF" CornerRadius="6" Padding="0">
                        <TextBox Name="ChatInput" Background="Transparent" Foreground="White"
                                 FontSize="12" BorderThickness="0" Padding="8,6"
                                 VerticalContentAlignment="Center"
                                 Text="" AcceptsReturn="False"/>
                    </Border>
                    <Button Grid.Column="1" Content="&#x25C4;" Name="PrevBtn"
                            Background="Transparent" Foreground="#555555"
                            BorderThickness="0" FontSize="11" Cursor="Hand"
                            Padding="6,6" Margin="4,0,0,0" ToolTip="Previous response"/>
                    <Button Grid.Column="2" Content="Send" Name="SendBtn"
                            Background="#405090FF" Foreground="#99BBFF"
                            BorderThickness="0" FontSize="11" Cursor="Hand"
                            Padding="10,6" Margin="4,0,0,0"/>
                </Grid>
                <TextBlock Name="ChatStatus" Text="" FontSize="10" Foreground="#666666"
                           Margin="0,4,0,0"/>
                <Border Name="ResponseBorder" Background="#20FFFFFF" CornerRadius="6"
                        Padding="8,6" Margin="0,6,0,0" Visibility="Collapsed" MaxHeight="200">
                    <Grid>
                        <Grid.RowDefinitions>
                            <RowDefinition Height="Auto"/>
                            <RowDefinition Height="*"/>
                        </Grid.RowDefinitions>
                        <Grid Grid.Row="0">
                            <TextBlock Name="ResponseLabel" Text="" FontSize="9"
                                       Foreground="#555555" HorizontalAlignment="Left"
                                       VerticalAlignment="Center"/>
                            <Button Content="X" Name="CloseResponseBtn"
                                    HorizontalAlignment="Right" Background="Transparent"
                                    Foreground="#99FFFFFF" BorderThickness="0" FontSize="10"
                                    Cursor="Hand" Padding="4,0"/>
                        </Grid>
                        <ScrollViewer Grid.Row="1" VerticalScrollBarVisibility="Auto">
                            <TextBlock Name="ResponseText" Text="" FontSize="11" Foreground="#CCCCCC"
                                       TextWrapping="Wrap"/>
                        </ScrollViewer>
                    </Grid>
                </Border>
            </StackPanel>

            <!-- Resize grip row -->
            <Canvas Grid.Row="3" Height="8" Name="ResizeGrip"/>
        </Grid>
    </Border>
</Window>
"@

$reader = [System.Xml.XmlReader]::Create([System.IO.StringReader]::new($xaml))
$window = [System.Windows.Markup.XamlReader]::Load($reader)

$closeBtn         = $window.FindName("CloseBtn")
$settingsBtn      = $window.FindName("SettingsBtn")
$collapseBtn      = $window.FindName("CollapseBtn")
$contentPanel     = $window.FindName("ContentPanel")
$heutePanel       = $window.FindName("HeutePanel")
$heuteHeader      = $window.FindName("HeuteHeader")
$dueTodayPanel    = $window.FindName("DueTodayPanel")
$dueTodayHeader   = $window.FindName("DueTodayHeader")
$dueWeekPanel     = $window.FindName("DueWeekPanel")
$dueWeekHeader    = $window.FindName("DueWeekHeader")
$donePanel        = $window.FindName("DonePanel")
$doneHeader       = $window.FindName("DoneHeader")
$overduePanel     = $window.FindName("OverduePanel")
$overdueHeader    = $window.FindName("OverdueHeader")
$noDueDatePanel   = $window.FindName("NoDueDatePanel")
$noDueDateToggle  = $window.FindName("NoDueDateToggle")
$noDueDateArrow   = $window.FindName("NoDueDateArrow")
$noDueDateHeader  = $window.FindName("NoDueDateHeader")
$themenPanel      = $window.FindName("ThemenPanel")
$themenToggle     = $window.FindName("ThemenToggle")
$themenArrow      = $window.FindName("ThemenArrow")
$themenHeader     = $window.FindName("ThemenHeader")
$contentScroller  = $window.FindName("ContentScroller")
$chatPanel        = $window.FindName("ChatPanel")
$chatInput        = $window.FindName("ChatInput")
$sendBtn          = $window.FindName("SendBtn")
$prevBtn          = $window.FindName("PrevBtn")
$chatStatus       = $window.FindName("ChatStatus")
$responseBorder   = $window.FindName("ResponseBorder")
$responseText     = $window.FindName("ResponseText")
$responseLabel    = $window.FindName("ResponseLabel")
$closeResponseBtn = $window.FindName("CloseResponseBtn")

# ─── Row caches ───────────────────────────────────────────────────────────────
$script:rowCache = @{
    Heute     = @{}
    Overdue   = @{}
    DueToday  = @{}
    DueWeek   = @{}
    NoDueDate = @{}
    Done      = @{}
}
$script:themenRowCache = @{}

# ─── Window position / size from config ──────────────────────────────────────
$screen = [System.Windows.SystemParameters]::WorkArea
if ($null -ne $script:cfg.Left -and $script:cfg.Left -ge 0 -and
    $null -ne $script:cfg.Top  -and $script:cfg.Top  -ge 0 -and
    $null -ne $script:cfg.Width  -and $script:cfg.Width  -gt 0 -and
    $null -ne $script:cfg.Height -and $script:cfg.Height -gt 0) {
    $window.Left   = $script:cfg.Left
    $window.Top    = $script:cfg.Top
    $window.Width  = $script:cfg.Width
    $window.Height = $script:cfg.Height
} else {
    $window.Left   = $screen.Right - 420
    $window.Top    = $screen.Bottom - 620
    $window.Width  = 400
    $window.Height = 600
}

# Restore section expand state
if ($script:cfg.ThemenExpanded) {
    $themenPanel.Visibility = "Visible"
    $themenArrow.Text = [string][char]0x25BE
}
if ($script:cfg.NoDueDateExpanded) {
    $noDueDatePanel.Visibility = "Visible"
    $noDueDateArrow.Text = [string][char]0x25BE
}

# Save position/size on close
$window.Add_Closing({
    $script:cfg.Left   = $window.Left
    $script:cfg.Top    = $window.Top
    $script:cfg.Width  = $window.Width
    $script:cfg.Height = $window.Height
    Save-Config $script:cfg
})

# ─── Draggable window ─────────────────────────────────────────────────────────
$window.Add_MouseLeftButtonDown({ $window.DragMove() })

# ─── Close button ─────────────────────────────────────────────────────────────
$closeBtn.Add_Click({ $window.Close() })
$settingsBtn.Add_Click({ Open-SettingsPanel -Parent $window })

# ─── Collapse / expand ────────────────────────────────────────────────────────
$script:savedHeight = $window.Height
$collapseBtn.Add_Click({
    if ($contentScroller.Visibility -eq "Visible") {
        $script:savedHeight = $window.Height
        $contentScroller.Visibility = "Collapsed"
        $chatPanel.Visibility = "Collapsed"
        $collapseBtn.Content = "+"
        $window.SizeToContent = "Height"
        $window.Height = [double]::NaN
    } else {
        $window.SizeToContent = "Manual"
        $window.Height = $script:savedHeight
        $contentScroller.Visibility = "Visible"
        $chatPanel.Visibility = "Visible"
        $collapseBtn.Content = "_"
    }
})

# ─── NoDueDate toggle ─────────────────────────────────────────────────────────
$noDueDateToggle.Add_MouseLeftButtonDown({
    if ($noDueDatePanel.Visibility -eq "Visible") {
        $noDueDatePanel.Visibility = "Collapsed"
        $noDueDateArrow.Text = [string][char]0x25B8
        $script:cfg.NoDueDateExpanded = $false
    } else {
        $noDueDatePanel.Visibility = "Visible"
        $noDueDateArrow.Text = [string][char]0x25BE
        $script:cfg.NoDueDateExpanded = $true
    }
    Save-Config $script:cfg
})

# ─── Themen toggle ────────────────────────────────────────────────────────────
$themenToggle.Add_MouseLeftButtonDown({
    if ($themenPanel.Visibility -eq "Visible") {
        $themenPanel.Visibility = "Collapsed"
        $themenArrow.Text = [string][char]0x25B8
        $script:cfg.ThemenExpanded = $false
    } else {
        $themenPanel.Visibility = "Visible"
        $themenArrow.Text = [string][char]0x25BE
        $script:cfg.ThemenExpanded = $true
    }
    Save-Config $script:cfg
})

# ─── Keyboard shortcut: Alt+M focuses chat ────────────────────────────────────
$window.Add_KeyDown({
    param($sender, $e)
    if ($e.Key -eq "M" -and [System.Windows.Input.Keyboard]::Modifiers -eq "Alt") {
        $chatInput.Focus()
        $e.Handled = $true
    }
})

# ─── Chat history ─────────────────────────────────────────────────────────────
$script:chatHistory  = @()
$script:historyIndex = -1

function Show-HistoryEntry {
    param([int]$Index)
    if ($script:chatHistory.Count -eq 0) { return }
    $entry = $script:chatHistory[$Index]
    $responseText.Text  = $entry.Response
    $responseLabel.Text = "($($Index + 1)/$($script:chatHistory.Count))  $($entry.Prompt)"
    $responseBorder.Visibility = "Visible"
    $script:historyIndex = $Index
}

$prevBtn.Add_Click({
    if ($script:chatHistory.Count -eq 0) { return }
    $next = if ($script:historyIndex -le 0) { $script:chatHistory.Count - 1 } else { $script:historyIndex - 1 }
    Show-HistoryEntry $next
})

$closeResponseBtn.Add_Click({
    $responseBorder.Visibility = "Collapsed"
    $script:historyIndex = -1
})

# ─── Morgan chat ──────────────────────────────────────────────────────────────
function Send-ToMorgan {
    $message = $chatInput.Text.Trim()
    if ($message -eq "") { return }

    $chatInput.IsEnabled = $false
    $sendBtn.IsEnabled   = $false
    $responseBorder.Visibility = "Collapsed"

    $projectDir = Split-Path -Parent $scriptDir

    if ($message -eq "/task-list") {
        $chatStatus.Text       = "Running calendar triage..."
        $chatStatus.Foreground = "#FFD93D"
        $triageScript = Join-Path (Split-Path -Parent $scriptDir) "Microsoft\Run-CalendarTriage.ps1"

        $runspace = [runspacefactory]::CreateRunspace()
        $runspace.ApartmentState = "STA"
        $runspace.Open()
        $ps = [powershell]::Create()
        $ps.Runspace = $runspace
        $ps.AddScript({
            param($triageScript, $projectDir)
            try {
                Set-Location $projectDir
                $result = & powershell -ExecutionPolicy Bypass -File $triageScript 2>&1
                return ($result | Out-String).Trim()
            } catch {
                return "Triage error: $($_.Exception.Message)"
            }
        }).AddArgument($triageScript).AddArgument($projectDir) | Out-Null

        $handle          = $ps.BeginInvoke()
        $capturedMessage = $message
        $pollTimer = New-Object System.Windows.Threading.DispatcherTimer
        $pollTimer.Interval = [TimeSpan]::FromMilliseconds(500)
        $pollTimer.Add_Tick({
            if ($handle.IsCompleted) {
                $pollTimer.Stop()
                try { $result = $ps.EndInvoke($handle) | Out-String; $result = $result.Trim() }
                catch { $result = "Error: $($_.Exception.Message)" }
                $ps.Dispose(); $runspace.Close()

                $entry = @{ Prompt = $capturedMessage; Response = if ($result) { $result } else { "Triage complete — no output." } }
                $script:chatHistory += $entry
                if ($script:chatHistory.Count -gt 3) { $script:chatHistory = $script:chatHistory[($script:chatHistory.Count - 3)..($script:chatHistory.Count - 1)] }
                Show-HistoryEntry ($script:chatHistory.Count - 1)

                $chatStatus.Text     = ""
                $chatInput.Text      = ""
                $chatInput.IsEnabled = $true
                $sendBtn.IsEnabled   = $true
                $chatInput.Focus()
            }
        }.GetNewClosure())
        $pollTimer.Start()
        return
    }

    $chatStatus.Text       = "Morgan is thinking..."
    $chatStatus.Foreground = "#FFD93D"
    $escapedMessage        = $message -replace '"', '\"'
    $capturedMessage       = $message
    $tmpFile               = [System.IO.Path]::GetTempFileName()

    $runspace = [runspacefactory]::CreateRunspace()
    $runspace.ApartmentState = "STA"
    $runspace.Open()
    $ps = [powershell]::Create()
    $ps.Runspace = $runspace
    $ps.AddScript({
        param($projectDir, $escapedMessage, $tmpFile)
        try {
            Set-Location $projectDir
            & claude -p "$escapedMessage" --agent morgan --allowedTools "Edit" --allowedTools "Write" --allowedTools "Read" --allowedTools "Glob" --allowedTools "Grep" --allowedTools "mcp__onenote__search_meetings" --allowedTools "mcp__onenote__get_meeting_notes" --allowedTools "mcp__onenote__update_meeting_notes" 2>&1 | Tee-Object -FilePath $tmpFile
        } catch {
            "Error: $($_.Exception.Message)" | Set-Content $tmpFile
        }
    }).AddArgument($projectDir).AddArgument($escapedMessage).AddArgument($tmpFile) | Out-Null

    $responseBorder.Visibility = "Visible"
    $responseLabel.Text        = $capturedMessage
    $responseText.Text         = "..."

    $handle = $ps.BeginInvoke()

    $pollTimer = New-Object System.Windows.Threading.DispatcherTimer
    $pollTimer.Interval = [TimeSpan]::FromMilliseconds(500)
    $pollTimer.Add_Tick({
        if (Test-Path $tmpFile) {
            $current = (Get-Content $tmpFile -Raw -Encoding UTF8 -ErrorAction SilentlyContinue)
            if ($current) { $responseText.Text = $current.Trim() }
        }
        if ($handle.IsCompleted) {
            $pollTimer.Stop()
            try { $ps.EndInvoke($handle) | Out-Null } catch {}
            $ps.Dispose()
            $runspace.Close()

            $result = if (Test-Path $tmpFile) {
                $r = (Get-Content $tmpFile -Raw -Encoding UTF8 -ErrorAction SilentlyContinue)
                Remove-Item $tmpFile -Force -ErrorAction SilentlyContinue
                if ($r) { $r.Trim() } else { "(No response)" }
            } else { "(No response)" }

            $entry = @{ Prompt = $capturedMessage; Response = $result }
            $script:chatHistory += $entry
            if ($script:chatHistory.Count -gt 3) { $script:chatHistory = $script:chatHistory[($script:chatHistory.Count - 3)..($script:chatHistory.Count - 1)] }
            Show-HistoryEntry ($script:chatHistory.Count - 1)

            $chatStatus.Text     = ""
            $chatInput.Text      = ""
            $chatInput.IsEnabled = $true
            $sendBtn.IsEnabled   = $true
            $chatInput.Focus()
        }
    }.GetNewClosure())
    $pollTimer.Start()
}

$sendBtn.Add_Click({ Send-ToMorgan })
$chatInput.Add_KeyDown({
    param($sender, $e)
    if ($e.Key -eq "Return") { Send-ToMorgan; $e.Handled = $true }
})

# ─── Sync-Panel: diff-based panel update ─────────────────────────────────────
function Sync-Panel {
    param(
        $Panel,
        [hashtable]$Cache,
        [array]$Tasks,
        [string]$AccentColor,
        [string]$TextColor = "#CCCCCC",
        [bool]$ShowDueBadge = $false,
        [bool]$ShowHintIcon = $false,
        [string]$CategoryMode = "project"
    )

    # Build ordered key list from the desired task order
    $orderedKeys = @()
    foreach ($t in $Tasks) { $orderedKeys += "$($t.Number)|$($t.Section)" }

    $newKeySet = @{}
    foreach ($k in $orderedKeys) { $newKeySet[$k] = $true }

    # Remove rows no longer in the list
    foreach ($key in @($Cache.Keys)) {
        if (-not $newKeySet.ContainsKey($key)) {
            $Panel.Children.Remove($Cache[$key].Grid) | Out-Null
            $Cache.Remove($key)
        }
    }

    # Update existing rows / insert new rows at correct position
    for ($i = 0; $i -lt $Tasks.Count; $i++) {
        $t   = $Tasks[$i]
        $key = "$($t.Number)|$($t.Section)"
        $cat = switch ($CategoryMode) {
            "project"     { if ($t.Project -ne "") { $t.Project } else { "" } }
            "section"     { $t.Section }
            "sectiondate" { if ($t.DueDate) { "$($t.Section) | $($t.DueDate)" } else { $t.Section } }
            default       { "" }
        }

        if ($Cache.ContainsKey($key)) {
            # Ensure row is at the right position
            $currentIndex = $Panel.Children.IndexOf($Cache[$key].Grid)
            if ($currentIndex -ne $i) {
                $Panel.Children.RemoveAt($currentIndex)
                $Panel.Children.Insert($i, $Cache[$key].Grid)
            }
            if (-not $t.IsParentLabel) {
                Update-TaskRow -CachedRow $Cache[$key] -Task $t -Category $cat -ShowDueBadge $ShowDueBadge
            }
        } else {
            $row = if ($t.IsParentLabel) {
                $g = New-ParentLabel -Task $t -AccentColor $AccentColor
                @{ Grid = $g; CheckBox = $null; TextBlock = $null; HintBtn = $null }
            } else {
                New-TaskRow -Task $t -AccentColor $AccentColor -TextColor $TextColor `
                            -Category $cat -ShowDueBadge $ShowDueBadge -ShowHintIcon $ShowHintIcon
            }
            $Panel.Children.Insert($i, $row.Grid)
            $Cache[$key] = $row
        }
    }
}

# ─── Update Widget ────────────────────────────────────────────────────────────
function Update-Widget {
    $todos = Parse-Todos -FilePath $todosFile

    $contentPanel.Dispatcher.Invoke([Action]{ $contentPanel.BeginInit() })

    # ── Themen strip (diff on theme level) ───────────────────────────────────
    $themenData   = Parse-Themen -FilePath $todosFile -AllTasks $todos.AllTasks
    $themenGroups = @{}
    $themenOrder  = @()
    foreach ($entry in $themenData) {
        if (-not $themenGroups.ContainsKey($entry.Thema)) {
            $themenGroups[$entry.Thema] = @()
            $themenOrder += $entry.Thema
        }
        $themenGroups[$entry.Thema] += $entry
    }

    $totalThemenOpen = 0
    foreach ($entry in $themenData) { $totalThemenOpen += $entry.OpenCount }
    $themenHeader.Text = if ($totalThemenOpen -gt 0) { "THEMEN ($totalThemenOpen)" } else { "THEMEN" }

    # Remove cached themes that no longer exist
    foreach ($thema in @($script:themenRowCache.Keys)) {
        if (-not $themenGroups.ContainsKey($thema)) {
            $cached = $script:themenRowCache[$thema]
            $themenPanel.Children.Remove($cached.HeaderGrid) | Out-Null
            $themenPanel.Children.Remove($cached.TaskListPanel) | Out-Null
            $script:themenRowCache.Remove($thema)
        }
    }

    foreach ($thema in $themenOrder) {
        $entries  = $themenGroups[$thema]
        $themaOpen = 0; foreach ($e in @($entries)) { $themaOpen += $e.OpenCount }
        $countStr  = if ($themaOpen -gt 0) { " ($themaOpen)" } else { " ✓" }

        if ($script:themenRowCache.ContainsKey($thema)) {
            # Update header count — keep current visibility as-is
            $cached  = $script:themenRowCache[$thema]
            $labelTb = $cached.LabelTb
            $labelTb.Inlines.Clear()
            $runLabel = New-Object System.Windows.Documents.Run($thema.ToUpper())
            $runCount = New-Object System.Windows.Documents.Run($countStr)
            $runCount.FontWeight = "Normal"
            $runCount.Foreground = if ($themaOpen -gt 0) { "#FFD93D" } else { "#447744" }
            $labelTb.Inlines.Add($runLabel) | Out-Null
            $labelTb.Inlines.Add($runCount) | Out-Null
            $labelTb.Foreground = if ($themaOpen -gt 0) { "#AAAAAA" } else { "#555555" }

            # Update info-button color + popups
            if ($cached.InfoBtn) {
                $themaHints    = Get-ThemaHints -Thema $thema
                $themaHasHints = $themaHints.Count -gt 0
                $cached.InfoBtn.Foreground = New-Object System.Windows.Media.SolidColorBrush(
                    [System.Windows.Media.ColorConverter]::ConvertFromString($(if ($themaHasHints) { "#5599FF" } else { "#FFFFFF" }))
                )
                $cached.InfoBtn.Tag = @{
                    Read     = (New-HintReadPopup -Hints $themaHints -Anchor $cached.InfoBtn)
                    Edit     = (New-HintEditPopup -Hints $themaHints -Anchor $cached.InfoBtn -TaskNumber $thema -TaskSection "__thema__")
                    HasHints = $themaHasHints
                    Thema    = $thema
                }
            }

            # Rebuild task list — visibility stays unchanged
            $cached.TaskListPanel.Children.Clear()
            $allThemaTasks    = @(); foreach ($entry in $entries) { $allThemaTasks += $entry.TaskObjects }
            $allThemaTaskNums = @{}; foreach ($t in $allThemaTasks) { $allThemaTaskNums[$t.Number] = $t }
            $childMap = @{}
            foreach ($t in $allThemaTasks) {
                $pNum = Get-ParentNum $t.Number
                if ($pNum -ne "" -and $allThemaTaskNums.ContainsKey($pNum)) {
                    if (-not $childMap.ContainsKey($pNum)) { $childMap[$pNum] = @() }
                    $childMap[$pNum] += $t
                }
            }
            $roots     = @($allThemaTasks | Where-Object { $pNum = Get-ParentNum $_.Number; $pNum -eq "" -or -not $allThemaTaskNums.ContainsKey($pNum) })
            $openRoots = @($roots | Where-Object { -not $_.IsDone } | Sort-Object { ConvertTo-TaskSortKey $_.Number })
            $doneRoots = @($roots | Where-Object { $_.IsDone  } | Sort-Object { ConvertTo-TaskSortKey $_.Number })
            foreach ($t in ($openRoots + $doneRoots)) {
                $cached.TaskListPanel.Children.Add((New-ThemenGroup -Task $t -AllTaskMap $allThemaTaskNums -ChildMap $childMap)) | Out-Null
            }
        } else {
            # First time seeing this theme — build it collapsed
            $themaGrid = New-Object System.Windows.Controls.Grid
            $themaGrid.Margin     = [System.Windows.Thickness]::new(0, 6, 0, 2)
            $themaGrid.Cursor     = "Hand"
            $themaGrid.Background = "Transparent"

            $arrowTb            = New-Object System.Windows.Controls.TextBlock
            $arrowTb.Text       = [string][char]0x25B8
            $arrowTb.FontSize   = 9
            $arrowTb.FontWeight = "Bold"
            $arrowTb.Foreground = "#666666"
            $arrowTb.VerticalAlignment = "Center"
            $arrowTb.Margin     = [System.Windows.Thickness]::new(0, 0, 4, 0)

            $labelTb            = New-Object System.Windows.Controls.TextBlock
            $labelTb.FontSize   = 10
            $labelTb.FontWeight = "Bold"
            $labelTb.VerticalAlignment = "Center"
            $labelTb.Foreground = if ($themaOpen -gt 0) { "#AAAAAA" } else { "#555555" }
            $runLabel = New-Object System.Windows.Documents.Run($thema.ToUpper())
            $runCount = New-Object System.Windows.Documents.Run($countStr)
            $runCount.FontWeight = "Normal"
            $runCount.Foreground = if ($themaOpen -gt 0) { "#FFD93D" } else { "#447744" }
            $labelTb.Inlines.Add($runLabel) | Out-Null
            $labelTb.Inlines.Add($runCount) | Out-Null

            $headerSP = New-Object System.Windows.Controls.StackPanel
            $headerSP.Orientation = "Horizontal"
            $headerSP.Children.Add($arrowTb) | Out-Null
            $headerSP.Children.Add($labelTb) | Out-Null

            # Info-Button am Thema-Header
            $themaHints   = Get-ThemaHints -Thema $thema
            $themaHasHints = $themaHints.Count -gt 0
            $themaInfoBtn = New-Object System.Windows.Controls.Button
            $themaInfoBtn.Content         = [string][char]0x24D8
            $themaInfoBtn.FontSize        = 10
            $themaInfoBtn.Background      = "Transparent"
            $themaInfoBtn.BorderThickness = [System.Windows.Thickness]::new(0)
            $themaInfoBtn.Foreground      = New-Object System.Windows.Media.SolidColorBrush(
                [System.Windows.Media.ColorConverter]::ConvertFromString($(if ($themaHasHints) { "#5599FF" } else { "#FFFFFF" }))
            )
            $themaInfoBtn.Cursor          = "Hand"
            $themaInfoBtn.Padding         = [System.Windows.Thickness]::new(4, 0, 0, 0)
            $themaInfoBtn.VerticalAlignment = "Center"
            $themaReadPopup = New-HintReadPopup -Hints $themaHints -Anchor $themaInfoBtn
            $themaEditPopup = New-HintEditPopup -Hints $themaHints -Anchor $themaInfoBtn -TaskNumber $thema -TaskSection "__thema__"
            $themaInfoBtn.Tag = @{ Read = $themaReadPopup; Edit = $themaEditPopup; HasHints = $themaHasHints; Thema = $thema }
            $themaInfoBtn.Add_Click({
                param($s, $e)
                $tag = $s.Tag
                if ($tag.HasHints) { $tag.Read.IsOpen = -not $tag.Read.IsOpen }
                $e.Handled = $true
            }.GetNewClosure())
            $themaInfoBtn.Add_MouseDoubleClick({
                param($s, $e)
                $tag = $s.Tag
                $tag.Read.IsOpen = $false
                $tag.Edit.IsOpen = -not $tag.Edit.IsOpen
                $e.Handled = $true
            }.GetNewClosure())
            $headerSP.Children.Add($themaInfoBtn) | Out-Null

            $themaGrid.Children.Add($headerSP) | Out-Null

            $taskListPanel            = New-Object System.Windows.Controls.StackPanel
            $taskListPanel.Margin     = [System.Windows.Thickness]::new(8, 2, 0, 4)
            $taskListPanel.Visibility = "Collapsed"

            $allThemaTasks    = @(); foreach ($entry in $entries) { $allThemaTasks += $entry.TaskObjects }
            $allThemaTaskNums = @{}; foreach ($t in $allThemaTasks) { $allThemaTaskNums[$t.Number] = $t }
            $childMap = @{}
            foreach ($t in $allThemaTasks) {
                $pNum = Get-ParentNum $t.Number
                if ($pNum -ne "" -and $allThemaTaskNums.ContainsKey($pNum)) {
                    if (-not $childMap.ContainsKey($pNum)) { $childMap[$pNum] = @() }
                    $childMap[$pNum] += $t
                }
            }
            $roots     = @($allThemaTasks | Where-Object { $pNum = Get-ParentNum $_.Number; $pNum -eq "" -or -not $allThemaTaskNums.ContainsKey($pNum) })
            $openRoots = @($roots | Where-Object { -not $_.IsDone } | Sort-Object { ConvertTo-TaskSortKey $_.Number })
            $doneRoots = @($roots | Where-Object { $_.IsDone  } | Sort-Object { ConvertTo-TaskSortKey $_.Number })
            foreach ($t in ($openRoots + $doneRoots)) {
                $taskListPanel.Children.Add((New-ThemenGroup -Task $t -AllTaskMap $allThemaTaskNums -ChildMap $childMap)) | Out-Null
            }

            $capturedArrow    = $arrowTb
            $capturedTaskList = $taskListPanel
            $themaGrid.Add_MouseLeftButtonDown({
                param($s, $e)
                if ($capturedTaskList.Visibility -eq "Visible") {
                    $capturedTaskList.Visibility = "Collapsed"
                    $capturedArrow.Text = [string][char]0x25B8
                } else {
                    $capturedTaskList.Visibility = "Visible"
                    $capturedArrow.Text = [string][char]0x25BE
                }
                $e.Handled = $true
            }.GetNewClosure())

            $themenPanel.Children.Add($themaGrid) | Out-Null
            $themenPanel.Children.Add($taskListPanel) | Out-Null
            $script:themenRowCache[$thema] = @{
                HeaderGrid    = $themaGrid
                TaskListPanel = $taskListPanel
                LabelTb       = $labelTb
                ArrowTb       = $arrowTb
                InfoBtn       = $themaInfoBtn
            }
        }
    }

    # ── Heute (alle offenen Heute-Tasks) ─────────────────────────────────────
    $heuteNums = @{}
    foreach ($t in $todos.Heute) { $heuteNums[$t.Number] = $true }

    $openH = @($todos.Heute | Where-Object { -not $_.IsDone })
    $openH = Get-TasksWithParents -Tasks $openH -AllTasks $todos.AllTasks
    Sync-Panel -Panel $heutePanel -Cache $script:rowCache.Heute -Tasks $openH `
               -AccentColor "#FF6B6B" -TextColor "White" -ShowDueBadge $true -ShowHintIcon $false -CategoryMode "project"
    $heuteHeader.Text       = if ($openH.Count -gt 0) { "HEUTE ($($openH.Count))" } else { "HEUTE" }
    $heuteHeader.Visibility = if ($openH.Count -gt 0) { "Visible" } else { "Collapsed" }
    $heutePanel.Visibility  = if ($openH.Count -gt 0) { "Visible" } else { "Collapsed" }

    # ── Overdue ───────────────────────────────────────────────────────────────
    $openOD = @($todos.Overdue | Where-Object { -not $heuteNums[$_.Number] } | Sort-Object { $_.DueDate })
    $openOD = Get-TasksWithParents -Tasks $openOD -AllTasks $todos.AllTasks
    Sync-Panel -Panel $overduePanel -Cache $script:rowCache.Overdue -Tasks $openOD `
               -AccentColor "#FF4444" -ShowHintIcon $false -CategoryMode "sectiondate"
    $overdueHeader.Text       = if ($openOD.Count -gt 0) { "OVERDUE ($($openOD.Count))" } else { "OVERDUE" }
    $overdueHeader.Visibility = if ($openOD.Count -gt 0) { "Visible" } else { "Collapsed" }
    $overduePanel.Visibility  = if ($openOD.Count -gt 0) { "Visible" } else { "Collapsed" }

    # ── Due Today ─────────────────────────────────────────────────────────────
    $openDT = @($todos.DueToday | Where-Object { -not $_.IsDone })
    $openDT = Get-TasksWithParents -Tasks $openDT -AllTasks $todos.AllTasks
    Sync-Panel -Panel $dueTodayPanel -Cache $script:rowCache.DueToday -Tasks $openDT `
               -AccentColor "#4ECDC4" -ShowHintIcon $false -CategoryMode "section"
    $dueTodayHeader.Text       = if ($openDT.Count -gt 0) { "DUE TODAY ($($openDT.Count))" } else { "DUE TODAY" }
    $dueTodayHeader.Visibility = if ($openDT.Count -gt 0) { "Visible" } else { "Collapsed" }
    $dueTodayPanel.Visibility  = if ($openDT.Count -gt 0) { "Visible" } else { "Collapsed" }

    # ── Due This Week ─────────────────────────────────────────────────────────
    $openDW = @($todos.DueThisWeek | Where-Object { -not $_.IsDone })
    $openDW = Get-TasksWithParents -Tasks $openDW -AllTasks $todos.AllTasks
    Sync-Panel -Panel $dueWeekPanel -Cache $script:rowCache.DueWeek -Tasks $openDW `
               -AccentColor "#7B68EE" -ShowHintIcon $false -CategoryMode "sectiondate"
    $dueWeekHeader.Text       = if ($openDW.Count -gt 0) { "DUE NEXT 7 DAYS ($($openDW.Count))" } else { "DUE NEXT 7 DAYS" }
    $dueWeekHeader.Visibility = if ($openDW.Count -gt 0) { "Visible" } else { "Collapsed" }
    $dueWeekPanel.Visibility  = if ($openDW.Count -gt 0) { "Visible" } else { "Collapsed" }

    # ── Without Due Date ─────────────────────────────────────────────────────
    $openND = @($todos.NoDueDate | Where-Object { -not $heuteNums[$_.Number] })
    $openND = Get-TasksWithParents -Tasks $openND -AllTasks $todos.AllTasks
    Sync-Panel -Panel $noDueDatePanel -Cache $script:rowCache.NoDueDate -Tasks $openND `
               -AccentColor "#888888" -ShowHintIcon $false -CategoryMode "section"
    $noDueDateHeader.Text      = if ($openND.Count -gt 0) { "WITHOUT DUE DATE ($($openND.Count))" } else { "WITHOUT DUE DATE" }
    $noDueDateToggle.Visibility = if ($openND.Count -gt 0) { "Visible" } else { "Collapsed" }

    # ── Done Today ────────────────────────────────────────────────────────────
    Sync-Panel -Panel $donePanel -Cache $script:rowCache.Done -Tasks $todos.DoneToday `
               -AccentColor "#66BB6A" -ShowHintIcon $false -CategoryMode "project"
    $doneHeader.Text       = if ($todos.DoneToday.Count -gt 0) { "DONE TODAY ($($todos.DoneToday.Count))" } else { "DONE TODAY" }
    $doneHeader.Visibility = if ($todos.DoneToday.Count -gt 0) { "Visible" } else { "Collapsed" }

    $contentPanel.Dispatcher.Invoke([Action]{ $contentPanel.EndInit() })
}

# ─── Initial load & file watcher ─────────────────────────────────────────────
Update-Widget

$watcher = New-Object System.IO.FileSystemWatcher
$watcher.Path             = $scriptDir
$watcher.Filter           = "todos.md"
$watcher.NotifyFilter     = [System.IO.NotifyFilters]::LastWrite -bor [System.IO.NotifyFilters]::FileName
$watcher.EnableRaisingEvents = $true

$dispatcher           = $window.Dispatcher
$script:debounceTimer = $null
$watcherAction = {
    $dispatcher.BeginInvoke([Action]{
        if ($script:debounceTimer) { $script:debounceTimer.Stop() }
        $script:debounceTimer = New-Object System.Windows.Threading.DispatcherTimer
        $script:debounceTimer.Interval = [TimeSpan]::FromMilliseconds(300)
        $script:debounceTimer.Add_Tick({
            $script:debounceTimer.Stop()
            Update-Widget
        }.GetNewClosure())
        $script:debounceTimer.Start()
    })
}
Register-ObjectEvent -InputObject $watcher -EventName Changed -Action $watcherAction | Out-Null
Register-ObjectEvent -InputObject $watcher -EventName Created -Action $watcherAction | Out-Null
Register-ObjectEvent -InputObject $watcher -EventName Renamed -Action $watcherAction | Out-Null

$window.Add_Closed({
    $watcher.EnableRaisingEvents = $false
    $watcher.Dispose()
})

$window.ShowDialog() | Out-Null
