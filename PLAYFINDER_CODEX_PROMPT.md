# PLAYFINDER AI — EXISTING PROJECT GAP ANALYSIS & REMAINING WORK COMPLETION

Codex, work in the currently opened PlayFinder AI workspace at `D:\Playfinder_AI`. Follow the `AGENTS.md` instructions reproduced at the end of this prompt.



You have previously worked on this project and implemented multiple features. Your task is NOT to rebuild the project or repeat completed work.



Your responsibility is to compare:

1. The existing project implementation.
2. Existing project documentation and previous implementation reports.
3. My updated requirements below.
4. My upcoming UI/UX reference images.

Then identify and complete ONLY the work that is missing, incomplete, incorrect, or inconsistent.

# 1. MOST IMPORTANT RULE: PRESERVE EXISTING WORK

Before modifying anything:

- Inspect the existing project.
- Read previous implementation reports and documentation.
- Check which requirements are already implemented.
- Verify whether implemented features actually work.
- Identify incomplete and missing requirements.
- Create a remaining-work checklist.

Do NOT:

- Rebuild the project from scratch.
- Delete existing working components.
- Replace completed features unnecessarily.
- Rewrite entire files without a technical reason.
- Repeat completed implementation tasks.
- Remove existing functionality, integrations, tests, or documentation.

If a feature is already implemented correctly, preserve it.



If it is partially implemented, complete the missing part.



If it is implemented incorrectly, fix the specific problem while preserving unrelated functionality.



If documentation does not reflect the actual implementation, update only the relevant documentation.



IMPORTANT:\
All changes must be made directly inside the currently opened existing project folder. Do not create another project folder or copy the project elsewhere.

# 2. CORRECTED ROLE AND AUTHENTICATION REQUIREMENTS

These decisions override any conflicting instructions in previous prompts or implementations.



Supported account roles:

- Player
- Turf Owner
- Super Admin

Moderator must be completely excluded from the project.



Guest is not an account role.

### Homepage navigation

Remove the Switch Role (Demo) selector completely.



Do not show a role selector on desktop, tablet, or mobile.



Guests can explore permitted public pages without creating an account.

### Registration

Only two public registration roles:

- Player
- Turf Owner

Role selection must appear during registration, not in the homepage navigation.

### Login

- Do not ask users to select their role.
- Detect the role automatically using authenticated account data.
- Prevent duplicate email accounts across different roles.
- Show password strength recommendations during registration only.
- Do not show password strength indicators on login.

### Super Admin

Keep Super Admin access separate and protected.



Do not expose admin credentials in datasets, frontend code, or public files.

### Mandatory Moderator Removal Audit

A previous implementation report still contained Moderator-related functionality, including:

- Moderator access in `FacilityDetailsPageContent.tsx`.
- Moderator-related permission checks in `PlatformStoreContext.tsx`.
- Moderator-related authorization tests.
- Moderator references in the previous security remediation report.

These are known items that must be investigated.



Search the entire project, including:

- Frontend components and navigation.
- Authentication and registration.
- Role types and enums.
- Authorization and permission checks.
- PlatformStoreContext.
- Facility visibility logic.
- Dashboard routes.
- Supabase migrations and RLS policies.
- Database constraints and seed data.
- Tests and documentation.

Completely remove Moderator as a supported role.



Do not merely block selected Moderator permissions.



Do not retain Moderator as a hidden, inactive, legacy, or alternative role.



Remove obsolete Moderator-specific tests and replace them with tests confirming that only the supported roles are accepted.



If previous database migrations contain Moderator references, inspect migration history and prepare a safe corrective migration where necessary. Do not destructively rewrite already-applied migrations.



Preserve Player, Turf Owner, and Super Admin functionality.



Do not accidentally remove Super Admin access.

# 3. HOMEPAGE — COMPARE AND COMPLETE

Compare the existing homepage with these requirements and implement only missing or incorrect parts.



Required structure:

