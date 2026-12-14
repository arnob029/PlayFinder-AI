# PlayFinder AI — Development Rules

These rules are mandatory throughout the entire project lifecycle. They apply to every phase, every module, and every development session.

---

## 1. Incremental Development

- Work phase by phase. Complete defined objectives before moving on.
- Do not attempt to build the entire application at once.
- When a task is too large, divide it into smaller, manageable steps.
- Do not implement multiple unrelated modules in one step.

## 2. Authorization & Scope

The [standing owner authorization policy](./PLAYFINDER_AI_OWNER_AUTHORIZATION_POLICY.md) applies to implementation, integration, testing, database migrations, staging, recovery and deployment. The owner may approve and execute the documented scope. Use the common authorization check before a gated workflow and preserve its technical acceptance criteria and evidence.

- Never begin a new phase without explicit user authorization.
- Do not implement unrequested features.
- Never assume that the user wants immediate implementation.
- Wait for explicit instructions before starting a development task.
- Do not silently replace existing project decisions.
- Before making significant architectural changes, explain the impact and wait for approval.

## 3. Data Integrity

- Never fabricate real-world datasets (facility names, locations, prices, player information).
- Never mix real and synthetic data without clear labeling.
- All mock, synthetic, and test records must be clearly distinguishable from real-world data.
- Do not present fabricated information as verified real-world data.
- Document dataset sources, collection dates, licenses, and limitations.

## 4. Architecture & Code Quality

- Maintain modular, scalable, secure, and maintainable architecture.
- Reuse existing architecture and components where appropriate.
- Avoid unnecessary dependencies.
- Avoid unnecessary complexity.
- Keep frontend, backend, database, and ML responsibilities logically separated.
- Keep the application modular and maintainable.
- Use proper error handling and validation.
- Consider security and privacy from the beginning.

## 5. Testing & Verification

- Test changes before declaring them complete.
- Never claim a feature works unless it has actually been implemented and tested.
- Never mark work complete without verification.
- Every new module must be tested without breaking existing functionality.
- Preserve working functionality when implementing new features.
- Do not declare a phase complete without verifying its deliverables.

## 6. Documentation

- Maintain project documentation throughout development.
- Update relevant documentation whenever an approved change occurs.
- Update CURRENT_PROJECT_STATUS.md after completing an authorized task.
- Update CHANGELOG.md for meaningful changes.
- Explain important architectural decisions.
- During each phase, identify any remaining decisions that could materially affect architecture.
- Explain trade-offs before recommending major architectural choices.

## 7. Privacy & Security

- Protect user privacy in all public-facing interfaces.
- Public profiles must never expose private user information.
- Protected dashboards must use proper server-side authorization.
- Implement RLS and server-side authorization for database access.
- Secure environment variables; never expose secrets to the client.

## 8. AI/ML Rules

- Do not force ML into features handled effectively by conventional algorithms.
- Begin with rule-based algorithms when they are sufficient.
- Use ML only when appropriate data is available.
- Provide fallback behaviour when an ML service is unavailable.
- Evaluate trained models before production integration.
- Keep AI services modular.
- Document model limitations, performance, and data requirements.

## 9. Frontend Development

- Frontend must be i18n-ready with translation strings separated from components.
- Frontend architecture must support future backend and ML integration.
- Design SEO-friendly metadata, page titles, descriptions, and canonical URLs.
- Responsive design for desktop, tablet, and mobile.
- Follow the UI/UX Design Guidelines for visual consistency.

## 10. Project Continuity

- Do not rely exclusively on conversation memory — use project documentation as primary reference.
- Read AGENTS.md before starting any task.
- Check CURRENT_PROJECT_STATUS.md to understand development state.
- Check ARCHITECTURE_DECISIONS.md before making architectural changes.
- When a requirement changes, analyze impact on existing modules and documents.
- Preserve historical decisions when they are superseded (mark as Superseded, don't delete).
