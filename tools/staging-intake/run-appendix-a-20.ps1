#requires -Version 5.1
[CmdletBinding()]
param([switch]$ValidateOnly)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$repo = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$dist = Join-Path $repo 'dist'
$cli = Join-Path $dist 'playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/windows-x64/supabase.exe'
$helper = Join-Path $dist 'playfinder-ai-staging-checkpoint-007/single-session-helpers.ps1'
$baseline = Join-Path $dist 'playfinder-ai-staging-checkpoint-012/apply-012-20261214-131759-13616/postflight-result.json'
$prefix = Join-Path $dist 'playfinder-ai-prefix-001-012-09f26bd98033'
$generator = Join-Path $PSScriptRoot 'appendix-a-20.mjs'
$dataset = Join-Path $PSScriptRoot 'appendix-a-facilities.json'
$pin = [ordered]@{}
$pin[$cli] = '3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639'
$pin[$helper] = '1953d9a606c6fd41200652d880e753c793ba42aec1a8aaa4cfe2336ae786cab2'
$pin[$baseline] = '618096e50877dcaa3683c17074425313b088ed33574dbd5ecc079a76ac640d33'
$pin[$generator] = '12fe372b71b43c92b298cf690b12a88f56dfff666e05a1178a92c194b5416097'
$pin[$dataset] = '6eae2bd5998fe2a080982cadcf19eebdaeda2c0f10ac96fdd1237ee8c4fd148b'
$target = '--remote=postgresql://postgres.buoijjanorijrzdrpkcc@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=require'
$script:nativeExit = $null
$script:sqlState = ''
$script:nativeCategory = ''
$locks = @()
$run = $null
$password = $null
$stage = 'local validation'

function Read-IntakeJsonRows([string]$Json) {
    $body = $Json.Trim()
    $decoded = ConvertFrom-Json -InputObject $body
    if ($body.StartsWith('[')) {
        foreach ($row in $decoded) { $row }
        return
    }
    if (!$decoded.PSObject.Properties['rows'] -or $decoded.rows -isnot [array]) { throw 'Unexpected CLI response.' }
    foreach ($row in $decoded.rows) { $row }
}

function Get-IntakeNativeCategory([string]$Text) {
    if ($Text -match 'permissiondenied|EPERM|fileSystem\.writeFile') { return 'Local CLI filesystem permission' }
    if ($Text -match 'password authentication failed|28P01') { return 'Database authentication' }
    if ($Text -match 'requires? .{0,40}--yes|cancelled|canceled|confirmation required|end of input|non.interactive') { return 'CLI confirmation' }
    if ($Text -match 'failed to connect|connection refused|timed out|temporary failure in name resolution|no such host') { return 'Database connection' }
    if ($Text -match '\bSQLSTATE\b|\bERROR:') { return 'Database or CLI error' }
    return 'Unclassified native error'
}

function Invoke-PinnedIntake([string]$Name, [string]$Sql, [switch]$Write) {
    $arguments = @('db','query','--workdir',$prefix,$target,'--output-format','json','--file',$Sql)
    if ($Write) { $arguments += '--yes' } else { $arguments += '--read-only' }
    $result = Invoke-CheckpointProcess -Executable $cli -Arguments $arguments -Password $password -ConfirmMigration:$Write
    $script:nativeExit = $result.ExitCode
    $output = $result.StdErr + [char]10 + $result.StdOut
    $state = [regex]::Match($output, '(?i)\bSQL\s*STATE\s*[:=]?\s*([0-9A-Z]{5})\b')
    $script:sqlState = if ($state.Success) { ' SQLSTATE ' + $state.Groups[1].Value } else { '' }
    $script:nativeCategory = if (!$result.Started) { 'CLI launch failure' } elseif ($nativeExit -ne 0) { Get-IntakeNativeCategory $output } else { '' }
    Set-Content -LiteralPath (Join-Path $run "$Name.log") -Value @("Started: $($result.Started)","Native exit: $nativeExit","SQL state: $sqlState","Category: $nativeCategory")
    if (!$result.Started -or $nativeExit -ne 0) { throw 'Native query failed.' }
    $body = [regex]::Replace($result.StdOut, '(?m)^Target: custom Postgres \([A-Za-z0-9.:-]+\)[ \t]*\r?\n', '').Trim()
    Read-IntakeJsonRows $body
}

