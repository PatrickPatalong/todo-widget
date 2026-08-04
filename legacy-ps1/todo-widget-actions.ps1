# Encoding: UTF-8 BOM

function Save-TodosFile {
    param([string[]]$Lines, [string]$Path)
    $utf8bom = New-Object System.Text.UTF8Encoding($true)
    [System.IO.File]::WriteAllLines($Path, $Lines, $utf8bom)
}

# ─── Set Task Done ─────────────────────────────────────────────────────────────
function Set-TaskDone {
    param(
        [string]$TaskNumber,
        [string]$TaskSection = ""
    )

    $today = (Get-Date).ToString("yyyy-MM-dd")
    $lines = Get-Content $todosFile -Encoding UTF8
    $currentSection = ""
    $moveTask = $null
    $escapedNum = [regex]::Escape($TaskNumber)

    foreach ($line in $lines) {
        if ($line -match "^## (.+)") { $currentSection = $Matches[1].Trim() }
        if ($line -match "^\| $escapedNum \|") {
            if ($TaskSection -ne "" -and $currentSection -ne $TaskSection) { continue }
            $isHeuteSection = ($currentSection -like "Heute*" -or $currentSection -like "Today*")
            if ($isHeuteSection) {
                $lineParts = $line -split "\|\|", 2
                $cols = $lineParts[0] -split "\|" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" }
                if ($cols.Count -ge 4) {
                    $project = $cols[2]
                    if ($project -ne "" -and $project -ne [char]0x2014 -and $project -ne "-" -and $project -ne "—") {
                        $hintsStr  = if ($lineParts.Count -eq 2) { " || " + $lineParts[1].TrimEnd() } else { "" }
                        $dueSuffix = if ($line -match "(\*\*F.llig:\s*\d{4}-\d{2}-\d{2}\*\*)") { " $($Matches[1])" } else { "" }
                        $moveTask  = @{ Number = $cols[0]; Text = $cols[1]; Project = $project; Date = $today; HintsStr = $hintsStr; DueSuffix = $dueSuffix }
                    }
                }
            }
            break
        }
    }

    if ($moveTask) {
        $newLines = @()
        $insertIndex = -1
        $currentSection = ""

        foreach ($line in $lines) {
            if ($line -match "^## (.+)") {
                if ($currentSection -ieq $moveTask.Project.Trim()) { $insertIndex = $newLines.Count }
                $currentSection = $Matches[1].Trim()
            }

            if ($line -match "^\| $escapedNum \|" -and ($currentSection -like "Heute*" -or $currentSection -like "Today*")) {
                if ($TaskSection -eq "" -or $currentSection -eq $TaskSection) {
                    $line = $line -replace "\| Offen \|", "| Erledigt |"
                    $line = $line -replace "\| Offen$", "| Erledigt"
                    $line = $line -replace "\| Open \|", "| Done |"
                    $line = $line -replace "\| Open$", "| Done"
                    if ($line -match "\| \| \*\*F") { $line = $line -replace "\| \| \*\*F", "| $today | **F" }
                    elseif ($line -match "\| \|\s*$") { $line = $line -replace "\| \|\s*$", "| $today |" }
                    elseif ($line -match "\| \d{4}-\d{2}-\d{2} \|") { $line = $line -replace "\| \d{4}-\d{2}-\d{2} \|", "| $today |" }
                }
            }

            $newLines += $line
            if ($currentSection -ieq $moveTask.Project.Trim() -and $line -match "^\|") { $insertIndex = $newLines.Count }
        }
        if ($currentSection -ieq $moveTask.Project.Trim() -and $insertIndex -eq -1) { $insertIndex = $newLines.Count }

        if ($insertIndex -ge 0) {
            $newRow = "| $($moveTask.Number) | $($moveTask.Text) | Erledigt | $today |$($moveTask.DueSuffix)$($moveTask.HintsStr)"
            $newLines = @($newLines[0..($insertIndex - 1)]) + @($newRow) + @($newLines[$insertIndex..($newLines.Count - 1)])
        }

        Save-TodosFile -Lines $newLines -Path $todosFile
    }
    else {
        $newLines = @()
        $currentSection = ""
        foreach ($line in $lines) {
            if ($line -match "^## (.+)") { $currentSection = $Matches[1].Trim() }
            if ($line -match "^\| $escapedNum \|") {
                if ($TaskSection -eq "" -or $currentSection -eq $TaskSection) {
                    $line = $line -replace "\| Open \|", "| Done |"
                    $line = $line -replace "\| Open$", "| Done"
                    $line = $line -replace "\| Offen \|", "| Erledigt |"
                    $line = $line -replace "\| Offen$", "| Erledigt"
                    if ($line -match "\| \| \*\*F") { $line = $line -replace "\| \| \*\*F", "| $today | **F" }
                    elseif ($line -match "\| \d{4}-\d{2}-\d{2} \| \*\*F") { $line = $line -replace "\| \d{4}-\d{2}-\d{2} \| \*\*F", "| $today | **F" }
                    elseif ($line -match "\| \d{4}-\d{2}-\d{2} \|\s*$") { $line = $line -replace "\| \d{4}-\d{2}-\d{2} \|\s*$", "| $today |" }
                    elseif ($line -match "\| \|\s*$") { $line = $line -replace "\| \|\s*$", "| $today |" }
                }
            }
            $newLines += $line
        }
        Save-TodosFile -Lines $newLines -Path $todosFile
    }
}

