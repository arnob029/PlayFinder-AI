# PlayFinder AI — Design System & Tokens (Phase 1.1)

> **Status:** Drafted for Phase 1.1 review and verification.
> **Scope:** Brand visual direction, color tokens, Bangla & English typography, spacing, borders, shadows, radii, breakpoints, and accessibility standards.

---

## 1. Brand Visual Direction

**Identity:** **Professional + Trustworthy + Distinctive + Modern + User-Centric.**

PlayFinder AI is an established sports-tech ecosystem for Bangladesh — balancing the energy of outdoor turf and community play with the reliability of a structured booking and reputation platform.

### Visual Guardrails

- **Do:** Use crisp editorial hierarchy, structured data density where needed (calendars, tables, discovery filters), realistic facility photography, clear pricing (`৳` / BDT) and slot states, and purposeful whitespace.
- **Do Not:** Use generic AI SaaS templates, excessive gradients, glassmorphism, neon accents, decorative-only animations, or uniform rounded-card-for-everything layouts.

---

## 2. Color Tokens

### 2.1 Brand & Surface Tokens

| Token | Hex | Role & Usage |
|---|---|---|
| `--color-brand-primary` | `#174C3C` | Deep Forest Green — primary CTAs, active nav, brand anchors, key headers |
| `--color-brand-primary-hover` | `#10372B` | Hover/pressed state for primary actions |
| `--color-brand-primary-subtle` | `#EBF3F0` | Subtle green tint for selected rows, active filter chips, info callouts |
| `--color-brand-accent` | `#B7D86A` | Muted Lime — **primarily an accent/background color** for highlights, featured tags, and accent CTAs; always pair with dark foreground text (`#174C3C` at `6.11:1` or `#202824` at `9.38:1`). **Do NOT use `#B7D86A` for small text on light backgrounds.** |
| `--color-brand-accent-subtle` | `#F2F7E4` | Soft lime tint for subtle promotional or highlight backgrounds |
| `--color-bg-canvas` | `#F7F8F5` | Off White — primary page background |
| `--color-bg-surface` | `#FFFFFF` | Pure White — elevated panels, forms, tables, booking calendars |
| `--color-bg-surface-muted` | `#EFF2EC` | Muted sage-gray surface — secondary panels, table headers, disabled backgrounds |

### 2.2 Neutral & Text Tokens

| Token | Hex | Contrast on `#FFFFFF` / `#F7F8F5` | Usage |
|---|---|---|---|
| `--color-text-primary` | `#202824` | `15.10:1` / `14.17:1` | Headings, primary body copy, key metrics, labels |
| `--color-text-secondary` | `#56605B` | `6.52:1` / `6.12:1` | **Default secondary body text**, descriptions, metadata, captions, helper text (WCAG AA compliant for normal text) |
| `--color-text-muted` | `#747D78` | `4.24:1` / `3.98:1` | **Large text (`>= 18pt` / ~`24px` regular or `>= 14pt` / ~`18.67px` bold), non-text UI components/meaningful icons (`>= 3:1`), and decorative uses only.** Do NOT use for normal body text, small captions, or small metadata on `#F7F8F5`/`#FFFFFF`. |
| `--color-text-inverse` | `#FFFFFF` | `9.83:1` on `#174C3C` | Text on `#174C3C` primary buttons, `#991B1B` destructive buttons (`8.31:1`), and dark headers |
| `--color-border-subtle` | `#DCE1DA` | — | Default structural borders for panels, tables, dividers |
| `--color-border-strong` | `#B8C2B5` | — | Input borders, hover borders, emphasized dividers |

> **Accessibility Note:** Brand Slate Gray (`#747D78`) has `3.98:1` contrast against `#F7F8F5` (`4.24:1` against `#FFFFFF`), which fails WCAG AA (`4.5:1`) for normal-sized text. Therefore, `#56605B` (`6.12:1` on `#F7F8F5`) is the mandatory secondary body text color, while `#747D78` is restricted to large headings/labels or non-text icons.

