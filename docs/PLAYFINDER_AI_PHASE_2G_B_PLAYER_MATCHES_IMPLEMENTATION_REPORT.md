# PlayFinder AI — Phase 2G-B connected Players and Matches

**2026-12-13, Asia/Dhaka.** Connected public reads are implemented against the reviewed migration 008 interfaces. Match detail uses the existing database authorization for exact venues. Match creation and richer public player fields remain blocked by the current backend contract. The [Phase 2F diagnosis](./PLAYFINDER_AI_PHASE_2F_FULL_FRONTEND_DIAGNOSIS_REPORT.md) identifies the former blanket guards.

## Feature status and backend dependencies

| Feature | Status and evidence |
|---|---|
| Player directory | Connected `/en/players` and `/bn/players` use `list_public_players(p_limit: 100)`. The mapper includes only username, display name and skill. Search by name or username and filter by skill within the returned directory. The UI shows the scope when the 100-row cap is reached. |
| Player profile | Connected `/players/[username]` resolves an exact, case-insensitive username in the same public directory. Missing profiles can return not-found below the cap. At the cap, an unlisted profile shows a lookup limitation because the existing RPC cannot establish absence. The route retains conservative connected indexing. |
| Preferred sports, positions, and location | **Blocked.** The public Player RPC exposes none of these fields. Migration 008 closes browser access to the raw player and position relations. The connected view explains the limitation. Scoped public projections, full-directory filtering, and a dedicated username lookup require a separately approved backend contract. Ratings, history, invitations, and AI recommendations remain outside these connected pages. |
| Match directory | Connected `/matches` selects only granted public columns under RLS and queries the public sports taxonomy for English/Bangla labels. It lists future Open/Recruiting and Full/Ready matches, in start-time and ID order, with paged results and server filters for sport, skill, and area. The directory does not fill in unavailable organizer names, roster counts, or booking references. |
| Match details and privacy | Guests use the coarse public projection. Real authenticated callers use `get_match_participation_summary` for eligible detail and their own participation status. The server calls `get_match_tier3_details` only for an authenticated non-mock Player with an accessible match. Only a successful matching row grants exact venue text and meeting instructions. The database RPC enforces confirmed-participant or organizer access. Booking IDs, organizer inference, and roster data are excluded from the connected detail response. |
| Match creation and participation writes | **Blocked.** The reviewed chain has no authorized match-creation RPC. Migration 008 revokes direct browser-role writes to matches and participant relations. The connected create route explains current availability and carries no submit action or fixture form. Joining, invitations, organizer mutations, roster reads, booking links and reviews need scoped backend interfaces. Existing fixture creation and participation paths remain in fixture mode. |
| Loading, empty, not-found and failure states | The connected reads have localized Suspense status, empty results, and explicit failure alerts. A successful inaccessible/absent match lookup is not-found. A failed data lookup stays unavailable. No fixture response is used after a connected failure. |

## Changed files

- `src/app/[locale]/players/page.tsx`, `src/app/[locale]/players/[username]/page.tsx` wire connected directory and profile reads.
- `src/app/[locale]/matches/page.tsx`, `src/app/[locale]/matches/[matchId]/page.tsx`, `src/app/[locale]/matches/create/page.tsx` wire connected listing/detail and the capability-limited creation page.
- `src/lib/data/services/connected-players.ts`, `src/lib/data/services/connected-matches.ts` enforce projection and request/session boundaries using the existing Supabase client.
- `src/components/player/ConnectedPlayers.tsx`, `src/components/matches/ConnectedMatches.tsx`, `src/components/ui/CommunityPagePending.tsx` render the bilingual connected views and loading state.
- `messages/en/players.json`, `messages/bn/players.json`, `messages/en/matches.json`, `messages/bn/matches.json` add bilingual status and capability text.
- `src/lib/data/__tests__/connected-community.test.tsx` adds connected transport, rendering and privacy regression coverage.
- `docs/PLAYFINDER_AI_PHASE_2G_B_PLAYER_MATCHES_IMPLEMENTATION_REPORT.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/CHANGELOG.md` record delivery and blockers.

## Verification

The existing npm scripts and dependencies ran from isolated copies with empty npm config files, local font fixtures and loopback-only networking. The connected build used only a synthetic local stub. The first unit run found an ambiguous name-only heading assertion in the new test; scoping it to the profile's level-one heading resolved it.

| Command | Result |
|---|---|
| `npm.cmd exec --offline -- next typegen` and `npm.cmd exec --offline -- tsc --noEmit --incremental false` | Both passed on the final pass. The production builds also passed Next's TypeScript validation. |
| `npm.cmd test` | **145 tests passed across 16 files** on the final pass, including 15 connected tests. |
| `npm.cmd run lint` | Exit 0 with the existing `ImageUploadField.tsx:167` image warning. |
| `npm.cmd run build -- --webpack` in fixture and synthetic connected modes | Both exited 0, including TypeScript and 29 generated static pages each. The existing middleware convention warning remained. |
| `node 'C:\Users\User\AppData\Local\Temp\playfinder-phase2gb-BUXJ5d\community-smoke.cjs' smoke connected` and `smoke fixture` | Both exited 0 on the final probes. In EN/BN, the synthetic connected filter/list/detail requests kept private sentinel fields out of the response, and the guest never called the participation or venue RPC. The blocked create route returned its localized message. The unavailable Player RPC produced an alert without a synthetic success payload. Fixture profile, match detail and fixture shells still responded. |
| `git --no-optional-locks -c core.safecrlf=false diff --check` and Phase 2E seal verification | Tracked whitespace, new-file whitespace, translation parity, and the unchanged 189 sealed payload hashes were verified. |

Two early connected smoke attempts used brittle literal assertions. React separated the @ sign into a different text node, and PowerShell replaced a Bengali string embedded in the temporary probe. Matching the profile heading and reading the Bangla expectation from the translation file resolved both; neither was a route defect.

The connected tests cover the bounded Player RPC, role denial and data unavailability, filter query inputs, rejection of mismatched venue records, and absence of any creation mutation. They verify that guests, mock sessions and other roles never call the private RPC. Player responses denied by the RPC remain coarse, including Invited and Joined states. Separate tests exercise the successful RPC boundary for Confirmed and organizer-shaped sessions without inferring organizer identity. These tests stub the client interfaces. They do not replace native RLS or hosted role verification.

## Acceptance still open

- Verify real authenticated Guest/Player/Owner/Super Admin sessions and the organizer/confirmed/unconfirmed matrix on an approved platform target after preservation and migration approval.
- Browser hydration, keyboard interaction, mobile layout, actual session refresh, and signed-in route transitions were not tested.
- Authorize scoped public player search/enrichment and transactional match writes before exposing the remaining filtering, roster, booking, invitation, or review controls.
- Keep staging activation and whole-site readiness gated. No hosted Supabase operation, SQL execution, environment/secret access, migration-file edit, Git state mutation, or Phase 2E release change was made.
