#requires -Version 5.1
[CmdletBinding()]
param([switch]$Apply,[switch]$ValidateOnly,[ValidateSet('016-018','019-022')][string]$ReleaseSet='016-018')
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$release=Join-Path $root "dist/playfinder-ai-release-$ReleaseSet"
$prefix=Join-Path $release 'prefix'
$cli=Join-Path $root 'dist/playfinder-ai-phase-2e-aa2b3804d5343549/tools/supabase/windows-x64/supabase.exe'
$remote='--remote=buoijjanorijrzdrpkcc'
$expected=@('016_owner_application_approval.sql','017_authenticated_pending_facility_previews.sql','018_initial_player_facility_catalog.sql')
$baselineCount=15;$finalCount=18
if($ReleaseSet -eq '019-022'){
 $expected=@('019_owner_self_registration.sql','020_player_facility_contact_details.sql','021_private_profile_avatars.sql','022_dashboard_contact_and_guest_boundaries.sql')
 $baselineCount=18;$finalCount=22
}
. (Join-Path $root 'dist/playfinder-ai-staging-checkpoint-007/single-session-helpers.ps1')
. (Join-Path $root 'tools/governance/owner-authorization.ps1')
$locks=@();$run=$null;$attempted=$false;$stage='local validation'

function Save-Result([string]$Name,$Value) {
  $Value | ConvertTo-Json -Depth 30 | Set-Content -LiteralPath (Join-Path $run $Name) -Encoding UTF8
}
function Assert-ReleaseAuthorization {
  foreach($file in $expected) {
    $version=$file.Substring(0,3)
    $scope=Get-Content -LiteralPath (Join-Path $release "$version-scope.json") -Raw | ConvertFrom-Json
    $evidence=Get-Content -LiteralPath (Join-Path $release "$version-authorization.json") -Raw | ConvertFrom-Json
    if($scope.projectRef -cne 'buoijjanorijrzdrpkcc' -or $scope.projectName -cne 'playfinder-ai-staging' -or
      $scope.endpoint -cne 'https://buoijjanorijrzdrpkcc.supabase.co/' -or $scope.branch -cne 'main' -or
      $scope.region -cne 'ap-northeast-1' -or $scope.migration -cne $file -or
      $scope.manifestSha256 -cne $pins.manifestSha256 -or $scope.cliSha256 -cne $pins.cliSha256) { throw 'Release scope differs' }
    $trusted=@{};foreach($field in $scope.PSObject.Properties){$trusted[$field.Name]=$field.Value}
    Assert-PlayFinderOwnerAuthorization -Evidence $evidence -ExpectedScope $trusted -MaximumWindow ([TimeSpan]::FromMinutes(30))
  }
}
function Invoke-Release([string]$Name,[string[]]$Arguments,[switch]$Write) {
  $result=Invoke-CheckpointProcess -Executable $cli -Arguments $Arguments -ConfirmMigration:$Write
  Save-Result "$Name-process.json" ([ordered]@{started=$result.Started;exitCode=$result.ExitCode})
  # No credentials or row-level PII are emitted by these scoped operations.
  [IO.File]::WriteAllText((Join-Path $run "$Name.stdout"),$result.StdOut,[Text.UTF8Encoding]::new($false))
  [IO.File]::WriteAllText((Join-Path $run "$Name.stderr"),$result.StdErr,[Text.UTF8Encoding]::new($false))
  if(!$result.Started -or $result.ExitCode -ne 0){throw "Pinned CLI failed during $Name"}
  return $result
}
function Read-Release([string]$Name,[string]$Sql) {
  $result=Invoke-Release $Name @('db','query',$remote,'--workdir',$prefix,'--read-only','--output-format','json','--file',$Sql)
  $body=[regex]::Replace($result.StdOut.TrimStart([char]0xFEFF),'(?m)^Target: project buoijjanorijrzdrpkcc[ \t]*\r?\n','').Trim()
  $parsed=ConvertFrom-Json -InputObject $body
  if($body.StartsWith('[')){$rows=@($parsed)}elseif($parsed.PSObject.Properties['rows'] -and $parsed.rows -is [array]){$rows=$parsed.rows}else{throw 'Unexpected read response'}
  if($rows.Count -ne 1){throw 'Expected exactly one verification row'}
  Save-Result "$Name.json" $rows[0]
  return $rows[0]
}
function Assert-Ledger($Row,[int]$Count) {
  $actual=if($Row.ledger -is [string]){@(ConvertFrom-Json -InputObject $Row.ledger)}else{@($Row.ledger)}
  $wanted=@($names[0..($Count-1)] | ForEach-Object{$_.Substring(0,3)+'/'+$_.Substring(4,$_.Length-8)})
  if(($actual -join ',') -cne ($wanted -join ',') -or $Row.baseline_digest -cne 'a4e98e0de0e31ee3e5989a27eb9f1e21' -or $Row.database_name -cne 'postgres'){throw 'Remote ledger or baseline fingerprint differs'}
}
function Test-ReleaseDryRun($Result) {
  $text=($Result.StdOut+"`n"+$Result.StdErr) -replace '\x1b\[[0-9;]*m',''
  $lines=@(($text -split '\r?\n') | ForEach-Object{$_.Trim()} | Where-Object{$_})
  $jsonLines=@($lines | Where-Object{$_.StartsWith('{')})
  if($jsonLines.Count -ne 1){return $false}
  try{$plan=ConvertFrom-Json -InputObject $jsonLines[0]}catch{return $false}
  $listed=@($lines | Where-Object{$_ -match '^\u2022 ' } | ForEach-Object{$_.Substring(2)})
  return $plan.dryRun -eq $true -and $plan.upToDate -eq $false -and
    ($plan.migrations -join ',') -ceq ($expected -join ',') -and ($listed -join ',') -ceq ($expected -join ',') -and
    $plan.target.project_ref -ceq 'buoijjanorijrzdrpkcc' -and $plan.seeds.Count -eq 0 -and $plan.roles.Count -eq 0 -and
    $plan.message -ceq 'Finished supabase db push.' -and
    @($lines | Where-Object{$_ -ceq 'Target: project buoijjanorijrzdrpkcc' -or
      $_ -match '^Target: project playfinder-ai-staging \(buoijjanorijrzdrpkcc\) \u00b7 (production|unverified)$'}).Count -eq 1 -and
    @($lines | Where-Object{$_ -ceq 'DRY RUN: migrations will *not* be pushed to the database.'}).Count -eq 1 -and
    @($lines | Where-Object{$_ -ceq 'Would push these migrations:'}).Count -eq 1
}

