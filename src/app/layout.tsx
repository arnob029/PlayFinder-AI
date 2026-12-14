import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "PlayFinder AI",
    template: "%s | PlayFinder AI",
  },
  description:
    "Discover sports facilities, book turfs, find players and organize matches with PlayFinder AI.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang={await getLocale()}>
      <body className="bg-bg-canvas text-text-primary antialiased">
        {children}
      </body>
    </html>
  );
}
