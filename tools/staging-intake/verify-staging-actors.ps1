#requires -Version 5.1
# Interactive staging-only checks for already provisioned accounts.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$PlayerRosterPath,
    [switch]$ValidateOnly
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'actor-input.ps1')
$playerRoster = @(Read-AcceptancePlayerRoster $PlayerRosterPath)
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$origin = 'https://buoijjanorijrzdrpkcc.supabase.co'
$settings = Get-Content -LiteralPath (Join-Path $root '.env.local')
$targets = @($settings -cmatch '^NEXT_PUBLIC_SUPABASE_URL=')
$keys = @($settings -cmatch '^NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=')
if ($targets.Count -ne 1 -or $targets[0].Split('=',2)[1].Trim().TrimEnd('/') -cne $origin -or
    $keys.Count -ne 1 -or $keys[0].Split('=',2)[1].Trim() -cnotmatch '^sb_publishable_[A-Za-z0-9_-]+$') {
    throw 'The local configuration must name the exact staging project and a publishable key.'
}
$publicHeaders = @{apikey=$keys[0].Split('=',2)[1].Trim()}
if ($ValidateOnly) { Write-Output 'PASS: exact staging configuration and four-account roster.'; return }
$log = Join-Path $root ('dist/playfinder-ai-local-acceptance/staging-actor-checks-' +
    [DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss') + '-' + $PID + '.log')
Set-Content -LiteralPath $log -Value 'Target: playfinder-ai-staging / buoijjanorijrzdrpkcc'

function Record-ActorResult([string]$Message) {
    Add-Content -LiteralPath $log -Value $Message
    Write-Host $Message
}

$attempts = 0
$passedAccounts = @{}
while ($attempts -lt 6) {
    $selection = Read-Host 'Step 1 of 3 - role number only: 1 Player, 2 Owner, 3 Super Admin (blank to finish)'
    if ([string]::IsNullOrWhiteSpace($selection)) { break }
    $role = Get-AcceptanceRole $selection
    if (!$role) { Write-Host 'Enter a role number only. The account email is entered in step 2.'; continue }
    $allowedRoster = @()
    if ($role -ceq 'player') { $allowedRoster = $playerRoster }
    $emailPrompt = if ($role -ceq 'player') {
        'Step 2 of 3 - Player account number 1-4 or plain email (blank to go back)'
    } else {
        "Step 2 of 3 - existing $role account plain email (blank to go back)"
    }
    $email = $null
    do {
        $entered = Read-Host $emailPrompt
        if ([string]::IsNullOrWhiteSpace($entered)) { break }
        $resolved = Resolve-AcceptanceEmail $entered $allowedRoster
        $entered = $null
        if ($resolved.ContainsKey('Error')) { Write-Host $resolved.Error; continue }
        $email = $resolved.Email
        $resolved = $null
    } while (!$email)
    if (!$email) { continue }
    $accountKey = "$role/$email"
    if ($passedAccounts.ContainsKey($accountKey)) { Write-Host 'This account already passed in this run.'; continue }
    if ($role -ceq 'player') {
        $accountNumber = [array]::IndexOf($playerRoster, $email) + 1
        Write-Host "Selected Player account $accountNumber from the supplied list."
    }
    $password = Read-Host "Step 3 of 3 - existing $role staging account password (masked)" -AsSecureString
    if (!$password -or $password.Length -eq 0) { if ($password) { $password.Dispose() }; break }
    $attempts++
    $stage = 'sign-in'
    $bearer = $null
    $auth = $null
    try {
        $buffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
        try {
            $payload = @{email=$email;password=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($buffer)} | ConvertTo-Json -Compress
            $argsForAuth = @{Method='Post';Uri="$origin/auth/v1/token?grant_type=password";Headers=$publicHeaders
                ContentType='application/json';Body=$payload;MaximumRedirection=0;TimeoutSec=15}
            $auth = Invoke-RestMethod @argsForAuth
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($buffer)
            $password.Dispose()
            $argsForAuth = $null
            $payload = $null
            $email = $null
        }
        $bearer = @{apikey=$publicHeaders.apikey; Authorization=('Bearer ' + $auth.access_token)}
        $stage = 'confirmed identity and role'
        if (!$auth.user.email_confirmed_at -or $auth.user.id -cnotmatch '^[0-9a-f-]{36}$') { throw 'Unconfirmed identity.' }
        $profileUri = "$origin/rest/v1/profiles?select=role_key,account_status&id=eq.$($auth.user.id)"
        $profile = @(Invoke-RestMethod -Uri $profileUri -Headers $bearer -MaximumRedirection 0 -TimeoutSec 15)
        if ($profile.Count -ne 1 -or $profile[0].role_key -cne $role -or $profile[0].account_status -cne 'active') {
            throw 'Expected active role.'
        }
        $stage = 'scoped application read'
        $path = switch -CaseSensitive ($role) {
            'player' { '/rest/v1/bookings?select=id&limit=1' }
            'owner' { '/rest/v1/rpc/list_owned_facilities' }
            'super_admin' { '/rest/v1/audit_logs?select=id&limit=1' }
        }
        $null = Invoke-RestMethod -Uri ($origin + $path) -Headers $bearer -MaximumRedirection 0 -TimeoutSec 15
        $passedAccounts[$accountKey] = $true
        Record-ActorResult "PASS: attempt $attempts, $role confirmed sign-in, effective role, scoped read."
    } catch {
        $status = ''
        if ($_.Exception.PSObject.Properties['Response'] -and $_.Exception.Response) {
            $status = ' HTTP ' + [int]$_.Exception.Response.StatusCode
        }
        if ($stage -ceq 'sign-in' -and $_.ErrorDetails -and $_.ErrorDetails.Message) {
            try {
                $body = $_.ErrorDetails.Message | ConvertFrom-Json
                $codeProperty = $body.PSObject.Properties['error_code']
                if ($codeProperty -and $codeProperty.Value -cin @('invalid_credentials','email_not_confirmed',
                    'user_banned','over_request_rate_limit','unexpected_failure')) {
                    $status += " ($($codeProperty.Value))"
                }
            } catch {}
        }
        Record-ActorResult "BLOCKED: attempt $attempts, $role, $stage.$status"
        if ($Error.Count) { $Error.RemoveAt(0) }
    } finally {
        if ($bearer) {
            try {
                $null = Invoke-RestMethod -Method Post -Uri "$origin/auth/v1/logout?scope=local" -Headers $bearer -MaximumRedirection 0 -TimeoutSec 15
                Record-ActorResult "PASS: attempt $attempts test session revoked."
            } catch {
                Record-ActorResult "BLOCKED: attempt $attempts test session revocation could not be verified."
                if ($Error.Count) { $Error.RemoveAt(0) }
            }
        }
        $bearer = $null
        $auth = $null
    }
}
if ($attempts -eq 0) { Record-ActorResult 'No credentials entered. Authenticated staging checks did not run.' }
Write-Host "Evidence: $log"