try {
  $pins=Get-Content (Join-Path $release 'release-pins.json') -Raw | ConvertFrom-Json
  if((Get-FileHash $cli).Hash.ToLowerInvariant() -cne '3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639'){throw 'CLI pin mismatch'}
  foreach($pin in $pins.files) {
    $file=Join-Path $release $pin.file
    $locks+=[IO.File]::Open($file,'Open','Read','Read')
    if((Get-FileHash $file).Hash.ToLowerInvariant() -cne $pin.sha256){throw 'Release input hash mismatch'}
  }
  $source=Get-Content (Join-Path $release 'authorization-source.json') -Raw | ConvertFrom-Json
  if((Get-FileHash $source.source).Hash.ToLowerInvariant() -cne $pins.sourceSha256){throw 'Owner request source differs'}
  $names=@()
  foreach($line in Get-Content (Join-Path $release 'migrations.sha256')){
    if($line -cnotmatch '^([a-f0-9]{64})  ([0-9]{3}_[a-z_]+\.sql)$'){throw 'Malformed manifest'}
    $hash=$Matches[1];$name=$Matches[2];$names+=$name
    if(!$name.StartsWith(('{0:000}_' -f $names.Count))){throw 'Unexpected migration sequence'}
    foreach($copy in @((Join-Path $prefix "supabase/migrations/$name"),(Join-Path $root "supabase/migrations/$name"))){
      if((Get-Item $copy).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Migration reparse point'}
      $locks+=[IO.File]::Open($copy,'Open','Read','Read')
      if((Get-FileHash $copy).Hash.ToLowerInvariant() -cne $hash){throw 'Migration hash mismatch'}
    }
  }
  if($names.Count -ne $finalCount -or ($names[$baselineCount..($finalCount-1)] -join ',') -cne ($expected -join ',')){throw 'Candidate release sequence differs'}
  if(@(Get-ChildItem (Join-Path $prefix 'supabase/migrations') -File).Count -ne $finalCount -or (Test-Path (Join-Path $prefix 'supabase/config.toml')) -or (Test-Path (Join-Path $prefix 'supabase/.temp/project-ref'))){throw 'Unexpected isolated release configuration'}
  Assert-ReleaseAuthorization
  if($ValidateOnly){Write-Output "PASS: pinned CLI, owner authorization, baseline through $baselineCount and $ReleaseSet candidates.";return}
  if(Test-Path (Join-Path $release 'push-attempted.json')){throw 'A push was already attempted. Inspect the saved ledger; never rerun automatically.'}
  $run=(New-Item -ItemType Directory (Join-Path $release ('execution-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss')+'-'+$PID))).FullName
  $stage='staging ledger and preservation preflight'
  $before=Read-Release 'before-ledger' (Join-Path $release 'ledger.sql');Assert-Ledger $before $baselineCount
  $beforeData=Read-Release 'before-preservation' (Join-Path $release 'preservation.sql')
  if($beforeData.expected_facilities -ne 20 -or $beforeData.total_facilities -ne 20 -or $beforeData.distinct_facilities -ne 20 -or $beforeData.booking_slots -ne 0 -or $beforeData.coordinates -ne 0 -or $beforeData.public_facilities -ne 0){throw 'Facility preservation prerequisite differs'}
  $stage='exact ordered dry run'
  $push=@('db','push',$remote,'--workdir',$prefix,'--skip-vault')
  $dry=Invoke-Release 'dry-run' ($push+'--dry-run')
  if(!(Test-ReleaseDryRun $dry)){throw 'Dry-run scope differs'}
  Save-Result 'dry-run-verified.json' ([ordered]@{accepted=$true;migrations=$expected;target='buoijjanorijrzdrpkcc'})
  if(!$Apply){Write-Output "PASS: preflight and exact ordered $ReleaseSet dry run. Evidence: $run";return}
  Assert-ReleaseAuthorization
  $stage="controlled sequential release $ReleaseSet"
  [IO.File]::WriteAllText((Join-Path $release 'push-attempted.json'),('{"target":"buoijjanorijrzdrpkcc","automaticRetry":false,"startedAt":"'+[DateTimeOffset]::UtcNow.ToString('o')+'"}'))
  $attempted=$true
  $applied=Invoke-Release 'push' ($push+'--yes') -Write
  $sequence=@([regex]::Matches(($applied.StdOut+"`n"+$applied.StdErr),'(?m)^Applying migration (\d{3}_[a-z_]+\.sql)\.\.\.') | ForEach-Object{$_.Groups[1].Value})
  if(($sequence -join ',') -cne ($expected -join ',')){throw 'Applied migration sequence differs'}
  $stage='staging postflight'
  $after=Read-Release 'after-ledger' (Join-Path $release 'ledger.sql');Assert-Ledger $after $finalCount
  $afterData=Read-Release 'after-preservation' (Join-Path $release 'preservation.sql')
  if(($beforeData | ConvertTo-Json -Depth 30 -Compress) -cne ($afterData | ConvertTo-Json -Depth 30 -Compress)){throw 'Existing data preservation differs'}
  $post=Read-Release 'postflight' (Join-Path $release 'postflight.sql')
  $routineCount=if($ReleaseSet -eq '016-018'){8}else{$pins.routineCount}
  if($post.routine_count -ne $routineCount -or $post.failure_count -ne 0){throw 'Postflight contract differs'}
  Save-Result 'result.json' ([ordered]@{status='PASS';target='buoijjanorijrzdrpkcc';applied=$sequence;ledger=$after.ledger;baselinePreserved=$true;facilitiesPreserved=20;postflightFailures=0})
  Write-Output "PASS: staging release $ReleaseSet, exact ledger, routine/RLS/grant checks, twenty unchanged facilities and preserved existing data. Evidence: $run"
} catch {
  if($run){
    if($attempted){try{$null=Read-Release 'failure-ledger' (Join-Path $release 'ledger.sql')}catch{}}
    Save-Result 'result.json' ([ordered]@{status='STOP';stage=$stage;pushAttempted=$attempted;line=$_.InvocationInfo.ScriptLineNumber;error=$_.Exception.Message;automaticRetry=$false})
  }
  Write-Output "STOP: $stage. $($_.Exception.Message) Evidence: $run"
  exit 1
} finally {foreach($lock in $locks){$lock.Dispose()}}
