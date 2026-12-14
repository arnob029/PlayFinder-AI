# PlayFinder AI core completion plan

**2026-12-12 · Local fixes verified · Hosted launch remains blocked**

## Completed today

- Connected Auth distinguishes access denial from backend failure. Connected sign-out reports failure when no client exists.
- Connected Super Admin can review pending facilities through the existing 009 command with audited approve/suspend transitions. The local action and original database authorization tests passed. Staging is unverified.
- The supplied Random Forest ran from the actual artifact through local Next.js and FastAPI. Input validation rejects arbitrary private text in categorical slots, and the application labels rule estimates separately from model output.
- TypeScript, 123 app tests, three disposable SQL cases, lint, an offline build, 18 bilingual HTTP checks and real local inference passed.

## Remaining work in execution order

These are engineering estimates for a focused developer, excluding owner decisions, provisioning lead time, review or mail/domain setup. They are ranges rather than promises. If prerequisites arrive later, continue with an independent approved local task while keeping the same release gates.

| Order | Priority and effort | Work and dependency | Acceptance criteria |
|---|---|---|---|
| 1 | P0 · 0.5–2 days | Obtain separate staging approval. Pin and rehearse compatible CLI, exact names/hash ledger, extension placement/roles, failure recovery and intermediate isolation. Decide disposable vs. recoverable staging. Approve the schema/app cutover. | The [Phase 2A runbook](SUPABASE_PHASE_2A_STAGING_DEPLOYMENT_RUNBOOK.md) prerequisites pass on the intended exact target. All nine migrations have trustworthy history, application role checks are scoped, and stage reads show an empty/authorized catalog without a fixture. No Production access. |
| 2 | P0 · 0.5–1.5 days | Verify Auth with approved test mailboxes and synthetic users. Review consent/public Player visibility before actual users. Establish trusted Super Admin access separately. | Email confirmation, login/logout, refresh and account settings work in both locales. Owner/Player provisioning persists. Inactive, cross-account and wrong-role requests are denied. Authentication service failure remains distinguishable. |
| 3 | P0 · 1.5–3 days | Implement a narrow, separately reviewed forward Owner facility create/edit contract and connect the existing form. Confirm data source, supported sports/area taxonomy and verification evidence workflow. Accept manual address/location data without requiring a Google key. Keep media as a separate gated slice. | Authenticated Owner creates a pending facility tied to their own ID, updates allowed fields and cannot edit another owner's record or self-approve. Staff verifies evidence and can approve via 009. Only approved real records appear in Discover with correct facility type, location, sports and availability. Fixtures and external Places results remain distinct. |
| 4 | P0 · 1–2 days | Exercise Stage availability and bookings with synthetic fixtures after orders 1–3. Complete approved owner transition UI where missing. Resolve cancellation/completion policy questions before extending actions. | Owner creates/updates 30/60/90/custom slots. Player makes request and instant bookings as configured. Price snapshot, history, ownership, approval/rejection and cancellation persist after refresh. Concurrent confirmed overlap is rejected, and no unauthorized row or payment data is exposed. |
| 5 | P1 · 1–3 days | Connect Player profile settings and directory through approved minimized projections, per-sport position data and bounded search. Decide discoverability and coarse locality fields first. | Active public players can be found by sport, applicable position, skill and coarse area/district. Private phone, precise address and internal scoring fields stay unavailable to public callers. Connected empty/not found states are accurate. |
| 6 | P1 · 2–4 days | Implement the approved Match creation/roster/participation contracts, linked booking guard and localized UI. Confirm quorum, verification and invitation lifecycle. | Guests see Tier 1 coarse details. Signed-in users receive only Tier 2 scope. Only eligible active organizers/confirmed Players get Tier 3 details. Join, invite, removal and status changes persist under authorization. |
| 7 | P1 · 1–3 days | Complete scoped admin reports, account moderation, promotions and audit views; add core booking notifications if approved. Require field minimization and existing 009 operations. | Active staff can perform only approved actions, with an attributable audit event that rolls back with the state change. Non-staff cannot access moderation data. Operational events are durable and no UI reports mock success. |
| 8 | P1 · 0.5–2 days for deployment gates; training separate | Use the verified prototype with approved, privacy-safe feature inputs after orders 2 and 5. Add authenticated/rate-limited ingress or equivalent approved protection, a private model runtime, versions and monitoring. Recover or build the repeatable manual training package. | Synthetic prototype and rule estimates are visibly attributed. Connected model input values are consented, validated and minimized. The pinned artifact loads, version is verifiable, and service failures do not show up as model predictions. |
| 9 | P2 · after product and data approvals | Consider real-dataset training, independent evaluation and safe manual promotion. Automated retraining only after governance and demonstrated labels. Decide enrollment requirements, media evidence Storage and optional advanced features separately. | Dataset provenance, consent/withdrawal, isolation of training/validation, quality gates, drift monitoring and rollback are approved. No fabricated labels or private data usage. |

Steps 2–8 may be prepared or unit-tested offline where they have an approved local contract. A hosted feature is complete only after connected role, privacy and persistence tests verify it end to end. The core pilot is the first owner-to-player facility and booking loop through step 4. The parallel prototype AI smoke test is already complete locally. Real facility inventory, connected Player and Match discovery, broader staff operations, and production release cannot honestly be called complete today.

## Owner decisions before the next gate

- Authorize the specific staging rehearsal and any later migration/application deployment. Confirm isolation, recovery and the exact staging project.
- Approve discoverability of Players before or after email confirmation, consent requirements, and approved public profile fields.
- Approve real turf source and publication evidence, supported taxonomy, and manual coordinates or verified pin workflow. Approve a separate media policy if photos are required for launch.
- Confirm the deferred booking timing/status questions, Match verification/quorum rules, and whether notifications or event enrollment are launch requirements.
- Approve a real-data training policy before collecting labels. Keep payments, advanced analytics, automated retraining, and minor cosmetic work deferred.

See the [full completion audit](PLAYFINDER_AI_FULL_PROJECT_COMPLETION_AUDIT.md) for actual implementation, security findings and test evidence. This plan does not authorize hosted work.
