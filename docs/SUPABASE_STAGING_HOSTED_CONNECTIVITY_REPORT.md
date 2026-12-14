# Supabase staging hosted connectivity

**2026-12-12 18:11:30 Asia/Dhaka (UTC+06:00)**  
**Result** · Staging reachable and publishable key accepted. The anonymous facility catalog request could not resolve the relation.

## Verified target and configuration

- Owner-supplied project name · `playfinder-ai-staging`
- Verified project reference · `buoijjanorijrzdrpkcc`
- Verified origin · `https://buoijjanorijrzdrpkcc.supabase.co`

Next.js loaded the existing root `.env.local`. Both the file and the application's shared configuration matched the exact expected URL. The resolver selected the non-empty publishable key from that file. Fixture mode was off. The key stayed in memory and was sent only to the exact staging origin. Redirects were disabled and response bodies were omitted from the report. The project's display name was supplied by the owner. The hostname and staging response establish the project reference.

## Checks and results

| Check | Result | Interpretation |
|---|---|---|
| Initial HTTPS attempt with default sandbox network permissions | No HTTP status. Local transport error `EACCES`. | The local sandbox denied outbound access. The authorized retry below reached staging. |
| Anonymous `GET /auth/v1/settings` without an API key | **HTTP 401** | Staging responded over HTTPS and rejected the request without an API key. |
| Anonymous `GET /auth/v1/settings` with the configured publishable key | **HTTP 200**. Expected Auth settings response shape. | Staging accepted the publishable key for this public endpoint. No user session was created or tested. |
| Supabase client initialization | **PASS** for server and browser SDK factories | Both factories initialized in the local Node diagnostic with the application's shared configuration. The server factory used an empty cookie adapter. The network check used that server client. No browser runtime or Next.js request-cookie flow was exercised. |
| Anonymous server SDK request `GET /rest/v1/facility_catalog?select=id&limit=0` | **HTTP 404**, PostgREST `PGRST205`. The catalog relation could not be resolved in the API schema cache. | The request reached the Data API. This is a schema or API visibility issue for this relation. These checks did not establish whether the underlying view exists, whether its schema is exposed, or which migrations have been applied. No facility rows were requested. |

## Remaining verification

The read-only probe established network reachability, publishable-key acceptance, and local SDK initialization. The connected catalog read remains blocked by the unresolved relation. The migration ledger, catalog grants and RLS, authenticated user access, session refresh, privileged roles and Storage behavior remain unverified. No automatic remediation was attempted.

Only the authorized staging hostname was contacted. The check used GET requests only. No hosted data or configuration was modified. No login, raw SQL, data writes, migration, deployment, or Phase 2 work occurred. Production was outside the request scope and was never contacted. The `.env.local` file, application source, and migrations were unchanged.
