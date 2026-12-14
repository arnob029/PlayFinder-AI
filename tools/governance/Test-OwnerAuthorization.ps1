#requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$EvidencePath,
    [Parameter(Mandatory)][string]$ExpectedScopePath,
    [string]$OriginalApprovalSha256,
    [string]$RefreshedApprovalSha256
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'owner-authorization.ps1')

try {
    if ($PSBoundParameters.ContainsKey('OriginalApprovalSha256') -or $PSBoundParameters.ContainsKey('RefreshedApprovalSha256')) {
        if (-not $OriginalApprovalSha256 -or -not $RefreshedApprovalSha256) { throw 'The refreshed gate requires both SHA-256 pins.' }
        . (Join-Path $PSScriptRoot 'owner-authorization-refresh.ps1')
        $evidence = (Read-PlayFinderRefreshedApproval -OriginalPath $EvidencePath -OriginalSha256 $OriginalApprovalSha256 -RefreshedSha256 $RefreshedApprovalSha256).Evidence
    } else {
        $evidence = Get-Content -LiteralPath $EvidencePath -Raw -Encoding UTF8 | ConvertFrom-Json
    }
    $expected = Get-Content -LiteralPath $ExpectedScopePath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($expected -isnot [pscustomobject]) { throw 'Expected a trusted scope object.' }
    $scope = @{}
    foreach ($property in $expected.PSObject.Properties) { $scope[$property.Name] = $property.Value }
    Assert-PlayFinderOwnerAuthorization -Evidence $evidence -ExpectedScope $scope
} catch {
    throw 'Owner authorization validation failed. Check the owner record, trusted scope, and current window.'
}
Write-Output 'PASS: Owner authorization for the supplied project scope.'
