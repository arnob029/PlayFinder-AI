import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BRAND_COLORS,
  NEUTRAL_COLORS,
  SEMANTIC_COLORS,
} from "@/styles/tokens";

function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = hexToRelativeLuminance(hexA);
  const lumB = hexToRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("M2 Design Tokens & WCAG 2.2 AA Compliance", () => {
  it("meets >= 4.5:1 contrast for primary and secondary text on canvas and surface", () => {
    expect(
      contrastRatio(NEUTRAL_COLORS.textPrimary, BRAND_COLORS.bgCanvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(NEUTRAL_COLORS.textPrimary, BRAND_COLORS.bgSurface),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(NEUTRAL_COLORS.textSecondary, BRAND_COLORS.bgCanvas),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(NEUTRAL_COLORS.textSecondary, BRAND_COLORS.bgSurface),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("enforces muted text restriction (>= 3:1 for large text/icons, < 4.5:1 on canvas)", () => {
    const mutedOnCanvas = contrastRatio(
      NEUTRAL_COLORS.textMuted,
      BRAND_COLORS.bgCanvas,
    );
    expect(mutedOnCanvas).toBeGreaterThanOrEqual(3.0);
    expect(mutedOnCanvas).toBeLessThan(4.5);
  });

  it("meets >= 4.5:1 contrast for accent background paired with dark text and inverse text on primary/error", () => {
    expect(
      contrastRatio(BRAND_COLORS.primary, BRAND_COLORS.accent),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(NEUTRAL_COLORS.textPrimary, BRAND_COLORS.accent),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(NEUTRAL_COLORS.textInverse, BRAND_COLORS.primary),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrastRatio(NEUTRAL_COLORS.textInverse, SEMANTIC_COLORS.error.text),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("meets >= 4.5:1 contrast for all semantic status text/surface pairs", () => {
    for (const pair of Object.values(SEMANTIC_COLORS)) {
      expect(contrastRatio(pair.text, pair.surface)).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it("defines Bangla typography, focus-visible, and reduced-motion rules in globals.css", () => {
    const cssPath = path.resolve(
      import.meta.dirname,
      "../../app/globals.css",
    );
    const css = fs.readFileSync(cssPath, "utf8");

    expect(css).toContain('@import "tailwindcss";');
    expect(css).toContain("@theme inline");
    expect(css).toContain(":lang(bn)");
    expect(css).toContain("letter-spacing: 0em;");
    expect(css).toContain("font-synthesis: none;");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("prefers-reduced-motion: reduce");
  });
});
