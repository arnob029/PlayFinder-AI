# PlayFinder AI — UI/UX Design Guidelines

> **Phase 1.1 Design System Reference:** Complete token definitions, Bangla/English typography scales, responsive breakpoints, and foundational component specifications are documented in:
> - [docs/design/DESIGN_SYSTEM.md](./design/DESIGN_SYSTEM.md)
> - [docs/design/COMPONENT_SPECS.md](./design/COMPONENT_SPECS.md)

---

## 1. Design Philosophy

**Professional + Trustworthy + Distinctive + Modern + User-Centric.**

The interface must feel like a carefully designed, established sports technology platform — not a generic AI-generated template or a typical SaaS starter kit.

---

## 2. What We Want

| Principle | Description |
|-----------|-------------|
| **Trustworthiness** | Consistent layouts, clear information hierarchy, readable typography, realistic facility imagery, transparent pricing and availability, consistent interaction patterns |
| **Distinctive Identity** | Purposeful visual decisions that communicate sports, community, location, and trust. The platform should have its own recognizable visual language |
| **Professional Simplicity** | Clean without being visually empty. Prioritize useful information and functional interactions. No unnecessary decoration |
| **Consistency** | Shared design system across every module — buttons, inputs, typography, cards, spacing, colours, tables, navigation, feedback states |
| **Responsiveness** | Good experience on desktop, laptop, tablet, and mobile. Mobile is particularly important for on-the-go facility discovery and booking |

---

## 3. What We Do NOT Want

- Generic AI-generated website designs.
- Typical AI SaaS templates.
- Excessive gradients.
- Unnecessary glassmorphism.
- Neon colour combinations.
- Excessive or purely decorative animations.
- Overly flashy or fancy interfaces.
- Repetitive card layouts (not every element needs to be a rounded card).
- Decorative elements without a functional purpose.

---

## 4. Colour Palette

### Primary Colours

| Name | Hex | Usage |
|------|-----|-------|
| **Deep Forest Green** | `#174C3C` | Primary brand colour — navigation, primary buttons, key interactive elements |
| **Off White** | `#F7F8F5` | Primary background |
| **Muted Lime** | `#B7D86A` | Accent/background — highlights, badges, accent CTAs with dark `#174C3C` or `#202824` text (never small text on light backgrounds) |

### Text Colours

| Name | Hex | Usage |
|------|-----|-------|
| **Charcoal** | `#202824` | Primary text — headings, body text, important labels (`14.17:1` on `#F7F8F5`) |
| **Muted Charcoal** | `#56605B` | Secondary body text, descriptions, metadata, captions (`6.12:1` on `#F7F8F5`, WCAG AA compliant) |
| **Slate Gray** | `#747D78` | Large text (`>= 18pt` / ~`24px` regular or `>= 14pt` / ~`18.67px` bold), non-text UI components/meaningful icons (`>= 3:1`), and decorative uses only (`3.98:1` on `#F7F8F5` — not for normal body text, small captions, or small metadata) |

### Status Colours

