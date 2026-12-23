# PlayFinder AI — Changelog

All meaningful project changes are recorded here in reverse chronological order.

**Format:**

```
## 2026-12-23 — Generated player contact numbers retired on staging
- With the project owner's request, the 1,454 project-generated Player contact rows (`player_contacts.source = 'project_generated'`, the temporary `+88012XXXXXXXX` numbers) were removed from the **staging** project only (`buoijjanorijrzdrpkcc`), using the existing reviewed `tools/player-contacts/retire-generated-contacts.sql` (rehearsed first: rolled back, report showed 1,454 removed, nothing else changed; then run in commit mode). No profile, account or other contact row was deleted; the single genuine `profiles.private_phone` value was not touched and matched no generated number. Staging now has 0 contact rows, so generated Players show "Not shared" and no phone or WhatsApp button. Production was not accessed. No application or SQL source files changed.

## 2026-12-24 — Migration 030 applied to staging; Player search and hover polish
- **Migration 030 applied to staging only** (`buoijjanorijrzdrpkcc`) with the project owner's approval, SHA-256 `567e490799dafce516d681f6d45d1732e9bb4858c8e6d6dc319a34f77bda4f61`. A read-only dry run listed 030 as the sole pending migration; the staging ledger now holds exactly 001–030 and read-only checks confirmed the table, RLS policy, triggers, check constraint, function grants and `demo_payments_enabled = true`. Staging held no bookings or invitations. Production was not touched.
- **Manual Player search** no longer reloads the page: `ManualPlayerSearch` turns the form submit into a client-side navigation so only the results update (loading indicator, Back/Forward supported, plain GET fallback without JavaScript).
- **Hover polish:** Manual Search / AI Recommendation buttons fade to the brand green; the Player list View Profile bar lightens subtly on hover.
- **Release:** committed to `master` and deployed to Vercel preview/staging; ShurjoPay remains unverified against the live sandbox (demo simulation is the intended provider).

## 2026-12-23 — Turf booking with payment demonstration (uncommitted; migration 030 not applied anywhere)
- **What changed:** Connected turf booking now goes slot → review summary (turf, address, date, start/end, duration, price, total) → payment choice → payment → confirmation → existing Find Players → existing Send Invitation (booking details pre-filled and locked). Every interactive reservation creates an unpaid booking (`Pending` + `payment_status`) with a payment attempt; it becomes `Confirmed` only after a successful payment (instant facilities) or stays `Pending` for owner approval (request facilities). Providers: `demo_simulated` (clearly labelled university-project simulation, no money, no gateway) and `shurjopay_sandbox` (server-side token → `secret-pay` → customer redirect → server-side `verification` against the stored order, reference and amount). New pages `/dashboard/bookings/[id]` (confirmation/status, continue or retry payment, cancel) and `/dashboard/bookings/[id]/pay` (demo screen), route `/api/payments/shurjopay/return`, My Bookings shows payment status and reference.
- **Database (draft migration 030, local only):** `booking_payments` table (RLS: a Player reads only their own), payment-field protection with a transaction-local bypass used only by the payment functions, a guard so an unpaid booking can never be confirmed (even by an Owner), 30-minute expiry of unpaid bookings, server-only gateway functions granted to `service_role`, direct `reserve_published_slot*` revoked from `authenticated`, and invitation/booking context now requires a `Confirmed` booking. Rehearsal suite `supabase/tests/booking_payments.sql` (44 assertions) is registered in `tools/migrations/rehearse.mjs`.
- **Decision note:** ADR-001 deferred payment from the MVP. This scoped demonstration was requested explicitly by the project owner; the demo provider is the default and the gateway is optional and unverified against the live sandbox (no credentials were available).
- **Wording exception:** `messages/*/payments.json` deliberately says "demo"/"simulated"; the UI wording guards skip that one file.
- **Status:** Implemented and verified locally (Vitest 693, tsc, ESLint, SQL rehearsal 66/66, browser suites 34 + 24 + checks); not committed, not deployed, hosted Supabase untouched.

## 2026-12-22 — Player dashboard corrections: greeting, Personal Information, verification wording (uncommitted)
- **What changed:** (A) The overview greeting passes the name through `greetingName` (tidies whitespace, shows a repeated name such as "arnob arnob" once) and uses a no-name greeting when empty. (B) Player Settings gets one **Personal Information** section (Name, Username, Email, Phone Number) with an Edit button per field and one shared **Save Changes**; only changed fields are sent, through the existing `updatePersonalAccount`, `updateUsername` (live availability check kept; own username excluded) and `saveMyPlayerContact` services. The phone form was removed from My Profile (legacy `profiles.private_phone` data untouched). The password section heading is now "Change Password". (C) Verification page success title is "Email Verification Successful!" (EN/BN); the unproven different-browser outcome no longer says "probably verified" and instead asks the user to log in.
- **Affected modules:** `src/components/dashboards/{PersonalInformation,PersonalAccountSettings,PlayerWorkspace,PlayerDashboardContent}.tsx`, `src/lib/auth/greeting-name.ts`, `messages/{en,bn}/{auth,dashboard}.json`, new `personal-information.test.tsx`. Owner/Admin settings and fixture mode keep their previous forms.
- **Root cause (A):** no code duplicated the name; the greeting renders `profiles.display_name` once, so the stored value itself was "arnob arnob". The helper hides such repeats and Settings lets the user correct the stored name.
- **Status:** 649 Vitest tests, tsc, ESLint and `next build` pass; verified on the disposable local stack (64 + 57 browser checks). No hosted database touched. Not committed or deployed.

## 2026-12-22 — Estimate Player Compatibility redesigned around AI-recommended players (uncommitted)
- **What changed:** The manual two-player form is replaced. The signed-in Player is read from their profile; a Player is chosen from the existing AI recommendation results (via `Compare Compatibility` on a recommendation card, or from the same list inside the compatibility section) and the exact username is passed to a new server route `POST /api/ai/compatibility`, which accepts only `{username, sport}`, reads the real ten-feature vector for that pair from the existing secured `list_player_recommendation_inputs` function, scores it with the unchanged model and returns the score plus public-safe player summaries. Sport-specific purposes (football: team combination, regular teammate, practice partner; cricket: batting partnership, bowling combination, overall team; badminton: doubles partnership, practice partner, practice opponent) choose which real findings are highlighted; the score is identical for every purpose. Strengths, challenges and not-enough-data findings are derived only from the model's real features. Batting style, bowling style and court role are not stored or modelled, so those purposes show an explicit limitation note instead of invented analysis.
- **Why:** Compatibility should complement recommendation (who to discover vs how suitable one selected player is) without re-implementing candidate generation or asking users to type player data.
- **Affected modules:** `src/lib/ai/compatibility.ts`, `src/lib/ai/compatibility-factors.ts`, `src/app/api/ai/compatibility/route.ts`, `src/components/player/{CompatibilityEstimator,CompatibilityProvider,RecommendedPlayerCard,PlayerRecommendations,ConnectedPlayers}.tsx`, `messages/{en,bn}/players.json` and tests. No model, AI service, migration or database change; `/api/ai/synergy` is unchanged (still used by fixture mode).
- **Final review:** the score is labelled as general pair compatibility with a one-line explanation that the purpose only changes highlighted findings; reliability is explained as not attendance-based (never a finding); availability wording corrected to describe overlap between both players' windows; a note states level/XP/rating are context, not model inputs.
- **Known limits:** reliability is a stored default (0.9) rather than attendance-based, so it is used by the model but not shown as a finding; the activity summary RPC output is rejected by the existing parser for Players with no ratings, so XP/level are shown only when it parses; position complementarity is not asserted beyond "different roles".
- **Status:** Implemented and verified locally; not committed or deployed.

## 2026-12-22 — Pre-commit regression and integrity audit (no code changes)
- **What changed:** Audit only. Verified no changes to `services/`, `supabase/`, `src/app/api`, `src/lib/supabase`, data services or package files (only `mock-session.ts` display name changed). Model artifacts byte-identical to HEAD; model service smoke test (health, key rejection, two predictions) passed; tsc, eslint, 612 Vitest tests and `next build` passed; fixture-mode sweep of 21 routes x EN/BN x 3 viewports found no overflow, broken images, console errors or banned wording.
- **Why:** Required before commit approval.
- **Affected documents/modules:** None in code; docs only.
- **Status:** Pending commit approval.

## [Date] — Change Summary
- **What changed:** Description of the change.
- **Why:** Reason for the change.
- **Affected documents/modules:** Which files or features are impacted.
- **Status:** Approved / Pending / Under Review.
```

---

## 2026-12-22 — Wording cleanup, fixture-mode tests, image delivery check
- **What changed:** user-facing Preview/Demo/Mock/Synthetic wording removed from EN/BN messages and from fixture data (organizer, player, owner, facility names, descriptions, venue text); new catalog test fails if such wording returns. Register/Login hero fills the panel height. New fixture-mode tests cover Mark all read, single mark-read, Match Details join request, confirmed-participant view, guest view and organizer controls.
- **Checked:** `.env.local` Supabase URL identifies the staging project (not production); `next/image` already serves the images as responsive WebP (about 80-90% smaller than the 23 MB sources), so the source files were left unchanged.
- **Status:** Pending owner review; nothing committed or pushed.

## 2026-12-21 — High-resolution image package integrated; fixture Match Details restyled; Bengali terminology pass
- **What changed:** `playfinder-assets.zip` (38 standalone images, all dimensions/sizes/SHA-256 matched to its `asset-manifest.csv`; no avatar images) copied unchanged to `public/images/`. Used for: home hero and community banner, About, Login/Register panels, auth-state backdrop, 404 illustration, player profile and match covers, player dashboard welcome, Favourites illustration, Events cards, owner facility/event cards. Facilities, events and bookings without their own photo show generic turf imagery with a visible "Illustrative image" badge (EN/BN); real uploaded photos still take precedence; avatar logic untouched. Fixture-mode Match Details restyled to match the connected page. 26 restored Bengali strings harmonised (ফ্যাসিলিটি, উপলব্ধতা, লগ ইন).
- **Verified (local disposable stack):** real recommendation scoring through the existing model service (8 eligible players scored and ranked); notification individual mark-read persisted after refresh (player, owner, admin); bulk mark-all-read exists only in fixture mode and was not browser-reachable. tsc, ESLint (0 errors), Vitest, build pass.
- **Status:** Pending owner review; nothing committed or pushed.

## 2026-12-21 — UI redesign pass 3 (Match Details, Matches list, Player Directory) and local workflow verification
- **What changed:** Matches list: hero heading, rounded filter card, status/skill chips and a View Match button per card. Match Details: hero (sport, status, location, time window), detail tiles, rounded venue / invitation / join-request cards. Player Directory: rounded filter card, pill pagination, hover state on cards. Class/markup changes only; no routes, data calls or translation keys added.
- **Verification (disposable local Docker stack, never staging/production):** screenshots of Verify Email, Email Verified, Reset Password, Error boundary, Favourites, Facility Details, Create Match, Matches, Match Details, Players (EN/BN, desktop/mobile) with no overflow or JS errors; email verification suite 57/57; password reset end-to-end (request, emailed link, new password, login, link reuse refused); owner booking confirm/reject; owner business-profile and personal-details saves; admin suspend/reactivate; notifications page; recommendations form and empty-result path. tsc, ESLint (0 errors), Vitest 593/593 and `next build` pass.
- **Not verified / limits:** the Frontend Design plugin is not installed in this environment (only listed in the plugin directory cache) so it could not be invoked; recommendation scoring and notification read-state were not exercised (no availability / notification data seeded); fixture-mode Match Details (`MatchDetailPageContent`) not restyled; Bengali strings need native-speaker review.
- **Status:** Pending owner review; nothing committed or pushed.

## 2026-12-21 — Migration 029 applied to staging; generated-player contacts provisioned; UI redesign started (shell only)
- **What changed:** (1) Migration 029 (SHA-256 54608eb2…08f8) applied to staging `buoijjanorijrzdrpkcc` (ledger 001–029) and the committed provisioning script run in commit mode: 1,454 generated-player contact rows, 873 with the WhatsApp button and 581 without, all distinct `+88012…` numbers; re-run was a no-op; lookup RPC exposes only shared/phone/whatsapp. Production untouched. (2) UI redesign step 1: global header, language switcher and footer restyled to the dark-forest/lime reference direction (class changes only, behavior unchanged).
- **Why:** Owner-approved staging rollout; owner-supplied UI references.
- **Redesign step 2 (visual only):** footer preview notice removed (and its translation keys); home hero search form (submits to the existing Discover `search` parameter); Discover results as photo-top cards in a 3-column grid; pill Matches tabs; lime pill auth and dashboard submit buttons; rounded dashboard fields; text-presentation arrow glyphs. Verified: tsc, ESLint (0 errors), 568 tests, production build, and a local-stack browser sweep (198 authenticated page loads across Player/Owner/Admin, EN+BN, desktop/tablet/mobile: no overflow, scrolling works, no JS errors).
- **Redesign step 3 (visual only, plus translation repair):** Player Profile banner (avatar beside name via `SportsHero` `media` slot), Facility Details (rounded cards, pill duration chips, lime booking button), Create Match and Events (hero + card styling), Favourites empty-state card, centered icon cards for Verify Email / Email Verified / Reset Password (`AuthStateFrame`), redesigned 404 (also for unmatched URLs via root `not-found`) and Error pages, shared `Button` primary = lime pill. **Bengali defect fixed:** 170 Bengali strings in `admin`, `auth`, `common`, `dashboard`, `discover`, `owner`, `players` catalogs were literal `?` characters since the first commit (live site showed them); restored from the English source, plus two corrupted English ellipses; `<html lang>` now follows the locale. New regression tests: catalog key parity and no-placeholder check, `AuthStateFrame`, `HtmlLangSync`. Verified on a disposable local Supabase stack: home search, Discover filters, facility navigation, booking, directory/profile, contact/WhatsApp link, contact validation and save, match creation, invitation modal with turf autocomplete, auth validation, language switching, owner facility submission and slot publishing, admin inquiry status, facility activation and event publishing, and event enrollment.
- **Blocker recorded:** `playfinder-source-crops.zip` contains tiny screenshot crops, not the production images listed in `playfinder-asset-manifest.csv`; `playfinder-assets.zip` was not found. No images were imported.
- **Affected documents/modules:** `GlobalHeader.tsx`, `LanguageSwitcher.tsx`, `Footer.tsx`, staging database (029 + data).
- **Status:** Approved (rollout); redesign in progress.

## 2026-12-21 — Generated Player contacts and WhatsApp display setting (migration 029 prepared, NOT applied)

- **Why profiles showed "Not shared":** Migration 028 created `player_contacts` but nothing ever wrote to it, so every profile had no contact row and `get_community_player_contact` returned `shared:false`. WhatsApp also required consent plus a provider verification, which cannot exist yet.
- **What changed (local, uncommitted):** Draft `029_generated_player_contacts.sql` (sha256 `54608eb2cba3dddf70dd614eece19d1ef3b60655f26f3c311031f51e2c1208f8`) adds internal `source` (`player_provided` / `project_generated`) and `whatsapp_available` columns (the display flag can only be set on project-generated numbers; a number change clears it and the source), a deterministic generator of Bangladesh-format `+88012XXXXXXXX` numbers, the 60/40 rule by a Player's rank (873 of 1,454 show the button, 581 show "WhatsApp not available"), `app_private.provision_generated_player_contacts()` and `app_private.retire_generated_player_contacts()` (no grants; each takes an advisory lock), and an updated `get_community_player_contact` that returns only `shared/phone/whatsapp`. Provisioning inserts missing rows only: a Player's number and setting depend only on their rank among generated accounts, so retire + re-provision or filling gaps after a partial removal reproduces the same Player-to-number assignments; a number already used by any contact, or equal to a legacy `private_phone`, moves only that Player to a fixed offset. The data steps `tools/player-contacts/provision-generated-contacts.sql` and `retire-generated-contacts.sql` run in rehearsal mode by default and finish with a `REHEARSAL_REPORT` exception that carries a JSON before/after report and guarantees rollback (the hosted CLI shows only the last result or error, so NOTICE output is not relied on); the script grants execute only if the executing role lacks it and revokes exactly that grant. Tests: `supabase/tests/player_contact_provisioning.sql` at full scale (1,454 players: exact 873/581, double provisioning, retire then re-provision, partial removal, existing-contact preservation, permission and privacy checks), composed with `player_contact_fixtures.sql` by `tools/migrations/rehearse.mjs`, which also runs both data scripts (first run, re-run, retirement) and prints their reports; front-end tests in `player-contact.test.tsx`; display formatting extended to the 012 prefix.
- **Nature of the numbers:** project-generated contact data. They are not known to be owned, active, unallocated or registered on WhatsApp; no BTRC confirmation exists for any prefix. The 012 prefix was chosen only because it was reported as unused, which lowers but does not remove the chance that a number belongs to a real subscriber. The button is a display setting, not proof of a WhatsApp account, and no OTP or provider is involved.
- **Not applied:** neither the migration nor either data step has been run on staging or production. No provenance or availability field is returned by any API or shown in the UI.
- **Status:** Pending owner approval.

---

## 2026-12-20 — Migration 028 applied to staging; Migration 027 regression test on staging

- **What changed:** With explicit owner approval, Migration 028 (`028_player_contacts.sql`, SHA-256 `fa2962c8d8f61e2afccc2b1c16eef1e07b621a2ed3ee64f182b379c6c02e0a2c`) was applied to staging project `buoijjanorijrzdrpkcc` (`play-finder-ai-staging`) only, via the repository runner (`supabase db push`). Dry run listed only 028; the ledger held 001–027 beforehand and now holds 001–028, with 028 recorded exactly once. No migration file was modified.
- **Postflight (passed):** `player_contacts` exists with RLS on, no policies, no table grants; unique index `player_contacts_phone_unique` on `phone_e164`; Player RPCs executable by `authenticated` only; `record_player_whatsapp_verification` executable by `service_role` only; `normalize_phone` and the reset trigger function not executable by anon/authenticated/service_role; Bangladesh number forms normalize to one E.164 value; a number change cleared verification and a duplicate number was rejected (rolled-back transaction).
- **Migration 027 regression on staging (rolled-back transactions, synthetic in-transaction fixtures, no permanent rows):** the existing suites `player_interactions.sql` (comments, hidden-author fallback, self-comment rejection, invitations, duplicate pending invitation, inbox, accept/decline by receiver only, sender/receiver/third-party authorization, notifications, booking context for own booking only, facility/date validation, anon denial, profiles unchanged) and `player_profile_activity.sql` (XP, level, ratings, rating counts, recent matches/reviews, unauthorized rejection, no provenance or private data) passed with no assertion failures, as did `player_contact.sql` for 028. An additional check confirmed that comments, invitations and community activity never return a shared contact number, `private_phone` or WhatsApp data, that an authenticated user cannot call the verification recorder or read `player_contacts` directly, and that anon cannot read contacts. Row counts afterwards were unchanged (0 invitations, 0 comments, 0 contacts, 9,080 notifications; no leftover fixture users).
- **Not verified:** the comment and invitation rate limits (error `53400`) are implemented but not exercised by any test; no real authenticated staging account exists, so signed-in browser flows against staging remain unverified (the tests used rolled-back database sessions with fixture identities); no real invitation or notification was created.
- **State:** `player_contacts` has zero rows; no contact numbers or WhatsApp verification records exist; the one legacy `private_phone` (super_admin) is unchanged. WhatsApp verification provider and authorized contact data are still pending. Production was not accessed.
- **Affected documents:** `docs/CHANGELOG.md`, `docs/CURRENT_PROJECT_STATUS.md`.
- **Status:** Applied (028) / Verified as listed.

---

## 2026-12-20 — Unique Player contact numbers and WhatsApp contact (prepared; later applied to staging, see entry above)

- **What changed:** Drafted `028_player_contacts.sql` (sha256 `fa2962c8d8f61e2afccc2b1c16eef1e07b621a2ed3ee64f182b379c6c02e0a2c`): `app_private.normalize_phone`, table `public.player_contacts` (E.164 number, unique index, share and WhatsApp-consent flags, separate server-only verification fields, RLS on, no table grants), trigger clearing verification when the number changes, and RPCs `save_my_player_contact`, `get_my_player_contact`, `get_community_player_contact` (authenticated, active Players only) and `record_player_whatsapp_verification` (service_role only). Frontend: contact section on Player profiles (Contact Number, `Contact via WhatsApp` wa.me button only when verified and consented, otherwise `WhatsApp not available`), own contact form in Player Profile dashboard, EN and BN strings, offline validator `tools/player-contacts/validate-contacts.mjs` for authorized contacts. Legacy `profiles.private_phone` untouched.
- **Data finding (staging, read-only):** 1,457 Players (1,454 generated, 3 real); no Player has a contact number (one legacy `private_phone` belongs to a super_admin and is preserved). No numbers were generated or invented. Verified WhatsApp = 0 (0%); the 60% target needs 873 verified numbers, which requires authorized, consented contacts and a WhatsApp verification provider.
- **Affected:** migration 028 and `supabase/tests/player_contact.sql`, `tools/migrations/rehearse.mjs`, `supabase/migrations.sha256`, player profile and dashboard components, `messages/{en,bn}/players.json`.
- **Status:** Pending owner approval to apply to staging. Local rehearsal 59/59, 549 unit tests, tsc, ESLint (0 errors) and production build pass.

---

## 2026-12-20 — Player comments, invitations and booking → Find Players (migration 027 applied to staging)

- **What changed:** Prepared `027_player_interactions.sql` (draft): `player_profile_comments` and `player_invitations` tables (RLS on, no direct grants) plus SECURITY DEFINER RPCs to list/add profile comments, send/list/respond to Player invitations, and resolve booking context from the caller's own booking. Invitations notify the receiver (and the sender on accept/decline) through the existing `notifications` table; the two community notification functions were replaced with the same signatures to carry the new events. Frontend: comment section and `Send Invitation` form on Player profiles (game from the `sports` catalog, date, time, location, searchable listed turf or manual venue, optional message), invitation inbox with accept/decline in the Player dashboard, notification links, a `Find Players` action after booking and in the booking list, and booking/game context carried through the Players directory, AI recommendations and profile links. English and Bangla strings added.
- **Why:** Owner-requested Player interaction workflow. The existing match invitation (014) only invites to an organiser's own match, and no profile comment storage existed (reviews require a match).
- **Verification:** local rehearsal 57 passed, 514 unit tests, tsc, eslint (0 errors) and build pass. **Applied to staging project `buoijjanorijrzdrpkcc` only** with owner approval and checksum `5e29590eeae6a061a3b4c86a73ee17b81b2fd828bc13c9f5a085652bbc7f8f49`; ledger now ends 025, 026, 027. Staging postflight: both tables have RLS on, no policies and no grants for anon/authenticated; all eight functions are SECURITY DEFINER with fixed search_path, executable by authenticated only (no anon, service_role or PUBLIC). A rolled-back transaction using existing staging accounts and temporary bookings passed 29 of 29 checks (comment add/list, self/empty rejection, own-booking context, another Player's booking denied, invitation save, duplicate de-duplication, notification to receiver, inbox, mark read, accept and idempotency, status flip refused, sender notification, third-party denial, anon/service_role/no-subject denial, direct table read denied); afterwards the new tables hold 0 rows and no postflight bookings remain. **Not verified:** any browser flow against staging (no staging login available). Production was not accessed.
- **Notes:** the original brief was cut off after "If the user enters the Players page directly without a booking: No booking fields should…"; implemented as no booking prefill. The Bangla message files contain pre-existing corrupted (`?`) strings outside the new keys.

---

## 2026-12-20 — Player listing and recommendation cards show real ratings

- **What changed:** Player directory cards were hard-coded to "Rating unavailable" because the listing data carries no rating. Cards (manual search, filters, pagination) and AI recommendation cards now show `★ average (count)` taken from the same `get_community_player_activity` summary the View Profile page uses (no second calculation). "Rating unavailable" appears only when a Player has no valid ratings or the summary cannot be loaded. The corrupted Bangla `rating_unavailable` string was restored.
- **Why:** Cards contradicted profiles that already showed ratings.
- **Affected:** `src/components/player/ConnectedPlayers.tsx`, `PlayerRecommendations.tsx`, `src/lib/data/services/player-activity*.ts`, `src/app/api/ai/recommendations/route.ts`, `src/lib/ai/recommendations.ts`, `messages/bn/players.json`, new regression tests. No migration, dataset or model change. Cost: one summary call per listed Player (up to 25 per page, 10 for recommendations, 10 at a time); a batch RPC would need a future migration.
- **Verification:** 475 tests, tsc and build pass. No staging-connected browser check (no staging login). **Status:** Owner-requested fix.

---

## 2026-12-20 — District-wide Player coverage, Top 10 recommendations, profile activity (migration 026 applied to staging)

- Expanded staging with 1,408 deterministic synthetic Players (22 in each of the 64 districts, all three supported sports) plus simulated match history (1,080 completed matches, 9,080 confirmed memberships) and 15,391 published reviews, generated by `tools/synergy-seed/generate-v2.mjs`. Internal marker `raw_app_meta_data.synthetic_seed = 'synergy-v2'`; every activity row references only marked accounts; no usable passwords; XP is derived from the recorded rows (50 per match, 10 per review received). Existing accounts, the Super Admin and the trained model are unchanged.
- AI recommendations now return the Top 10 (was 5), scored by the existing model; scoring concurrency raised to 16. Reworded player-facing disclaimers and fixture-mode notices so no demo, fake, synthetic or sample wording is shown; added a repository check for it.
- Prepared migration `026_player_profile_activity.sql` (one read-only function returning a public-safe activity summary) and profile sections for XP and level, rating, matches and reviews. Rehearsal passes locally (55 checks). **Applied to staging project `buoijjanorijrzdrpkcc` only, with explicit owner approval, using the reviewed file with SHA-256 `2131fe94cb7612c040d48f9cdfb61eb8b893bce1ab37241e1b47259610548c83`.** The staging ledger now ends 025, 026. Two owner-approved corrections are included: a reviewer's name is returned only when the reviewer is publicly visible (otherwise `Player` with no username), and EXECUTE is revoked from PUBLIC, anon, authenticated and service_role before being granted to authenticated only. Generated Players' activity is returned by the same queries as any other Player; no marker-based filtering exists. Staging postflight (read-only plus rolled-back transactions): ledger, function signature and ACL, anon/service_role/no-subject denial, normal activity JSON for six Players, exact JSON key set, and no marker text in output. **Limits:** the reviewer-privacy case (non-public reviewer shown as `Player`) was verified in the local rehearsal and security suite only; the sampled staging Players have only publicly visible reviewers. No staging-connected browser check of the profile page was performed (no staging login available). Production was not accessed.
- **Affected:** `src/lib/ai`, `src/components/player`, `src/lib/data/services/player-activity.ts`, messages (EN/BN), `tools/synergy-seed`, migration 026, staging data. **Status:** Seed and migration 026 approved by owner; migration 026 applied to staging.

---

## 2026-12-20 — Player Synergy AI end-to-end dataset (staging)

- Applied migration 025 (`check_username_availability`) to staging with owner approval. Seeded 45 synthetic Player accounts plus one test viewer (46 total) in staging only, using `tools/synergy-seed/generate.mjs`: reserved `.test` emails, no usable password, internal marker `auth.users.raw_app_meta_data.synthetic_seed = 'synergy-v1'`; rerunning creates no duplicates. No schema change, no real account modified.
- The trained model (`player-synergy-rf-prototype-1.0.0`) takes 10 pairwise features; it does not use per-player XP, ratings or match statistics. Verified live: staging RPC `list_player_recommendation_inputs` -> real model -> `/api/ai/recommendations` returns the same scores as direct model calls. Prior-match and teamwork features are 0 / null because no genuine match history exists; none was fabricated. The model was not retrained or modified.
- **Affected:** `tools/synergy-seed/`, staging data. **Status:** Approved by owner.

---

## 2026-12-15 — Sports reference design and Player workspace navigation

- Combined the supplied references into forest/lime heroes, court illustrations, athlete cards, split authentication forms, a dark dashboard sidebar and a source-backed fixture rating radar. Preserved existing AI, real-data projections, privacy boundaries and synthetic labels; connected ratings/XP remain explicitly unavailable.
- Added dedicated Player dashboard subpages, active navigation and separate settings. Reused existing scoped booking, notification, preference and invitation flows. Added bilingual password guidance, sign-in success feedback, verified-email Login feedback and safe return destinations.
- Verified 249 current-source tests, TypeScript, changed-source lint and the final production build. Local HTTP checks passed for both locales and protected dashboard redirects; browser visual acceptance remains blocked. Added callback/security and workspace regressions; excluded historical `dist` release copies from the current application's Vitest suite. No hosted operations, Auth account creation or changes to migrations 001–015 were performed. Live authentication, Owner onboarding, full personal match history and browser visual acceptance remain pending.

## 2026-12-14 — Owner confirmed complete staging facility intake

- Recorded the owner's manual import and independent read-only verification of all 20 pending facilities, with zero missing, zero publication, zero map pins and zero bookable slots. Preserved the original SQL and earlier failure and rehearsal evidence.
- Corrected mobile menu handling when switching to desktop so the hidden drawer releases its document scroll lock. Added a regression test for restored vertical scrolling.
- Verified 12 localized Player/Matches wheel-scroll cases and two viewport transitions in Chrome. The production build, 311 tests and source integrity checks passed. Prepared the accumulated implementation for a private GitHub push and staging Vercel deployment.

## 2026-12-14 — Manual Dashboard facility intake prepared and rehearsed

- Prepared a complete guarded SQL Editor script for the 15 missing Appendix A records. It verifies the saved staging baseline and actual slug uniqueness, preserves existing rows and sports, and keeps all candidates pending with null coordinates and no bookable slots.
- Disposable PostgreSQL verified the first insert, a completed rerun, 20 persisted readbacks, duplicate-identity rollback and unchanged existing rows and ledger. Staging awaits owner execution and readback. Automated hosted import attempts were stopped.

## 2026-12-14 — Full pending intake and deployment preparation

- Preserved all 20 owner-supplied facility rows and rehearsed an atomic pending expansion, duplicate gate and exact readback. Corrected PowerShell array handling. Staging readback after a later CLI write failure still showed the original five rows.
- Prepared private source publishing, the Vercel staging website build, isolated Python 3.14 model packaging, target-bound environment validation and a deployed website smoke test. The model and migrations 001–015 retained their verified bytes. No production connection or deployment occurred.

## 2026-12-14 — Connected Match edits, in-app notifications and verified map pins

- Added organizer-scoped edits, transactional match notifications, a private recipient inbox and audited facility map-pin review. The 014 and 015 drafts and exact candidate scopes were resealed after the disposable rehearsal. Staging remains at 012.
- Distinguished failed booking-slot requests from empty availability and shared the strict compatibility feature contract between the UI and gateway. Recorded source conflicts that keep facility pins pending and the consented inputs required for future personal recommendations.

## 2026-12-14 — Staging input recovery and local acceptance continuation

- Preserved the failed Auth attempt and separated role, roster address and masked password collection. Verified the repaired flow with 14 PowerShell 5.1 input checks. The corrected live attempt was rejected by staging Auth.
- Added the model-backed compatibility form, Owner event submission and audited Super Admin publication and removal. The production build, 296 tests and disposable 012–015 checkpoints passed. Headless Chrome verified 36 localized renders across three viewport widths and the actual model form. Recorded the exact forward draft scopes. Staging remains at 012.

## 2026-12-14 — Supplied model verified and Community workflows rehearsed

- Verified the exact owner-supplied Random Forest artifact through FastAPI and Next.js. Added localized Player preferences, Match invitations and Event enrollment with disposable 013–015 database verification. The forward drafts remain unapplied on staging.

## 2026-12-14 — Local acceptance repairs and first staging venue intake

- Added localized password recovery, repaired malformed route and direction requests, and made connected scoring report unavailable inference. Added a disposable booking conflict regression and imported the first five corroborated Appendix A facilities as pending. Recorded acceptance evidence and remaining dependencies.

## 2026-12-14 — Migration 012 applied and verified on staging

- Added the guarded 012 apply runner and checked the exact function body in the SELECT-only postflight. The dry run listed 012 alone, the native push exited 0, and postflight verified the exact 001–012 ledger, unchanged 001–011 fingerprint and zero failures.

## 2026-12-14 — Migration 011 applied and Migration 012 staging preflight passed

- Verified the 011-only staging apply and unchanged 001–010 ledger fingerprint. Built the exact 012 candidate, passed its disposable rehearsal, and verified the staging ledger through 011 with a SELECT-only preflight. Migration 012 awaits explicit apply approval.

## 2026-12-14 — Migration 011 read-only preflight prepared

- Built the exact 001–011 release from the verified 010 baseline, rehearsed 011 locally, verified the Community contracts and pinned a SELECT-only staging preflight. No hosted operation occurred.

## 2026-12-14 — Migration 010 applied and verified on staging

- Added the guarded 010 apply runner and SELECT-only postflight. The dry run listed 010 alone, the native push exited 0, and the postflight confirmed the exact 001–010 ledger, unchanged 001–009 fingerprint and zero failures.

## 2026-12-14 — Migration 009 verified and Migration 010 preflight prepared

- Reconciled the saved 009-only staging apply and postflight. Prepared the exact 001–010 candidate, ran the isolated PostgreSQL rehearsal, and pinned the SELECT-only preflight and owner scopes. This preparation used local evidence and a disposable database.

## 2026-12-14 — Migration 008 verified and Migration 009 preflight prepared

- Reconciled the saved staging apply and postflight evidence for 008. Prepared the exact 001–009 candidate, reviewed 009 dependencies and added a SELECT-only preflight and trusted owner scopes. No hosted operation or SQL ran during preparation.

## 2026-12-14 — Reusable migration apply window refresh

- Added an interactive owner attestation to renew the execution window of an existing hash-pinned migration approval. The 008 apply runner and shared checkpoint gate verify the original approval and the exact refreshed file from its returned digest. Tested locally with synthetic attestations.

## 2026-12-14 — Migration 008 dry-run diagnostics

- Made the pinned CLI dry run request text output and recognize its exact upgrade advisory. Rejected plans now save only safe classifications and counts. Added PowerShell tests for exact scope, malformed output and redaction. No staging command ran during this repair.

## 2026-12-14 — Standing owner authorization

- Adopted the standing project-owner policy for P01, Gate J, later migrations and project phases. Updated the active checklists and wired the shared PowerShell authorization validator into the 007 and 008 tooling, including an offline 008 apply-scope check. Migration 008 remains unapplied.

## 2026-12-14 — Migration 008 supplemental metadata check

- Added a pinned catalog-only query for the 008 prerequisites and access metadata omitted by the successful 007 baseline. The runner reuses the existing owner attestation, fixed target and read-only CLI path. Hosted supplemental evidence and Dashboard review remain pending.

## 2026-12-14 — Migration 008 read-only query diagnostics

- Separated execution-window, native CLI, catalog response and baseline diagnostic stages. Verified the pinned CLI password handoff against a loopback protocol fixture and tested sanitized errors offline. The original hosted failure remains unconfirmed.

## 2026-12-14 — Migration 008 read-only identity amendment

- Recorded the owner-approved P01 exception for the exact 008 read-only metadata comparison. Added a blank evidence template, a fixed read-only baseline runner with offline validation, and PowerShell 5.1 regression tests. Live metadata comparison and staging application remain pending.

## 2026-12-14 — Migration 008 offline staging checkpoint

- Sealed an exact cumulative 001–008 candidate from the verified applied 001–007 baseline and reviewed 008 SQL. The older prefix contains a superseded 006 hash.
- Verified the isolated 008 apply, repeat, prior ledger and synthetic row preservation, browser RLS and effective ACLs, service-role ACL comparison and 61 application tests. Preserved logs and cleanup evidence. Hosted 008 remains pending separate approval. [Checkpoint report](./PLAYFINDER_AI_MIGRATION_008_CHECKPOINT_PREPARATION.md)

## 2026-12-14 — Migration 007 catalog response handling

- Added explicit catalog JSON shape checks and normalization for JSON-encoded array fields. Stop evidence now includes the failing stage, exception type, source line, and response lengths. If the evidence directory cannot be written, the runner reports the same sanitized diagnostics to the console.
- Exercised the catalog path with mocked CLI responses and evidence-writing failures. The exact trigger of the earlier staging preflight failure remains unverified. No staging connection or migration ran during the fix.

## 2026-12-14 — Migration 007 owner/operator identity amendment

- Recorded the owner-approved P01 alternative for Migration 007 on the named staging target. The runner validates a current Dashboard observation, a second reference or its documented unavailability, and the exact release authorization before asking for a password. It rechecks the same evidence before push.
- Added an operator evidence template and offline regression coverage. The staging runner was not executed and the verified migration release and prefix were preserved.

## 2026-12-13 — Cumulative 001–007 release rehearsal

- Verified the existing release, prefix, and SHA-256 manifest against the applied 001–006 release and the reviewed 007 SQL.
- Ran the missing native rehearsal on an unpublished, network-isolated PostgreSQL 17.12 instance with the pinned Supabase CLI 3.6.0. Verified the exact 001–007 ledger, slot schema and access controls, all three booking RPCs, the account/privacy SQL regression, and a repeat with zero pending migrations.
- Preserved the [rehearsal logs](../dist/playfinder-ai-rehearsal-001-007-1f8311c453d1) and removed the new disposable container and volume. Staging remained unchanged.

## 2026-12-13 — Mobile Discover filter sheet

- Added a localized bottom sheet for the existing filters on both Discover routes below 640 px. Filter changes update results immediately and remain in place when the sheet closes or the viewport switches to the inline filters.
- Added keyboard focus cycling, Escape dismissal, focus restoration, and a scrollable filter area with visible clear and results actions.
- Verified a fixture-mode production build with local font fixtures, all 154 application tests, and the English and Bangla routes in headless Chrome at 375 and 768 px.

## 2026-12-13 — Frontend route and fixture role verification

- Restored local fixture role switching while keeping connected sessions authoritative. Enforced the existing Player-only match creation rule in fixtures and removed the link to a missing fixture organizer profile.
- Updated connected Matches to use the public sport identifiers and existing locale labels, resolving the staging permissions error without changing database grants.
- Verified the localized route inventory in Chrome and added regression coverage for fixture role isolation, match creation, organizer links and the connected sport projection.

## 2026-12-13 — Connected Home and Discover browser verification

- Reproduced the Windows cross-drive webpack resolution error. Identified mixed-case paths to the same Next.js modules in a production build that failed browser hydration.
- Verified a canonical-path, same-drive webpack production build with `next start`. Chrome rendered the localized zero-listing states on all four Home and Discover routes against staging. The only browser request failure was the missing favicon.

## 2026-12-13 — Staging public catalog and connected Home verification

- Verified that the connected configuration targets the approved staging project and that the anonymous Home and Discover catalog queries return HTTP 200 with zero publicly visible listings.
- Limited the Home facility demo labels and sample description to fixture mode. Added a regression test for both English and Bangla.

## 2026-12-13 — Migration 006 catalog privacy correction

- Changed Migration 006 to project a null owner UUID and return only HTTPS image paths.
- Added column-level SELECT for both browser roles on the columns the view and existing RLS need. The local rehearsal confirmed that related-table policies require SELECT on the base owner UUID. Direct base reads can also return stored image paths for rows allowed by RLS.
- Regenerated the 001–006 release and cumulative prefix with SHA-256 verification. The read-only preflight compares complete policies and exact column grants for both browser roles. Isolated PostgreSQL verification passed. Staging execution is pending.

## 2026-12-13 — Phase 2G-G disposable recovery rehearsal

- Verified clean applies, controlled pre-commit and ledger-boundary cancellations, and fresh reconstructions for 011 and 012 on independent unpublished native volumes.
- Preserved the 011 object/ledger split and recorded the 012 rollback, catalog fingerprints, grants, ledger checks and repeat-run evidence. [Phase 2G-G report](./PLAYFINDER_AI_PHASE_2G_G_DISPOSABLE_RECOVERY_REHEARSAL_REPORT.md)

## 2026-12-13 — Phase 2G-E.2 public Player confirmation

- Added forward migration 012 to require email confirmation in the legacy public Player RPC. Its signature, return shape, ordering, limits, owner and execution grants were preserved.
- Reproduced the discrepancy in disposable native Supabase, then verified anonymous and signed-in Player RPCs, protected access, 106 eligible fixtures and the repeat migration ledger. Hosted activation remains NO-GO.

## 2026-12-13 — Phase 2G-C connected Player and Match completion

- Added migration 011 and connected Player search and lookup with paginated results, public sports and positions, and canonical district-level location.
- Enabled active Player match creation, join requests, organizer confirmation and leaving while preserving the exact-venue authorization tier.
- Corrected Bangla fallback and Admin labels and set the document language from the resolved locale. Recorded local database and frontend verification and the remaining staging gates in the [Phase 2G-C report](./PLAYFINDER_AI_PHASE_2G_C_PLAYER_MATCHES_COMPLETION_REPORT.md).

## 2026-12-13 — Phase 2G-B connected Player and Match reads

- Added bilingual connected Player listing, name and skill filtering, bounded profile lookup, and Match listing and detail with the approved exact-venue authorization path.
- Preserved fixture workflows and documented the missing public Player fields and match write interfaces. Local tests, both builds, and guest route smoke checks passed. [Phase 2G-B report](./PLAYFINDER_AI_PHASE_2G_B_PLAYER_MATCHES_IMPLEMENTATION_REPORT.md)

## 2026-12-13 — Phase 2F full frontend diagnosis

- Inventoried all 21 registered application route patterns. Verified both production-mode builds and 106 local HTTP observations across fixture mode and a loopback-only connected stub.
- Reproduced the catalog-dependent failures and isolated the connected Player/Match route guards, Bangla text corruption, and English document-language defect. Recorded preservation approval and frontend repair priorities. [Phase 2F report](./PLAYFINDER_AI_PHASE_2F_FULL_FRONTEND_DIAGNOSIS_REPORT.md)

## 2026-12-13 — Phase 2E offline release seal

- Sealed the verified 001–010 SQL, pinned CLI, 172-file website snapshot, and Phase 2D build evidence. Rechecked every payload hash and the read-only flags.
- Prepared the bounded read-only staging preservation procedure and operator approval gates. Hosted preservation and activation remain pending. [Phase 2E report](./PLAYFINDER_AI_PHASE_2E_RELEASE_SEAL_REPORT.md)

## 2026-12-13 — Phase 2D preservation inventory and release readiness

- Reproduced the approved 001–010 migration and 172-file website source fingerprints, verified both CLI binaries, and recorded the isolated website checks.
- Reconciled the native 010 interruption and recovery evidence and documented the aggregate-only preservation inventory, build provenance, and approval gates. No hosted actions ran. [Phase 2D report](./PLAYFINDER_AI_PHASE_2D_PRESERVATION_RELEASE_READINESS_REPORT.md)

## 2026-12-12 — Discover facility comparison

- Added a responsive comparison for up to three public facility listings on Discover and location-scoped Discover. The bilingual interface uses the existing catalog, retains choices across filters and map/list views, and labels synthetic demo data.
- Updated the Discover page specification and recorded the remaining frontend work and database verification gates in the project status. The sprint left migrations, Supabase configuration and hosted state untouched.
- Verified TypeScript, 8 Discover tests, all 130 application tests, lint, a fixture-mode production build and HTTP 200 for both Discover routes in English and Bangla.

## 2026-12-12 — Phase 2E native runtime readiness verification

- Rechecked WSL, Docker availability, the pinned Supabase CLI artefact and migrations 001–010. File integrity passed. The native rehearsal remains blocked because no usable Linux container engine or designated runner was available.
- No local stack was initialized or started, no migration ran, and no hosted project was contacted.

## 2026-12-12 — Phase 2D native rehearsal environment preflight

- Rechecked all ten migration hashes, the pinned CLI, Windows virtualization information, available disk, and local runtime prerequisites.
- Recorded the missing container runtime and disposable rehearsal procedure. WSL is uninstalled. No software was installed, no local stack was started, and no hosted project was contacted.

## 2026-12-12 — Phase 2C staging activation final gate

- Confirmed migrations 001–010 against reviewed fingerprints, verified CLI 3.6.0 command help, and reran TypeScript, 128 application tests and seven local SQL suites.
- Recorded NO-GO for hosted execution, a per-file checkpoint plan, and operator approvals for native rehearsal, managed permissions, API/Auth isolation, recovery and app cutover. Updated the six-phase pilot tracker. No hosted access or changes occurred.

## 2026-12-12 — Phase 2B Owner facility persistence and staging preparation

- Added bilingual connected Owner facility create/edit with Owner-scoped RPCs, pending moderation, existing staff review, and local-only media preview. Migration 010 provides the additive boundary.
- Verified 128 application tests, database regressions, TypeScript, lint and the offline build. The pinned Supabase CLI 3.6.0 listed migrations 001–010 using loopback.
- Recorded Phase 2B implementation, staging readiness and the next real-data workflow plan. Hosted migrations, cutover and an invited pilot await separate owner approval.

## 2026-12-12 — Core project completion audit and local corrections

- Distinguished connected account denial and backend outage. Added a staff facility approval queue using the existing audited authorization command with no migration edits.
- Hardened Synergy requests and responses, separated rule estimates from model output in both locales, and verified actual local inference against the supplied artifact.
- Recorded the persistent facility, booking and player/match roadmap in the [completion audit](./PLAYFINDER_AI_FULL_PROJECT_COMPLETION_AUDIT.md) and [execution plan](./PLAYFINDER_AI_TODAY_COMPLETION_PLAN.md). Hosted migration readiness remains NO-GO.

## 2026-12-12 — Supabase Phase 1 staging identity check

- Confirmed the named Supabase project and reference in the Dashboard. The visible branch was labeled `main PRODUCTION`, so the staging-only inspection stopped after the identity check.
- Recorded the remaining hosted evidence, local migration compatibility findings, and owner approval gates in the [staging read-only verification report](./SUPABASE_PHASE_1_STAGING_READ_ONLY_VERIFICATION_REPORT.md).

## 2026-12-12 — Supabase Phase 1 authorization foundation

- Drafted 008 and 009 for explicit API grants, active-role and ownership checks, match privacy, restricted DTOs and transactional staff auditing. Verified migrations 001–007 retained their original checksums.
- Added publishable-key compatibility and isolated connected routes from demo data. Prepared the schema type generation procedure and added SQL and application security regressions.
- Passed local TypeScript, tests, lint and production build. The [Phase 1 security report](./SUPABASE_PHASE_1_SECURITY_IMPLEMENTATION_REPORT.md) records evidence, staging access and separate approval gates. Hosted Supabase remains unverified.

## 2026-12-12 — Requested UI/UX corrections

- Removed the homepage hero search form, polished only the requested cards and contact form, and improved the How PlayFinder Works descriptions and closing headline contrast.
- Updated Discover with district-scoped bilingual area options and one natural-language price range input. Google Maps Directions stays on result cards and route calculation sits in the map panel.
- Added Basketball to Player Discovery and Matches, hid the unfiltered player count, and introduced shared localized Back navigation.
- Kept Contact Inquiries as one section of the existing Admin Dashboard, with a clearly labeled tab-local demo workflow when the existing service is unconfigured.

## 2026-12-12 — Existing Application Remediation

- Removed the public account role switcher and fourth runtime account role. Added account-backed sign-in, public signup, email confirmation handling and localized registration guidance.
- Added forward migrations for account authorization, match and booking protections, the contact inbox, the public facility catalog and published booking slots. Preserved migrations 001–003.
- Connected Homepage, Discover and facility details to the live catalog when configured. Added search-count gating, price ranges, location dependencies and Google Maps directions. Kept the existing map and route preview.
- Connected published slots, reservations, booking history and scoped status actions. Added personal name, private phone, verified email change and password settings for authenticated Player and Turf Owner accounts.
- Corrected match discovery ordering and sport-specific AI position handling. The [remaining-work checklist](./REMAINING_WORK_CHECKLIST.md) and [verification report](../FINAL_VERIFICATION_REPORT.md) track work and setup still pending.

## 2026-12-12 — Critical Verification Findings Remediation

- **What changed:**
  - **Pending Facility Visibility & Broken Route Fix:** Filtered `DiscoverPageContent.tsx` and `mockFacilityService` (`discoverFacilities`, `getFacilityBySlug`) to expose only `active` and `under_construction` facilities publicly; enforced server `notFound()` + `NOINDEX_ROBOTS` in `src/app/[locale]/facilities/[slug]/page.tsx` and added client authorization checks (`super_admin`, `moderator`, owning `owner`) in `FacilityDetailsPageContent.tsx` so `mock-pending-turf-delta` never leaks on `/bn/discover` or `/en/discover`.
  - **Corrective Non-Destructive RLS Migration (`supabase/migrations/003_security_rls_fixes.sql`):** Fixed self-referential recursion in `match_members_select` via hardened `SECURITY DEFINER` helpers (`SET search_path = public, pg_temp`); isolated Tier 3 venue fields into `public.match_private_details` with column-level `REVOKE SELECT` / scoped `GRANT SELECT (...)` on `public.matches` and `get_match_tier3_details(uuid)` RPC; replaced `bookings_update` with `WITH CHECK` policies (`bookings_player_cancel`, `bookings_owner_respond`, `bookings_super_admin_update`) plus `enforce_booking_update_invariants()` trigger; defined minimum scoped RLS policies for `owners`, `facility_images`, `facility_slot_configs`, `facility_blocked_slots`, `match_invitations`, `post_match_ai_feedback`, and `promotions_events`; added `profiles_self_insert` (`role_key IN ('player', 'owner')`) and `audit_logs_admin_insert`.
  - **Store Authorization Hardening & Security Regression Tests:** Added role/ownership checks to mutation callbacks in `PlatformStoreContext.tsx` and added 12 tests in `src/lib/__tests__/security-regression.test.tsx`.
  - **Verification & Report Update:** Re-verified `pnpm test` (10 files, 100/100 passed), `pnpm exec tsc --noEmit` (exit 0), `pnpm lint` (0 errors, 1 pre-existing warning), `pnpm build` (exit 0), and live `/bn` & `/en` `next start` probes; updated `FINAL_VERIFICATION_REPORT.md` and `docs/CURRENT_PROJECT_STATUS.md`.
- **Why:** Remediate all confirmed critical findings from the Final Independent Verification Report without altering existing architecture or claiming unverified live-DB execution.
- **Affected documents/modules:** `src/components/discover/DiscoverPageContent.tsx`, `src/lib/data/services/facility.service.ts`, `src/app/[locale]/facilities/[slug]/page.tsx`, `src/components/facility/FacilityDetailsPageContent.tsx`, `src/lib/data/PlatformStoreContext.tsx`, `supabase/migrations/003_security_rls_fixes.sql`, `src/lib/__tests__/security-regression.test.tsx`, `FINAL_VERIFICATION_REPORT.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed in code (live PostgreSQL migration execution `001` → `002` → `003` pending Supabase provisioning).

---

## 2026-12-12 — Complete Product Development Implementation (Phases 1–15)

- **What changed:**
  - **Public Pages & Design System:** Completed full Homepage (`LocaleHomeContent.tsx`) with Hero (Find Turf & Find Player CTAs + Quick Search), Sports Categories, Recommended Facilities, Feature Highlights, How It Works, Why Choose PlayFinder, Community, Gallery Preview, About section, Contact inquiry form, and Final CTA; created `/[locale]/about` with honest verified-only testimonials placeholder; consolidated `LanguageSwitcher` to top navigation.
  - **64-District Facility Discovery & Booking:** Created Bangladesh division/64-district reference dataset (`src/lib/data/bangladesh-locations.ts`), fixed initial discovery load and ESLint errors in `DiscoverPageContent.tsx`, added `/[locale]/discover/[division]/[district]/[area]`, added `Indoor Turf` / `Outdoor Turf` ground types and `"No turf listed here yet."` empty state, and built full interactive booking calendar (`30`/`60`/`90`/custom min, Request vs Instant mode, auth gate, booking history/cancellation) in `FacilityDetailsPageContent.tsx`.
  - **Player Discovery, Profiles & Unified Match Management:** Upgraded `PlayerDiscoveryPageContent.tsx` and `/[locale]/players/[username]` with sport-specific positions, playing style, XP progress, Invite-to-Match modal, and filter-preserving navigation; built `/[locale]/matches`, `/[locale]/matches/create`, and `/[locale]/matches/[matchId]` supporting Workflows A/B/C, Draft → Link Booking Later, Tier 1/2/3 privacy, pending-invitation exclusion from confirmed roster, organizer controls, verified-only peer reviews, and notifications.
  - **Auth & Dashboards:** Built `/[locale]/login`, `/[locale]/register` (Player & Owner only), `/[locale]/dashboard`, `/[locale]/owner/dashboard`, and `/[locale]/admin/dashboard` (Moderator vs Super Admin RBAC separation) backed by `PlatformStoreContext.tsx`.
  - **Backend Coordination, Player Synergy AI & Google Maps Platform:** Added `@supabase/supabase-js` + `@supabase/ssr`, `src/lib/supabase/*`, and `supabase/migrations/001_initial_schema.sql` + `002_rls_policies.sql`; isolated `player-synergy-rf-prototype-1.0.0` FastAPI service in `services/player_synergy_ai/` with `/api/ai/synergy` boundary and `"Compatibility Score"` UI; added `GoogleMapAdapter.tsx` and `/api/maps/{places,routes,geocode}` routes with graceful fallback when keys are absent.
  - **Localization & Verification:** Updated all 11 `messages/en/*.json` and `messages/bn/*.json` namespaces with 100% key parity and zero mojibake; verified `vitest` (9 files, 88/88 passed), `tsc --noEmit` (exit 0), `eslint` (0 errors), and `next build`.
- **Why:** Fulfill the Complete Full-Stack Product Development Master Prompt while preserving existing contracts, privacy rules, and parallel Codex backend compatibility.
- **Affected documents/modules:** `src/app/**`, `src/components/**`, `src/lib/**`, `messages/**`, `supabase/migrations/**`, `services/player_synergy_ai/**`, `docs/BACKEND_CONTRACTS.md`, `docs/INTEGRATION_REPORT.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Frontend & Integration Architecture Completed (Awaiting live Supabase, Google Maps Platform, and FastAPI runtime configuration).

---

## 2026-11-27 — Phase 1.3 Pre-M7 Technical Quality Gate & Correction Pass Completed

- **What changed:**
  - **Match discovery runtime date (`src/lib/data/services/match.service.ts`):** Changed `discoverMatches` default `referenceDate` parameter from frozen `new Date("2026-11-27T05:00:00.000Z")` to runtime `new Date()` while preserving explicit `referenceDate` injection for deterministic tests.
  - **Mock facility asset (`src/lib/data/mocks/facilities.mock.ts`):** Verified `/images/mock-facility-1.jpg` did not exist on disk and updated `MOCK_FACILITY_DETAILS[0].images` to `[]` (yielding `imageUrl: null`, matching `mock-fac-2` and `mock-fac-3`) to avoid broken 404 image references without creating unauthorized visual assets.
  - **Map lifecycle stability (`src/components/map/LeafletMapAdapter.tsx`, `src/components/map/FacilityMap.tsx`):** Stored `onTileError` and `onMarkerSelect` in `useRef`s inside `LeafletMapAdapter` so callback identity changes do not tear down and recreate the Leaflet `L.map` instance or marker layer group; memoized `handleAdapterError` with `React.useCallback` in `FacilityMap`.
  - **Modal focus stability (`src/components/ui/Modal.tsx`):** Stored `onClose` in a `useRef` and removed `onClose` from the `[open]` focus/keydown effect dependency array so parent re-renders do not reset modal focus or overwrite `previousFocusRef`.
  - **MobileDrawer focus & scroll restoration (`src/components/navigation/MobileDrawer.tsx`, `src/components/navigation/GlobalHeader.tsx`):** Stored `onClose` in a `useRef`, removed `onClose` from the `[open]` effect dependency array, captured and restored the previous `document.body.style.overflow` value on cleanup instead of resetting to `""`, and memoized `handleCloseDrawer` with `React.useCallback` in `GlobalHeader`.
  - **Regression tests & full verification:** Added 5 regression tests across `src/lib/data/__tests__/services.test.ts`, `src/components/map/__tests__/map.test.tsx`, `src/components/ui/__tests__/ui.test.tsx`, and `src/components/navigation/__tests__/navigation.test.tsx`. Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (7 files, 70/70 passed), and `pnpm build` (exit 0).
- **Why:** Complete the Pre-M7 Technical Quality Gate audit and fix all confirmed runtime, asset, lifecycle, and accessibility defects before Milestone 7 authorization.
- **Affected documents/modules:** `src/lib/data/services/match.service.ts`, `src/lib/data/mocks/facilities.mock.ts`, `src/components/map/FacilityMap.tsx`, `src/components/map/LeafletMapAdapter.tsx`, `src/components/ui/Modal.tsx`, `src/components/navigation/MobileDrawer.tsx`, `src/components/navigation/GlobalHeader.tsx`, `src/lib/data/__tests__/services.test.ts`, `src/components/map/__tests__/map.test.tsx`, `src/components/ui/__tests__/ui.test.tsx`, `src/components/navigation/__tests__/navigation.test.tsx`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (Pre-M7 Gate Passed; M7 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 6 Completed (Global Navigation & Role Layouts)

- **What changed:**
  - Implemented UI-only `MockAuthProvider` and `useMockAuth` (`src/lib/auth/MockAuthContext.tsx`, `src/lib/auth/mock-auth-context.tsx`) wrapping `[locale]/layout.tsx` (strictly for UI demonstration; real auth/RLS deferred to Phase 2).
  - Built global navigation components (`src/components/navigation/*`): `GlobalHeader` (brand, Discover/Players/Matches links with `aria-current="page"`, `LanguageSwitcher`, notification bell, Login/Signup or Dashboard/Logout, `MockRoleSwitcher`), `MobileDrawer` (left slide-in `80vw` / `max-w-[320px]`, dimming overlay, Escape/Tab/Shift+Tab focus trap and focus restoration), `Breadcrumbs`, and `Footer`.
  - Built role-specific dashboard chrome (`DashboardSidebar`, `DashboardTabStrip`, `DashboardLayout`) supporting Player (with `/players/[username]` profile link), Turf Owner (with interactive multi-facility switcher backed by `MOCK_OWNER_DASHBOARD_BY_FACILITY`), Super Admin (all 7 admin sections), and Moderator (moderation-scoped 5 sections).
  - Integrated `GlobalHeader`, `Footer`, and `MockAuthProvider` in `src/app/[locale]/layout.tsx`, added `@keyframes slide-in-left` (with `prefers-reduced-motion` support) in `src/app/globals.css`, and simplified `src/app/[locale]/page.tsx`.
  - Added bilingual English and Bangla navigation, role, breadcrumb, and footer keys in `messages/en/common.json`, `messages/bn/common.json`, `messages/en/dashboard.json`, `messages/bn/dashboard.json`, `messages/en/owner.json`, and `messages/bn/owner.json` with 100% key parity.
  - Added 30 navigation & role layout tests in `src/components/navigation/__tests__/navigation.test.tsx`; verified `pnpm lint` (exit 0, 0 warnings), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (7 files, 65/65 passed), and `pnpm build` (exit 0).
- **Why:** Complete Phase 1.3 Milestone 6 shared navigation and role-specific layout shells before Milestone 7 (Public Discovery & Facility Routes).
- **Affected documents/modules:** `src/lib/auth/MockAuthContext.tsx`, `src/lib/auth/mock-auth-context.tsx`, `src/components/navigation/*`, `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`, `src/app/globals.css`, `messages/en/*.json`, `messages/bn/*.json`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M6 Passed; M7 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 5 Completed (Reusable UI Components & Map Abstraction)

- **What changed:**
  - Built reusable, accessible UI primitives (`src/components/ui/*`) aligned with `DESIGN_SYSTEM.md` and `COMPONENT_SPECS.md`: `Button`, `Input`, `Select`, `StatusBadge`, `Card`, `DataTable`, `Skeleton`, `EmptyState`, `ErrorBanner`, `Toast`, `Modal`, plus mock-only `BookingSlotChip` and `ImageUploadField` (`ADR-014`).
  - Built provider-independent map abstraction (`src/components/map/*`): typed `FacilityMapProps` / `MapMarker` contracts, accessible `MapFallbackList` (rendered during error, loading, or unconfigured tile URL states), and candidate `LeafletMapAdapter` (`leaflet@^1.9.4`, `@types/leaflet@^1.9.23`, dynamically loaded with `ssr: false`, env-driven `NEXT_PUBLIC_MAP_TILE_URL`, and `© OpenStreetMap contributors` attribution per `ADR-005`).
  - Added RTL `afterEach(cleanup)` in `src/test/setup.ts` and 8 new component/map tests (`src/components/ui/__tests__/ui.test.tsx`, `src/components/map/__tests__/map.test.tsx`).
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (6 files, 35 tests passed), and `pnpm build` (exit 0).
  - Kept scope strictly to M5 (no M6 navigation/layouts, full 14 routes, Supabase, real booking/storage, or production tile provider hardcoded).
- **Why:** Establish the reusable UI component library and modular map abstraction before Milestone 6 (Global Navigation & Role Layouts).
- **Affected documents/modules:** `package.json`, `pnpm-lock.yaml`, `src/test/setup.ts`, `src/components/ui/*`, `src/components/map/*`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M5 Passed; M6 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 4 Completed (Data Contracts & Mock Services)

- **What changed:**
  - Implemented strict TypeScript domain contracts and enums (`src/lib/data/contracts/*`) aligned with `DATABASE_PLANNING.md`, `PRODUCT_REQUIREMENTS.md`, and `PAGE_SPECIFICATIONS.md`.
  - Created UI-only mock session boundary (`src/lib/auth/mock-session.ts`, `IS_REAL_AUTH = false`) with Guest, Player, Owner, Super Admin, and Moderator presets for development/demo only.
  - Created clearly labeled synthetic mock fixtures (`src/lib/data/mocks/*`, `SYNTHETIC_MOCK_DATA_ONLY`) covering facilities (including nullable `ownerId` public playgrounds & `under_construction`), players (zero PII), matches (all 7 lifecycle states), and role dashboards (including multi-facility owner switching).
  - Implemented swappable service interfaces and mock services (`src/lib/data/services/*`) enforcing `/matches` discovery filtering (`Open` & upcoming `Full` only), Tier 1/2/3 match privacy, `Confirmed`-only participant lists, organizer-only unconfirmed participant management, `Verified`-only review eligibility, and role-scoped dashboard access.
  - Added 7 unit tests in `src/lib/data/__tests__/services.test.ts`; verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (4 files, 24/24 passed), and `pnpm build` (exit 0).
  - Kept scope strictly to M4 (no Supabase, real auth/RLS, real bookings/payments, M5+ UI components, or map integration started).
- **Why:** Establish typed, privacy-enforcing frontend data boundaries before Milestone 5 (Reusable UI Components & Map Abstraction).
- **Affected documents/modules:** `src/lib/data/contracts/*`, `src/lib/auth/mock-session.ts`, `src/lib/data/mocks/*`, `src/lib/data/services/*`, `src/lib/data/__tests__/services.test.ts`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M4 Passed; M5 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 3 Completed (i18n Infrastructure)

- **What changed:**
  - Installed `next-intl@^4.16.2` and configured explicit `/bn/...` (`bn` default) and `/en/...` locale routing (`src/lib/i18n/routing.ts`, `src/i18n/request.ts`, `src/middleware.ts`, `next.config.ts`).
  - Implemented locale detection priority (`playfinder_locale` cookie → first-visit `Accept-Language` → `bn` fallback) and route/query-preserving locale switching (`src/lib/i18n/config.ts`, `src/lib/i18n/switch-href.ts`, `src/lib/i18n/navigation.ts`, `src/app/page.tsx`).
  - Created all 11 English and Bangla translation namespaces (`messages/en/*.json`, `messages/bn/*.json`) with 100% key parity, ICU pluralization, participant/join-request status translations, and localized SEO metadata templates.
  - Implemented `Asia/Dhaka` / facility IANA timezone-aware date/time formatters and `Intl.NumberFormat` (`en-BD` / `bn-BD`) number and BDT (`৳`) currency formatters (`src/lib/i18n/formatters.ts`).
  - Integrated `[locale]` App Router shell (`src/app/[locale]/layout.tsx`, `page.tsx`, `not-found.tsx`, `error.tsx`), accessible `LanguageSwitcher` (`src/components/i18n/LanguageSwitcher.tsx`), and `hreflang`/canonical SEO helpers (`src/lib/seo/metadata.ts`).
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (3 files, 17 tests passed), and `pnpm build` (exit 0).
  - Kept scope strictly to M3 (no M4 mock services/auth, M5+ UI components, full pages, maps, or backend integration started).
- **Why:** Complete Phase 1.3 Milestone 3 bilingual foundation before Milestone 4 (Data Contracts & Mock Services).
- **Affected documents/modules:** `package.json`, `pnpm-lock.yaml`, `next.config.ts`, `messages/en/*.json`, `messages/bn/*.json`, `src/i18n/request.ts`, `src/middleware.ts`, `src/lib/i18n/*`, `src/lib/seo/metadata.ts`, `src/components/i18n/*`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/[locale]/*`, `src/app/__tests__/smoke.test.tsx`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M3 Passed; M4 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 2 Completed (Design Tokens & Typography)

- **What changed:**
  - Implemented `DESIGN_SYSTEM.md` color, typography scale, border, focus, shadow, and radius tokens in `src/app/globals.css` (`:root` + Tailwind v4 `@theme inline`) and `src/styles/tokens.ts`.
  - Configured `next/font/google` in `src/app/layout.tsx` for `Manrope`, `Inter`, `Noto_Sans_Bengali`, and `JetBrains_Mono` with `display: "swap"` and Bengali system fallbacks (`Hind Siliguri`, `Kalpurush`, `SolaimanLipi`, `Vrinda`).
  - Applied Bangla typography rules (`:lang(bn)` `letter-spacing: 0em`, `font-synthesis: none`, `+0.15` line-height adjustments), `:focus-visible` outline, and `prefers-reduced-motion` support.
  - Added WCAG 2.2 AA contrast and CSS token unit tests in `src/styles/__tests__/tokens.test.ts`.
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), `pnpm test` (2 files, 6 tests passed), and `pnpm build` (exit 0, Google Fonts fetched and static pages generated).
  - Kept scope strictly to M2 (no `next-intl`, translation namespaces, routes, UI components, mock auth, map, or backend work started).
- **Why:** Establish the approved design token and bilingual typography foundation before Milestone 3 (i18n Infrastructure).
- **Affected documents/modules:** `src/styles/tokens.ts`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/styles/__tests__/tokens.test.ts`, `tsconfig.json` (updated by `next build`), `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M2 Passed; M3 Not Started).

---

## 2026-11-27 — Phase 1.3 Milestone 1 Completed (Project Initialization & Testing Setup)

- **What changed:**
  - Verified environment in `D:\Playfinder_AI`: Node.js `v26.13.1`, npm `11.20.0`, pnpm `12.23.0`, Git `2.55.0.windows.3`.
  - Initialized Next.js App Router (`16.4.6`) with React (`19.3.1`), TypeScript strict mode (`5.9.3`), Tailwind CSS v4 (`4.3.5` + `@tailwindcss/postcss`), ESLint (`9.39.5` + `eslint-config-next 16.4.6`), and `src/` + `@/*` import alias.
  - Installed and configured Vitest (`5.1.2`), `@vitejs/plugin-react` (`6.3.0`), React Testing Library (`16.3.3`), `@testing-library/jest-dom` (`8.0.0`), `@testing-library/user-event` (`14.6.13`), and `jsdom` (`31.0.1`), with a passing smoke test (`src/app/__tests__/smoke.test.tsx`).
  - Verified `pnpm lint` (exit 0), `pnpm exec tsc --noEmit` (exit 0), and `pnpm test` (1/1 passed, exit 0).
  - Kept scope strictly to M1 (no M2 design tokens, `next-intl`, routes, UI components, mock auth, map, or backend work started).
- **Why:** Complete Phase 1.3 Milestone 1 foundation before beginning Milestone 2.
- **Affected documents/modules:** `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `.gitignore`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/test/setup.ts`, `src/app/__tests__/smoke.test.tsx`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Completed (M1 Passed; M2 Not Started).

---

## 2026-11-27 — Phase 1.3 Technology Decisions Approved & Milestone 1 Blocked on Environment

- **What changed:**
  - Recorded owner approval (2026-11-27) of the Phase 1.3 technology stack: Next.js App Router, React, TypeScript Strict, Tailwind CSS, selective `shadcn/ui`, `next-intl`, `/bn/...` and `/en/...` locale routing (`bn` default), `pnpm`, `Vitest` + `React Testing Library`, `ESLint` + `tsc --noEmit`, modular map abstraction with Leaflet (subject to compatibility validation), and `Playwright` in Phase 1.4.
  - Started **Phase 1.3, Milestone 1** environment verification in `D:\Playfinder_AI`.
  - **Environment result:** `git version 2.55.0.windows.3` is available (`D:\Playfinder_AI` is not yet a git repository), but `node` and `pnpm` are not installed on the machine.
  - No `package.json`, dependencies, or application code were created.
- **Why:** Milestone 1 requires Node.js and `pnpm` to initialize Next.js, install packages, and run `pnpm lint`, `pnpm exec tsc --noEmit`, and `pnpm test`.
- **Affected documents/modules:** `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** M1 In Progress — **Blocked** pending Node.js (LTS) and `pnpm` installation.

---

## 2026-11-27 — Phase 1.3 Development Plan Corrected (Planning Only)

- **What changed:** Applied 7 targeted documentation corrections to `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md`:
  1. Clarified that `ADR-005` confirms OSM attribution, tile policy considerations, and modular map abstraction, while Leaflet is a recommended option pending validation and approval.
  2. Updated `robots.txt` guidance so crawlers are not blocked from reading `noindex, nofollow` directives, and clarified that `noindex` is an SEO directive rather than a security control.
  3. Recommended explicit `/bn/...` and `/en/...` locale prefixes with `/` locale-detection redirect (preserving `playfinder_locale` cookie priority, `Accept-Language`, `bn` fallback, provisional domain `https://playfinder.app`, and the 14 logical `ADR-016` routes).
  4. Clarified that mock authentication/role switching is UI-only and never provides real security (Supabase Auth + RLS in Phase 2).
  5. Clarified that Booking Calendar and Image Upload UI in Phase 1.3 are mock UIs only (no real booking/concurrency/payment or file upload/storage).
  6. Separated Phase 1.3 testing (`ESLint`, `tsc`, `Vitest`, `React Testing Library`, basic a11y/privacy/i18n/SEO checks) from Phase 1.4 testing (`Playwright` E2E, cross-breakpoint responsive, browser walkthroughs, comprehensive `axe` checks).
  7. Added Tailwind CSS version/config compatibility validation to Milestone 1.
- **Why:** Align Phase 1.3 planning with approved ADRs, SEO/security boundaries, and Phase 1.3 vs. Phase 1.4 scope before owner sign-off.
- **Affected documents/modules:** `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md`, `docs/CHANGELOG.md`.
- **Status:** Pending Owner Approval (Planning Only — Phase 1.3 not started).

---

## 2026-11-27 — Phase 1.3 Development Plan Drafted (Planning Only)

- **What changed:** Created `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md` with the implementation-ready plan for Phase 1.3 (Core UI Development), covering technology decisions and pending confirmations, Next.js App Router folder structure, 10 dependency-aware milestones, testing/verification criteria, completion criteria, and risks.
- **Why:** Prepare an owner-reviewable execution plan before authorizing Phase 1.3 implementation.
- **Affected documents/modules:** `docs/design/PHASE_1_3_DEVELOPMENT_PLAN.md`, `docs/CURRENT_PROJECT_STATUS.md`.
- **Status:** Pending Owner Approval (Planning Only — Phase 1.3 not started).

---

## 2026-11-27 — Phase 1.2 Formally Completed & Approved

- **What changed:**
  - **Phase 1.2 — Application Structure & Navigation** formally completed and approved by the project owner on 2026-11-27.
  - Sitemap and navigation specifications approved (`docs/design/SITEMAP_AND_NAVIGATION.md`), preserving ADR-016 and all 14 approved routes.
  - All 14 route specifications approved (`docs/design/PAGE_SPECIFICATIONS.md`), including match privacy (Tier 3 restricted to Confirmed participants or authorized match organizers), participant visibility (unconfirmed participants isolated to organizer-only management), review eligibility (`Verified` matches only for Confirmed participants), global error-state fallback, accessibility, and SEO policies.
  - English/Bangla i18n architecture approved (`docs/design/I18N_STRUCTURE.md`), including localized SEO metadata, `Asia/Dhaka` / IANA timezone & UTC `timestamptz` rules, `Intl.NumberFormat` BDT currency formatting, `playfinder_locale` cookie priority, and participant/join-request status translation coverage.
  - Phase 1.2 was strictly documentation and architecture specification; no application code, package installation, or implementation work was started.
- **Why:** Establish the complete, owner-approved application structure, route contracts, and localization specification before Phase 1.3 Core UI Development.
- **Affected documents/modules:** `docs/design/SITEMAP_AND_NAVIGATION.md`, `docs/design/PAGE_SPECIFICATIONS.md`, `docs/design/I18N_STRUCTURE.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved (Phase 1.2 Completed; Phase 1.3 Planned — Not Started).

---

## 2026-11-27 — ADR-016 Amendment Formally Approved

- **What changed:** Project owner formally approved the ADR-016 Amendment, confirming:
  - `/players` — Public Player Discovery route (zero private PII exposure).
  - `/matches` — Public Match Discovery route (open & upcoming matches only).
  - `/matches/create` — Protected Match Creation route (authenticated players only, `noindex`).
  - Tiered `/matches/[matchId]` access-control policy (3 tiers: Public / Authenticated Non-Participant / Confirmed Participant OR Authorized Organizer).
  - Exact venue details, meeting-point instructions, and private booking references restricted to Tier 3.
  - SEO/indexing policy: `Completed`/`Cancelled` matches excluded from discovery and `noindex`; all protected dashboards and `/matches/create` are `noindex`.
- **Why:** Owner review of Phase 1.2 Final Consistency Audit confirmed the architecture is internally consistent; formal sign-off converts the Proposed Amendment to a Confirmed decision.
- **Affected documents/modules:** `docs/ARCHITECTURE_DECISIONS.md` (ADR-016 status updated to Confirmed), `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` (route table statuses updated, header status updated, unresolved decision closed), `docs/CURRENT_PROJECT_STATUS.md` (ADR-016 item resolved, next task updated).
- **Status:** Approved.

---

## 2026-11-27 — Phase 1.2 Final Architecture Refinement

- **What changed:**
  - Updated `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` and `docs/ARCHITECTURE_DECISIONS.md` (ADR-016 Proposed Amendment) with owner-approved route access policies (`/players`, `/matches`, `/matches/create`, `/matches/[matchId]`), exact venue privacy rules (confirmed participants & organizer only), and SEO indexing rules (`Completed`/`Cancelled` matches excluded from discovery and `noindex`; dashboards & `/matches/create` `noindex`).
  - Explicitly separated **Match Lifecycle Status** (`Open`, `Full`, `In Progress`, `Completed`, `Verified`, `Cancelled`, `Disputed`) from **Participant Status** (`Invited`, `Joined`, `Confirmed`, `Left`, `Removed`, plus join-request states), clarifying that `Verified` is match-level only.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to reflect resolved direction and remaining formal ADR-016 sign-off.
- **Why:** Finalize Phase 1.2 architectural boundaries before authorizing implementation.
- **Affected documents/modules:** `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Architecture Refined (awaiting explicit Phase 1.2 implementation authorization and formal ADR-016 sign-off).

---

## 2026-11-27 — Phase 1.2 Scope Refinement & ADR-016 Proposed Amendment

- **What changed:**
  - Refined `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` to preserve the Phase 1 sub-phase sequence (1.1 Design System, 1.2 Application Structure & Navigation, 1.3 Core UI Development, 1.4 Responsive Design & UI Verification).
  - Documented a proposed ADR-016 amendment in `docs/ARCHITECTURE_DECISIONS.md` and `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md` to add `/players`, `/matches`, and `/matches/create` without overwriting the confirmed 11 routes.
  - Defined a 3-tier public-vs-restricted access & privacy policy for `/matches/[matchId]` and flagged remaining privacy questions for owner approval.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` with the refined Phase 1.2–1.4 sequence and Phase 1.2 unresolved items.
- **Why:** Align Phase 1.2 scope with owner-approved roadmap structure, missing Player/Match discovery routes, and match privacy requirements.
- **Affected documents/modules:** `docs/design/PHASE_1_2_SCOPE_AND_PLAN.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Refined (awaiting explicit owner authorization to begin Phase 1.2).

---

## 2026-11-27 — Phase 1.1 Approved & Completed

- **What changed:**
  - Officially marked **Phase 1.1 — Design System & Visual Direction** as **COMPLETED** in `docs/CURRENT_PROJECT_STATUS.md`.
  - Recorded owner approval of the design system (`docs/design/DESIGN_SYSTEM.md`), component specifications (`docs/design/COMPONENT_SPECS.md`), visual direction, WCAG 2.2 accessibility corrections, responsive breakpoints, and Bangla typography.
  - Resolved the three Phase 1 design system items from `Unresolved Questions`.
- **Why:** Official project-owner approval of Phase 1.1 deliverables.
- **Affected documents/modules:** `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved & Completed.

---

## 2026-11-27 — Phase 1.1 WCAG Large Text Unit Correction

- **What changed:**
  - Corrected WCAG 2.2 SC 1.4.3 large-text thresholds from CSS pixels (`18px` / `14px`) to points (`>= 18pt` / ~`24px` regular and `>= 14pt` / ~`18.67px` bold) in `docs/design/DESIGN_SYSTEM.md` and `docs/UI_UX_DESIGN_GUIDELINES.md`.
  - Confirmed `#747D78` remains restricted to qualifying large text, `>= 3:1` non-text UI components/meaningful icons, and decorative uses only (never normal body text, small captions, or small metadata).
- **Why:** Ensure strict WCAG 2.2 AA accuracy in Phase 1.1 documentation.
- **Affected documents/modules:** `docs/design/DESIGN_SYSTEM.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`, `docs/CHANGELOG.md`.
- **Status:** Drafted (Phase 1.1 still awaiting final confirmation).

---

## 2026-11-27 — Phase 1.1 Final Review & Accessibility Corrections

- **What changed:**
  - Verified exact WCAG 2.1 contrast ratios for all brand, neutral, and semantic tokens in `docs/design/DESIGN_SYSTEM.md` and `docs/UI_UX_DESIGN_GUIDELINES.md`.
  - Restricted `#747D78` (`3.98:1` on `#F7F8F5`) to large UI text (`>= 18px` / `>= 14px` bold) and non-text icons only, keeping `#56605B` (`6.12:1` on `#F7F8F5`) as the secondary body text color.
  - Clarified `#B7D86A` usage as an accent/background color paired with dark foreground text (`#174C3C` or `#202824`), never small text on light backgrounds.
  - Documented exact Bangla font fallback stack (`Kalpurush`, `SolaimanLipi`, `Vrinda`) and Bengali rendering rules (`font-display: swap`, `font-synthesis: none`, conjunct/matra line-height clearance).
- **Why:** Final accessibility and typography verification for Phase 1.1.
- **Affected documents/modules:** `docs/design/DESIGN_SYSTEM.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`, `docs/CHANGELOG.md`.
- **Status:** Drafted (awaiting final owner confirmation before marking Phase 1.1 complete).

---

## 2026-11-27 — Phase 1.1 Design System & Visual Direction (Drafted for Review)

- **What changed:**
  - Created `docs/design/DESIGN_SYSTEM.md` defining brand visual direction, primary/neutral/semantic color tokens (including WCAG AA contrast adjustments), Bangla (`Noto Sans Bengali`) and English (`Manrope` / `Inter`) typography scales and fallbacks, spacing, borders, shadows, radii, responsive breakpoints, and accessibility standards.
  - Created `docs/design/COMPONENT_SPECS.md` defining foundational button, input/form, navigation, booking slot state, status badge, table, and cross-role consistency specifications.
  - Updated `docs/UI_UX_DESIGN_GUIDELINES.md` to reference and align with the finalized Phase 1.1 design tokens, Bangla typography, status tokens, and breakpoints.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to reflect Phase 1.1 as In Progress (awaiting review/verification).
- **Why:** Authorized execution of Phase 1.1 — Design System & Visual Direction.
- **Affected documents/modules:** `docs/design/DESIGN_SYSTEM.md`, `docs/design/COMPONENT_SPECS.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Drafted (awaiting review and verification).

---

## 2026-11-27 — Final Project Save & Handover Preparation

- **What changed:**
  - Created `docs/PROJECT_HANDOVER.md` as the central continuity document for future sessions.
  - Created `docs/NEW_ACCOUNT_RECOVERY.md` with step-by-step account switch recovery instructions and a ready-to-use prompt.
  - Updated `AGENTS.md` to require reading `PROJECT_HANDOVER.md`, continuing from the latest documented status, and never restarting completed work.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to explicitly state readiness for Phase 1 authorization and identify **Phase 1.1 — Design System & Visual Direction** as the next task.
  - Created a verified local documentation backup.
- **Why:** Preserve complete project knowledge, decisions, and next steps for seamless continuation in a new Antigravity account.
- **Affected documents/modules:** `AGENTS.md`, `docs/PROJECT_HANDOVER.md`, `docs/NEW_ACCOUNT_RECOVERY.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-27 — Final Documentation Alignment Pass

- **What changed:**
  - Updated `docs/SYSTEM_ARCHITECTURE.md` to note nullable `owner_id` for public playgrounds alongside ADR-005 map provider alignment.
  - Updated `docs/ARCHITECTURE_DECISIONS.md` (ADR-007), `docs/PRODUCT_REQUIREMENTS.md`, `docs/DATABASE_PLANNING.md`, and `docs/CURRENT_PROJECT_STATUS.md` to explicitly list all four unresolved match verification rules (participant confirmation quorum, confirmation time window, dispute escalation triggers, administrative resolution rules).
  - Updated `docs/DATABASE_PLANNING.md` Section 1.9 to state that reviews require `Verified` match status only (not `Verified/Completed`).
  - Updated `docs/AI_ML_STRATEGY.md` to explicitly state that models must not be trained using data without appropriate permission.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` Phase 5 dependency note (`Phase 3 + Phase 4`).
- **Why:** Final pre-Phase 1 alignment pass requested by the project owner.
- **Affected documents/modules:** `docs/SYSTEM_ARCHITECTURE.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/DATABASE_PLANNING.md`, `docs/AI_ML_STRATEGY.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-27 — Final Documentation Audit & Correction

- **What changed:**
  - Updated `docs/DATABASE_PLANNING.md` to remove duplicate password hash storage (delegated to Supabase Auth), make `facilities.owner_id` nullable for public playgrounds, document PostgreSQL exclusion constraints & transaction trade-offs for double-booking prevention, add reservation-time `booked_price` snapshot, document normalized relational vs. JSONB/label trade-offs for sports/amenities/teams, clarify `Completed` vs. `Verified` match statuses, add explicit `ON DELETE` and timezone (`timestamptz` + facility IANA timezone) rules, and add an immutable `Audit Logs` entity.
  - Updated `docs/PRODUCT_REQUIREMENTS.md` to add a proposed Super Admin vs. Moderator permission matrix (pending approval), historical booking price preservation, unresolved booking rules, and `Completed` vs. `Verified` match distinction.
  - Updated `docs/SYSTEM_ARCHITECTURE.md` to align with ADR-005 on OSM attribution, tile usage policies, production limits, and evaluating a production tile provider.
  - Updated `docs/AI_ML_STRATEGY.md` to align Phase 5 with Phase 4 platform-generated data dependencies and consent/retention/separation rules.
  - Updated `docs/DEVELOPMENT_ROADMAP.md` to include continuous testing and security checks in every phase (Phases 1–6 and 8) alongside Phase 7 final verification.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to record completed audit tasks, all unresolved decisions requiring owner approval, and resolved documentation alignment items.
- **Why:** Final pre-Phase 1 documentation audit requested by the project owner.
- **Affected documents/modules:** `docs/DATABASE_PLANNING.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/AI_ML_STRATEGY.md`, `docs/DEVELOPMENT_ROADMAP.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-27 — Documentation Consistency Review & Corrections

- **What changed:**
  - Updated `docs/DEVELOPMENT_ROADMAP.md` to clarify continuous testing and security checks across all phases, frame Phase 7 as final comprehensive testing and security verification, and document Phase 5 ML dependency on Phase 4 platform-generated datasets.
  - Updated `docs/ARCHITECTURE_DECISIONS.md` (ADR-005) to remove the assumption that public OSM tile servers are unlimited/free for production, document attribution and tile usage policies, and require production tile provider evaluation.
  - Updated `docs/ARCHITECTURE_DECISIONS.md` (ADR-007) to mark specific match completion verification rules (confirmation quorum, time window, dispute triggers) as unresolved and pending project-owner approval.
  - Updated `docs/DATASET_COLLECTION_PLAN.md` to clarify data retention, deletion, user consent, permitted ML training usage, and strict separation of real, synthetic, mock, and test data.
  - Updated `docs/CURRENT_PROJECT_STATUS.md` to record newly surfaced unresolved questions and documentation alignment items in `Known Issues`.
- **Why:** Pre-Phase 1 documentation consistency review requested by the project owner.
- **Affected documents/modules:** `docs/DEVELOPMENT_ROADMAP.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/DATASET_COLLECTION_PLAN.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md`.
- **Status:** Approved.

---

## 2026-11-26 — Project Knowledge Base Established

- **What changed:** Created the complete project documentation system with 12 documents in `docs/` and `AGENTS.md` in the project root.
- **Why:** Establish a persistent, structured knowledge base as the single source of truth for PlayFinder AI, independent of conversation history.
- **Affected documents/modules:**
  - `AGENTS.md` — Agent entry point and rules.
  - `docs/PROJECT_MASTER_PLAN.md` — Product vision and scope.
  - `docs/PRODUCT_REQUIREMENTS.md` — Feature requirements and user roles.
  - `docs/SYSTEM_ARCHITECTURE.md` — Technology stack and architecture.
  - `docs/DATABASE_PLANNING.md` — Database entities and constraints.
  - `docs/UI_UX_DESIGN_GUIDELINES.md` — Visual design and interaction guidelines.
  - `docs/AI_ML_STRATEGY.md` — AI/ML objectives and integration strategy.
  - `docs/DATASET_COLLECTION_PLAN.md` — Data sources and collection strategy.
  - `docs/DEVELOPMENT_ROADMAP.md` — Eight-phase development plan.
  - `docs/ARCHITECTURE_DECISIONS.md` — 16 confirmed architectural decisions.
  - `docs/DEVELOPMENT_RULES.md` — Mandatory development constraints.
  - `docs/CURRENT_PROJECT_STATUS.md` — Live project state tracker.
  - `docs/CHANGELOG.md` — This file.
- **Status:** Approved.

---

## 2026-11-26 — Architecture Decisions Confirmed

- **What changed:** 16 architectural decisions confirmed by the project owner, covering payment, booking modes, multi-facility ownership, geographic data, map provider, match-booking relationship, match verification, i18n, real-time features, RLS, slot durations, cancellation policy, admin hierarchy, image uploads, notifications, and URL routing.
- **Why:** Resolve ambiguities identified during initial product analysis before implementation begins.
- **Affected documents/modules:** `docs/ARCHITECTURE_DECISIONS.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_PLANNING.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`.
- **Status:** Approved.

---

## 2026-11-26 — Product Vision & Requirements Documented

- **What changed:** Complete product vision, 3 user roles, 13 product modules, UI/UX preferences, AI/ML strategy, and 8-phase development roadmap defined and discussed.
- **Why:** Establish the foundational product requirements before any implementation work begins.
- **Affected documents/modules:** All `docs/` files.
- **Status:** Approved.