### 2.3 Semantic & Status Tokens

All semantic pairings meet WCAG 2.1 AA (`>= 4.5:1` normal text):

| Status | Text / Icon | Surface Tint | Border | Contrast (Text on Tint) | Usage |
|---|---|---|---|---|---|
| **Success / Confirmed / Verified** | `#14532D` | `#ECFDF3` | `#A7F3D0` | `8.64:1` | Confirmed bookings, verified facilities/matches, positive feedback |
| **Warning / Pending** | `#854D0E` | `#FEF9C3` | `#FDE047` | `6.38:1` | Pending booking requests, expiring slots, review reminders |
| **Error / Rejected / Disputed** | `#991B1B` | `#FEF2F2` | `#FECACA` | `7.60:1` | Rejected/cancelled bookings, form errors, misconduct alerts, disputes |
| **Info / In Progress** | `#1E40AF` | `#EFF6FF` | `#BFDBFE` | `8.01:1` | In-progress matches, informational notices, system updates |
| **Unavailable / Blocked / Expired** | `#4B5563` | `#F3F4F6` | `#D1D5DB` | `6.87:1` | Owner-blocked slots, expired requests, past/unavailable times |

---

## 3. Typography (Bangla & English)

### 3.1 Font Families & Fallbacks

| Role | English Font | Bangla Font | Fallback Stack |
|---|---|---|---|
| **Headings** | `Manrope` | `Noto Sans Bengali` | `'Manrope', 'Noto Sans Bengali', 'Hind Siliguri', 'Kalpurush', 'SolaimanLipi', 'Vrinda', system-ui, -apple-system, sans-serif` |
| **Body & UI** | `Inter` | `Noto Sans Bengali` | `'Inter', 'Noto Sans Bengali', 'Hind Siliguri', 'Kalpurush', 'SolaimanLipi', 'Vrinda', system-ui, -apple-system, sans-serif` |
| **Monospace / IDs** | `JetBrains Mono` (optional) | — | `ui-monospace, SFMono-Regular, Menlo, monospace` |

- **Bangla Script & Rendering Rules:**
  - Load `Noto Sans Bengali` (weights `400`, `500`, `600`, `700`) with `font-display: swap` for clean matra alignment, conjuncts (যুক্তাক্ষর), and crisp rendering across Windows, macOS, and Android.
  - Provide local/system Bengali fallbacks (`Hind Siliguri`, `Kalpurush`, `SolaimanLipi`, `Vrinda`) so Bengali text remains legible before webfont load or offline.
  - **Never apply negative `letter-spacing`** to Bangla text (`letter-spacing: 0em` for `lang="bn"`), and set `font-synthesis: none` to avoid distorted faux-bold/italic Bengali glyphs.
  - Increase line-height by `+0.15` for Bangla body copy (`1.65`–`1.75`) to prevent vertical clipping of vowel signs (কার/ফলা) and stacked conjuncts.
  - Use `font-variant-numeric: tabular-nums` on prices, slot times, countdowns, and dashboard tables.

### 3.2 Type Scale

| Token | Size (Mobile → Desktop) | Weight | Line Height (EN / BN) | Tracking (EN) | Usage |
|---|---|---|---|---|---|
| `--text-display` | `2rem` → `2.75rem` (32–44px) | `700` | `1.15` / `1.30` | `-0.02em` | Landing hero headline |
| `--text-h1` | `1.625rem` → `2rem` (26–32px) | `700` | `1.20` / `1.35` | `-0.015em` | Page titles |
| `--text-h2` | `1.375rem` → `1.5rem` (22–24px) | `600` | `1.25` / `1.40` | `-0.01em` | Section headings |
| `--text-h3` | `1.125rem` → `1.25rem` (18–20px) | `600` | `1.30` / `1.45` | `0em` | Panel/card headings |
| `--text-body-lg` | `1.0625rem` (17px) | `400` | `1.55` / `1.70` | `0em` | Lead paragraphs, key summaries |
| `--text-body` | `0.9375rem` (15px) | `400` | `1.50` / `1.65` | `0em` | Standard body & form text |
| `--text-body-sm` | `0.875rem` (14px) | `400–500` | `1.45` / `1.60` | `0em` | Table cells, metadata, secondary UI |
| `--text-caption` | `0.75rem` (12px) | `500` | `1.35` / `1.50` | `0.01em` | Badges, timestamps, helper hints |

