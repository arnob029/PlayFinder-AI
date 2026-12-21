import type { Metadata } from "next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";

import {
  Inter,
  JetBrains_Mono,
  Manrope,
  Noto_Sans_Bengali,
} from "next/font/google";

import { notFound } from "next/navigation";

import { routing } from "@/lib/i18n/routing";
import { MockAuthProvider } from "@/lib/auth/MockAuthContext";
import { isFixtureMode } from "@/lib/supabase/config";
import { getAccountSession } from "@/lib/auth/account-session";
import { GuestAccessBoundary } from "@/components/auth/GuestAccessBoundary";
import { getAvatarUrls } from "@/lib/auth/avatars";
import { PlatformStoreProvider } from "@/lib/data/PlatformStoreContext";

import { GlobalHeader } from "@/components/navigation/GlobalHeader";
import { PageBackButton } from "@/components/navigation/PageBackButton";
import { Footer } from "@/components/navigation/Footer";
import { AuthNotice } from "@/components/auth/AuthNotice";
import { HtmlLangSync } from "@/components/i18n/HtmlLangSync";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-manrope",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-noto-sans-bengali",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "PlayFinder AI",
  description:
    "PlayFinder AI - Sports Facility Discovery & Match Platform",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const fixtureMode = isFixtureMode();
  const [messages, accountSession] = await Promise.all([
    getMessages(),
    fixtureMode ? undefined : getAccountSession(),
  ]);
  const avatarUrl = accountSession?.isAuthenticated && accountSession.username
    ? (await getAvatarUrls([accountSession.username])).get(accountSession.username) ?? null : null;

  const page = <GuestAccessBoundary><HtmlLangSync locale={locale} /><GlobalHeader /><PageBackButton />{children}<Footer /><AuthNotice /></GuestAccessBoundary>;

  return (
    <div
      lang={locale}
      className={`${manrope.variable} ${inter.variable} ${notoSansBengali.variable} ${jetbrainsMono.variable}`}
    >
      <NextIntlClientProvider locale={locale} messages={messages}>
        <MockAuthProvider accountSession={accountSession ? { ...accountSession, avatarUrl } : undefined}>
          {fixtureMode ? <PlatformStoreProvider>{page}</PlatformStoreProvider> : page}
        </MockAuthProvider>
      </NextIntlClientProvider>
    </div>
  );
}
