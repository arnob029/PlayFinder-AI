# Staging Community checkpoints 013–015

Prepared 2026-12-14 for `playfinder-ai-staging` (`buoijjanorijrzdrpkcc`), branch `main`, region `ap-northeast-1`. Each checkpoint preserves byte-identical 001–012. Keep the reviewed prefix for each migration separate so later files cannot enter an earlier plan.

| Checkpoint | Operation | Manifest SHA-256 | Migration SHA-256 |
|---|---|---|---|
| 013 | Self-scoped Player skill and sport position edits | `e69a4956215ce524d197097decf4bf2eaf4db947bb248b4e184e12d7d26da973` | `f3d16f65c6386496668ee281ca1f2f966dfa948e94edc2fdfa93ee9b038628f0` |
| 014 | Invitations, organizer-only edits for future unbooked matches, and recipient-scoped in-app notifications | `36620da6047392cc38aeffe35a299f6e22de09a7684db8b879fcac76ed317166` | `6c4ac6fce834e95f8f27370d7aec4844ae324bf9166f88190172adb2c321d8c7` |
| 015 | Owner event submission, Super Admin moderation, capacity-limited enrollment, and audited facility map-pin review including first pins for unassigned intake facilities | `05c9ac5514831ae01399b053a83576a3edc9ce28555dfd70f216b6d6df72366c` | `f26bb475bfb6f4c04213b8f217e310e45e0585e4055816e5a5a0953c5024b525` |

The [current candidate inventory](../dist/playfinder-ai-local-acceptance/final-community-candidates.json) contains the exact releases, prefixes and trusted apply scope files, including the hash-specific scope paths replacing the earlier 014 and 015 drafts. The [earlier candidate inventory](../dist/playfinder-ai-local-acceptance/community-draft-candidates.json) is historical. The exact order is 013 after the applied 012 baseline, 014 after 013, then 015 after 014. The newer 015 release includes the revised 014 bytes. No staging apply authorization or staging migration execution occurred in this increment.

Use the established staging Session Pooler and pinned Supabase CLI 3.6.0 (Windows SHA-256 `3d6fa4ce6d9a7ad687ecc57d60694b2921170f06c87d796f444d9605b0e6d639`). Use the [fixed SELECT](../tools/staging-intake/community-checkpoint-select.sql) in CLI read-only mode, with SHA-256 `3272d6938752c68c420c1cf22371934a21add5a6e3afb45dc17c8cd621325841`. Check the exact previous ledger for the step, capture its staging fingerprint, and require zero catalog findings before any dry run. Validate the owner's exact target, candidate and apply window with the shared validator. The dry run must list only the authorized file. Postflight compares the previous fingerprint to the new result and verifies the exact new ledger, expected RPC signatures, owners, ACLs, trigger bindings, privacy and schema. Disposable fingerprints below verify rehearsal and may differ from actual staging fingerprints.

| Boundary | Disposable full ledger fingerprint |
|---|---|
| 012 before 013 | `a0166be30593cb431b4d6bc141e268c2` |
| 013 before 014 | `a8d992b4cfc318a9c7c03fdc474df94a` |
| 014 before 015 | `c0ea9edc1b3f381cfb2cc59de1def15b` |
| 015 postflight | `a4e98e0de0e31ee3e5989a27eb9f1e21` |

Disposable PostgreSQL 17.12 verified all four boundaries with zero failures and unchanged earlier ledger fingerprints. The workflow regression passed organizer and recipient isolation, edited and private venue persistence, notification retries, event enrollment and cancellation, audited event moderation, audited pin review and invalidation after address changes. It also verified recording a sourced pin for an unassigned facility while its publication status remained pending and its slot count stayed zero. A repeat found no pending files and cleanup left no disposable resources. [Rehearsal evidence](../dist/playfinder-ai-rehearsal-001-008-85a5e71a9f60/local-run-eOF7nFJu) [Release verification](../dist/playfinder-ai-local-acceptance/final-community-release-verification.log)

Before a separately approved staging apply, confirm recovery access and preserve preflight, plan, native exit and postflight evidence. Drafts 014 and 015 wrap their schema changes in a transaction. If a push fails or a row/object mismatch appears, stop and compare both the catalog and ledger. A native failure alone does not prove that its ledger and objects agree. Preserve operational rows and audit evidence. Any restore or forward correction requires a specifically authorized recovery decision.
