#requires -Version 5.1
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
. (Join-Path $PSScriptRoot 'actor-input.ps1')

function Confirm-Check([bool]$Condition, [string]$Name) {
    if (!$Condition) { throw "FAIL: $Name" }
    Write-Output "PASS: $Name"
}

$roster = @('qa1@example.test','qa2@example.test','qa3@example.test','qa4@example.test')
Confirm-Check ((Get-AcceptanceRole '1') -ceq 'player') 'separate Player role selection'
Confirm-Check ((Get-AcceptanceRole '2') -ceq 'owner') 'separate Owner role selection'
Confirm-Check ((Get-AcceptanceRole '3') -ceq 'super_admin') 'separate Super Admin role selection'
Confirm-Check ($null -eq (Get-AcceptanceRole 'qa1@example.test')) 'an email cannot be selected as a role'
Confirm-Check ($null -eq (Get-AcceptanceRole 'player qa1@example.test')) 'combined entries cannot be selected as a role'
Confirm-Check ((Resolve-AcceptanceEmail '2' $roster).Email -ceq $roster[1]) 'use a pre-recorded account without typing its address'
Confirm-Check ((Resolve-AcceptanceEmail ' QA1@Example.Test ' $roster).Email -ceq $roster[0]) 'normalize a plain email'
Confirm-Check ((Resolve-AcceptanceEmail 'unknown@example.test' $roster).ContainsKey('Error')) 'reject a replacement Player address'
Confirm-Check ((Resolve-AcceptanceEmail 'player').ContainsKey('Error')) 'reject role words as email'
Confirm-Check ((Resolve-AcceptanceEmail '2').ContainsKey('Error')) 'reject a roster index at the Owner or Admin email step'
foreach ($prefix in @([string][char]0x2022, [string][char]0x2013, '- ', '* ')) {
    Confirm-Check ((Resolve-AcceptanceEmail ($prefix + $roster[0]) $roster).Error -like 'Remove the leading bullet.*') 'explicit leading-bullet rejection'
}
