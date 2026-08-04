# Encoding: UTF-8 BOM

function ConvertTo-TaskSortKey {
    param([string]$Num)
    $parts = $Num -split '\.'
    $key = 0
    $multiplier = 1000000
    foreach ($p in $parts) {
        $n = 0; [int]::TryParse($p, [ref]$n) | Out-Null
        $key += $n * $multiplier
        $multiplier = [math]::Max(1, [int]($multiplier / 1000))
    }
    return $key
}

# ─── Parse Themen ─────────────────────────────────────────────────────────────
function Parse-Themen {
    param([string]$FilePath, [hashtable]$AllTasks)

    $content = Get-Content $FilePath -Raw -Encoding UTF8
    $lines = $content -split "`n"
    $themen = @()
    $inThemen = $false

    foreach ($line in $lines) {
        if ($line -match "^## Themen") { $inThemen = $true; continue }
        if ($inThemen -and $line -match "^## ") { break }
        if (-not $inThemen) { continue }
        if ($line -match "^\| Thema" -or $line -match "^\|[-| ]+\|") { continue }
        # Two-column format: | Thema | Projekt |
        if ($line -match "^\| (.+?) \| (.+?) \|") {
            $thema   = $Matches[1].Trim()
            $projekt = $Matches[2].Trim()

            # Collect all tasks from the matching section
            $entryTasks = @()
            $openCount = 0
            $sortedKeys = $AllTasks.Keys | Sort-Object { ConvertTo-TaskSortKey $_ }
            foreach ($key in $sortedKeys) {
                if ($AllTasks[$key].Section -eq $projekt) {
                    $entryTasks += $AllTasks[$key]
                    if (-not $AllTasks[$key].IsDone) { $openCount++ }
                }
            }

            $themen += @{ Thema = $thema; Projekt = $projekt; OpenCount = $openCount; TaskObjects = $entryTasks }
        }
    }
    return $themen
}

# ─── Parse Todos ──────────────────────────────────────────────────────────────
function Parse-Todos {
    param([string]$FilePath)

    $content = Get-Content $FilePath -Raw -Encoding UTF8
    $today = (Get-Date).ToString("yyyy-MM-dd")
    $lines = $content -split "`n"

    $heute = @()
    $dueToday = @()
    $dueThisWeek = @()
    $overdue = @()
    $noDueDate = @()
    $doneToday = @()
    $allTasks = @{}
    $currentSection = ""

    $todayDate = Get-Date
    $endOfRange = $todayDate.AddDays(7).ToString("yyyy-MM-dd")

    foreach ($line in $lines) {
        if ($line -match "^## (.+)") {
            $currentSection = $Matches[1].Trim()
        }

        if ($line -match "^\| (\d+(?:\.\d+){0,4}) \|") {
            # Split hints from end of line BEFORE column-parsing so || doesn't corrupt column indices
            $lineParts = $line -split "\|\|", 2
            $lineForCols = $lineParts[0]
            $taskHints = @()
            if ($lineParts.Count -eq 2) {
                $taskHints = @($lineParts[1] -split "\|" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" })
            }

            $cols = $lineForCols -split "\|" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" }
            if ($cols.Count -ge 3) {
                $taskNum  = $cols[0]

                # Guard against pipe characters inside task text by capping to known column counts.
                # Heute rows: # | text | project | status | date  (5 cols)
                # Project rows: # | text | status | date          (4 cols)
                # Extra cols from pipes in text are folded back into col[1].
                $isHeuteGuess = ($currentSection -like "Heute*" -or $currentSection -like "Today*")
                $expectedCols = if ($isHeuteGuess) { 5 } else { 4 }
                if ($cols.Count -gt $expectedCols) {
                    $extraCount = $cols.Count - $expectedCols
                    $merged     = ($cols[1..($extraCount + 1)]) -join " | "
                    $cols       = @($cols[0], $merged) + $cols[($extraCount + 2)..($cols.Count - 1)]
                }

                $taskText = $cols[1]

                $taskProject = ""
                $isHeute = ($currentSection -like "Heute*" -or $currentSection -like "Today*")
                if ($isHeute -and $cols.Count -ge 5) {
                    $taskProject = $cols[2]
                    if ($taskProject -eq [char]0x2014 -or $taskProject -eq "-") { $taskProject = "" }
                    $taskStatus = $cols[3]
                }
                else {
                    $taskStatus = $cols[2]
                }

                $doneDate = ""
                if ($taskStatus -match "Done|Closed|Completed|Erledigt") {
                    # Check columns left-to-right after status for the done date,
                    # stopping before any **Fällig/Due** marker to avoid picking up the due date
                    $statusColIndex = if ($isHeute) { 3 } else { 2 }
                    for ($ci = $statusColIndex + 1; $ci -lt $cols.Count; $ci++) {
                        if ($cols[$ci] -match "^\d{4}-\d{2}-\d{2}$") {
                            $doneDate = $cols[$ci]; break
                        }
                    }
                }

                $taskDueDate = ""
                if ($line -match "(Due|F.llig):\s*(\d{4}-\d{2}-\d{2})") {
                    $taskDueDate = $Matches[2]
                }

                $task = @{
                    Number      = $taskNum
                    Text        = $taskText
                    Hints       = $taskHints
                    Status      = $taskStatus
                    Section     = $currentSection
                    Project     = $taskProject
                    IsDone      = ($taskStatus -match "Done|Closed|Completed|Erledigt")
                    IsDoneToday = ($taskStatus -match "Done|Closed|Completed|Erledigt") -and ($doneDate -eq $today)
                    DoneDate    = $doneDate
                    DueDate     = $taskDueDate
                }

                $allTasks[$taskNum] = $task

                if ($task.IsDoneToday) { $doneToday += $task }

                if ($isHeute) {
                    $heute += $task
                }

                if (-not $task.IsDone -and $taskDueDate -ne "" -and $taskDueDate -lt $today) {
                    $overdue += $task
                }

                if (-not $isHeute -and $taskDueDate -ne "") {
                    if ($taskDueDate -eq $today) { $dueToday += $task }
                    elseif ($taskDueDate -gt $today -and $taskDueDate -le $endOfRange) { $dueThisWeek += $task }
                }

                if (-not $task.IsDone -and -not $isHeute -and $taskDueDate -eq "") {
                    $noDueDate += $task
                }
            }
        }
    }

    # Deduplicate Done Today
    $seenDone = @{}
    $dedupedDoneToday = @()
    foreach ($t in $doneToday) {
        if ($t.Section -like "Heute*" -or $t.Section -like "Today*") {
            if (-not $seenDone[$t.Number]) { $dedupedDoneToday += $t; $seenDone[$t.Number] = $true }
        }
    }
    foreach ($t in $doneToday) {
        if (-not ($t.Section -like "Heute*" -or $t.Section -like "Today*")) {
            if (-not $seenDone[$t.Number]) { $dedupedDoneToday += $t; $seenDone[$t.Number] = $true }
        }
    }

    return @{ Heute = $heute; DueToday = $dueToday; DueThisWeek = $dueThisWeek; Overdue = $overdue; NoDueDate = $noDueDate; DoneToday = $dedupedDoneToday; AllTasks = $allTasks }
}
