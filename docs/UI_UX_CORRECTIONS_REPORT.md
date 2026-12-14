# PlayFinder AI UI/UX corrections

**Workspace** `D:\Playfinder_AI`  
**Date** 2026-12-12

## What changed

| Area | Result |
|---|---|
| Homepage | Removed the white hero search form. Kept the hero links, sport categories, turf recommendations and Ground and Matchday Preview. Added soft green borders and shadows to the Built for Real Matchdays, Why Choose PlayFinder and Get in Touch boxes. |
| Text contrast | How PlayFinder Works descriptions now use bold black text on pale-green insets, with the dark section background and card structure preserved. The Ready to Step onto the Pitch headline uses light brand green because black would be difficult to read on the existing dark background. The headline was the only change in that section. |
| Discover geography | Kept eight divisions and 64 districts. Added 495 bilingual upazilas grouped under their respective districts, alongside selected verified urban areas such as Tejgaon and Tarabo. District changes clear the previous area. Area options come from the district reference. The area reference covers selected neighborhoods, thanas and municipalities. |
| Discover prices | Replaced the two bounds with one BDT range field. It accepts `600 - 1000`, `600 to 1000` and Bangla digits. Both limits are inclusive. Incomplete, malformed and reversed ranges show help and apply no typed price filter. The existing ৳850 fixture appears in both 600–1000 formats and disappears for 400–600. |
| Recommendation cards and map | Removed Preview Route from the cards and retained the Google Maps Directions link. The existing route calculation and live navigation are available in the map panel after a location is selected. |
| Player Discovery | Basketball appears alongside the three existing sports. The result count is hidden initially and recalculates as search or filters change. Empty results show the existing empty state. |
| Matches | All is the default sport option. Basketball, Cricket, Football and Badminton use the existing sport filter. |
| Back navigation | Added one localized Back control to the shared page layout. It uses local browser history where detected and falls back to the appropriate list or localized homepage on direct visits. The homepage serves as the fallback destination. |
| Contact Inquiries | Updated the existing admin inbox section. The demo form saves inquiries in the current browser tab only and clears on reload. An authorization fixture confirms that the inbox contents appear only in the Super Admin view. The existing service adapter remains available. |

## Files inspected

- Project instructions and planning in `AGENTS.md`, `docs/PROJECT_HANDOVER.md`, `docs/CURRENT_PROJECT_STATUS.md`, `docs/PROJECT_MASTER_PLAN.md`, `docs/PRODUCT_REQUIREMENTS.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_PLANNING.md`, `docs/UI_UX_DESIGN_GUIDELINES.md`, `docs/ARCHITECTURE_DECISIONS.md` and `docs/DEVELOPMENT_RULES.md`.
- Localized route tree under `src/app/[locale]`, the Next.js `useRouter` guide, `AboutPageContent.tsx`, `Modal.tsx`, `MobileDrawer.tsx` and the closest green sections while checking for Dialogue.
- Homepage, Discover, Player Discovery, Matches, Admin Dashboard and navigation components listed below. Also inspected the existing `contact-actions.ts` adapter, `facility.service.ts`, `facilities.mock.ts`, the Bangladesh location reference and relevant English and Bangla messages.

## Files modified

- Route shell and homepage entry: `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`.
- UI: `LocaleHomeContent.tsx`, `DiscoverPageContent.tsx`, `PlayerDiscoveryPageContent.tsx`, `MatchesHubContent.tsx`, `AdminDashboardContent.tsx` and the new `PageBackButton.tsx` under `src/components`.
- Data: `bangladesh-locations.ts`, `bangladesh-upazilas.json`, `discover-price-range.ts` and `services/mock-contact-inquiries.ts` under `src/lib/data`.
- Localization: `admin.json`, `common.json`, `discover.json` and `matches.json` in both `messages/en` and `messages/bn`.
- Tests: `DiscoverPageContent.test.tsx`, `navigation.test.tsx` and `security-regression.test.tsx`.
- Documentation: this report, `CURRENT_PROJECT_STATUS.md`, `CHANGELOG.md` and `DATASET_COLLECTION_PLAN.md`.

## Verification and remaining item

- TypeScript exited 0. Vitest exited 0 with 112 tests across 11 files.
- ESLint exited 0 with the existing image warning in `ImageUploadField.tsx`.
- The production build exited 0 with the existing middleware deprecation warning.
- Headless Edge exited 0. All 90 English and Bangla route checks at 375, 768 and 1440 pixels returned 200 with localized navigation and no horizontal page overflow. Interaction checks passed for the homepage contact form, closing headline color, direct Bangla Back, normal history Back, dependent areas, price filtering, Google Directions, dynamic player counts and the Basketball options.
- Geographic consistency checks confirmed 64 unique districts, 495 bilingual upazila entries, an area list for every district, and unique area keys within each district. See the [geographic data attribution](./DATASET_COLLECTION_PLAN.md#discover-area-reference-2026-12-12).
- The project has no route, screen label or translation identifiable as **Dialogue**. The specific screen needs a URL or screenshot before its text can be changed.
