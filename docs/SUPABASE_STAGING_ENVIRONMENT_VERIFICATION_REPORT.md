# Supabase staging environment verification

**2026-12-12 · Local configuration verified · Hosted connectivity unverified**

Next.js loaded the root `.env.local`. The application's shared configuration selected the publishable key from that file and resolved the expected staging project reference, `buoijjanorijrzdrpkcc`. The expected project name is `playfinder-ai-staging`, as supplied by the owner. The project reference was verified from the configured URL. The hosted project name and key ownership were outside the local inspection scope.

## Environment checks

| Check | Result |
|---|---|
| `NEXT_PUBLIC_MAP_TILE_URL` | **PASS.** Present. It retains the HTTPS tile template and its zoom and coordinate placeholders. Next.js loaded the same value as the file entry. No earlier literal was available for a historical comparison. |
| `NEXT_PUBLIC_SUPABASE_URL` | **PASS.** The file and effective application configuration both resolve to the expected HTTPS staging reference. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **PASS.** Present, non-empty, valid publishable-key format, and selected by the application. Its value is redacted. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **PASS.** Unset in this staging configuration. The fallback behavior passed with a synthetic anon JWT. |
| Configuration precedence and mode | **PASS.** No inherited override of the four inspected variables was present. The effective configuration selects connected mode. |
| Git exclusion | **PASS.** `git check-ignore -v -- .env.local` matched the root `.gitignore` rule on line 32. The file is absent from Git's tracked paths. Its bytes were unchanged during inspection. |

## SDK and security boundaries

- `src/lib/supabase/config.ts` reads the publishable key explicitly, gives it priority and accepts a legacy JWT shaped like an anon key when the publishable key is absent. It rejects malformed public credentials, unsafe URLs and detected privileged key formats. These checks validate local shape. Supabase verifies credential validity and project association.
- `src/lib/supabase/client.ts` passes the shared URL and `publicKey` to the installed browser SDK factory. `src/lib/supabase/server.ts` passes the same values to the request-cookie server factory. `src/middleware.ts` uses the same shared resolver before attempting session refresh. Installed versions were `@supabase/ssr` 0.12.7 and `@supabase/supabase-js` 2.120.0.
- With partial or invalid configuration, the factories return null and middleware applies localization only. Connected catalog reads report unavailability and skip fixture fallback. With all three Supabase settings unset, the app uses fixture mode. Sign-in reports unavailable without a client. The existing sign-out action returns `true` as a local no-op when no client is available. That return value cannot confirm a hosted sign-out or connection.
- No privileged Supabase key reference was found in the reviewed browser-facing source. The configured public environment contained no recognized secret-key or service-role credential. Installed Next.js documentation confirms that referenced `NEXT_PUBLIC_` values can be inlined into browser bundles at build time. Runtime key validation cannot protect a secret accidentally placed in a referenced public variable. A deployment artifact was outside this inspection.

## Tests and remaining verification

The installed Next.js environment loader and the actual shared configuration resolver were run locally. They returned redacted pass/fail results. The existing targeted test suite passed **6 tests in 1 file**.

```powershell
npm.cmd test -- src/lib/__tests__/supabase-phase-1.test.ts --reporter=dot
```

The existing tests cover publishable-key precedence, legacy fallback, invalid configuration, rejected privileged key shapes and failure without fixture substitution. The current environment passes those checks. No validation or tests were changed. Remaining coverage gaps include asserting behavior through the actual SDK wrappers and middleware, and distinguishing a local sign-out no-op from a verified hosted sign-out if a caller needs that distinction.

No local configuration blocker was found. Hosted DNS and connectivity, key acceptance, Auth session refresh, Data API permissions, and the staging migration ledger remain unverified. This inspection made no request to either Supabase project, ran no SQL, and modified only this report.
