# PlayFinder AI — Foundational Component Specifications (Phase 1.1)

> **Status:** Drafted for Phase 1.1 review and verification.
> **Reference:** Uses tokens defined in [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

---

## 1. Buttons

| Variant | Background | Text | Border | Hover | Usage |
|---|---|---|---|---|---|
| **Primary** | `#174C3C` | `#FFFFFF` | None | `#10372B` | Main page/form CTAs (Book Slot, Create Match, Save) |
| **Secondary** | `#FFFFFF` | `#174C3C` | `1px solid #174C3C` | `#EBF3F0` | Supporting actions (Compare, View Details, Filter) |
| **Accent** | `#B7D86A` | `#174C3C` | None | `#A6C957` | Highlighted sports-ecosystem CTAs (Find Teammates) |
| **Ghost** | `transparent` | `#202824` | None | `#EFF2EC` | Toolbar actions, table row actions, cancel links |
| **Destructive** | `#991B1B` | `#FFFFFF` | None | `#7F1D1D` | Cancel booking, delete listing, ban/reject actions |

- **Sizes:** `sm` (`36px` height, desktop dense tables), `md` (`40px` height, default), `lg` (`44px` height, mobile-first primary CTAs).
- **States:** Clear `:focus-visible` ring, disabled (`opacity: 0.5`, `cursor: not-allowed`), loading spinner preserving button width.

---

## 2. Inputs & Forms

- **Height:** `44px` on mobile / `40px` on desktop (`--radius-sm: 6px`).
- **Border:** `1px solid #B8C2B5` default; `2px solid #174C3C` on focus; `1px solid #991B1B` with `#FEF2F2` subtle tint on error.
- **Labels:** Always visible above the input (`14px`, `#202824`, weight `500`) — never rely on placeholders alone.
- **Helper & Error Text:** `12px` below input; errors prefixed with an icon + clear message in `#991B1B` (do not rely on color alone).
- **Bilingual Support:** Form layouts must accommodate longer Bangla labels without wrapping or overflowing.

---

## 3. Navigation & Role-Based Chrome

| Role / Surface | Navigation Pattern | Key Elements |
|---|---|---|
| **Public & Player** | Top horizontal bar (`64px` height, `#FFFFFF`, `1px` bottom border `#DCE1DA`) + mobile drawer | Logo, Discover, Matches, Language switcher (`EN / বাংলা`), Notifications bell, Profile/Login |
| **Turf Owner (`/owner/dashboard`)** | Left sidebar (`240px` collapsible) + top utility bar | Facility switcher (multi-facility support), Calendar & Bookings, Slots & Pricing, Promotions, Analytics |
| **Admin (`/admin/dashboard`)** | Compact left sidebar (`240px`) + high-density top bar | Verification Queue, Misconduct Reports, Appeals, Match Disputes, Users, System Analytics, Audit Logs |

---

## 4. Booking Slot & Status Components

### 4.1 Interactive Slot States (Module D)

| State | Visual Treatment | Interactive? |
|---|---|---|
| **Available** | `#FFFFFF` bg, `1px solid #DCE1DA`, price in `tabular-nums`, hover `#EBF3F0` + `#174C3C` border | Yes (selectable) |
| **Selected** | `#174C3C` bg, `#FFFFFF` text, checkmark icon | Yes (deselectable) |
| **Pending (Request Mode)** | `#FEF9C3` bg, `#854D0E` text, `1px solid #FDE047` | No (or marked awaiting approval) |
| **Booked / Confirmed** | `#F3F4F6` bg, `#4B5563` text, strikethrough or lock icon | No |
| **Blocked (Owner)** | `#EFF2EC` bg with subtle diagonal/muted label, `#4B5563` text | No |

### 4.2 Status Badges

Use `--radius-xs` (`4px`) or `--radius-sm` (`6px`) with semantic tint + border + text from `DESIGN_SYSTEM.md` Section 2.3. Always include text label (never color dot alone).

---

## 5. Cards, Lists & Tables

- **Facility Discovery:** Support both **List/Split-Map** layout (horizontal list rows on desktop, compact cards on mobile) and **Verified Commercial Turf vs. Public Playground** visual badge distinction.
- **Owner & Admin Tables:** Flat `#FFFFFF` container with `1px solid #DCE1DA` border (`--radius-md`), `#EFF2EC` sticky header, `48px` row height, `tabular-nums` for numbers/dates/prices, horizontal scroll wrapper on mobile.
- **No Card Monoculture:** Use structured tables for queues/bookings, split panes for discovery, and clean sectioned profiles for player reputation.

---

## 6. Cross-Role Consistency Rules

1. **Shared Tokens:** Player, Owner, and Admin interfaces all use the exact same `#174C3C` / `#F7F8F5` / `#202824` token set.
2. **Density Scaling:** Public/Player pages use generous spacing (`24–32px` section gaps); Owner/Admin dashboards use tighter operational spacing (`12–16px` gaps) without changing font families or status colors.
3. **Privacy by Design:** Public Player Profile components never render email, phone, or exact home address fields.
