#requires -Version 5.1

function ConvertFrom-PlayFinderApprovalTime($Value) {
    $time = [DateTimeOffset]::MinValue
    if ($Value -isnot [string] -or
        $Value -cnotmatch '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z|[+-]\d{2}:\d{2})$' -or
        -not [DateTimeOffset]::TryParseExact($Value, [string[]]@("yyyy-MM-dd'T'HH:mm:sszzz","yyyy-MM-dd'T'HH:mm:ss'Z'"),
            [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]::AssumeUniversal, [ref]$time)) {
        throw 'Owner authorization times require seconds and an explicit UTC offset.'
    }
    return $time
}

function Assert-PlayFinderOwnerAuthorization {
    param(
        [Parameter(Mandatory)]$Evidence,
        [Parameter(Mandatory)][System.Collections.IDictionary]$ExpectedScope,
        [DateTimeOffset]$Now = [DateTimeOffset]::UtcNow,
        [TimeSpan]$MaximumWindow = [TimeSpan]::Zero
    )

    $fields = @('schema','actorRole','ownerOperator','authorized','windowStart','windowEnd','attestedAt','scope')
    if ($Evidence -isnot [pscustomobject] -or @($Evidence.PSObject.Properties).Count -ne $fields.Count -or
        @($fields | Where-Object { $null -eq $Evidence.PSObject.Properties[$_] }).Count -ne 0) {
        throw 'Expected the project owner authorization record.'
    }
    if ($Evidence.schema -isnot [string] -or $Evidence.schema -cne 'playfinder-owner-authorization-v1' -or
        $Evidence.actorRole -isnot [string] -or $Evidence.actorRole -cne 'project-owner' -or
        $Evidence.ownerOperator -isnot [string] -or [string]::IsNullOrWhiteSpace($Evidence.ownerOperator) -or
        $Evidence.authorized -isnot [bool] -or -not $Evidence.authorized) {
        throw 'The named project owner must explicitly authorize the operation.'
    }

    $required = @('project','operation','workItem')
    switch -CaseSensitive ($ExpectedScope['operation']) {
        { $_ -cin @('migration-apply','read-only-metadata-comparison') } {
            $required += @('projectName','projectRef','branch','region','endpoint','pooler',
                'migration','manifestSha256','migrationSha256','cliSha256')
            if ($ExpectedScope['workItem'] -cne $ExpectedScope['migration'] -or
                $ExpectedScope['migration'] -cnotmatch '^\d{3}_[a-z_]+\.sql$') {
                throw 'Expected one exact migration filename.'
            }
        }
        { $_ -cin @('staging','deployment','recovery') } {
            $required += @('target','artifactSha256')
        }
        { $_ -cin @('implementation','integration','testing') } {}
        default { throw 'Unknown project authorization operation.' }
    }
    if ($ExpectedScope['project'] -cne 'PlayFinder AI' -or
        @($required | Where-Object { -not $ExpectedScope.Contains($_) }).Count -ne 0 -or
        $Evidence.scope -isnot [pscustomobject] -or
        @($Evidence.scope.PSObject.Properties).Count -ne $ExpectedScope.Count) {
        throw 'The authorization must match the complete trusted project scope.'
    }
    foreach ($field in $ExpectedScope.Keys) {
        $expected = $ExpectedScope[$field]
        $actual = $Evidence.scope.PSObject.Properties[$field]
        if ($expected -isnot [string] -or [string]::IsNullOrWhiteSpace($expected) -or
            ($field -cmatch 'Sha256$' -and $expected -cnotmatch '^[a-f0-9]{64}$') -or
            $null -eq $actual -or $actual.Value -isnot [string] -or $actual.Value -cne $expected) {
            throw 'The owner authorization scope does not match the trusted request.'
        }
    }
    $start = ConvertFrom-PlayFinderApprovalTime $Evidence.windowStart
    $end = ConvertFrom-PlayFinderApprovalTime $Evidence.windowEnd
    $attested = ConvertFrom-PlayFinderApprovalTime $Evidence.attestedAt
    if ($start -gt $attested -or $attested -gt $Now -or $Now -ge $end -or
        ($MaximumWindow -gt [TimeSpan]::Zero -and ($end - $start) -gt $MaximumWindow)) {
        throw 'Owner authorization is outside the permitted execution window.'
    }
}
