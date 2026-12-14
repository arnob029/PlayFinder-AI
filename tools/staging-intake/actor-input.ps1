#requires -Version 5.1

function Get-AcceptanceRole([string]$Selection) {
    switch ($Selection.Trim()) {
        '1' { 'player' }
        '2' { 'owner' }
        '3' { 'super_admin' }
    }
}

function Resolve-AcceptanceEmail([string]$InputText, [string[]]$PlayerRoster = @()) {
    $value = $InputText.Trim()
    if ($value -match '^(?:[\u2022\u2023\u2043\u25E6\u2219\u2013\u2014*]|-\s)') {
        return @{ Error = 'Remove the leading bullet. Enter only the plain email address.' }
    }
    if ($PlayerRoster.Count -eq 4 -and $value -cmatch '^[1-4]$') {
        $value = $PlayerRoster[[int]$value - 1]
    }
    if ($value.Length -gt 254 -or $value -cnotmatch '^[A-Za-z0-9][A-Za-z0-9._+%-]*@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$') {
        return @{ Error = 'Enter only the plain email address, with no label, bullet or angle brackets.' }
    }
    if ($PlayerRoster.Count -and $PlayerRoster -inotcontains $value) {
        return @{ Error = 'Choose one of the four owner-supplied Player accounts.' }
    }
    return @{ Email = $value.ToLowerInvariant() }
}

function Read-AcceptancePlayerRoster([string]$Path) {
    $matchesByIndex = @{}
    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8) {
        if ($line -cmatch '^\s*([1-4])\.\s+\x60([^\x60]+@[^\x60]+)\x60\s*$') {
            $index = [int]$Matches[1]
            $email = Resolve-AcceptanceEmail $Matches[2]
            if (!$email.ContainsKey('Email') -or $matchesByIndex.ContainsKey($index)) { throw 'The supplied roster is ambiguous.' }
            $matchesByIndex[$index] = $email.Email
        }
    }
    $roster = @(1..4 | ForEach-Object { $matchesByIndex[$_] })
    if (@($roster | Where-Object { $_ } | Sort-Object -Unique).Count -ne 4) { throw 'Expected four distinct owner-supplied Player accounts.' }
    return $roster
}
