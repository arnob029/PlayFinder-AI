# PlayFinder AI owner authorization policy

**Confirmed by the project owner on 2026-12-14.** The project owner may approve and execute project-scoped work. A named owner authorization and the evidence required for that work satisfy internal concurrence at P01, Gate J, and equivalent implementation, integration, testing, migration, recovery, staging, and deployment gates. A separate reviewer is optional. This standing rule applies to Migration 008–012, later migrations, and future phases without a new policy exception.

Record the actor as the project owner and the approval as owner authorization. Record the exact operation, scope, target, dated approval and execution window. Bind migration approvals to the reviewed migration filename, migration SHA-256, cumulative manifest, CLI, and target connection identity. Bind hosted phase approvals to the target and artifact. Preserve evidence for identity checks, isolation, preservation, testing, recovery, dry runs, ledger verification and postflight as the relevant workflow requires. An approval for a read-only comparison cannot authorize application. Authorization for one migration also cannot authorize another migration or a settings change.

The owner may obtain optional technical review and record the actual reviewer and scope when it happens. A separate external review applies only when a specific legal, university, contractual or platform obligation actually requires it. Record the exact source and affected scope before applying that external requirement. The reviewed project materials identify no such requirement for the internal gates changed here.

## Executable authorization check

[owner-authorization.ps1](../tools/governance/owner-authorization.ps1) defines the PowerShell 5.1 owner authorization check. The workflow supplies expected scope from its pinned inputs, separately from the owner evidence. The check validates the actor role, explicit Boolean authorization, exact scope, and execution window. It checks a local attestation and its binding to workflow inputs. Establish the source of the attestation and the actual deployment target through the applicable workflow evidence.

The canonical JSON record has `schema` set to `playfinder-owner-authorization-v1`, `actorRole` set to `project-owner`, the actual `ownerOperator` name, Boolean `authorized`, and `windowStart`, `windowEnd` and `attestedAt` with seconds and an explicit UTC offset. Set `scope` to the exact trusted workflow scope. Every scope has `project` set to `PlayFinder AI`, an `operation` and a `workItem`.

| Workflow | Operation and required scope |
|---|---|
| Migration apply or read-only comparison | `migration-apply` or `read-only-metadata-comparison`. Use the migration filename as `workItem` and `migration`. Include `projectName`, `projectRef`, `branch`, `region`, `endpoint`, `pooler`, `manifestSha256`, `migrationSha256` and `cliSha256`. The pooler value must be credential-free. |
| Local phase work | `implementation`, `integration` or `testing`. Use the exact phase or task as `workItem` and include any additional fields the workflow pins. |
| Hosted phase, deployment or recovery | `staging`, `deployment` or `recovery`. Use the exact phase or recovery step as `workItem` and include `target` and `artifactSha256`. |

For a workflow without a dedicated check, run [Test-OwnerAuthorization.ps1](../tools/governance/Test-OwnerAuthorization.ps1) with `-EvidencePath` and `-ExpectedScopePath` before the first gated operation. Supply the expected scope file from the reviewed workflow or release. A passing authorization check satisfies the internal concurrence requirement. Run the workflow's separate technical gates before execution.

The 007 single-session runner uses the common check alongside its original identity-reference checks. The 008 runner uses it for its read-only modes and supports `-ValidateOnly -ApplyApprovalPath <owner-authorization.json>` for the pinned 008 apply scope. Older owner identity evidence remains readable in its original scope. The phase and migration checklists use the same common check for their manual command paths, including 009–012. This validator has no hosted operations.

## Refreshing an approved migration window

Run [Refresh-OwnerAuthorization.ps1](../tools/governance/Refresh-OwnerAuthorization.ps1) in an interactive local PowerShell console. Pass the original approval as `-EvidencePath` and its trusted existing pin as `-ExpectedSha256`. The owner enters the recorded owner/operator identity and the exact confirmation phrase shown by the script. It uses the local clock and offset at confirmation to create a window of up to 30 minutes. The original remains the anchor for each refresh.

Keep the SHA-256 returned by the refresh command. The refreshed JSON has that digest in its filename and retains the same owner, decision and complete scope. The 008 apply runner takes it as `-RefreshedApprovalSha256`. For future checkpoints that use the shared validator, pass the original file as `-EvidencePath`, its existing pin as `-OriginalApprovalSha256`, and the returned pin as `-RefreshedApprovalSha256`, along with the workflow's independently reviewed `-ExpectedScopePath`. The gate verifies both files, the unchanged owner and scope, and the current window. The owner's recorded approval continues to cover only its original migration.
