# PlayFinder AI — Phase 2D preservation inventory and release readiness

**2026-12-13, Asia/Dhaka.** The ten migration files and 172-file website source candidate match Phase 2C. The staging target for a later approved operation is `playfinder-ai-staging`, ref `buoijjanorijrzdrpkcc`, branch `main`. This pass used local file evidence and made no hosted connection.

| Item | Decision | Evidence or missing condition |
|---|---|---|
| Migration inputs and CLI | **GO for offline packaging** | Exact 001–010 manifest and both local CLI binary fingerprints match. |
| Website source | **GO for offline packaging** | A scratch copy reproduced the exact 172-file fingerprint. A checkout of the base commit alone omits working-tree changes. |
| Website build | **GO for local fixture verification** | Route generation, TypeScript, 130 tests, lint, and an offline Webpack fixture build passed. Release build and staging identity evidence remain open. |
| Signed release and deployed-build identity | **NO-GO for cutover** | A signed release bundle, approved deployment build digest, and staging build-digest comparison are still pending. |
| Hosted preservation and in-place repair | **NO-GO** | Current hosted inventory is **NOT YET VERIFIED**. The recovery route, isolation controls, and hosted operations require explicit approval. |

## Verified release inputs

- All ten regular files in `supabase/migrations/` match the [Phase 2C filename and SHA-256 table](./PLAYFINDER_AI_PHASE_2C_FINAL_GATE_REVIEW.md#verified-local-inventory). The normalized manifest (basename sorted, `<sha256><two spaces><name><LF>`) hashes to `ffb80dc2f89c27c01a305bffb4c264240c8149a4d8e6dbee741506be2e837dc6`. This directory contains exactly ten approved SQL files. The release allowlist adds the manifest and pinned binary outside the migration directory. Keep seed SQL, custom role scripts, link/cache state, environment files, and test fixtures outside the migration payload. The source inventory was verified. A packaged or signed release archive was not created.
- **Supabase CLI 3.6.0.** Windows x64 package metadata reports 3.6.0 and its executable hashes to `3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639`. The current Linux executable in WSL hashes to the rehearsed 3.6.0 digest `3451936986c6d57470abe8237dbb8cfc4e7bf503aa37be23dc1ee2c672c6da5b`.
- **Website snapshot.** HEAD is `4940fc1a321983cf88c6653fcefdf4a48635bf72`. The Phase 2C source scope was `src/`, `messages/`, `public/`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, and `vitest.config.mts`. Git inventory included tracked files and non-ignored untracked files within those paths. The actual 172 regular files and the scratch copy both produced `e98c5dedd4395ebb81b1a27c6d2ad8121f9ee264c966d3c510e623c8b06f8f1e`. To reproduce this fingerprint, sort repo-relative paths by UTF-8 bytes and hash the concatenation of `<file SHA-256><two spaces><path><LF>` records. The appendix lists every changed website path against the base. Seal these exact bytes and the lockfile as a release snapshot before approving a deployment build.
- **Installed toolchain.** PlayFinder AI 0.1.0, Node 26.13.1, npm 11.20.0, Next.js 16.4.6, React and React DOM 19.3.1, next-intl 4.16.2, Supabase JS 2.120.0, Supabase SSR 0.12.7, Tailwind CSS 4.3.5, TypeScript 5.9.3, Vitest 5.1.2, and ESLint 9.39.5. Package scripts are `next dev`, `next build`, `next start`, `vitest run`, and `eslint`. Dependencies came from the existing local install. No installation or lockfile changes were made.

## Website checks

Ran against the byte-matched temp snapshot with an allowlisted process environment and a Node preload denying network connections. The snapshot excluded repository environment files. The test copy included the ten reviewed SQL files for existing source-reading assertions. No database tests ran. Validation used `C:\Users\User\AppData\Local\Temp\playfinder-phase2d-JF2BTn` and the build retry used `D:\Playfinder_AI\.next\phase2d-verify-rJwAgD`.

| Check | Child command in scratch | Observed result |
|---|---|---|
| Route types | `node node_modules/next/dist/bin/next typegen` | Exit **0**, route types generated. |
| TypeScript | `node node_modules/typescript/bin/tsc --noEmit --incremental false` | Exit **0**. |
| Unit and component tests | `node node_modules/vitest/vitest.mjs run` | Exit **0**, **130 passed across 15 files**. |
| Lint | `node node_modules/eslint/bin/eslint.js` | Exit **0**, one existing `@next/next/no-img-element` warning in `src/components/ui/ImageUploadField.tsx:167`. |
| Production-mode compile | `node node_modules/next/dist/bin/next build --webpack` | Final exit **0**, compiled successfully in 30.3 seconds and generated **29 static pages**. Next.js reported the existing middleware deprecation and Webpack cache notices. |

The first scratch launcher attempt for type generation, TypeScript, tests, and lint exited 1 before entering the tools. Node stripped backslashes from the quoted preload path and emitted `MODULE_NOT_FOUND`. A forward-slash path in the scratch launcher resolved it. The first Webpack attempt from the C: scratch copy exited 1 because it tried to resolve `./D:/Playfinder_AI/node_modules/.pnpm/…/next/dist/client/next.js` and `app-next.js` as relative modules. A byte-matched scratch directory on the same drive as the cached dependencies resolved both. Both build attempts used Google's Next.js font-response test hook with local mock font CSS. This hook avoided fetching fonts and does not verify typography.

A fixture build provides compilation evidence only. The default Turbopack build with production font resources, reproducibility of build output, connected HTTP/browser checks, and the digest of the currently deployed website remain unverified.

## Preservation checklist for a later approved read-only window

- [ ] **Auth users and identities — NOT YET VERIFIED.** Capture aggregate counts only. Review enabled providers, signup and invitation routes, and the non-secret redirect allowlist. Record secure recovery references for settings, templates, and email/provider configuration without exporting user records or credential values.
- [ ] **Storage buckets and objects — NOT YET VERIFIED.** Capture aggregate bucket and object counts. Review policy metadata and effective roles. Earlier evidence of an empty bucket screen does not establish the current inventory. Object bytes and integrity manifests need separate preservation if present and required.
- [ ] **Managed integrations — NOT YET VERIFIED.** Record service and job counts, enabled state, ownership, affected endpoints by label, and pause/resume responsibility for scheduled jobs, queues, webhooks, Realtime, and direct writers. Avoid logging payloads or connection details.
- [ ] **Recovery evidence — NOT YET VERIFIED.** Obtain an explicit disposable classification and an approved recreation procedure after confirming dependencies, or require a restorable encrypted backup and a successful restore test for the database, ledger, privileges, managed Auth, Storage bytes and metadata, and required settings. Record the custodian, integrity checks, recovery limits, and acceptance checks. The earlier snapshot did not establish current backup or PITR availability.

## Interruption rule and next action

Phase 2B recorded two distinct native outcomes for **010**. Cancelling before its first taxonomy write left both schema and ledger at 009. Cancelling while the CLI was inserting the ledger row returned SQLSTATE `57014`, but the Owner routine and four sport rows remained committed while the ledger ended at 009. That volume was preserved. Rebuilding on fresh disposable storage and applying the exact sequence produced a complete 001–010 ledger and a repeat run with no pending migrations. This proved disposable recreation locally. It did not exercise preservation of managed hosted data.

**Stop before advancing** on an unexpected target or baseline, checksum mismatch, missing privileges or unresolved extensions, ineffective isolation, any failed or interrupted migration, or object/ledger divergence. Keep the project isolated. Before an operator can approve any retry, compare the ordered ledger version/name rows with the last approved checkpoint and compare the affected views, routines, Owner and public grants, and taxonomy baseline. For 010, inspect `app_private.owner_facility_details`, `public.list_owned_facilities()`, `public.save_owned_facility(uuid,jsonb)`, and approved sport and amenity changes. When the objects and ledger disagree, preserve evidence and use the approved recovery route. A matching, unchanged prior checkpoint permits an explicitly reviewed retry. See the [checkpoint plan](./PLAYFINDER_AI_PHASE_2C_MIGRATION_CHECKPOINT_PLAN.md) for the metadata queries and [operator checklist](./PLAYFINDER_AI_PHASE_2C_OPERATOR_APPROVAL_CHECKLIST.md) for isolation and reopening.

**Next authorized action.** assemble and sign the offline artifact from the matching bytes and pin the approved website build digest. Request a separate **metadata-only** staging window for the aggregate inventory, target and baseline checks, and recovery classification. After separate execution approval, the shortest restoration path is isolation, 001–010 with ledger/object checkpoints, a read-only REST catalog check, then connected Home and Discover in Bangla and English. A correctly empty catalog passes the initial recovery check. Follow with the approved Auth, staff, two-Owner, booking, and contact scenarios. Synthetic publication and broader reopening require the agreed test scope.

Native recovery evidence from Phase 2B is retained under `/home/user/playfinder-ai-native-recovery-K5sGui/evidence/` in `010-table-interruption.log`, `010-ledger-interruption.log`, `recreation-repeat.log`, and `recovered-native-metadata.log`. Those experiments were not rerun in this pass.

**Execution record.** Read local Phase 2C and preservation records, verified source and CLI hashes, copied and rehashed the website snapshot, and ran the local checks above. No hosted commands, SQL, network probes, environment-file reads, Git mutations, application source edits, or migration SQL edits were performed.

<details>
<summary>Exact website working-tree differences against the base</summary>

**Modified tracked paths (57)**

```text
messages/bn/admin.json
messages/bn/auth.json
messages/bn/common.json
messages/bn/dashboard.json
messages/bn/discover.json
messages/bn/facility.json
messages/bn/matches.json
messages/bn/owner.json
messages/bn/players.json
messages/bn/seo.json
messages/en/admin.json
messages/en/auth.json
messages/en/common.json
messages/en/dashboard.json
messages/en/discover.json
messages/en/facility.json
messages/en/matches.json
messages/en/owner.json
messages/en/players.json
messages/en/seo.json
package.json
pnpm-lock.yaml
src/app/[locale]/layout.tsx
src/app/[locale]/page.tsx
src/app/__tests__/smoke.test.tsx
src/app/layout.tsx
src/components/i18n/LocaleHomeContent.tsx
src/components/map/FacilityMap.tsx
src/components/map/LeafletMapAdapter.tsx
src/components/map/types.ts
src/components/navigation/DashboardLayout.tsx
src/components/navigation/DashboardSidebar.tsx
src/components/navigation/Footer.tsx
src/components/navigation/GlobalHeader.tsx
src/components/navigation/MobileDrawer.tsx
src/components/navigation/__tests__/navigation.test.tsx
src/components/navigation/index.ts
src/components/ui/BookingSlotChip.tsx
src/components/ui/FeedbackStates.tsx
src/components/ui/ImageUploadField.tsx
src/components/ui/Input.tsx
src/components/ui/Modal.tsx
src/components/ui/Select.tsx
src/lib/auth/MockAuthContext.tsx
src/lib/auth/mock-session.ts
src/lib/data/__tests__/services.test.ts
src/lib/data/contracts/enums.ts
src/lib/data/contracts/facility.ts
src/lib/data/contracts/index.ts
src/lib/data/contracts/match.ts
src/lib/data/contracts/player.ts
src/lib/data/mocks/facilities.mock.ts
src/lib/data/mocks/players.mock.ts
src/lib/data/services/dashboard.service.ts
src/lib/data/services/facility.service.ts
src/lib/data/services/player.service.ts
src/middleware.ts
```

**Deleted tracked path (1)**

```text
src/components/navigation/MockRoleSwitcher.tsx
```

**Untracked paths (74)**

```text
pnpm-workspace.yaml
src/app/[locale]/(auth)/login/page.tsx
src/app/[locale]/(auth)/register/page.tsx
src/app/[locale]/about/page.tsx
src/app/[locale]/admin/dashboard/page.tsx
src/app/[locale]/auth/confirm/route.ts
src/app/[locale]/contact-actions.ts
src/app/[locale]/dashboard/page.tsx
src/app/[locale]/discover/[division]/[district]/[area]/page.tsx
src/app/[locale]/discover/page.tsx
src/app/[locale]/facilities/[slug]/page.tsx
src/app/[locale]/matches/[matchId]/page.tsx
src/app/[locale]/matches/create/page.tsx
src/app/[locale]/matches/page.tsx
src/app/[locale]/owner/dashboard/page.tsx
src/app/[locale]/players/[username]/page.tsx
src/app/[locale]/players/page.tsx
src/app/api/ai/synergy/route.ts
src/app/api/maps/geocode/route.ts
src/app/api/maps/places/route.ts
src/app/api/maps/routes/route.ts
src/components/about/AboutPageContent.tsx
src/components/auth/LoginPageContent.tsx
src/components/auth/RegisterPageContent.tsx
src/components/dashboards/AccountBookingList.tsx
src/components/dashboards/AdminDashboardContent.tsx
src/components/dashboards/ConnectedDashboard.tsx
src/components/dashboards/ContactRequestsPanel.tsx
src/components/dashboards/FacilityReviewPanel.tsx
src/components/dashboards/OwnerDashboardContent.tsx
src/components/dashboards/OwnerFacilitiesPanel.tsx
src/components/dashboards/PersonalAccountSettings.tsx
src/components/dashboards/PlayerDashboardContent.tsx
src/components/dashboards/PublishedSlotsPanel.tsx
src/components/dashboards/__tests__/OwnerFacilitiesPanel.test.tsx
src/components/discover/DiscoverPageContent.tsx
src/components/discover/FacilityComparison.tsx
src/components/discover/__tests__/DiscoverPageContent.test.tsx
src/components/facility/FacilityDetailsPageContent.tsx
src/components/map/GoogleMapAdapter.tsx
src/components/matches/CreateMatchPageContent.tsx
src/components/matches/MatchDetailPageContent.tsx
src/components/matches/MatchesHubContent.tsx
src/components/navigation/PageBackButton.tsx
src/components/player/InvitePlayerModal.tsx
src/components/player/PlayerDiscoveryPageContent.tsx
src/components/player/PlayerProfileActions.tsx
src/lib/__tests__/account-auth.test.ts
src/lib/__tests__/connected-boundaries.test.ts
src/lib/__tests__/owner-facilities.test.ts
src/lib/__tests__/platform.test.tsx
src/lib/__tests__/security-regression.test.tsx
src/lib/__tests__/supabase-phase-1.test.ts
src/lib/ai/features.ts
src/lib/auth/account-session.ts
src/lib/auth/actions.ts
src/lib/auth/admin-operations.ts
src/lib/auth/facility-review-actions.ts
src/lib/auth/profile-actions.ts
src/lib/data/PlatformStoreContext.tsx
src/lib/data/bangladesh-locations.ts
src/lib/data/bangladesh-upazilas.json
src/lib/data/contracts/ai.ts
src/lib/data/contracts/owner-facility.ts
src/lib/data/discover-price-range.ts
src/lib/data/services/account-bookings.ts
src/lib/data/services/booking-actions.ts
src/lib/data/services/mock-contact-inquiries.ts
src/lib/data/services/owner-facilities.ts
src/lib/data/services/owner-facility-actions.ts
src/lib/data/services/public-facilities.ts
src/lib/supabase/client.ts
src/lib/supabase/config.ts
src/lib/supabase/server.ts
```

</details>
