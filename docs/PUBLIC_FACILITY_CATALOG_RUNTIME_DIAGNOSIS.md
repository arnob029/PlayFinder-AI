# PlayFinder AI · Public facility catalog runtime diagnosis

**2026-12-12, Asia/Dhaka · Local read-only review**

**Current backend cause: UNVERIFIED — BLOCKED BY PHASE A.** The local Next.js log records the generic catalog error without a usable throw-site frame or original Supabase fields. The strongest available explanation is the missing `public.facility_catalog` found in the last authorized staging inventory. The root `.env.local` still points to that staging project, but this review could neither confirm the running process's effective configuration nor inspect hosted state.

## Confirmed application path

- [Homepage](../src/app/[locale]/page.tsx#L50) calls `getPublicFacilityCatalog(5)` in connected mode for both locales. The service queries `facility_catalog` through the server SDK, selects 23 fields, filters `verification_status = 'active'`, orders by `name` ascending, and requests inclusive range `0–4`. The client uses the SDK default schema without a schema override. The intended API relation is `public.facility_catalog`.
- [Catalog service](../src/lib/data/services/public-facilities.ts#L117) uses pages of 500 ordered by `id` for the general catalog without the homepage status filter. Its separate detail lookup filters by `slug` and uses `maybeSingle()`. A successful empty result gives an empty homepage facility list. The generic exception can occur when the client factory returns null while connected mode is selected, or when the SDK returns any query error. The throw preserves none of the original error fields.
- The projection contains `id, slug, name, area, district, division, facility_type, ground_type, verification_status, sports, amenities, image_paths, slot_prices, description, display_address, iana_timezone, lat, lng, business_phone, business_email, booking_mode, cancellation_policy, expected_opening_date`. A static comparison matched all 23 columns against both 006 and 008. The status filter, lookup and sort columns exist in both. All ten migration hashes match the reviewed manifest.

## Supabase configuration and log evidence

Local metadata confirms declarations for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. No legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` declaration was found. A comparison against the expected public staging URL matched project reference `buoijjanorijrzdrpkcc`; only the match result was emitted. The diagnostic shell had no overrides for these variables. Its environment does not establish the environment of an already-running Next.js process. No key value, key format, session cookies, request headers or Auth data were inspected or printed.

[Configuration resolver](../src/lib/supabase/config.ts) trims inputs, checks the URL and uses a syntactically valid publishable key when present. It accepts a legacy anon JWT when the publishable variable is absent and the token has the expected anon claim. Fixture mode is selected only if all three trimmed values are absent. [Server client](../src/lib/supabase/server.ts) returns null on rejected configuration and otherwise creates a request-cookie-aware SDK client, so the role on an actual request may be anonymous or authenticated. No SDK client was invoked during this review.

Only approved patterns and counts were emitted from the existing `.next/dev/logs/next-development.log`. It was last written at approximately 19:51 Asia/Dhaka. Nine lines contained the generic error. The log search did not recover a matching branch location, PostgREST code, SQLSTATE, schema-cache message, permission denial, invalid-key message or network error linked to it. The absence of these fields is consistent with the service dropping the original SDK error.

| Field | Current Next.js error | Historical staging probe |
|---|---|---|
| HTTP status / Supabase code | Unavailable for the upstream request | `404` / `PGRST205` |
| Message | Application message `Public facility catalog unavailable` | Sanitized summary: the Data API could not resolve the catalog relation in its schema cache |
| Details | Unavailable | Raw field was not retained in the report |
| Hint | Unavailable | Raw field was not retained in the report |

The 18:11:30 Asia/Dhaka [staging connectivity record](SUPABASE_STAGING_HOSTED_CONNECTIVITY_REPORT.md) captured the upstream code on a separate anonymous probe for `id` with a zero-row limit. That probe also tested publishable-key acceptance at the Auth settings endpoint. At approximately 18:20, the [staging discovery](SUPABASE_PHASE_1_5_STAGING_READ_ONLY_DISCOVERY_REPORT.md) independently found the view, all seven dependencies and the migration ledger absent from that staging database. This establishes the missing object as the cause of the **historical** probe. The API was enabled then, and the exact exposed-schema list was not established. Neither prior report identifies the original error fields of the current Next.js incident.

## Migration and cause assessment

| Candidate | Evidence and limits |
|---|---|
| Missing relation | Strongest explanation for the current symptom if the active process uses the observed staging configuration and the prior hosted baseline still holds. Staging view absence is verified only for the prior snapshot. |
| Permission denial | 001 establishes base relations and PostGIS, 002–004 establish or revise base RLS and policy behavior, and 006 creates the security-invoker view with `SELECT` on the view. The view needs caller access to base relations too. A prior strict-defaults local rehearsal produced `42501` after 006 and passed after 008 added the intended view/base column grants and scoped policies. Current effective hosted privileges were not inspected. [Phase 2A rehearsal](SUPABASE_PHASE_2A_PRE_EXECUTION_REHEARSAL_REPORT.md) |
| RLS and status filtering | 008 allows `active` and `under_construction` in the view. The homepage requests only `active`. An empty or fully filtered result normally succeeds with no rows and does not trigger this exception. An actual hosted policy execution error or drift remains unverified. |
| API schema or schema cache | A deployed view could still be absent from the API schema cache or inaccessible through the exposed schema list. The historical inventory showed a genuinely missing relation. Current API exposure and cache are unverified. |
| Query mismatch | The reviewed 006/008 view definitions match the static projection, constraints used as filters and ordering columns. `lat`/`lng` come from PostGIS. Sports, amenities and media are arrays, and slot prices are JSON. The view depends on `facilities`, `facility_sports`, `sports`, `facility_amenities`, `amenities`, `facility_images` and `facility_slot_configs`. Migrations 005 and 007 add contact and slot capabilities. 009 supplies staff status updates and audit, and 010 adds a separate private Owner detail view and guarded pending writes. They do not replace the public projection. |
| Configuration, transport or session | The generic throw can also come from incomplete or invalid effective configuration, query transport failure, gateway key rejection, or another SDK error. Current process config and upstream response were not captured. |

## Safest next action

Keep the generic application error and existing connected-mode behavior. If a retained server-side artifact from the failing request is available, extract only sanitized HTTP status, code, message, details and hint offline. That evidence can narrow the diagnosis without Phase A.

Connected staging confirmation and any missing-schema correction depend on **Phase A activation and separate owner approval**. Close the native rehearsal, isolation and recovery gates first. Under the approved staging window, verify the target, ledger, relation, exposed schema and effective read grants. If still absent, use the reviewed migration prefix through the final public authorization boundary, including 006 and 008, in the approved checkpoint order. When authorized to reopen, verify a zero-row anonymous read and the exact homepage projection. A fresh permission, schema-cache or transport result would determine the next correction without broadening grants. [Phase A preflight](PLAYFINDER_AI_PHASE_2D_NATIVE_REHEARSAL_PREFLIGHT_REPORT.md) · [Migration checkpoint plan](PLAYFINDER_AI_PHASE_2C_MIGRATION_CHECKPOINT_PLAN.md)

The review used only source and document reads, allowlisted local log and configuration metadata inspection, and static projection/checksum comparisons. No application process, hosted request, SQL, migration command, or test suite was run. The diagnosis report is the only changed file.
