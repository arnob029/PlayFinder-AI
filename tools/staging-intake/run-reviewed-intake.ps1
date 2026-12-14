#requires -Version 5.1
[CmdletBinding()]
param([switch]$ValidateOnly)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$dist = Join-Path $root 'dist'
$prefix = Join-Path $dist 'playfinder-ai-prefix-001-012-09f26bd98033'
$cli = Join-Path $dist 'playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/windows-x64/supabase.exe'
$helper = Join-Path $dist 'playfinder-ai-staging-checkpoint-007/single-session-helpers.ps1'
$postflight = Join-Path $dist 'playfinder-ai-staging-checkpoint-012/apply-012-20261214-131759-13616/postflight-result.json'
$importSql = Join-Path $PSScriptRoot 'import-reviewed-facilities.sql'
$verifySql = Join-Path $PSScriptRoot 'verify-reviewed-facilities.sql'
$remote = '--remote=postgresql://postgres.buoijjanorijrzdrpkcc@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=require'
$pins = [ordered]@{}
$pins[$cli] = '3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639'
$pins[$helper] = '1953d9a606c6fd41200652d880e753c793ba42aec1a8aaa4cfe2336ae786cab2'
$pins[$postflight] = '618096e50877dcaa3683c17074425313b088ed33574dbd5ecc079a76ac640d33'
$pins[$importSql] = 'a95258186e7c5994dd952cc2092cf7da2364268943b9668d349421b93c7ac067'
$pins[$verifySql] = '29bebab355538e8fd148d90947fd25d99c541e9258701200ac9b1dc4a3941f0c'
$names = @('jaff-arena-bashundhara','kick-off-rajshahi-shyampur','oxygen-sports-zone-bayazid','rajshahi-turf-chondrima','turf-nation-tejgaon')
$password = $null
$locks = @()
$run = $null
$stage = 'local validation'
$native = $null
$sqlState = ''

function Invoke-IntakeSql([string]$Name, [string]$Sql, [switch]$Write) {
    $arguments = @('db','query','--workdir',$prefix,$remote,'--output-format','json','--file',$Sql)
    if (!$Write) { $arguments += '--read-only' }
    $result = Invoke-CheckpointProcess -Executable $cli -Arguments $arguments -Password $password -ConfirmMigration:$Write
    $script:native = $result.ExitCode
    $state = [regex]::Match(($result.StdOut + [char]10 + $result.StdErr), '\bSQLSTATE\s+(28P01|28000|42501|42P01|42703|25006|23505)\b')
    $script:sqlState = if ($state.Success) { " SQLSTATE $($state.Groups[1].Value)." } else { '' }
    Set-Content -LiteralPath (Join-Path $run "$Name.log") -Value @("Native exit: $native","Started: $($result.Started)","SQL state: $sqlState")
    if (!$result.Started -or $native -ne 0) { throw 'Native query failed.' }
    $body = [regex]::Replace($result.StdOut, '(?m)^Target: custom Postgres \([A-Za-z0-9.:-]+\)[ \t]*\r?\n', '').Trim()
    if ($body.StartsWith('[')) { return ConvertFrom-Json -InputObject $body }
    $envelope = ConvertFrom-Json -InputObject $body
    if ($null -eq $envelope.PSObject.Properties['rows'] -or $envelope.rows -isnot [array]) { throw 'Unexpected query envelope.' }
    return $envelope.rows
}

try {
    foreach ($file in $pins.Keys) {
        $locks += [IO.File]::Open($file, 'Open', 'Read', 'Read')
        if ((Get-FileHash -LiteralPath $file).Hash -ine $pins[$file]) { throw 'Pinned input differs.' }
    }
    $saved = Get-Content -LiteralPath $postflight -Raw | ConvertFrom-Json
    if (!$saved.ExactLedger -or $saved.Ledger.Count -ne 12 -or $saved.Ledger[-1] -cne '012/public_player_email_confirmation' -or
        $saved.FailureCount -ne 0 -or $saved.Fingerprint001To011 -cne '06bbd890413fe61cb2742ad54aee4b6d') { throw 'Migration baseline differs.' }
    if ($ValidateOnly) { Write-Output 'PASS: pending facility intake files and staging baseline pinned.'; return }
    . $helper
    $run = (New-Item -ItemType Directory -Path (Join-Path $dist ('playfinder-ai-local-acceptance/intake-' +
        [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss') + '-' + $PID))).FullName
    Set-Content -LiteralPath (Join-Path $run 'scope.log') -Value @(
        'Target: playfinder-ai-staging / buoijjanorijrzdrpkcc / main / ap-northeast-1',
        'Scope: five corroborated Appendix A facilities, pending only, no ownership, location or availability.')
    $stage = 'masked local password'
    $password = Read-Host 'Staging database password for pending Appendix A facility intake (masked)' -AsSecureString
    if (!$password -or $password.Length -eq 0) { throw 'No password supplied.' }
    $stage = 'read current candidate slugs'
    $existing = @(Invoke-IntakeSql 'before' $verifySql)
    Set-Content -LiteralPath (Join-Path $run 'before-count.txt') -Value "Matching slugs: $($existing.Count)"
    $stage = 'insert pending facilities'
    $outcome = @(Invoke-IntakeSql 'insert' $importSql -Write)
    if ($outcome.Count -ne 5 -or ($outcome.slug -join ',') -cne ($names -join ',') -or
        @($outcome | Where-Object { $_.result -cnotin @('inserted_pending','skipped_existing') }).Count) {
        throw 'Unexpected intake result or baseline gate stopped the insert.'
    }
    $summary = @($outcome | Select-Object slug,result,sports_inserted)
    $summary | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $run 'insert-result.json') -Encoding UTF8
    $stage = 'verify pending facilities'
    $readback = @(Invoke-IntakeSql 'after' $verifySql)
    $verified = foreach ($item in $summary | Where-Object result -CEQ 'inserted_pending') {
        $matched = @($readback | Where-Object slug -CEQ $item.slug)
        if ($matched.Count -ne 1 -or $matched[0].verification_status -cne 'pending_verification' -or
            !$matched[0].unassigned -or !$matched[0].no_unverified_coordinates -or !$matched[0].no_published_slots -or
            !$matched[0].hidden_from_catalog -or $matched[0].sports.Count -ne $item.sports_inserted) {
            throw 'Inserted facility differs from pending intake scope.'
        }
        $matched[0]
    }
    ConvertTo-Json -InputObject @($verified) -Depth 5 | Set-Content -LiteralPath (Join-Path $run 'verified.json') -Encoding UTF8
    $status = "PASS: $(@($verified).Count) inserted pending; $(@($summary | Where-Object result -CEQ 'skipped_existing').Count) skipped existing."
    Set-Content -LiteralPath (Join-Path $run 'status.txt') -Value $status
    Write-Output "$status Evidence: $run"
} catch {
    $status = "STOP: $stage. Native exit: $native.$sqlState"
    if ($run) { Set-Content -LiteralPath (Join-Path $run 'status.txt') -Value $status }
    throw $status
} finally {
    if ($password) { $password.Dispose() }
    foreach ($lock in $locks) { $lock.Dispose() }
}