# ─── Thema Hints ───────────────────────────────────────────────────────────────
function Get-ThemaHints {
    param([string]$Thema)
    $hintsFile = Join-Path $scriptDir "todo-widget-thema-hints.json"
    if (-not (Test-Path $hintsFile)) { return @() }
    try {
        $data = Get-Content $hintsFile -Raw -Encoding UTF8 | ConvertFrom-Json
        $entry = $data.PSObject.Properties[$Thema]
        if ($entry) { return @($entry.Value) } else { return @() }
    } catch { return @() }
}

function Set-ThemaHints {
    param([string]$Thema, [array]$Hints)
    $hintsFile = Join-Path $scriptDir "todo-widget-thema-hints.json"
    $data = [ordered]@{}
    if (Test-Path $hintsFile) {
        try {
            $existing = Get-Content $hintsFile -Raw -Encoding UTF8 | ConvertFrom-Json
            foreach ($prop in $existing.PSObject.Properties) { $data[$prop.Name] = $prop.Value }
        } catch {}
    }
    $nonEmpty = @($Hints | Where-Object { $_.Trim() -ne "" })
    if ($nonEmpty.Count -gt 0) { $data[$Thema] = $nonEmpty } else { $data.Remove($Thema) }
    $utf8bom = New-Object System.Text.UTF8Encoding($true)
    [System.IO.File]::WriteAllText($hintsFile, ($data | ConvertTo-Json), $utf8bom)
}


function Set-TaskHints {
    param(
        [string]$TaskNumber,
        [string]$TaskSection = "",
        [array]$Hints   # array of strings; empty array removes all hints
    )

    # Thema-Header hints are stored separately
    if ($TaskSection -eq "__thema__") {
        Set-ThemaHints -Thema $TaskNumber -Hints $Hints
        return
    }

    $escapedNum = [regex]::Escape($TaskNumber)
    $lines = Get-Content $todosFile -Encoding UTF8
    $newLines = @()
    $currentSection = ""

    foreach ($line in $lines) {
        if ($line -match "^## (.+)") { $currentSection = $Matches[1].Trim() }

        if ($line -match "^\| $escapedNum \|") {
            if ($TaskSection -eq "" -or $currentSection -eq $TaskSection) {
                # Strip existing hints (everything from || onward)
                $cleanLine = ($line -split "\|\|", 2)[0].TrimEnd()

                # Append new hints at end
                $nonEmptyHints = @($Hints | Where-Object { $_.Trim() -ne "" })
                if ($nonEmptyHints.Count -gt 0) {
                    $hintStr = $nonEmptyHints -join " | "
                    $line = "$cleanLine || $hintStr"
                } else {
                    $line = $cleanLine
                }
            }
        }
        $newLines += $line
    }

    $newLines | Set-Content $todosFile -Encoding UTF8
}