1. Hero section with a prominent PlayFinder explanation, short facility/service highlights, Find Turf and Find Player buttons.
2. Larger transparent sports category cards with relevant background images.
3. Top 4–5 recommended turf cards with images, facility information, and working View Details links.
4. How PlayFinder Works: Find a Ground, Book a Slot, Find Player, Find Matches.
5. Get in Touch section with a functional contact workflow.
6. About PlayFinder section.

Use my upcoming UI/UX reference images.



If these sections already exist and work correctly, preserve them and only improve the parts that do not match the references.



Keep only one language selector in the top navigation. Remove the duplicate selector from the footer or other locations if present.

# 4. DISCOVER PAGE — COMPARE AND COMPLETE

Requirements:

- Do not show facility counts before the user searches.
- Display actual matching facility counts after a search.
- Use the same sports categories as the homepage:\
  Cricket, Football, Basketball, Badminton.
- Support all 8 Bangladesh divisions.
- Support all 64 districts.
- Support relevant local area information.
- Use area, sector, block, or neighborhood filters where geographically appropriate.
- Show an empty-state message when no verified facilities exist in a selected area.
- Disable dependent filters when their parent location has no available facilities.
- Rename Facility Type to Ground Type.
- Ground Type options: Indoor Turf and Outdoor Turf.
- Replace Maximum Price with Price Range.
- Preserve working rating and amenities filters.

Do not invent real facility records.

# 5. SEARCH RESULTS AND MAP

Preserve the existing search-result structure where it works.



Each result should contain:

- Facility name
- Location
- Sport category
- Ground type
- Price
- Location button
- Direction button
- View Details button

Complete any missing functionality:

- Location should highlight the selected facility on the map.
- Improve the location information presentation.
- Direction should open Google Maps Directions.
- Google Maps should provide route, distance, and estimated travel time.
- Keep map markers synchronized with search results.
- Use the label Map View where appropriate.

Do not remove the existing map abstraction or fallback functionality.

# 6. FACILITY DETAILS AND BOOKING

Preserve the existing facility details page.



Complete only missing requirements:

- Improve the About section where necessary.
- Show an appropriate facility image.
- Use football/cricket fallback images when facility images are unavailable.
- Add or complete Booking Slots.
- Show available dates, time slots, duration, and prices.
- Prevent conflicting bookings.

Booking should support the requested payment architecture:

- bKash
- Nagad
- Card
- SSLCommerz where applicable.

If live payment credentials or merchant approval are missing, document the remaining setup. Never fake successful payments.



Keep facility details consistent across Homepage and Discover.

# 7. PLAYER DISCOVERY AND AI

Inspect the existing Player Synergy AI implementation and existing player-related corrections before changing anything.



Preserve completed AI work.



Check whether these requirements are properly implemented:

- Player-specific profiles.
- Multiple preferred sports.
- Separate playing positions for each sport.
- Skill level.
- Location and availability.
- Match history.
- Ratings and verified reviews.
- Player discovery filters.
- AI-powered compatibility recommendations.

Do not reuse one sport's position for another sport.



Inspect the existing model, dataset, and training scripts.



If model training or integration is incomplete:

- Prepare the missing dataset workflow.
- Train/evaluate the model where possible.
- Integrate the model with the existing backend.
- Preserve privacy-safe features.
- Document the model's limitations.

Implement feedback-based future model improvement only if it is missing.



Feedback must be validated before entering a future training dataset. Do not blindly retrain or deploy a model after every submission.



Do not claim synthetic-data accuracy as real-world accuracy.



Do not invent real-world player records or compatibility labels.

# 8. MATCHES AND EVENTS

Inspect the existing Matches module and its connected workflows.



Complete missing functionality without creating a duplicate match system.



Requirements:

