#requires -Version 5.1
# Generates SQL locally for review. Never connects to or executes against a database.
[CmdletBinding()]
param(
 [Parameter(Mandatory)][ValidateSet('PromoteExisting')][string]$Mode,
 [Parameter(Mandatory)][ValidateSet('buoijjanorijrzdrpkcc')][string]$ProjectRef,
 [Parameter(Mandatory)][Guid]$AuthUserId,
 [Parameter(Mandatory)][ValidatePattern('^[a-z0-9_]{3,32}$')][string]$Username,
 [Parameter(Mandatory)][ValidateLength(1,100)][string]$DisplayName,
 [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string]$ExpectedUsername,
 [Parameter(Mandatory)][ValidateSet('player','owner')][string]$ExpectedRole,
 [Parameter(Mandatory)][ValidateSet('active','suspended','banned')][string]$ExpectedAccountStatus
)
$ErrorActionPreference='Stop'
if($AuthUserId -eq [Guid]::Empty){throw 'A non-empty Auth UUID is required.'}
if($DisplayName.Trim() -ne $DisplayName -or [string]::IsNullOrWhiteSpace($DisplayName)){throw 'Use an explicit nonblank display name without outer whitespace.'}
function Sql-Literal([string]$Value){return "'"+$Value.Replace("'","''")+"'"}
$target=$AuthUserId.ToString()
$usernameSql=Sql-Literal $Username
$displaySql=Sql-Literal $DisplayName
$expectedUsernameSql=Sql-Literal $ExpectedUsername
$expectedRoleSql=Sql-Literal $ExpectedRole
$expectedStatusSql=Sql-Literal $ExpectedAccountStatus
$root=Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$folder=Join-Path $root 'dist/playfinder-ai-admin-bootstrap'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$file=Join-Path $folder ("promote-existing-$target.sql")
$sql=@"
-- REVIEW ONLY: staging project $ProjectRef; mode $Mode.
-- Before execution, verify the Dashboard SQL Editor URL contains /project/$ProjectRef/.
-- Project identity is an operator target check: current_database() alone cannot identify a hosted project.
-- Run only after separate execution authorization, with the SQL Editor database role postgres.
-- Auth metadata/JWT roles are neither read nor changed. No profile is created.
BEGIN;
SET LOCAL search_path = pg_catalog, pg_temp;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
DO `$bootstrap`$
DECLARE
 target CONSTANT uuid := '$target';
 approved_username CONSTANT text := $usernameSql;
 approved_display CONSTANT text := $displaySql;
 before_profile jsonb;
 after_profile jsonb;
 changed integer;
BEGIN
 IF current_database() <> 'postgres' OR current_user <> 'postgres' OR auth.uid() IS NOT NULL THEN
  RAISE EXCEPTION 'Trusted postgres SQL Editor execution without an application JWT required';
 END IF;
 PERFORM pg_advisory_xact_lock(7264193);
 -- Serialize profile writes while checking the first-admin and username conditions.
 LOCK TABLE public.profiles IN SHARE ROW EXCLUSIVE MODE;
 IF EXISTS (SELECT FROM public.profiles WHERE role_key = 'super_admin') THEN
  RAISE EXCEPTION 'An administrator already exists; bootstrap refused';
 END IF;
 IF NOT EXISTS (SELECT FROM public.roles WHERE role_key = 'super_admin') THEN
  RAISE EXCEPTION 'Required application role is missing';
 END IF;
 PERFORM 1 FROM auth.users WHERE id = target AND email_confirmed_at IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Exact verified Auth user required'; END IF;
 SELECT to_jsonb(p) INTO before_profile FROM public.profiles p WHERE p.id = target FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Exact existing profile required; creation is forbidden'; END IF;
 IF before_profile->>'username' IS DISTINCT FROM $expectedUsernameSql
  OR before_profile->>'role_key' IS DISTINCT FROM $expectedRoleSql
  OR before_profile->>'account_status' IS DISTINCT FROM $expectedStatusSql THEN
  RAISE EXCEPTION 'Existing profile changed since read-only review; re-inspection required';
 END IF;
 IF EXISTS (SELECT FROM public.profiles WHERE id <> target AND lower(username) = lower(approved_username)) THEN
  RAISE EXCEPTION 'Username conflict; bootstrap refused';
 END IF;
 UPDATE public.profiles
 SET username = approved_username, display_name = approved_display,
     role_key = 'super_admin', account_status = 'active'
 WHERE id = target;
 GET DIAGNOSTICS changed = ROW_COUNT;
 IF changed <> 1 THEN RAISE EXCEPTION 'Exactly one existing profile must change'; END IF;
 SELECT to_jsonb(p) INTO after_profile FROM public.profiles p WHERE p.id = target;
 IF after_profile IS NULL
  OR after_profile->>'username' IS DISTINCT FROM approved_username
  OR after_profile->>'display_name' IS DISTINCT FROM approved_display
  OR after_profile->>'role_key' IS DISTINCT FROM 'super_admin'
  OR after_profile->>'account_status' IS DISTINCT FROM 'active'
  OR (after_profile - ARRAY['username','display_name','role_key','account_status'])
     IS DISTINCT FROM (before_profile - ARRAY['username','display_name','role_key','account_status']) THEN
  RAISE EXCEPTION 'Profile postcondition failed, including unrelated-field preservation';
 END IF;
 IF (SELECT count(*) FROM public.profiles WHERE role_key = 'super_admin') <> 1 THEN
  RAISE EXCEPTION 'First-admin postcondition failed';
 END IF;
 INSERT INTO public.audit_logs(actor_id,actor_role,action,target_entity_type,target_entity_id,reason,metadata)
 VALUES(target,'super_admin','super_admin_bootstrap','profile',target::text,
  'Owner-authorized existing-profile staging bootstrap',
  jsonb_build_object('project_ref','$ProjectRef','mode','$Mode',
   'before',jsonb_build_object('username',before_profile->>'username','display_name',before_profile->>'display_name',
    'role_key',before_profile->>'role_key','account_status',before_profile->>'account_status'),
   'after',jsonb_build_object('username',approved_username,'display_name',approved_display,
    'role_key','super_admin','account_status','active')));
 GET DIAGNOSTICS changed = ROW_COUNT;
 IF changed <> 1 THEN RAISE EXCEPTION 'Exactly one bootstrap audit entry required'; END IF;
END;
`$bootstrap`$;
COMMIT;
"@
# CreateNew prevents accidental replacement of previously reviewed SQL.
$bytes=[Text.UTF8Encoding]::new($false).GetBytes($sql.Replace("`r`n","`n")+"`n")
$stream=[IO.File]::Open($file,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
try{$stream.Write($bytes,0,$bytes.Length)}finally{$stream.Dispose()}
Write-Output "Prepared only; no database execution: $file"
Get-FileHash -LiteralPath $file -Algorithm SHA256 | Select-Object Path,Hash
