"use client";

import * as React from "react";
import { PlayerInitials } from "@/components/ui/SportsHero";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";
import { stripLocalePrefix } from "@/lib/i18n/switch-href";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { MobileDrawer } from "./MobileDrawer";

interface NavLink {
  labelKey: string;
  href: string;
}

const PUBLIC_NAV_LINKS: NavLink[] = [
  { labelKey: "home", href: "/" },
  { labelKey: "discover", href: "/discover" },
  { labelKey: "players", href: "/players" },
  { labelKey: "matches", href: "/matches" },
  { labelKey: "events", href: "/events" },
  { labelKey: "about", href: "/about" },
];

export function GlobalHeader() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("common");
  const pathname = usePathname();
  const { session, logout } = useMockAuth();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const handleCloseDrawer = React.useCallback(() => setDrawerOpen(false), []);

  const cleanPath = stripLocalePrefix(pathname);

  function isActive(href: string): boolean {
    if (href === "/") return cleanPath === "/";
    return cleanPath === href || cleanPath.startsWith(`${href}/`);
  }

  function localePath(href: string): string {
    return `/${locale}${href}`;
  }

  const isAdmin =
    session.role === "super_admin";

  return (
    <>
      <header
        className="sticky top-0 z-50 border-b border-white/10 bg-brand-primary text-text-inverse shadow-sm"
        role="banner"
      >
        <div className="mx-auto flex h-14 items-center justify-between px-4 lg:h-16 lg:px-6">
          {/* Left: Hamburger (mobile) + Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t("aria.open_menu")}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm text-text-inverse hover:bg-white/10 lg:hidden"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <Link
              href={localePath("/")}
              className="inline-flex items-center gap-2 text-h3 font-bold text-text-inverse no-underline"
            >
              <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-accent text-sm text-brand-primary">&#9917;</span>
              {t("brand_name")}
            </Link>
          </div>

          {/* Center: Desktop Nav Links */}
          <nav
            aria-label={t("aria.main_navigation")}
            className="hidden lg:flex lg:items-center lg:gap-1"
          >
            {!isAdmin &&
              PUBLIC_NAV_LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={localePath(link.href)}
                    aria-current={active ? "page" : undefined}
                    className={`relative px-3 py-2 text-[15px] font-medium no-underline transition-colors ${
                      active
                        ? "text-brand-accent after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-brand-accent"
                        : "text-text-inverse/90 hover:text-brand-accent"
                    }`}
                  >
                    {t(`nav.${link.labelKey}`)}
                  </Link>
                );
              })}
          </nav>

          {/* Right: Actions */}
          <div className="flex items-center gap-2">
            <LanguageSwitcher />

            {!session.isAuthenticated ? (
              <div className="hidden items-center gap-2 lg:flex">
                <Link
                  href={localePath("/login")}
                  className="inline-flex min-h-[40px] items-center rounded-full bg-brand-accent px-5 text-sm font-semibold text-brand-primary no-underline shadow-xs transition-colors hover:brightness-95"
                >
                  {t("nav.login")}
                </Link>
                <Link
                  href={localePath("/register")}
                  className="inline-flex min-h-[40px] items-center rounded-full border border-white/40 px-5 text-sm font-semibold text-text-inverse no-underline transition-colors hover:bg-white/10"
                >
                  {t("nav.signup")}
                </Link>
              </div>
            ) : (
              <div className="hidden items-center gap-2 lg:flex">
                <PlayerInitials name={session.displayName ?? ""} avatarUrl={session.avatarUrl} />
                <Link
                  href={localePath(
                    session.role === "player"
                      ? "/dashboard/notifications"
                      : getDashboardPath(session.role),
                  )}
                  aria-label={t("aria.notification_bell")}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-sm text-text-inverse transition-colors hover:bg-white/10"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                  </svg>
                </Link>
                <Link
                  href={localePath(getDashboardPath(session.role))}
                  className="inline-flex min-h-[40px] items-center rounded-full bg-brand-accent px-5 text-sm font-semibold text-brand-primary no-underline shadow-xs transition-colors hover:brightness-95"
                >
                  {t(`nav.${getDashboardLabelKey(session.role)}`)}
                </Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="inline-flex min-h-[40px] items-center rounded-sm px-3 text-sm font-medium text-text-inverse transition-colors hover:bg-white/10"
                >
                  {t("nav.logout")}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <MobileDrawer open={drawerOpen} onClose={handleCloseDrawer} />
    </>
  );
}

function getDashboardPath(
  role: string,
): string {
  switch (role) {
    case "owner":
      return "/owner/dashboard";
    case "super_admin":
      return "/admin/dashboard";
    default:
      return "/dashboard";
  }
}

function getDashboardLabelKey(role: string): string {
  switch (role) {
    case "owner":
      return "owner_dashboard";
    case "super_admin":
      return "admin_dashboard";
    default:
      return "dashboard";
  }
}
