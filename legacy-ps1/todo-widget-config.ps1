# Encoding: UTF-8 BOM

# ─── Helper: PSCustomObject -> hashtable ──────────────────────────────────────
function ConvertTo-Hashtable {
    param($obj)
    if ($null -eq $obj) { return @{} }
    $ht = @{}
    foreach ($prop in $obj.PSObject.Properties) {
        $val = $prop.Value
        if ($val -is [System.Management.Automation.PSCustomObject]) {
            $ht[$prop.Name] = ConvertTo-Hashtable $val
        } else {
            $ht[$prop.Name] = $val
        }
    }
    return $ht
}

# ─── Config persistence ───────────────────────────────────────────────────────
function Load-Config {
    if (Test-Path $configFile) {
        try {
            $raw  = Get-Content $configFile -Raw -Encoding UTF8
            $json = ConvertFrom-Json $raw

            $themenConfig = @{}
            if ($json.ThemenConfig) {
                $raw2 = ConvertTo-Hashtable $json.ThemenConfig
                foreach ($k in $raw2.Keys) {
                    $v = $raw2[$k]
                    if ($v -is [hashtable]) {
                        $themenConfig[$k] = @{
                            Visible = if ($null -ne $v.Visible) { [bool]$v.Visible } else { $true }
                            Color   = if ($v.Color) { $v.Color } else { "" }
                        }
                    } else {
                        $themenConfig[$k] = @{ Visible = $true; Color = "" }
                    }
                }
            }

            $zieleLinks = @{}
            if ($json.ZieleLinks) {
                $raw3 = ConvertTo-Hashtable $json.ZieleLinks
                foreach ($id in $raw3.Keys) {
                    $e = $raw3[$id]
                    $zieleLinks[$id] = @{
                        Title          = if ($e.Title)          { $e.Title }           else { $id }
                        System         = if ($e.System)         { $e.System }          else { "Custom" }
                        Weight         = if ($e.Weight)         { $e.Weight }          else { 0 }
                        LinkedThemen   = if ($e.LinkedThemen)   { @($e.LinkedThemen) } else { @() }
                        LinkedSections = if ($e.LinkedSections) { @($e.LinkedSections) } else { @() }
                        Notes          = if ($e.Notes)          { $e.Notes }           else { "" }
                    }
                }
            }

            return [pscustomobject]@{
                Left              = if ($null -ne $json.Left)   { $json.Left }   else { -1 }
                Top               = if ($null -ne $json.Top)    { $json.Top }    else { -1 }
                Width             = if ($null -ne $json.Width  -and $json.Width  -gt 0) { $json.Width }  else { 400 }
                Height            = if ($null -ne $json.Height -and $json.Height -gt 0) { $json.Height } else { 600 }
                ThemenExpanded    = if ($null -ne $json.ThemenExpanded)    { $json.ThemenExpanded }    else { $false }
                NoDueDateExpanded = if ($null -ne $json.NoDueDateExpanded) { $json.NoDueDateExpanded } else { $false }
                AccentColor       = if ($json.AccentColor) { $json.AccentColor } else { "#5599FF" }
                ThemenConfig      = $themenConfig
                ZieleLinks        = $zieleLinks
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
        AccentColor       = "#5599FF"
        ThemenConfig      = @{}
        ZieleLinks        = @{}
    }
}

function Save-Config {
    param($cfg)
    $utf8bom = New-Object System.Text.UTF8Encoding($true)
    [System.IO.File]::WriteAllText($configFile, ($cfg | ConvertTo-Json), $utf8bom)
}
