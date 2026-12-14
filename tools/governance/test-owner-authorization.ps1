#requires -Version 5.1
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'owner-authorization.ps1')

$now = [DateTimeOffset]::UtcNow
$record = [pscustomobject]@{
    schema = 'playfinder-owner-authorization-v1'; actorRole = 'project-owner'
    ownerOperator = 'Synthetic owner'; authorized = $true
    windowStart = $now.AddMinutes(-5).ToString('yyyy-MM-ddTHH:mm:sszzz')
    windowEnd = $now.AddMinutes(5).ToString('yyyy-MM-ddTHH:mm:sszzz')
    attestedAt = $now.AddMinutes(-1).ToString('yyyy-MM-ddTHH:mm:sszzz')
    scope = $null
}
function Confirm-Scope([hashtable]$Scope, [string]$Case) {
    $record.scope = [pscustomobject]$Scope.Clone()
    Assert-PlayFinderOwnerAuthorization -Evidence $record -ExpectedScope $Scope -Now $now
    Write-Output "PASS: $Case"
}
function Confirm-Rejected([hashtable]$Scope, [string]$Case) {
    try { Assert-PlayFinderOwnerAuthorization -Evidence $record -ExpectedScope $Scope -Now $now }
    catch { Write-Output "PASS: $Case"; return }
    throw "Invalid owner authorization passed: $Case"
}

foreach ($operation in 'implementation','integration','testing','staging','deployment','recovery') {
    $phase = @{ project='PlayFinder AI'; operation=$operation; workItem='synthetic-phase' }
    if ($operation -cin @('staging','deployment','recovery')) {
        $phase.target = 'synthetic-target'
        $phase.artifactSha256 = 'a' * 64
    }
    Confirm-Scope $phase "owner authorizes $operation"
}

$migration = @{
    project='PlayFinder AI'; operation='migration-apply'; projectName='synthetic-staging'; projectRef='synthetic-ref'
    branch='main'; region='synthetic-region'; endpoint='https://synthetic.invalid/'
    pooler='postgresql://synthetic.invalid/postgres'; manifestSha256=('a' * 64)
    migrationSha256=('b' * 64); cliSha256=('c' * 64)
}
foreach ($version in 1..12) {
    $migration.migration = ('{0:000}_synthetic.sql' -f $version)
    $migration.workItem = $migration.migration
    Confirm-Scope $migration "owner authorizes synthetic migration $version"
}

foreach ($key in 'projectRef','branch','manifestSha256','migrationSha256','cliSha256','operation','workItem') {
    $record.scope = [pscustomobject]$migration.Clone()
    $record.scope.$key = 'different'
    Confirm-Rejected $migration "rejects mismatched $key"
}
$record.scope = [pscustomobject]$migration.Clone()
$record.actorRole = 'independent-reviewer'
Confirm-Rejected $migration 'rejects reviewer represented as approver'
$record.actorRole = 'project-owner'
$record.authorized = 'true'
Confirm-Rejected $migration 'rejects nonboolean authorization'
$record.authorized = $true
$record.windowEnd = $now.AddSeconds(-1).ToString('yyyy-MM-ddTHH:mm:sszzz')
Confirm-Rejected $migration 'rejects expired authorization'
