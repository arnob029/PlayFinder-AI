#requires -Version 5.1
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'owner-authorization.ps1')
. (Join-Path $PSScriptRoot 'owner-authorization-refresh.ps1')

function Confirm-Rejection([string]$Label, [string]$Reason, [scriptblock]$Action) {
    try { & $Action | Out-Null } catch {
        if ($_.Exception.Message -notlike "*$Reason*") { throw }
        Write-Output "PASS: $Label"
        return
    }
    throw "Unexpected success: $Label"
}

$now = [DateTimeOffset]::Now.ToOffset([TimeSpan]::FromMinutes(345))
$format = 'yyyy-MM-ddTHH:mm:sszzz'
$scope = [ordered]@{
    project='PlayFinder AI'; operation='migration-apply'; workItem='008_synthetic.sql'
    projectName='synthetic-staging'; projectRef='synthetic-ref'; branch='main'; region='synthetic-region'
    endpoint='https://synthetic.invalid/'; pooler='postgresql://synthetic.invalid/postgres'
    migration='008_synthetic.sql'; manifestSha256=('a' * 64); migrationSha256=('b' * 64); cliSha256=('c' * 64)
    additionalScope='preserve this scope field too'
}
$original = [pscustomobject][ordered]@{
    schema='playfinder-owner-authorization-v1'; actorRole='project-owner'; ownerOperator='Synthetic owner'; authorized=$true
    windowStart=$now.AddHours(-2).ToString($format); windowEnd=$now.AddMinutes(-90).ToString($format)
    attestedAt=$now.AddHours(-2).ToString($format); scope=[pscustomobject]$scope
}
$temp = Join-Path $PSScriptRoot ('.synthetic-refresh-' + [guid]::NewGuid().ToString('N'))
$originalPath = Join-Path $temp 'owner.json'
try {
    New-Item -Path $temp -ItemType Directory | Out-Null
    $originalJson = $original | ConvertTo-Json -Depth 8
    [IO.File]::WriteAllText($originalPath, $originalJson, [Text.UTF8Encoding]::new($false))
    $pin = (Get-FileHash -LiteralPath $originalPath).Hash
    Confirm-Rejection 'expired source cannot pass Gate J unchanged' 'execution window' {
        Assert-PlayFinderOwnerAuthorization -Evidence $original -ExpectedScope $scope -Now $now
    }
    Confirm-Rejection 'wrong owner cannot attest' 'Current attestation' {
        New-PlayFinderApprovalWindow $original 'Different owner' 'REFRESH 008_synthetic.sql' $now
    }
    Confirm-Rejection 'missing current confirmation cannot refresh' 'Current attestation' {
        New-PlayFinderApprovalWindow $original $original.ownerOperator '' $now
    }
    Confirm-Rejection 'window cannot exceed 30 minutes' 'WindowMinutes' {
        New-PlayFinderApprovalWindow $original $original.ownerOperator 'REFRESH 008_synthetic.sql' $now -WindowMinutes 31
    }
    $wrongOperation = ConvertFrom-Json -InputObject $originalJson
    $wrongOperation.scope.operation = 'read-only-metadata-comparison'
    Confirm-Rejection 'read-only operation cannot be refreshed for apply' 'migration-apply' {
        New-PlayFinderApprovalWindow $wrongOperation $original.ownerOperator 'REFRESH 008_synthetic.sql' $now
    }

    $refreshed = New-PlayFinderApprovalWindow $original $original.ownerOperator 'REFRESH 008_synthetic.sql' $now
    $first = Save-PlayFinderApprovalWindow $originalPath $refreshed
    $verified = Read-PlayFinderRefreshedApproval -OriginalPath $originalPath -OriginalSha256 $pin -RefreshedSha256 $first.Sha256 -Now $now
    if ($verified.Evidence.ownerOperator -cne $original.ownerOperator -or
        $verified.Evidence.authorized -ne $true -or $verified.Evidence.scope.additionalScope -cne $scope.additionalScope -or
        $verified.Evidence.windowStart -cnotlike '*+05:45' -or $verified.Evidence.attestedAt -cne $verified.Evidence.windowStart -or
        ((ConvertFrom-PlayFinderApprovalTime $verified.Evidence.windowEnd) - (ConvertFrom-PlayFinderApprovalTime $verified.Evidence.windowStart)).TotalMinutes -ne 30) {
        throw 'Valid refresh lost owner, scope, timezone or window.'
    }
    Write-Output 'PASS: valid refresh preserves owner, decision, complete scope and explicit +05:45 offset'
    Confirm-Rejection 'refreshed approval expires at window end' 'execution window' {
        Read-PlayFinderRefreshedApproval -OriginalPath $originalPath -OriginalSha256 $pin -RefreshedSha256 $first.Sha256 -Now $now.AddMinutes(30)
    }
    Confirm-Rejection 'wrong original SHA-256 rejected' 'SHA-256' {
        Read-PlayFinderRefreshedApproval -OriginalPath $originalPath -OriginalSha256 ('0' * 64) -RefreshedSha256 $first.Sha256 -Now $now
    }
    $repeat = Save-PlayFinderApprovalWindow $originalPath $refreshed
    $next = Save-PlayFinderApprovalWindow $originalPath (New-PlayFinderApprovalWindow $original $original.ownerOperator 'REFRESH 008_synthetic.sql' $now.AddSeconds(1))
    if ($repeat.Sha256 -cne $first.Sha256 -or $first.Sha256 -ceq $next.Sha256 -or
        -not (Test-Path -LiteralPath $first.Path) -or (Get-FileHash -LiteralPath $originalPath).Hash -cne $pin) {
        throw 'Repeated refresh changed or overwrote prior evidence.'
    }
    Write-Output 'PASS: repeated refresh is deterministic and retains both prior files'
    Confirm-Rejection 'a refresh cannot replace the pinned original anchor' 'pinned original' {
        Get-PlayFinderRefreshPath $first.Path $next.Sha256
    }

    foreach ($version in 9..13) {
        $candidate = ConvertFrom-Json -InputObject $originalJson
        $candidate.scope.migration = ('{0:000}_synthetic.sql' -f $version)
        $candidate.scope.workItem = $candidate.scope.migration
        $candidatePath = Join-Path $temp "$version-original.json"
        [IO.File]::WriteAllText($candidatePath, ($candidate | ConvertTo-Json -Depth 8))
        $candidatePin = (Get-FileHash -LiteralPath $candidatePath).Hash
        $candidateRefresh = New-PlayFinderApprovalWindow $candidate $candidate.ownerOperator "REFRESH $($candidate.scope.migration)" $now
        $published = Save-PlayFinderApprovalWindow $candidatePath $candidateRefresh
        $null = Read-PlayFinderRefreshedApproval -OriginalPath $candidatePath -OriginalSha256 $candidatePin -RefreshedSha256 $published.Sha256 -Now $now
        Write-Output "PASS: same refresh and pin validation for synthetic migration $version"
    }

    foreach ($key in 'projectRef','manifestSha256','migrationSha256','cliSha256','operation','additionalScope') {
        $modified = $refreshed | ConvertTo-Json -Depth 8 | ConvertFrom-Json
        $modified.scope.$key = 'changed'
        $forged = Save-PlayFinderApprovalWindow $originalPath $modified
        Confirm-Rejection "changed $key rejected even with recalculated file pin" 'trusted request' {
            Read-PlayFinderRefreshedApproval -OriginalPath $originalPath -OriginalSha256 $pin -RefreshedSha256 $forged.Sha256 -Now $now
        }
    }
    $modified = $refreshed | ConvertTo-Json -Depth 8 | ConvertFrom-Json
    $modified.ownerOperator = 'Different owner'
    $forged = Save-PlayFinderApprovalWindow $originalPath $modified
    Confirm-Rejection 'changed owner rejected even with recalculated file pin' 'original owner or decision' {
        Read-PlayFinderRefreshedApproval -OriginalPath $originalPath -OriginalSha256 $pin -RefreshedSha256 $forged.Sha256 -Now $now
    }
    [IO.File]::AppendAllText($first.Path, ' ')
    Confirm-Rejection 'edited refreshed bytes rejected against emitted pin' 'SHA-256' {
        Read-PlayFinderRefreshedApproval -OriginalPath $originalPath -OriginalSha256 $pin -RefreshedSha256 $first.Sha256 -Now $now
    }
} finally {
    if (Test-Path -LiteralPath $temp) {
        foreach ($file in Get-ChildItem -LiteralPath $temp -File -Force) { Remove-Item -LiteralPath $file.FullName }
        Remove-Item -LiteralPath $temp
    }
}
