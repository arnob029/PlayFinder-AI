import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enCommon from "../../../messages/en/common.json";
import bnCommon from "../../../messages/bn/common.json";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { LocaleHomeContent } from "@/components/i18n/LocaleHomeContent";
import type { FacilitySummary } from "@/lib/data/contracts";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/bn/discover/dhaka/dhaka/dhanmondi",
  useRouter: () => ({ replace: replaceMock }),
}));

describe("M3 Shell & LanguageSwitcher Component", () => {
  beforeEach(() => {
    replaceMock.mockReset();
    document.cookie = "playfinder_locale=; Path=/; Max-Age=0";
  });

  it.each([
    { locale: "en", common: enCommon },
    { locale: "bn", common: bnCommon },
  ] as const)("labels only fixture listings as demo data on the $locale home page", ({ locale, common }) => {
    const facility: FacilitySummary = {
      facilityId: "synthetic-featured-facility",
      slug: "synthetic-featured-facility",
      name: "Synthetic Featured Facility",
      ownerId: null,
      area: "Test Area",
      district: "Test District",
      division: "Test Division",
      sports: ["football"],
      amenities: [],
      verifiedType: "commercial_turf",
      verificationStatus: "active",
      ratingAvg: null,
      priceFrom: null,
      currency: "BDT",
      imageUrl: null,
    };

    const home = (fixtureMode: boolean) => (
      <NextIntlClientProvider locale={locale} messages={{ common }}>
        <LocaleHomeContent featuredFacilities={[facility]} mockContact={fixtureMode} />
      </NextIntlClientProvider>
    );
    const { rerender } = render(home(false));

    expect(screen.getByRole("heading", { name: facility.name })).toBeInTheDocument();
    expect(screen.getByText(common.home.featured_connected_description)).toBeInTheDocument();
    expect(screen.queryByText(common.home.demo_label)).not.toBeInTheDocument();
    expect(screen.queryByText(common.home.featured_description)).not.toBeInTheDocument();

    rerender(home(true));

    expect(screen.getByText(common.home.demo_label)).toBeInTheDocument();
    expect(screen.getByText(common.home.featured_description)).toBeInTheDocument();
  });

  it("renders translated English home content and switches to Bangla while preserving route", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ common: enCommon }}>
        <LocaleHomeContent featuredFacilities={[]} />
        <LanguageSwitcher />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole("heading", {
        name: enCommon.home.hero_title,
      }),
    ).toBeInTheDocument();

    const enButton = screen.getByRole("button", {
      name: "Switch language to English",
    });

    const bnButton = screen.getByRole("button", {
      name: "Switch language to Bangla",
    });

    expect(enButton).toHaveAttribute("aria-pressed", "true");
    expect(bnButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(bnButton);

    expect(document.cookie).toContain("playfinder_locale=bn");

    expect(replaceMock).toHaveBeenCalledWith(
      "/bn/discover/dhaka/dhaka/dhanmondi",
    );
  });

  it("renders Bangla home content and switches to English preserving nested route", () => {
    render(
      <NextIntlClientProvider locale="bn" messages={{ common: bnCommon }}>
        <LocaleHomeContent featuredFacilities={[]} />
        <LanguageSwitcher />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole("heading", {
        name: bnCommon.home.hero_title,
      }),
    ).toBeInTheDocument();

    const enButton = screen.getByRole("button", {
      name: "ভাষা ইংরেজিতে পরিবর্তন করুন",
    });

    fireEvent.click(enButton);

    expect(document.cookie).toContain("playfinder_locale=en");

    expect(replaceMock).toHaveBeenCalledWith(
      "/en/discover/dhaka/dhaka/dhanmondi",
    );
  });
});
