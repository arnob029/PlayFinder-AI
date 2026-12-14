#requires -Version 5.1

function Get-PlayFinderApprovalBytesHash([byte[]]$Bytes) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash($Bytes))).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
}

function Read-PlayFinderPinnedApproval([string]$Path, [string]$ExpectedSha256) {
    if ($ExpectedSha256 -notmatch '\A[0-9a-f]{64}\z') { throw 'Supply the trusted SHA-256 pin for the owner authorization.' }
    $file = Get-Item -LiteralPath $Path
    if ($file.PSIsContainer -or $file.PSProvider.Name -ne 'FileSystem' -or
        ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $file.Length -gt 65536) {
        throw 'Expected a regular local owner authorization JSON file.'
    }
    $bytes = [IO.File]::ReadAllBytes($file.FullName)
    if ($bytes.Length -gt 65536 -or (Get-PlayFinderApprovalBytesHash $bytes) -ine $ExpectedSha256) {
        throw 'Owner authorization SHA-256 does not match the trusted pin.'
    }
    return ([Text.UTF8Encoding]::new($false, $true).GetString($bytes).TrimStart([char]0xFEFF) | ConvertFrom-Json)
}

function Get-PlayFinderRefreshPath([string]$OriginalPath, [string]$RefreshedSha256) {
    if ($RefreshedSha256 -notmatch '\A[0-9a-f]{64}\z') { throw 'Supply the SHA-256 returned by the refresh command.' }
    $file = Get-Item -LiteralPath $OriginalPath
    if ($file.BaseName -match '\.refresh-[0-9a-f]{64}\z') { throw 'Use the pinned original approval for each refresh.' }
    return (Join-Path $file.DirectoryName ($file.BaseName + '.refresh-' + $RefreshedSha256.ToLowerInvariant() + '.json'))
}

function Get-PlayFinderRefreshScope($Original, [DateTimeOffset]$Now) {
    if ($Original -isnot [pscustomobject] -or $null -eq $Original.PSObject.Properties['scope'] -or
        $Original.scope -isnot [pscustomobject] -or $null -eq $Original.PSObject.Properties['attestedAt']) {
        throw 'Expected the original structured owner approval.'
    }
    $scope = @{}
    foreach ($property in $Original.scope.PSObject.Properties) { $scope[$property.Name] = $property.Value }
    if ($scope['operation'] -cne 'migration-apply') { throw 'Window refresh is limited to approved migration-apply scopes.' }
    $priorAttestation = ConvertFrom-PlayFinderApprovalTime $Original.attestedAt
    if ($priorAttestation -gt $Now) { throw 'The original attestation is in the future.' }
    Assert-PlayFinderOwnerAuthorization -Evidence $Original -ExpectedScope $scope -Now $priorAttestation
    return $scope
}

function New-PlayFinderApprovalWindow {
    param(
        $Original,
        [string]$AttestingOwner,
        [string]$Confirmation,
        [DateTimeOffset]$Now,
        [ValidateRange(1,30)][int]$WindowMinutes = 30
    )
    $scope = Get-PlayFinderRefreshScope $Original $Now
    if ($AttestingOwner -cne $Original.ownerOperator -or
        $Confirmation -cne "REFRESH $($scope['migration'])") {
        throw 'Current attestation by the recorded project owner is required.'
    }
    $format = 'yyyy-MM-ddTHH:mm:sszzz'
    $culture = [Globalization.CultureInfo]::InvariantCulture
    $refreshed = [pscustomobject][ordered]@{
        schema = $Original.schema
        actorRole = $Original.actorRole
        ownerOperator = $Original.ownerOperator
        authorized = $Original.authorized
        windowStart = $Now.ToString($format, $culture)
        windowEnd = $Now.AddMinutes($WindowMinutes).ToString($format, $culture)
        attestedAt = $Now.ToString($format, $culture)
        scope = $Original.scope
    }
    Assert-PlayFinderOwnerAuthorization -Evidence $refreshed -ExpectedScope $scope -Now $Now -MaximumWindow ([TimeSpan]::FromMinutes(30))
    return $refreshed
}

function Read-PlayFinderRefreshedApproval {
    param([string]$OriginalPath, [string]$OriginalSha256, [string]$RefreshedSha256, [DateTimeOffset]$Now = [DateTimeOffset]::Now)
    $original = Read-PlayFinderPinnedApproval $OriginalPath $OriginalSha256
    $scope = Get-PlayFinderRefreshScope $original $Now
    $path = Get-PlayFinderRefreshPath $OriginalPath $RefreshedSha256
    $refreshed = Read-PlayFinderPinnedApproval $path $RefreshedSha256
    Assert-PlayFinderOwnerAuthorization -Evidence $refreshed -ExpectedScope $scope -Now $Now -MaximumWindow ([TimeSpan]::FromMinutes(30))
    foreach ($key in 'schema','actorRole','ownerOperator','authorized') {
        if ($original.$key -cne $refreshed.$key) { throw 'The refreshed approval changes the original owner or decision.' }
    }
    $start = ConvertFrom-PlayFinderApprovalTime $refreshed.windowStart
    $attested = ConvertFrom-PlayFinderApprovalTime $refreshed.attestedAt
    if ($start -ne $attested -or $start -lt (ConvertFrom-PlayFinderApprovalTime $original.attestedAt)) {
        throw 'The refreshed window must begin at its current attestation.'
    }
    return [pscustomobject]@{ Path = $path; Evidence = $refreshed; Sha256 = $RefreshedSha256.ToLowerInvariant() }
}

function Save-PlayFinderApprovalWindow([string]$OriginalPath, $Refreshed) {
    $bytes = [Text.UTF8Encoding]::new($false).GetBytes((ConvertTo-Json -InputObject $Refreshed -Depth 10))
    $digest = Get-PlayFinderApprovalBytesHash $bytes
    $path = Get-PlayFinderRefreshPath $OriginalPath $digest
    $temp = Join-Path ([IO.Path]::GetDirectoryName($path)) ('.approval-' + [guid]::NewGuid().ToString('N') + '.tmp')
    try {
        [IO.File]::WriteAllBytes($temp, $bytes)
        try { [IO.File]::Move($temp, $path) } catch [IO.IOException] {
            # An identical refresh in the same second has the same bytes and name.
            if (-not [IO.File]::Exists($path)) { throw }
        }
        $null = Read-PlayFinderPinnedApproval $path $digest
    } finally {
        if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
    }
    return [pscustomobject]@{ Path = $path; Sha256 = $digest }
}
