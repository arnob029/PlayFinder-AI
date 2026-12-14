# PlayFinder AI deployment handoff

The release sequence is private GitHub, staging website and model deployment, live staging acceptance, then a separately authorized production release. This repository contains deployable source and the pinned 001–015 migration manifest. `dist/` remains local because it contains generated binaries, build output and operational evidence. Keep that directory with the operator's private evidence. [Migration scopes](STAGING_COMMUNITY_CHECKPOINTS_013_015.md)

## Push the existing Git history through VS Code

The prepared tree passed the repository validator with 331 paths, 15 byte-verified migrations and the exact trained model. The size and credential checks covered the reachable branch history. Generated evidence, local environment files and model-service caches are excluded by `.gitignore`. The current branch is `master`. The private remote and Vercel projects require the owner's connected accounts.

Sign in to GitHub in VS Code or through the Git credential prompt. In GitHub, create an empty **private** repository without an initial README or license. From the VS Code terminal in the repository run:

```powershell
git status --short
node.exe tools/deployment/check-push.mjs
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-PRIVATE-REPOSITORY.git
git push -u origin master
```

Use the existing branch only. IDE snapshot refs remain local. The trained model is 29,403,168 bytes and belongs in this private repository alongside the inferred schema, pinned Python dependencies and pnpm lockfile. GitHub warns above 50 MiB and blocks files above 100 MiB in ordinary Git. Git LFS is unnecessary for this branch. [GitHub private repository workflow](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) [GitHub file limits](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)

## Deploy the two staging services

Import the private repository into two Vercel projects. Deploy the model first so the website can use its HTTPS origin. Select `master` as the deployment branch when Vercel asks.

| Setting | Website project | Model project |
|---|---|---|
| Root Directory | Repository root | `services/player_synergy_ai` |
| Framework | Next.js | FastAPI |
| Runtime | Node.js 24.x | CPython 3.14, pinned by `.python-version` |
| Dependencies | `pnpm-lock.yaml` and `pnpm@10.34.10`; enable Vercel Corepack and let Vercel infer installation | Pinned `requirements.txt`; default Python installer |
| Build | `npm run build` from `vercel.json` | Framework default; ASGI entry point `app.py` |

The clean Linux frozen install and Vercel-style website build passed. The Python dependencies unpacked to 251,616,780 bytes on Linux, and the model is 29,403,168 bytes. The approximate total of 281 MB leaves room below the standard 500 MB function limit. The model loaded and served both expected scores from the Linux ASGI entry point. It failed closed when the deployment key was absent. This measurement excludes Vercel's own bundle overhead. Verify the actual build upload, deployed health and cold inference before promoting the model. [Vercel Node.js](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) [Vercel package managers](https://vercel.com/docs/package-managers) [Vercel FastAPI](https://vercel.com/docs/frameworks/backend/fastapi) [Vercel Python](https://vercel.com/docs/functions/runtimes/python)

Set the following in the staging website project. Its Vercel Production environment still targets **PlayFinder staging**. Separating the two product environments avoids relying on the Vercel label alone.

| Website setting | Staging value |
|---|---|
| `NEXT_PUBLIC_PLAYFINDER_TARGET` | `staging` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://buoijjanorijrzdrpkcc.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Staging publishable key |
| `NEXT_PUBLIC_SITE_URL` | Exact HTTPS origin of the staging website |
| `PLAYER_SYNERGY_API_URL` | Exact HTTPS origin of the staging FastAPI project |
| `PLAYER_SYNERGY_API_KEY` | Server-only random shared key. Set the same value in the staging FastAPI project. |

Keep Supabase service-role keys out of both application projects. The website uses the publishable key with the viewer's authenticated session and existing database policies. Optional map-provider variables are documented in `.env.example`. Use a browser-restricted key for the public Google Maps variable and a separate restricted server key for server lookups if enabling Google Maps.

After Vercel reports a successful staging deployment run:

```powershell
node.exe tools/deployment/smoke.mjs https://YOUR-STAGING-WEBSITE.vercel.app staging
```

The smoke test verifies the declared backend target header, public routes, the actual model result and rejection of incomplete data. If deploy protection is enabled, run from an authorized environment. When real accounts become available, verify email confirmation, private profile and booking actions, Organizer matches and notifications, and Owner and Super Admin event operations. A disposable test account does not establish live staging acceptance.

## Production release preparation

Production uses its own Vercel website and model projects, Supabase project `rylgyfhwhqkzfijqhpgj`, production-only publishable key and a distinct model key. Set `NEXT_PUBLIC_PLAYFINDER_TARGET=production` only on the separately approved Vercel Production build using the exact production endpoint and domain. The build guard prevents production from being selected in local development or a Vercel Preview build. Review domain, callback and custom SMTP settings in the production project after authorization. The Auth confirmation route accepts `{{ .SiteURL }}/en/auth/confirm?token_hash={{ .TokenHash }}&type=email`, with `type=email_change` for the email-change template. Recovery uses a short code from `{{ .Token }}`. The relevant templates and real email delivery require acceptance before launch. [Supabase redirects](https://supabase.com/docs/guides/auth/redirect-urls) [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

After separate authorization, inspect the production migration ledger and catalog read-only and establish recovery access before choosing a migration plan. Match each existing production ledger row against the reviewed release. Rehearse that exact starting state and pending prefix in isolation, run a scoped dry run, and compare the postflight ledger and catalog to the resulting plan. Preserve production data and settings. Authorize the specific production changes individually. [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod)

Review RLS, effective grants and Data API settings for the exact public application contracts. Verify enabled email confirmation and SMTP for external users. Current facility images use public HTTPS URLs. Any future Storage bucket requires a separate access-policy and ownership review. After release authorization run `node.exe tools/deployment/smoke.mjs https://YOUR-PRODUCTION-WEBSITE production` and the approved real-role smoke checks. This handoff does not record any production access or hosted deployment.
