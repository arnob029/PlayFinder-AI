#requires -Version 5.1
$ErrorActionPreference='Stop'
. "$PSScriptRoot/run-release-016-018.ps1" -ValidateOnly
$fixture=Join-Path $release 'execution-20261214-214659-25936'
$good=[pscustomobject]@{StdOut=Get-Content (Join-Path $fixture 'dry-run.stdout') -Raw -Encoding UTF8;StdErr=Get-Content (Join-Path $fixture 'dry-run.stderr') -Raw -Encoding UTF8}
if(!(Test-ReleaseDryRun $good)){throw 'Actual exact staging plan rejected'}
$bad=@(
  [pscustomobject]@{StdOut=$good.StdOut.Replace('buoijjanorijrzdrpkcc','unapproved-target');StdErr=$good.StdErr},
  [pscustomobject]@{StdOut=$good.StdOut.Replace('017_authenticated_pending_facility_previews.sql','019_unapproved.sql');StdErr=$good.StdErr},
  [pscustomobject]@{StdOut=$good.StdOut;StdErr=$good.StdErr.Replace('017_authenticated_pending_facility_previews.sql','016_owner_application_approval.sql')},
  [pscustomobject]@{StdOut=$good.StdOut.Replace('"seeds":[]','"seeds":["unapproved.sql"]');StdErr=$good.StdErr},
  [pscustomobject]@{StdOut=$good.StdOut.Replace('"dryRun":true','"dryRun":false');StdErr=$good.StdErr},
  [pscustomobject]@{StdOut=$good.StdOut;StdErr=$good.StdErr.Replace('playfinder-ai-staging','unapproved-project')},
  [pscustomobject]@{StdOut=$good.StdOut;StdErr=$good.StdErr.Replace('018_initial_player_facility_catalog.sql','019_unapproved.sql')}
)
foreach($value in $bad){if(Test-ReleaseDryRun $value){throw 'Invalid release plan accepted'}}
Write-Output 'PASS: actual named staging plan and seven target/order/scope/seed/notice rejection cases.'
