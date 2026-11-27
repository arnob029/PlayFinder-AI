import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enCommon from "../../../messages/en/common.json";
import bnCommon from "../../../messages/bn/common.json";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { LocaleHomeContent } from "@/components/i18n/LocaleHomeContent";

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

  it("renders translated English shell content and switches to Bangla while preserving route", () => {
    render(
      <NextIntlClientProvider locale="en" messages={{ common: enCommon }}>
        <LocaleHomeContent />
        <LanguageSwitcher />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole("heading", { name: "PlayFinder AI" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Bilingual foundation (English & Bangla) — Phase 1.3 Milestone 3"),
    ).toBeInTheDocument();

    const enButton = screen.getByRole("button", { name: "Switch language to English" });
    const bnButton = screen.getByRole("button", { name: "Switch language to Bangla" });

    expect(enButton).toHaveAttribute("aria-pressed", "true");
    expect(bnButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(bnButton);
    expect(document.cookie).toContain("playfinder_locale=bn");
    expect(replaceMock).toHaveBeenCalledWith("/bn/discover/dhaka/dhaka/dhanmondi");
  });

  it("renders Bangla shell content and switches to English preserving nested route", () => {
    render(
      <NextIntlClientProvider locale="bn" messages={{ common: bnCommon }}>
        <LocaleHomeContent />
        <LanguageSwitcher />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByText("দ্বিভাষিক ভিত্তি (ইংরেজি ও বাংলা) — ধাপ ১.৩ মাইলস্টোন ৩"),
    ).toBeInTheDocument();

    const enButton = screen.getByRole("button", { name: "ভাষা ইংরেজিতে পরিবর্তন করুন" });
    fireEvent.click(enButton);

    expect(document.cookie).toContain("playfinder_locale=en");
    expect(replaceMock).toHaveBeenCalledWith("/en/discover/dhaka/dhaka/dhanmondi");
  });
});