Consistent semantic tokens (foreground, surface tint, and border) are finalized in [DESIGN_SYSTEM.md](./design/DESIGN_SYSTEM.md#L48-L57) for:

| Status | Usage |
|--------|-------|
| **Success** | Confirmed bookings, verified status, positive indicators (`#14532D` on `#ECFDF3`) |
| **Warning** | Pending actions, expiring items, attention needed (`#854D0E` on `#FEF9C3`) |
| **Error** | Rejected bookings, failed actions, critical alerts (`#991B1B` on `#FEF2F2`) |
| **Info / In Progress** | In-progress matches, informational updates (`#1E40AF` on `#EFF6FF`) |
| **Unavailable** | Blocked slots, expired requests, unavailable facilities (`#4B5563` on `#F3F4F6`) |

---

## 5. Typography

| Category | English Font | Bangla Font | Usage |
|----------|--------------|-------------|-------|
| **Headings** | Manrope | Noto Sans Bengali | Page titles, section headings, card titles, feature labels |
| **Body** | Inter | Noto Sans Bengali | Body text, descriptions, form labels, buttons, interface elements, metadata |

### Typography Scale

Full scale, Bangla script line-height rules (`1.65–1.75`, `0em` letter-spacing), `tabular-nums`, and fallback stacks are defined in [DESIGN_SYSTEM.md](./design/DESIGN_SYSTEM.md#L60-L87).

---

## 6. Component Style

| Property | Guideline |
|----------|-----------|
| **Borders** | Subtle — use to define structure, not to decorate |
| **Shadows** | Controlled — light elevation, not heavy drop shadows |
| **Whitespace** | Balanced — generous but not wasteful |
| **Spacing** | Consistent — use a spacing scale (4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px) |
| **Cards** | Purposeful — not every element needs to be a card. Vary layouts appropriately |
| **Buttons** | Clear — obvious primary, secondary, and destructive variants |
| **Forms** | Accessible — proper labels, validation states, error messages |
| **Tables** | Carefully designed — readable columns, proper alignment, row hover states |
| **Animations** | Minimal and meaningful — feedback transitions, not decorative motion |

---

## 7. Interface Layouts by Module

Each module should have a layout suited to its purpose.

| Module | Layout Direction |
|--------|-----------------|
| **Landing Page** | Sports-focused editorial layout with strong visual identity |
| **Facility Discovery** | Map + list discovery interface with useful filters |
| **Facility Details** | Information-rich facility profile with imagery and booking availability |
| **Booking** | Calendar-focused interface with clear available/unavailable states |
| **Player Dashboard** | Personal sports activity, matches, bookings, recommendations |
| **Owner Dashboard** | Business-oriented facility management and booking overview |
| **Admin Dashboard** | Structured tables, moderation queues, verification tools, system analytics |
| **Player Profile** | Sports identity, match history, verified reviews, reputation |
| **Player Discovery** | Filterable player cards with sport, skill, location |
| **Match Details** | Match information, participant list, team organization |
| **Login/Register** | Clean, focused authentication forms |

---

## 8. Design Inspiration References

The visual direction may draw from:

- Professional sports platforms.
- Premium SaaS dashboards.
- Modern location-discovery platforms.
- Editorial-style discovery interfaces.
- Professional booking systems.

These are design references, not templates to copy.

The owner's three sports UI references supplied on 2026-12-15 guide the authentication and Player workspace increment: the first supplies the dashboard hierarchy and sidebar, the second athlete identity and a rating radar when source data exists, and the third sports booking emphasis. The implementation retains forest green, muted lime, readable bilingual typography and light content surfaces. Reference celebrities, sample statistics, rewards, win rates and subscription features are not product data or approved new features. Connected metric gaps must remain explicit rather than being replaced with estimated values.

---

## 9. URL Structure & SEO

### Routes

| Route | Purpose |
|-------|---------|
| `/` | Homepage |
| `/discover` | Facility discovery |
| `/discover/[division]/[district]/[area]` | Location-scoped discovery |
| `/facilities/[slug]` | Facility details |
| `/players/[username]` | Public player profile |
| `/matches/[matchId]` | Match details |
| `/login` | Login |
| `/register` | Registration |
| `/dashboard` | Player dashboard |
| `/owner/dashboard` | Owner dashboard |
| `/admin/dashboard` | Admin dashboard |

### SEO Requirements

- SEO-friendly metadata: page titles, descriptions, canonical URLs.
- Facility slugs must be unique.
- No duplicate indexable pages for equivalent location filters.
- Structured data where appropriate.
- Public profiles never expose private user information.
- Protected dashboards use proper server-side authorization (not indexed).

---

## 10. Internationalization (i18n)

- **Frontend must be i18n-ready from Phase 1.**
- **Initial languages:** Bangla and English.
- Translation strings must be **separated from UI components**.
- UI layouts must accommodate text length variations between languages.
- Date, time, and number formatting should respect locale.
- Language switcher accessible from the interface.

---

## 11. Responsive Design Requirements

### Breakpoints (Defined in [DESIGN_SYSTEM.md](./design/DESIGN_SYSTEM.md#L120-L129))

| Device | Breakpoint | Priority |
|--------|------------|----------|
| **Mobile** | `< 640px` (`base`) | High — players discover and book on-the-go |
| **Tablet** | `640px` (`sm`) / `768px` (`md`) | Medium |
| **Laptop** | `1024px` (`lg`) | High |
| **Desktop** | `1280px` (`xl`) / `1440px` (`2xl`) | High |

### Mobile-Specific Considerations

- Touch-friendly interactive elements (minimum touch target sizes).
- Collapsible navigation.
- Map interactions optimized for touch.
- Booking calendar usable on small screens.
- Readable text without zooming.

---

## 12. Accessibility

- Maintain WCAG-compliant contrast ratios for text and interactive elements.
- Provide proper ARIA labels.
- Support keyboard navigation.
- Use semantic HTML.
- Ensure form inputs have visible labels and error messages.
