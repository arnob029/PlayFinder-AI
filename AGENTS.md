# PlayFinder AI — Agent Instructions

> **This file is the entry point for any AI coding agent or new development session working on PlayFinder AI.**
>
> Read this file completely before starting any task.

---

## Mandatory Pre-Task Workflow

Before performing any development work on PlayFinder AI, follow these steps in order:

1. **Read this file** (`AGENTS.md`) completely to understand project rules and documentation structure.
2. **Read `docs/PROJECT_HANDOVER.md`** to understand the complete project context, decisions, and continuity state.
3. **Read `docs/CURRENT_PROJECT_STATUS.md`** to understand the current development state — what phase we are in, what has been completed, what is in progress, and what is next.
4. **Read `docs/PROJECT_MASTER_PLAN.md`** and the relevant requirements and architecture documents before modifying any related module:
   - `docs/PRODUCT_REQUIREMENTS.md` — Feature requirements and user role capabilities.
   - `docs/SYSTEM_ARCHITECTURE.md` — Technology stack and architectural patterns.
   - `docs/DATABASE_PLANNING.md` — Database entities, relationships, and constraints.
   - `docs/UI_UX_DESIGN_GUIDELINES.md` — Visual design, layout, and interaction guidelines.
   - `docs/AI_ML_STRATEGY.md` — AI/ML objectives and integration strategy.
5. **Check `docs/ARCHITECTURE_DECISIONS.md`** before making any architectural changes — do not silently change or contradict confirmed decisions without explicit user approval.
6. **Check `docs/DEVELOPMENT_RULES.md`** for mandatory development constraints.
7. **Continue from the latest documented project status** — never restart completed work unnecessarily, and never begin a new phase without explicit project-owner authorization.

---

## Mandatory Post-Task Workflow

After completing any authorized development task:

1. **Update `docs/CURRENT_PROJECT_STATUS.md`** — mark completed tasks, update in-progress work, record next steps.
2. **Update `docs/CHANGELOG.md`** — record meaningful changes with date, description, and affected documents/modules.
3. **Update relevant documentation** if the task introduced or modified requirements, architecture, or design decisions.
4. **Document unresolved issues** in the appropriate document.
5. **Record what should happen next** in the current project status.

---

## Critical Rules

1. **Never assume an unconfirmed requirement is finalized.** Check `ARCHITECTURE_DECISIONS.md` for decision status (Proposed, Confirmed, Superseded, Under Review).
2. **Never begin a new development phase without explicit user authorization.**
3. **Never mark work as complete without verification.** Test functionality before declaring it done.
4. **Never silently overwrite existing project decisions.** If a change is needed, explain the impact and get approval first.
5. **Never fabricate real-world data.** Do not invent facility names, locations, player information, or datasets. Clearly label all mock/test/synthetic data.
6. **Never mix real and synthetic data** without clear separation.
7. **Work incrementally.** Do not implement multiple unrelated modules in one step.
8. **Do not implement unrequested features.** Wait for explicit instructions.
9. **Keep the application modular and maintainable.** Avoid unnecessary dependencies and complexity.
10. **Protect user privacy.** Never expose private user information in public interfaces.
11. **Maintain documentation throughout the project lifecycle.** The `docs/` directory is the single source of truth — not conversation history.
12. **Use the standing owner authorization policy.** The named project owner's scoped approval and evidence satisfy internal reviewer concurrence for applicable migrations and phases. Follow [the policy and its reusable validator](docs/PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md), including targets, hashes, windows, and technical gates.

---

## Documentation Structure

```
PlayFinder-AI/
│
├── AGENTS.md                              ← You are here (entry point)
│
├── docs/
│   ├── PROJECT_HANDOVER.md                ← Central continuity & handover document
│   ├── NEW_ACCOUNT_RECOVERY.md            ← New-account recovery guide & prompt
│   ├── PROJECT_MASTER_PLAN.md             ← Product vision and scope
│   ├── PRODUCT_REQUIREMENTS.md            ← Features, roles, modules, workflows
│   ├── SYSTEM_ARCHITECTURE.md             ← Technology stack and architecture
│   ├── DATABASE_PLANNING.md               ← Database entities and constraints
│   ├── UI_UX_DESIGN_GUIDELINES.md         ← Visual design and interaction rules
│   ├── AI_ML_STRATEGY.md                  ← AI/ML objectives and integration
│   ├── DATASET_COLLECTION_PLAN.md         ← Data sources and collection strategy
│   ├── DEVELOPMENT_ROADMAP.md             ← Eight-phase development plan
│   ├── ARCHITECTURE_DECISIONS.md          ← Confirmed and proposed decisions
│   ├── DEVELOPMENT_RULES.md               ← Mandatory development constraints
│   ├── CURRENT_PROJECT_STATUS.md          ← Live project state tracker
│   └── CHANGELOG.md                       ← Chronological change history
```

---

## When Requirements Change

1. Analyze the impact on existing requirements, architecture, and modules.
2. Identify all affected documents.
3. Explain important architectural consequences to the user.
4. Update documentation **only after the change is approved**.
5. Preserve historical decisions in `ARCHITECTURE_DECISIONS.md` by marking them as Superseded rather than deleting them.
6. Record the change in `CHANGELOG.md`.

---

## Project Identity

- **Project:** PlayFinder AI
- **Type:** Sports facility discovery, booking, and player community platform
- **Initial Market:** Bangladesh
- **Languages:** English, Bangla (i18n-ready from Phase 1)
- **Development Approach:** Eight-phase incremental development
- **Current State:** Pre-implementation planning complete. Awaiting Phase 1 authorization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
