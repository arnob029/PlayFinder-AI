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
import { GlobalHeader } from "@/components/navigation/GlobalHeader";
import { Footer } from "@/components/navigation/Footer";
import "../globals.css";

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
  description: "PlayFinder AI — Sports Facility Discovery & Match Platform",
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
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${manrope.variable} ${inter.variable} ${notoSansBengali.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-bg-canvas text-text-primary antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <MockAuthProvider>
            <GlobalHeader />
            {children}
            <Footer />
          </MockAuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