- Nearby upcoming matches and events should receive priority.
- Match relevance should consider location, time, sport, and skill level.
- Display tournament/event names when relevant.
- Show "No matches available right now" when there are no relevant results.
- Support match creation.
- Support player invitations.
- Support acceptance and rejection.
- Maintain confirmed rosters and capacity restrictions.
- Synchronize matches with player profiles, dashboards, notifications, and bookings.
- Preserve match privacy rules.
- Protect exact venue details from unauthorized users.

# 9. PLAYER AND TURF OWNER DASHBOARDS

Inspect existing dashboards before making changes.

### Player Dashboard

Verify and complete missing features:

- Profile
- My Matches
- Invitations
- Bookings
- Match history
- Notifications
- Reviews and ratings
- AI recommendations
- Personal settings

### Turf Owner Dashboard

Verify and complete:

- Facility management
- Timetable management
- Slot creation and updates
- Pricing updates
- Availability management
- Booking management
- Booking history
- Promotional requests
- Admin approval workflow
- Contact/support information

Do not rebuild dashboards that already work.

# 10. SUPER ADMIN DASHBOARD

Preserve the existing Admin Dashboard and complete missing operational features.



Check:

- User management
- Facility verification
- Booking oversight
- Match oversight
- Event and tournament management
- Event enrollment
- Event status/start management
- Promotion approval
- Review/report management
- Contact requests
- Platform statistics
- Administrative audit logs

Do not expose users' plaintext passwords or sensitive authentication information.



Moderator must not exist anywhere in the project.

# 11. PERSONAL PROFILE AND SETTINGS

Check existing profile functionality.



Complete missing features:

- Edit personal name.
- Update verified email.
- Update phone number.
- Update contact information.
- Change password securely.
- Update profile picture.
- View player ratings and reviews.
- View match history.
- View relevant messages and notifications.
- Logout.

Preserve existing profile structure where functional.

# 12. SUPABASE AND DATABASE

The Supabase project already exists.



Inspect the existing integration, database migrations, tables, and RLS policies.



Do not recreate the database or duplicate existing tables unnecessarily.



Compare existing database functionality against the actual application requirements.



Complete missing backend functionality for:

- Authentication and profiles
- Role authorization
- Facilities
- Booking slots and bookings
- Matches and invitations
- Events and enrollment
- Notifications
- Reviews and feedback
- Promotions
- Payment records
- AI recommendations

Fix confirmed RLS defects, recursive policies, missing access restrictions, and unauthorized data exposure.



Never disable RLS to bypass implementation problems.



Verify that frontend workflows use actual backend data where required instead of relying exclusively on mock state.



If Supabase credentials or access are unavailable, report exactly what is needed rather than claiming live integration.

### Additional Security Migration Audit

A previous implementation created:



`supabase/migrations/003_security_rls_fixes.sql`



The previous report states that it addresses:

- Recursive match-member RLS policies.
- Tier 3 exact venue privacy.
- Booking update authorization and WITH CHECK restrictions.
- Booking immutable-field protections.
- Missing policies on previously uncovered RLS tables.
- Profile and lookup-table access restrictions.

Do not assume this migration is correct merely because it exists.



Review the actual SQL and verify:

1. Migration ordering and dependencies.
2. SQL syntax.
3. SECURITY DEFINER functions and search paths.
4. RLS policies and their actual access conditions.
5. Table and column-level permissions.
6. Match private venue protection.
7. Booking authorization and immutable fields.
8. Owner and Super Admin permissions.
9. Anonymous and authenticated access restrictions.
10. Compatibility with the complete removal of Moderator.

If possible, execute and test migrations against the actual Supabase project using the available authorized connection.



If live database access is unavailable, do not claim live verification. Document the exact limitation and required action.



Do not disable RLS or weaken security to make tests pass.

# 13. GOOGLE MAPS AND REAL-WORLD LOCATION DATA

Inspect the existing Google Maps implementation.



Complete only missing integrations.



Relevant services:

- Google Maps JavaScript API
- Google Places API (New)
- Google Geocoding API
- Google Routes API

Use them for maps, place search, address lookup, geographic coordinates, distance, travel time, and directions.



