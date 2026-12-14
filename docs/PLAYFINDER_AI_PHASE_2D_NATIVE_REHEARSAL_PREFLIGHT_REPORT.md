# PlayFinder AI · Phase 2D native rehearsal preflight

**2026-12-12, Asia/Dhaka · BLOCKED — RUNTIME PREREQUISITE MISSING**

Phase A remains open. This workstation has no verified local Docker-compatible engine and no WSL installation. The installed Windows Supabase CLI uses containers for its standard local stack. Supabase's experimental process-based runtime does not support Windows. The hosted staging target `playfinder-ai-staging` (`buoijjanorijrzdrpkcc`) is recorded for continuity. The rehearsal below targets disposable local stacks only. [Supabase runtime support](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes)

## Workstation inventory

| Capability | Observed |
|---|---|
| Windows | Microsoft Windows 11 Pro, x64. CIM reports build 26300 and `cmd /c ver` reports `10.0.26300.10251`. Registry reports `26H2`; its older product label differs from the CIM caption. |
| CPU virtualization and RAM | 13.89 GiB RAM visible to Node. CIM reports hypervisor present and firmware virtualization enabled, but the SLAT field reports false. Effective WSL2 and nested virtualization support therefore require host-admin verification. |
| Disk | Node `fs.statfsSync` reports 82.13 GiB available on C: and 234.29 GiB on D: at inspection. D: holds the workspace. Verify the chosen runtime's image/volume storage location, and allow space for images and separate test stacks. |
| Docker Desktop | No executable in standard machine or per-user paths, no PATH command or matching uninstall entry in the checked locations. Version unavailable. |
| Docker Engine / alternative | No engine process, known local named pipe, or registered `docker` or `com.docker.service` service. Podman absent from PATH and its checked standard location. No usable local engine found. |
| WSL2 | The Windows launcher is present, but `wsl --status` and `wsl --list --verbose` report WSL uninstalled. There are no available distributions or WSL2 runtime to use. |
| PostgreSQL / psql | Neither executable is on PATH. No PostgreSQL service or installation directory was found in the checked locations. The supported Docker procedure uses the Postgres bundled in the stack. |
| Permissions | Current process is not an effective administrator. The Windows Server service is running with automatic startup. Container access is unverified until the intended user can reach the installed local engine. Enable WSL2 with administrator approval. Docker Desktop per-user installation can use ordinary user permissions after the Windows prerequisites are enabled. [Docker Windows prerequisites](https://docs.docker.com/desktop/setup/install/windows-install/) · [WSL setup](https://learn.microsoft.com/windows/wsl/install) |
| Node and package managers | Node.js `26.13.1`, npm `11.20.0`. pnpm, Yarn and Corepack were not on PATH. The repository has a pnpm v9-format lockfile. The pinned executable runs directly. |

## Project and CLI preflight

Readiness sources include the [Phase 2C final review](PLAYFINDER_AI_PHASE_2C_FINAL_GATE_REVIEW.md), [checkpoint plan](PLAYFINDER_AI_PHASE_2C_MIGRATION_CHECKPOINT_PLAN.md), [operator checklist](PLAYFINDER_AI_PHASE_2C_OPERATOR_APPROVAL_CHECKLIST.md), [Phase 2B staging readiness](PLAYFINDER_AI_PHASE_2B_STAGING_ACTIVATION_READINESS.md), project status and architecture. Git already showed a working tree with modified and untracked paths. Migration integrity was evaluated against the reviewed bytes rather than Git tracking alone.

- `supabase/migrations` contains ten sequential files, 001–010. `supabase/tests` contains the PGlite runner and the historical account/privacy, authorization and Owner persistence SQL suites. The PGlite runner supplies synthetic Auth and roles and exercises grant and extension-schema variants. Phase 2C recorded seven passing PGlite suite runs and 128 application tests. Those prior results are SQL and application evidence. No new test suite or database runtime was needed for this read-only environment preflight.
- Neither `supabase/config.toml` nor `supabase/config.jsonc` exists. Review found an ignored CLI version cache at `supabase/.temp/cli-latest` and no `.temp/project-ref`, seed SQL or role script in the checked paths. No configuration was generated or added.
- The binary reports **3.6.0**, SHA-256 `3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639`, at `D:\Playfinder_AI\node_modules\.playfinder-cli\node_modules\@supabase\cli-windows-x64\bin\supabase.exe`.

| Help checked locally | Supported use after review |
|---|---|
| `init --help` | Generate local config in a new workdir. The current CLI guide describes generated `supabase/config.jsonc`. Review the actual generated file before starting anything. |
| `start --help` | Start the container-backed local stack. Start with an empty migrations directory so startup cannot consume the reviewed files. |
| `status --help` | Inspect this local project. Startup/status output can contain local credentials, so capture and redact it before sharing. |
| `migration up --help` | Apply pending migrations, local by default in 3.6.0. Use only the reviewed scratch workdir and omit remote flags. |
| `migration list --help` | Inspect local migration inventory and local database history. |
| `db query --help` | Run approved local metadata SQL inline or from `--file`. By default this targets the local stack. |
| `stop --help` | Stop the scoped stack. Only after evidence capture and explicit disposable-volume cleanup approval, `--no-backup` can discard its volumes. |

All help invocations exited 0. Each supports `--workdir`. These are command availability checks. The stable Windows start help describes containers. The experimental process runtime is not a supported Windows route. [Supabase local CLI guide](https://supabase.com/docs/guides/local-development/cli/getting-started) · [CLI reference](https://supabase.com/docs/reference/cli/supabase-migration-list)

### Migration SHA-256 recheck

All ten match the Phase 2C manifest. No gap, duplicate, extra version or digest mismatch.

| File | SHA-256 |
|---|---|
| `001_initial_schema.sql` | `8309e8f9f90caa265c72dc5ea3db52af83d3f4c6c7008d245b8a92d1aa186003` |
| `002_rls_policies.sql` | `9166f92c62ce52cbad5039c82e3ee9d5f299e60b22f4eb86e4b1d0b0ccf160fd` |
| `003_security_rls_fixes.sql` | `1f0d9ee1bebb3165f5c6dae99230db90e3f3d6cedac88c7927bc3b1141fd6d21` |
| `004_supported_roles_and_account_security.sql` | `855afd5ffc7bb98f77e3422f795138474d2444098b68251ca140c371b4d87514` |
| `005_contact_requests.sql` | `ce75a84041fe20014e5241e7b1ba70b9d8a5b44c9f534d7635267da771df6341` |
| `006_public_facility_catalog.sql` | `e563607f90d9a0b07449826302ffc3657b57de3198b04c684d835a187eee72cc` |
| `007_published_booking_slots.sql` | `0a4d05ba4ba85c155e8f8233f0cb1a733769bbf686af95ed0e7e96e8e551359a` |
| `008_data_api_authorization.sql` | `ad44fd4cfa4ea9da1e1fd466630b30616b878836dc47ca139b0daf383eb1f484` |
| `009_admin_authorization_commands.sql` | `85733b480eabc5144cc5680d08bb53b44106c7f4b1cba0e853090cc0ccfeafc0` |
| `010_owner_facility_persistence.sql` | `443084c4c33c0fa95ebc5b729dedc1a0a23e9f20403cc97376ca6e1e70edabe4` |

## Disposable rehearsal runbook

**Setup gate.** Owner/admin confirms virtualization and SLAT availability, enables WSL2 and installs a supported Docker Desktop release using its Linux-container engine, then reboots if required. After confirming the Docker context is local (no remote endpoint), the intended operator runs `wsl --version`, `wsl --status` and `docker version` and checks a responding server, runtime architecture and storage. If the current machine cannot provide virtualization, designate a local or isolated operator-controlled Linux runner with a working engine. No standalone PostgreSQL installation is necessary when using the standard stack. Performance/resource and staging-major parity remain to be confirmed. [Docker Windows setup](https://docs.docker.com/desktop/setup/install/windows-install/)

**Workspace gate.** Use a fresh directory and unique project ID with an empty `supabase/migrations` directory, one independently disposable stack at a time if reusing default ports. Keep it outside the application root or in an expressly approved isolated location. Use a clean shell with no hosted tokens, credentials, link/cache metadata, seeds, application env files or Docker remote context. Approve the generated config before starting, including selected Postgres major/image, local ports, seed behavior and local Auth email capture. Bind to loopback where supported and use host firewall/VM isolation to prevent access across the LAN. Allow approved image downloads only. Check that bootstrap creates the intended platform roles and Auth schema before copying any reviewed files. Preserve CLI, Docker and image versions and image digests in the evidence. A local Postgres server is native even when it runs inside a container.

After explicit approval of commands and expected effects, use the following plan. Variables must resolve to the pinned executable, the verified disposable workdir and a reviewed metadata-only SQL file. None of these operational commands ran during Phase 2D.

```powershell
& $playfinderCli init --workdir $playfinderRehearsal
# Pause for review of generated config and empty migration input.
& $playfinderCli start --workdir $playfinderRehearsal
& $playfinderCli migration list --workdir $playfinderRehearsal
& $playfinderCli db query --workdir $playfinderRehearsal --file $playfinderMetadataSql
# Copy only the next reviewed SQL file into the disposable migrations directory.
# Verify its SHA-256 and verify all prior files and the isolated target before running.
& $playfinderCli migration up --workdir $playfinderRehearsal
& $playfinderCli migration list --workdir $playfinderRehearsal
& $playfinderCli db query --workdir $playfinderRehearsal --file $playfinderMetadataSql
# Repeat the previous four steps for each exact prefix, retaining applied versions.
& $playfinderCli stop --workdir $playfinderRehearsal
```

Record a clean or empty app ledger baseline, existence of the managed schemas and `auth.uid()`, effective migration role and Postgres version. For each 001–010 checkpoint capture CLI exit, pending/applied versions and SQL catalogue results. Query ledger version/name without statement bodies after verifying the relation and columns. Compare each new version with the manifest. Verify installed extension versions, schemas, owners and migration-session search path, PostGIS/type and UUID GiST compatibility, browser-role inheritance/default ACLs, relation and column grants, RLS, policies, trigger definitions and function owners, search paths and effective EXECUTE. Use the [Phase 2C catalogue queries and per-file acceptance criteria](PLAYFINDER_AI_PHASE_2C_MIGRATION_CHECKPOINT_PLAN.md).

Pause upon any version discrepancy, unexpected side effect or partial state. After the complete run, re-run against the same local stack and expect no pending files. Stop and restart it without discarding its volumes, then verify ledger and object continuity. Test a reviewed alternate creator-defaults profile only in an independent disposable database. Synthetic SQL or approved synthetic identities may exercise Owner, Player and staff cases. Use no real Auth/user data.

### Failure, interruption and recovery

| Experiment | Evidence and recovery check |
|---|---|
| Failure before commit | In a separate sacrificial stack, use a new test-only migration with a sentinel table and an intentional error before commit. Record command status, SQLSTATE, ledger and sentinel independently. If fully rolled back and version absent, correct the test-only file and confirm one successful retry. Never edit the reviewed chain. |
| Explicit commit followed by error | A second sacrificial file commits a sentinel then raises a controlled error. Use a separate local observer session and inspect the actual relation and history. This measures possible partial-state behavior and does not establish the CLI's interruption timing. |
| Actual interruption after a visible commit | Use another independent scratch stack, an explicitly committed sentinel and a bounded local delay. A second session polls sentinel visibility and ledger. If the sentinel is visible while ledger is absent, terminate only the approved scratch CLI process during that window. If no observable window exists, record that exact interruption case as unverified. Record CLI exit and server behavior after the connection closes. Never interrupt the database engine, an unrelated process or a migration from 001–010. |
| Ambiguous ledger or persistent sentinel | Stop and retain sanitized evidence. Compare committed objects and actual ledger before deciding anything. Demonstrate disposing/recreating the isolated baseline and rerunning the clean reviewed or sacrificial sequence. For non-disposable recovery rehearsal, restore a reviewed local backup to a second target and compare ledger, schema, roles, Auth test fixtures and any synthetic Storage object bytes separately. No automatic migration replay or ledger repair after an ambiguous outcome. |

The local stack can verify PostgreSQL and CLI behavior for the recorded versions. Managed staging extension placement and role privileges, creator defaults, gateway and signup isolation, backups/PITR, recovery of managed Auth/Storage data, remote migration behavior, staff actor authorization and application cutover remain separate hosted gates.

## Execution record and handoff

Executed command categories were PowerShell/CIM/registry/Windows version and service inspection, filesystem and named-pipe availability checks, WSL status and distribution queries, Node/npm version and disk-space queries, Git status and project/document inventory, Node SHA-256 comparison, binary SHA-256, installed CLI version and help, and public documentation research. Initial sandboxed CIM reads returned access denied and the PowerShell free-space query was inconclusive. Read-only CIM and Node filesystem statistics supplied the reported values. No system installer, workspace initialization, database test or migration was executed. No hosted project was contacted or changed. No hosted credentials, `.env.local` values, real records, or project configuration were read or modified.

**Next owner action:** have the workstation administrator verify WSL2/SLAT and provision a functioning local Linux Docker engine for the rehearsal operator. If the workstation cannot supply it, designate a separate disposable Linux runner. Submit local engine version and context evidence before seeking separate approval to initialize the scratch stack and rehearse migrations.
