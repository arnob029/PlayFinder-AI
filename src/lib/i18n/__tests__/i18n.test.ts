import { createTranslator, type AbstractIntlMessages } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  I18N_NAMESPACES,
  isValidLocale,
  parseAcceptLanguage,
  resolvePreferredLocale,
} from "@/lib/i18n/config";
import {
  formatBdtFromPaisa,
  formatDate,
  formatDateTime,
  formatNumber,
  formatTime,
} from "@/lib/i18n/formatters";
import { loadMessages } from "@/lib/i18n/messages";
import {
  buildLocaleSwitchHref,
  stripLocalePrefix,
} from "@/lib/i18n/switch-href";
import { buildLocaleAlternates, NOINDEX_ROBOTS } from "@/lib/seo/metadata";

function flattenKeys(
  obj: Record<string, unknown>,
  prefix = "",
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(out, flattenKeys(value as Record<string, unknown>, fullKey));
    } else {
      out[fullKey] = String(value);
    }
  }
  return out;
}

describe("M3 Locale Detection & Persistence Priority", () => {
  it("prioritizes valid playfinder_locale cookie over Accept-Language", () => {
    expect(
      resolvePreferredLocale({
        cookieLocale: "en",
        acceptLanguageHeader: "bn-BD,bn;q=0.9",
      }),
    ).toBe("en");
  });

  it("uses Accept-Language on first visit when cookie is absent or invalid", () => {
    expect(
      resolvePreferredLocale({
        cookieLocale: undefined,
        acceptLanguageHeader: "en-US,en;q=0.9,bn;q=0.5",
      }),
    ).toBe("en");

    expect(
      resolvePreferredLocale({
        cookieLocale: "fr",
        acceptLanguageHeader: "bn-BD,bn;q=0.9,en;q=0.8",
      }),
    ).toBe("bn");
  });

  it("falls back to Bangla (bn) when neither cookie nor Accept-Language matches", () => {
    expect(
      resolvePreferredLocale({
        cookieLocale: null,
        acceptLanguageHeader: "fr-FR,es;q=0.8",
      }),
    ).toBe("bn");
    expect(parseAcceptLanguage(undefined)).toBeNull();
    expect(isValidLocale("invalid")).toBe(false);
  });
});

describe("M3 Route Preservation & Locale Switching", () => {
  it("preserves nested dynamic routes and query parameters when switching locale", () => {
    expect(stripLocalePrefix("/bn/matches/match-42")).toBe("/matches/match-42");
    expect(stripLocalePrefix("/en")).toBe("/");

    expect(
      buildLocaleSwitchHref({
        pathname: "/bn/discover/dhaka/dhaka/gulshan",
        search: "?sport=football&sort=rating",
        targetLocale: "en",
      }),
    ).toEqual({
      pathname: "/en/discover/dhaka/dhaka/gulshan",
      query: { sport: "football", sort: "rating" },
    });
  });

  it("safely falls back to bn on invalid target locale without redirect loops", () => {
    expect(
      buildLocaleSwitchHref({
        pathname: "/en/players/rafiq",
        search: "",
        targetLocale: "de",
      }),
    ).toEqual({ pathname: "/bn/players/rafiq" });
  });
});

describe("M3 Translation Namespaces, Key Parity & ICU Formatting", () => {
  it("loads all 11 namespaces for en and bn with 100% key parity", async () => {
    const enMessages = await loadMessages("en");
    const bnMessages = await loadMessages("bn");

    expect(Object.keys(enMessages)).toEqual([...I18N_NAMESPACES]);
    expect(Object.keys(bnMessages)).toEqual([...I18N_NAMESPACES]);

    for (const ns of I18N_NAMESPACES) {
      const enFlat = flattenKeys(enMessages[ns]);
      const bnFlat = flattenKeys(bnMessages[ns]);
      expect(Object.keys(bnFlat).sort()).toEqual(Object.keys(enFlat).sort());
    }
  });

  it("supports ICU pluralization and interpolation in both locales", async () => {
    const enMessages = await loadMessages("en");
    const bnMessages = await loadMessages("bn");

    const tEnMatches = createTranslator({
      locale: "en",
      messages: enMessages as AbstractIntlMessages,
      namespace: "matches",
    }) as (key: string, values?: Record<string, string | number>) => string;
    const tBnMatches = createTranslator({
      locale: "bn",
      messages: bnMessages as AbstractIntlMessages,
      namespace: "matches",
    }) as (key: string, values?: Record<string, string | number>) => string;

    expect(tEnMatches("discovery.card_slots", { count: 1 })).toBe(
      "1 spot remaining",
    );
    expect(tEnMatches("discovery.card_slots", { count: 3 })).toBe(
      "3 spots remaining",
    );
    expect(tBnMatches("discovery.card_slots", { count: 3 })).toBe(
      "৩টি আসন বাকি",
    );
  });
});

describe("M3 Date, Time, Number & BDT Currency Formatting", () => {
  it("converts UTC timestamps to Asia/Dhaka and custom facility IANA timezones", () => {
    const utcTimestamp = "2026-11-27T08:30:00.000Z"; // 2:30 PM in Asia/Dhaka (UTC+6)

    expect(formatDate(utcTimestamp, "en")).toContain("2026");
    expect(formatTime(utcTimestamp, "en")).toContain("2:30");
    expect(formatDateTime(utcTimestamp, "bn")).toContain("২:৩০");

    // Facility in UTC should display 8:30 AM rather than 2:30 PM
    expect(formatTime(utcTimestamp, "en", { timeZone: "UTC" })).toContain(
      "8:30",
    );
  });

  it("formats numbers and BDT currency from paisa using Intl.NumberFormat", () => {
    expect(formatNumber(12500, "en")).toBe("12,500");
    expect(formatNumber(12500, "bn")).toBe("১২,৫০০");

    const enBdt = formatBdtFromPaisa(150000, "en");
    const bnBdt = formatBdtFromPaisa(150000, "bn");

    expect(enBdt).toContain("1,500");
    expect(enBdt).toMatch(/৳|BDT/);
    expect(bnBdt).toContain("১,৫০০");
    expect(bnBdt).toContain("৳");
  });
});

describe("M3 SEO Alternates & Metadata", () => {
  it("builds canonical and hreflang alternates for /bn and /en", () => {
    const alts = buildLocaleAlternates("/facilities/turf-arena", "en");
    expect(alts.canonical).toBe("https://playfinder.app/en/facilities/turf-arena");
    expect(alts.languages).toEqual({
      bn: "https://playfinder.app/bn/facilities/turf-arena",
      en: "https://playfinder.app/en/facilities/turf-arena",
      "x-default": "https://playfinder.app/bn/facilities/turf-arena",
    });
    expect(NOINDEX_ROBOTS).toEqual({ index: false, follow: false });
  });
});
