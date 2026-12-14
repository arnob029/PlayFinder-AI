#requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$EvidencePath,
    [Parameter(Mandatory)][ValidatePattern('\A[0-9a-fA-F]{64}\z')][string]$ExpectedSha256,
    [ValidateRange(1,30)][int]$WindowMinutes = 30
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'owner-authorization.ps1')
. (Join-Path $PSScriptRoot 'owner-authorization-refresh.ps1')

if ([Console]::IsInputRedirected) { throw 'Enter the current owner attestation in an interactive local PowerShell console.' }
$source = [IO.File]::Open((Resolve-Path -LiteralPath $EvidencePath).ProviderPath, 'Open', 'Read', 'Read')
try {
    $original = Read-PlayFinderPinnedApproval $EvidencePath $ExpectedSha256
    $scope = Get-PlayFinderRefreshScope $original ([DateTimeOffset]::Now)
    Write-Host "Refresh only the approved window for $($scope['migration']) on $($scope['projectName']) ($($scope['projectRef']), $($scope['branch']))."
    $owner = Read-Host 'Enter the owner/operator identity as recorded in the original approval'
    $confirmation = Read-Host "To attest that the same owner approval remains current, type REFRESH $($scope['migration'])"
    $refreshed = New-PlayFinderApprovalWindow -Original $original -AttestingOwner $owner -Confirmation $confirmation -Now ([DateTimeOffset]::Now) -WindowMinutes $WindowMinutes
    $saved = Save-PlayFinderApprovalWindow $EvidencePath $refreshed
    $null = Read-PlayFinderRefreshedApproval -OriginalPath $EvidencePath -OriginalSha256 $ExpectedSha256 -RefreshedSha256 $saved.Sha256
    Write-Host "Authorization window: $($refreshed.windowStart) to $($refreshed.windowEnd)"
    Write-Host "Saved: $($saved.Path)"
    Write-Output $saved.Sha256
} finally {
    $source.Dispose()
}
