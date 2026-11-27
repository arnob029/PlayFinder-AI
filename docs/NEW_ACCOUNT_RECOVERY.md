# PlayFinder AI — New Account Recovery Guide

Use this guide when continuing PlayFinder AI in a new Antigravity account or a fresh development session.

---

## Recovery Procedure

1. **Open the existing local workspace:** `D:\Playfinder_AI`
2. **Allow the AI agent to inspect the project** (all documentation lives in `AGENTS.md` and `docs/`).
3. **Ask it to read `AGENTS.md`** first to load mandatory pre-task workflows and rules.
4. **Ask it to read `docs/PROJECT_HANDOVER.md`** to absorb the complete project vision, modules, decisions, and constraints.
5. **Ask it to read `docs/CURRENT_PROJECT_STATUS.md`** to check completed work, unresolved decisions, and current phase status.
6. **Ask it to identify the next authorized task** (currently **Phase 1.1 — Design System & Visual Direction**, awaiting authorization).
7. **Continue from the existing progress** without restarting planning or recreating existing documentation.

> **Backup Location:** A local backup of the documentation was created at `D:\Playfinder_AI_Backup` (verify it exists if you ever need to restore files).

---

## Ready-to-Use Recovery Prompt

Copy and paste the following prompt into your new Antigravity chat session after opening `D:\Playfinder_AI`:

```text
We are continuing work on PlayFinder AI in the existing local workspace (D:\Playfinder_AI).

Before taking any action or writing any code:
1. Read AGENTS.md completely.
2. Read docs/PROJECT_HANDOVER.md.
3. Read docs/CURRENT_PROJECT_STATUS.md.
4. Read docs/CHANGELOG.md and docs/ARCHITECTURE_DECISIONS.md.

Do NOT start implementing anything yet, do NOT restart completed planning work, and do NOT modify confirmed decisions.

Confirm your understanding of:
- Our current project status and completed work
- The confirmed architecture decisions and unresolved questions
- The exact next task awaiting authorization

Wait for my explicit instruction before beginning Phase 1.1.
```
