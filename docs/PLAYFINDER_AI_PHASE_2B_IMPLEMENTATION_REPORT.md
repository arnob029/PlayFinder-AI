# PlayFinder AI · Phase 2B implementation

**2026-12-12 · Local implementation verified · Hosted activation awaits owner approval**

## Delivered

Before this increment, the app already had bilingual routes, Auth/session boundaries, public facility Discover, connected slot and booking services, staff facility review through migration 009, and a locally verified FastAPI model. The Owner facility editor in fixture mode used local demo state. Phase 2B adds the connected editor within the existing Owner dashboard and preserves the fixture editor.

- Active Owners can create and reload their own facilities, then edit the name, description, facility and ground type, booking mode, structured address, business contact, optional coordinate pair, sports and amenities. The app validates Bangladesh division, district and area using the existing location catalogue. Manual submission needs no Maps key. The database verifies required address fields, coordinate bounds and taxonomy membership.
- The authenticated caller supplies editable fields and an optional facility ID. The database derives ownership from its authenticated context. New rows start as `pending_verification` and are absent from the anonymous catalogue until staff approval. Editing preserves the ID, public slug, owner and verification status. Existing approved listings remain approved after edits. The owner must decide whether changes to an approved listing's identity or location should trigger a later re-review workflow.
- The form distinguishes empty lists, unavailable services, validation errors, denied writes and confirmed saves in Bangla and English. The dashboard reloads from the Owner RPC. Stored states map to pending, approved, suspended and under construction. The current staff rejection action stores `suspended`; the database has no independent rejected state, so a suspended listing cannot be labelled as rejected with certainty.
- Images use the existing local device preview. An independently approved bucket, owner-scoped object write policies, verified public delivery for approved facilities, a guarded facility-media write path, file limits and lifecycle/cleanup are required before persistence. The form accepts submissions without images. After a connection loss with an ambiguous save outcome, reload the Owner list before resubmitting. Creation currently has no idempotency token across network retries.

## Database boundary

[`010_owner_facility_persistence.sql`](../supabase/migrations/010_owner_facility_persistence.sql) is a forward migration. Migration 008 closes direct browser writes to facilities and their join tables. The new private invoker view and two guarded RPCs supply the scoped read/write path, with authenticated-only execution, pinned definer search paths, active-role and ownership checks, and transactional taxonomy changes. The migration adds four existing sport labels and five existing amenity labels where their slugs are absent. The staff review command, public catalogue, facility publication rules and booking RPCs retain their current contracts. Existing migrations 001–009 retain their Phase 2A hashes.

## Exact files changed

| File | Change |
|---|---|
| `supabase/migrations/010_owner_facility_persistence.sql` | Private view, read/save functions, execution grants and reference taxonomy |
| `supabase/tests/owner_facility_persistence.sql` | Synthetic Owner, Guest, Player, staff and suspended-account regression cases |
| `supabase/tests/run-phase-1-local.mjs` | Runs new coverage under strict defaults, inherited defaults and a dedicated extension schema |
| `src/lib/data/contracts/owner-facility.ts` | Owner fields, status and lookup DTOs |
| `src/lib/data/services/owner-facilities.ts` | Owner-scoped reads and sport/amenity lookups |
| `src/lib/data/services/owner-facility-actions.ts` | Server validation, session gate, save RPC, error mapping and cache revalidation |
| `src/lib/__tests__/owner-facilities.test.ts` | Four form-action cases for normalization, authorization and service failures |
| `src/components/dashboards/OwnerFacilitiesPanel.tsx` | Connected create/edit form, status, saved listings and local preview |
| `src/components/dashboards/__tests__/OwnerFacilitiesPanel.test.tsx` | Existing listing, preview and failed-save form coverage |
| `src/app/[locale]/owner/dashboard/page.tsx` | Connected editor wiring and independent handling of facility lookup failure |
| `src/components/navigation/DashboardSidebar.tsx` | Connected Owner facility navigation |
| `messages/en/owner.json`, `messages/bn/owner.json` | Bilingual form and status messages |
| `docs/PLAYFINDER_AI_PHASE_2B_IMPLEMENTATION_REPORT.md` | Local scope and evidence |
| `docs/PLAYFINDER_AI_PHASE_2B_STAGING_ACTIVATION_READINESS.md` | Target, checksums, CLI and required approvals |
| `docs/PLAYFINDER_AI_NEXT_IMPLEMENTATION_PLAN.md` | Pilot dependency order, real-data mapping and deployment checklist |
| `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md` | Continuity and work record |

## Verification

| Check | Local result |
|---|---|
| `node node_modules/typescript/bin/tsc --noEmit` | Passed |
| `npm.cmd test -- --reporter=dot` | 128 tests passed across 15 files. Includes five new Owner action/form tests and existing Synergy inference API and connected-boundary regressions. |
| `node supabase/tests/run-phase-1-local.mjs` | Passed seven SQL-suite runs across strict, inherited, historical and dedicated-extension-schema configurations. New cases cover active Owner save/read, role denial, cross-owner edit denial, pending catalogue exclusion, staff approval, preservation of the approved state and approved catalogue inclusion. |
| `npm.cmd run lint` | Passed with the existing `@next/next/no-img-element` warning in the image preview component. |
| Offline Next.js production build | Passed. The child process confirmed fixture mode and disabled connected Supabase and FastAPI settings for the build. Next.js emitted the existing `middleware` deprecation warning and generated 29 static pages. |
| Existing Random Forest inference | Existing API regression coverage reran. The earlier completion audit records genuine local Next → FastAPI inference and the artifact fingerprint. Model files and Python service were untouched. |

## Hosted checks still required

The browser-to-hosted create, edit, refresh, approval, catalogue and booking sequence still needs an approved staging test with separately authorized actor accounts. Confirm the live API function resolution, locale workflows, database and application cutover compatibility, and staff audit attribution there. Storage persistence and real-data pilot release remain separate decisions. See the [staging gate](PLAYFINDER_AI_PHASE_2B_STAGING_ACTIVATION_READINESS.md).

This increment created no hosted records, changed no hosted settings, ran no hosted SQL, and deployed no application.
