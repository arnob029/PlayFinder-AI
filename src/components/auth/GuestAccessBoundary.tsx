"use client";

import { useState, type ReactNode, type MouseEvent } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { isProtectedPath } from "@/lib/auth/protected-path";
import { safeReturnPath } from "@/lib/auth/return-path";
import { Modal } from "@/components/ui/Modal";

export function GuestAccessBoundary({ children }: { children: ReactNode }) {
  const { session } = useMockAuth();
  const locale = useLocale();
  const t = useTranslations("auth");
  const [destination, setDestination] = useState<string | null>(null);
  function intercept(event: MouseEvent<HTMLDivElement>) {
    if (session.isAuthenticated || event.defaultPrevented || !(event.target instanceof Element)) return;
    const link = event.target.closest("a[href]");
    if (!link) return;
    const url = new URL(link.getAttribute("href")!, window.location.href);
    if (url.origin !== window.location.origin || !isProtectedPath(url.pathname)) return;
    event.preventDefault();
    setDestination(safeReturnPath(url.pathname + url.search + url.hash));
  }
  const query = destination ? `?next=${encodeURIComponent(destination)}` : "";
  return <div onClickCapture={intercept}>
    {children}
    <Modal open={destination !== null} onClose={() => setDestination(null)} title={t("guest.title")} closeLabel={t("guest.close")}>
      <p className="text-text-secondary">{t("guest.message")}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={`/${locale}/login${query}`} className="sports-action">{t("login.submit")}</Link>
        <Link href={`/${locale}/register${query}`} className="inline-flex min-h-11 items-center rounded-lg border border-border-strong px-4 font-semibold">{t("register.page_title")}</Link>
      </div>
    </Modal>
  </div>;
}