# ─── Set Task Open ─────────────────────────────────────────────────────────────
function Set-TaskOpen {
    param(
        [string]$TaskNumber,
        [string]$TaskSection = ""
    )

    $escapedNum = [regex]::Escape($TaskNumber)
    $lines = Get-Content $todosFile -Encoding UTF8
    $isInHeuteSection = ($TaskSection -like "Heute*" -or $TaskSection -like "Today*")

    if ($isInHeuteSection -or $TaskSection -eq "") {
        $heuteProject  = ""
        $heuteTaskText = ""
        $scanSection = ""
        foreach ($line in $lines) {
            if ($line -match "^## (.+)") { $scanSection = $Matches[1].Trim() }
            if ($line -match "^\| $escapedNum \|" -and ($scanSection -like "Heute*" -or $scanSection -like "Today*")) {
                $cols = $line -split "\|" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" }
                if ($cols.Count -ge 5) {
                    $proj = $cols[2]
                    if ($proj -ne "" -and $proj -ne [char]0x2014 -and $proj -ne "-" -and $proj -ne "—") {
                        $heuteProject  = $proj
                        $heuteTaskText = $cols[1]
                    }
                }
                break
            }
        }

        $newLines = @()
        $currentSection = ""
        foreach ($line in $lines) {
            if ($line -match "^## (.+)") { $currentSection = $Matches[1].Trim() }
            if ($line -match "^\| $escapedNum \|") {
                if ($TaskSection -eq "" -or $currentSection -eq $TaskSection) {
                    $line = $line -replace "\| Done \|", "| Open |"
                    $line = $line -replace "\| Done$", "| Open"
                    $line = $line -replace "\| Erledigt \|", "| Offen |"
                    $line = $line -replace "\| Erledigt$", "| Offen"
                    $line = $line -replace "\| \d{4}-\d{2}-\d{2} \| \*\*F", "| | **F"
                    $line = $line -replace "\| \d{4}-\d{2}-\d{2} \|\s*$",    "| |"
                }
                elseif ($heuteProject -ne "" -and $currentSection -ieq $heuteProject.Trim()) {
                    $pCols = $line -split "\|" | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne "" }
                    if ($pCols.Count -ge 2 -and $pCols[1] -eq $heuteTaskText) { continue }
                }
            }
            $newLines += $line
        }
        Save-TodosFile -Lines $newLines -Path $todosFile
    }
    else {
        # Task is in a project section — just flip status in-place
        $newLines = @()
        $currentSection = ""
        foreach ($line in $lines) {
            if ($line -match "^## (.+)") { $currentSection = $Matches[1].Trim() }
            if ($line -match "^\| $escapedNum \|" -and $currentSection -eq $TaskSection) {
                $line = $line -replace "\| Done \|",     "| Open |"
                $line = $line -replace "\| Done$",       "| Open"
                $line = $line -replace "\| Erledigt \|", "| Offen |"
                $line = $line -replace "\| Erledigt$",   "| Offen"
                # Clear the done date (replace date with empty)
                $line = $line -replace "\| \d{4}-\d{2}-\d{2} \| \*\*F", "| | **F"
                $line = $line -replace "\| \d{4}-\d{2}-\d{2} \|\s*$",    "| |"
            }
            $newLines += $line
        }
        Save-TodosFile -Lines $newLines -Path $todosFile
    }
}
