/**
 * PlayFinder AI — Design System Tokens (Phase 1.3, Milestone 2)
 * Source of truth: docs/design/DESIGN_SYSTEM.md
 */

export const BRAND_COLORS = {
  primary: "#174C3C",
  primaryHover: "#10372B",
  primarySubtle: "#EBF3F0",
  accent: "#B7D86A",
  accentSubtle: "#F2F7E4",
  bgCanvas: "#F7F8F5",
  bgSurface: "#FFFFFF",
  bgSurfaceMuted: "#EFF2EC",
} as const;

export const NEUTRAL_COLORS = {
  textPrimary: "#202824",
  /** Default secondary body text (WCAG AA >= 4.5:1 on canvas & surface) */
  textSecondary: "#56605B",
  /** Restricted to large text (>=18pt regular / >=14pt bold), icons (>=3:1), and decorative uses */
  textMuted: "#747D78",
  textInverse: "#FFFFFF",
  borderSubtle: "#DCE1DA",
  borderStrong: "#B8C2B5",
} as const;

export const SEMANTIC_COLORS = {
  success: { text: "#14532D", surface: "#ECFDF3", border: "#A7F3D0" },
  warning: { text: "#854D0E", surface: "#FEF9C3", border: "#FDE047" },
  error: { text: "#991B1B", surface: "#FEF2F2", border: "#FECACA" },
  info: { text: "#1E40AF", surface: "#EFF6FF", border: "#BFDBFE" },
  unavailable: { text: "#4B5563", surface: "#F3F4F6", border: "#D1D5DB" },
} as const;

export const FONT_FALLBACK_STACKS = {
  banglaFallbacks: [
    "Hind Siliguri",
    "Kalpurush",
    "SolaimanLipi",
    "Vrinda",
    "system-ui",
    "-apple-system",
    "sans-serif",
  ],
} as const;

export const RADII = {
  xs: "4px",
  sm: "6px",
  md: "8px",
  lg: "12px",
  full: "9999px",
} as const;

export const SHADOWS = {
  none: "none",
  xs: "0 1px 2px rgba(23, 76, 60, 0.05)",
  sm: "0 2px 6px rgba(32, 40, 36, 0.06)",
  md: "0 8px 20px rgba(32, 40, 36, 0.08)",
} as const;

export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1440,
} as const;