---

## 4. Spacing, Sizing, Borders, Shadows & Radii

### 4.1 Spacing Scale (4px Base Grid)

`4px` (`space-1`), `8px` (`space-2`), `12px` (`space-3`), `16px` (`space-4`), `20px` (`space-5`), `24px` (`space-6`), `32px` (`space-8`), `40px` (`space-10`), `48px` (`space-12`), `64px` (`space-16`), `80px` (`space-20`).

### 4.2 Border & Focus Tokens

- `--border-default`: `1px solid #DCE1DA`
- `--border-strong`: `1px solid #B8C2B5`
- `--focus-ring`: `2px solid #174C3C` with `2px` offset (`outline-offset: 2px`)

### 4.3 Elevation / Shadow Tokens

- `--shadow-none`: `none` (default for flat structural panels & tables)
- `--shadow-xs`: `0 1px 2px rgba(23, 76, 60, 0.05)` (inputs, subtle cards)
- `--shadow-sm`: `0 2px 6px rgba(32, 40, 36, 0.06)` (hover cards, dropdowns)
- `--shadow-md`: `0 8px 20px rgba(32, 40, 36, 0.08)` (modals, drawers, map popovers)

### 4.4 Border Radius Tokens

*(Purposeful variation — do not use heavily rounded cards everywhere)*

| Token | Value | Usage |
|---|---|---|
| `--radius-xs` | `4px` | Admin data tables, dense status tags, checkboxes |
| `--radius-sm` | `6px` | Buttons, text inputs, select dropdowns, slot chips |
| `--radius-md` | `8px` | Standard content panels, facility list rows, dashboard widgets |
| `--radius-lg` | `12px` | Featured editorial containers, modals, map panels |
| `--radius-full` | `9999px` | User avatars, filter pills |

---

## 5. Responsive Breakpoints & Layout Grid

| Breakpoint | Min Width | Container Max Width | Columns | Mobile-First Notes |
|---|---|---|---|---|
| `base` (Mobile) | `0px` | `100%` (`16px` gutter) | `4` | Minimum `44x44px` touch targets; stacked discovery/booking |
| `sm` | `640px` | `600px` | `4` | Large phones / small tablets |
| `md` | `768px` | `720px` | `8` | Tablets; 2-column facility grids |
| `lg` | `1024px` | `960px` | `12` | Laptops; split map + list discovery view |
| `xl` | `1280px` | `1200px` | `12` | Desktops; full owner/admin sidebars |
| `2xl` | `1440px` | `1320px` | `12` | Wide monitors; capped line length (`65–75ch` for prose) |

---

## 6. Accessibility Standards

1. **WCAG 2.2 AA Contrast:** `>= 4.5:1` for normal text, `>= 3:1` for large text (`>= 18pt` / ~`24px` regular or `>= 14pt` / ~`18.67px` bold) and UI boundaries/icons.
2. **Keyboard Navigation:** All interactive elements (slots, filters, dropdowns, modals, map controls) reachable via `Tab`/`Shift+Tab`, `Enter`/`Space`, and `Escape`.
3. **Focus Visibility:** Never remove focus outlines; always show `--focus-ring` on `:focus-visible`.
4. **Reduced Motion:** Respect `@media (prefers-reduced-motion: reduce)` by disabling non-essential transitions.
5. **Bilingual Semantics:** Set `<html lang="en">` or `<html lang="bn">` dynamically; ensure form labels, ARIA attributes, and error messages are localized.
