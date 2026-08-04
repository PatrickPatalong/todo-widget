# Encoding: UTF-8 BOM

# ─── Config persistence ───────────────────────────────────────────────────────
function Load-Config {
    if (Test-Path $configFile) {
        try {
            $raw  = Get-Content $configFile -Raw -Encoding UTF8
            $json = ConvertFrom-Json $raw
            return [pscustomobject]@{
                Left              = $json.Left
                Top               = $json.Top
                Width             = $json.Width
                Height            = $json.Height
                ThemenExpanded    = $json.ThemenExpanded
                NoDueDateExpanded = $json.NoDueDateExpanded
            }
        } catch {}
    }
    return [pscustomobject]@{
        Left              = -1
        Top               = -1
        Width             = 400
        Height            = 600
        ThemenExpanded    = $false
        NoDueDateExpanded = $false
    }
}

function Save-Config {
    param($cfg)
    $utf8bom = New-Object System.Text.UTF8Encoding($true)
    [System.IO.File]::WriteAllText($configFile, ($cfg | ConvertTo-Json), $utf8bom)
}