Support Bangladesh's 8 divisions, 64 districts, and appropriate local areas.



Do not treat Google Places results as verified PlayFinder facilities automatically.



Respect Google Maps Platform data-storage and usage restrictions.



If credentials are required, tell me the exact API names and environment variables so I can provide them securely.

# 14. UI/UX REFERENCE IMAGES

I will provide design reference images.



Compare each reference with the existing implementation.



Only change the sections that do not match the intended design.



Preserve working functionality while improving visual consistency, spacing, responsiveness, imagery, and interactions.



Use the same design foundation across Homepage, Discover, Facility Details, Players, Matches, and Dashboards.



Do not invent reference designs before I provide the images.

# 15. TESTING AND DOCUMENTATION

After implementing remaining work:

- Run TypeScript checks.
- Run existing tests.
- Add tests for newly completed functionality.
- Run lint.
- Run production build.
- Check important routes.
- Verify role permissions.
- Verify booking and match workflows.
- Verify database policies where access is available.
- Verify responsive layouts and translations.

Update only the documentation affected by the changes.



Maintain a clear implementation checklist.



Do not report a task as complete without verification.

### Additional Post-Implementation Verification

The previous implementation report recorded:

- 10 test files and 100/100 passing tests.
- TypeScript check passing.
- ESLint passing with one pre-existing warning in ImageUploadField.tsx.
- Production build passing.
- Discover and facility route probes passing.
- Pending facility routes returning 404 as expected.

These are previous results, not proof that the current project still passes.



Run the checks again after the new corrections.



Specifically:

1. Confirm all Moderator references and functionality have been removed.
2. Confirm Player, Turf Owner, and Super Admin still work correctly.
3. Confirm public registration only accepts Player and Turf Owner.
4. Confirm login detects roles from authenticated account data.
5. Confirm the previous pending-facility visibility fix remains functional.
6. Confirm security regression tests still pass.
7. Confirm no unrelated functionality was broken by the changes.
8. Report actual command outputs and exit statuses.

Update the following reports where necessary:

- FINAL_VERIFICATION_REPORT.md
- CURRENT_PROJECT_STATUS.md
- CHANGELOG.md
- Relevant architecture/security documentation

Do not overwrite historical reports unnecessarily. Preserve useful implementation history and update only inaccurate or outdated sections.

# 16. EXISTING PROJECT FOLDER HANDOVER

All implementation work must remain inside the currently opened existing PlayFinder AI project folder.



Do NOT:

- Create another project folder.
- Copy the project into a different location.
- Generate a new ZIP.
- Regenerate or replace the existing ZIP.
- Move or rename the existing project.
- Delete existing project files unnecessarily.

After completing the remaining work:

- Save all source-code changes directly in the existing project.
- Save all required database migrations in the existing migrations directory.
- Keep AI training and integration files in their appropriate existing locations.
- Keep deployment configuration and documentation updated.
- Ensure actual secrets are not added to source code or public files.
- Update the implementation and verification reports.

Provide a final report showing:

1. What was already completed.
2. What was missing.
3. What you implemented.
4. What you corrected.
5. What existing work you preserved.
6. Whether Moderator has been completely removed.
7. Test and build results.
8. Supabase migration and live database status.
9. AI integration status.
10. Google API status.
11. Payment status.
12. Remaining manual configuration.
13. Exact existing project folder where the changes were saved.

# FINAL AND MOST IMPORTANT INSTRUCTION

This is a REMAINING-WORK COMPLETION task.



Do not interpret this prompt as permission to rebuild the whole project.



First compare the existing implementation with every requirement.



Preserve completed work.



Implement only missing, incomplete, incorrect, or broken requirements.



Pay particular attention to the remaining Moderator removal and security migration verification identified in the previous implementation report.



Do not create a new ZIP or another project folder. Work directly in the existing project folder.



My objective is to finish the existing PlayFinder AI project without losing the work that has already been completed.