try {
    foreach ($path in $pin.Keys) {
        $locks += [IO.File]::Open($path, 'Open', 'Read', 'Read')
        if ((Get-FileHash -LiteralPath $path).Hash -ine $pin[$path]) { throw 'Local pin differs.' }
    }
    $checkpoint = Get-Content -LiteralPath $baseline -Raw -Encoding UTF8 | ConvertFrom-Json
    if (!$checkpoint.ExactLedger -or $checkpoint.Ledger.Count -ne 12 -or $checkpoint.Ledger[-1] -cne '012/public_player_email_confirmation' -or
        $checkpoint.FailureCount -ne 0 -or $checkpoint.Fingerprint001To011 -cne '06bbd890413fe61cb2742ad54aee4b6d') { throw 'Saved baseline differs.' }
    $source = @(Read-IntakeJsonRows (Get-Content -LiteralPath $dataset -Raw -Encoding UTF8))
    if ($source.Count -ne 20 -or $source[0].ordinal -ne 1 -or $source[-1].ordinal -ne 20) { throw 'Pinned dataset row shape differs.' }
    $arrayProbe = @(Read-IntakeJsonRows '[{"ordinal":1},{"ordinal":2}]')
    $envelopeProbe = @(Read-IntakeJsonRows '{"rows":[{"ordinal":1},{"ordinal":2}]}')
    if ($arrayProbe.Count -ne 2 -or $envelopeProbe.Count -ne 2 -or $arrayProbe[1].ordinal -ne 2 -or $envelopeProbe[1].ordinal -ne 2) {
        throw 'PowerShell JSON row handling differs.'
    }
    if ((Get-IntakeNativeCategory 'PermissionDenied: FileSystem.writeFile [test]') -cne 'Local CLI filesystem permission' -or
        (Get-IntakeNativeCategory 'ERROR: password authentication failed (SQLSTATE 28P01)') -cne 'Database authentication' -or
        (Get-IntakeNativeCategory 'confirmation required; use --yes') -cne 'CLI confirmation') { throw 'Native error diagnostics differ.' }
    $node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $queries = @{}
    foreach ($mode in 'read','write') {
        $queries[$mode] = @(& $node $generator $mode)
        if ($LASTEXITCODE -ne 0 -or $queries[$mode].Count -eq 0) { throw 'Pinned query generation failed.' }
    }
    if ($ValidateOnly) { Write-Output 'PASS: 20 owner-supplied records, pinned generated SQL and saved staging 012 baseline.'; return }
    . $helper
    $run = (New-Item -ItemType Directory -Path (Join-Path $dist ('playfinder-ai-local-acceptance/appendix-a-20-' + [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss') + '-' + $PID))).FullName
    Set-Content -LiteralPath (Join-Path $run 'scope.txt') -Value 'Staging buoijjanorijrzdrpkcc only. Pending intake for 20 pinned Appendix A slugs. No accounts, pins, publication or slots.'
    foreach ($mode in 'read','write') {
        $query = Join-Path $run "$mode.sql"
        [IO.File]::WriteAllLines($query, [string[]]$queries[$mode], [Text.UTF8Encoding]::new($false))
        $locks += [IO.File]::Open($query, 'Open', 'Read', 'Read')
    }
    Get-FileHash -LiteralPath @((Join-Path $run 'read.sql'),(Join-Path $run 'write.sql')) | Select-Object @{n='Name';e={Split-Path -Leaf $_.Path}},Hash |
        ConvertTo-Json | Set-Content -LiteralPath (Join-Path $run 'query-hashes.json') -Encoding UTF8
    $stage = 'masked local staging database entry'
    $password = Read-Host 'Staging database password for the 20-record pending intake (masked)' -AsSecureString
    if (!$password -or !$password.Length) { throw 'No password supplied.' }
    $stage = 'read-only ledger and facility reconciliation'
    $before = @(Invoke-PinnedIntake 'before' (Join-Path $run 'read.sql'))
    ConvertTo-Json -InputObject $before -Depth 6 | Set-Content -LiteralPath (Join-Path $run 'before.json') -Encoding UTF8
    if ($before.Count -ne 20 -or ($before.slug -join ',') -cne ($source.slug -join ',') -or
        @($before | Where-Object decision -CNotIn @('ready','existing')).Count) { throw 'Staging ledger or a source identity blocks this batch.' }
    $stage = 'insert only missing pending facilities'
    $outcome = if (@($before | Where-Object decision -CEQ 'ready').Count) {
        @(Invoke-PinnedIntake 'insert' (Join-Path $run 'write.sql'))
    } else {
        @($before | ForEach-Object { [pscustomobject]@{ordinal=$_.ordinal;slug=$_.slug;result='skipped_existing';sports_inserted=0} })
    }
    ConvertTo-Json -InputObject @($outcome) -Depth 6 | Set-Content -LiteralPath (Join-Path $run 'insert-result.json') -Encoding UTF8
    if (@($outcome).Count -ne 20 -or ($outcome.slug -join ',') -cne ($source.slug -join ',') -or
        @($outcome | Where-Object result -CNotIn @('inserted_pending','skipped_existing')).Count) { throw 'Unexpected write result.' }
    $stage = 'read back all 20 facilities'
    $after = @(Invoke-PinnedIntake 'after' (Join-Path $run 'read.sql'))
    ConvertTo-Json -InputObject $after -Depth 6 | Set-Content -LiteralPath (Join-Path $run 'readback.json') -Encoding UTF8
    if ($after.Count -ne 20 -or ($after.slug -join ',') -cne ($source.slug -join ',') -or @($after | Where-Object decision -CNE 'existing').Count) { throw 'Incomplete readback.' }
    for ($i=0; $i -lt $source.Count; $i++) {
        $row = $after[$i]
        if ($outcome[$i].result -ceq 'inserted_pending' -and ($row.verification_status -cne 'pending_verification' -or !$row.unassigned -or
            $row.published -or $row.has_coordinates -or $row.has_slots -or $row.display_address -cne $source[$i].address -or
            $row.business_phone -cne $source[$i].phone -or ($row.stored_sports -join ',') -cne (($source[$i].sports | Sort-Object) -join ','))) {
            throw 'A newly inserted row differs from its pending source scope.'
        }
        if ($outcome[$i].result -ceq 'skipped_existing' -and
            (ConvertTo-Json -InputObject $row -Compress -Depth 5) -cne (ConvertTo-Json -InputObject $before[$i] -Compress -Depth 5)) {
            throw 'A previously stored row changed during the intake window.'
        }
    }
    $status = 'PASS: ' + @($outcome | Where-Object result -CEQ 'inserted_pending').Count + ' inserted pending, ' +
        @($outcome | Where-Object result -CEQ 'skipped_existing').Count + ' skipped existing, 20 matched, ' +
        @($after | Where-Object published).Count + ' published, ' + @($after | Where-Object has_coordinates).Count + ' with coordinates.'
    Set-Content -LiteralPath (Join-Path $run 'status.txt') -Value $status
    Write-Output "$status Evidence: $run"
} catch {
    $status = "STOP: $stage. Native exit: $nativeExit.$sqlState $nativeCategory".TrimEnd()
    if ($run) { Set-Content -LiteralPath (Join-Path $run 'status.txt') -Value $status }
    if ($stage -ceq 'insert only missing pending facilities' -and $nativeExit -ne 0 -and $nativeCategory -cnotin @('Database authentication','CLI launch failure')) {
        try {
            $observed = @(Invoke-PinnedIntake 'verification-after-stop' (Join-Path $run 'read.sql'))
            ConvertTo-Json -InputObject $observed -Depth 6 | Set-Content -LiteralPath (Join-Path $run 'verification-after-stop.json') -Encoding UTF8
        } catch {
            # Preserve the original insert failure and any native read diagnostic. No automatic write retry.
        }
    }
    throw $status
} finally {
    if ($password) { $password.Dispose() }
    foreach ($lock in $locks) { $lock.Dispose() }
}
