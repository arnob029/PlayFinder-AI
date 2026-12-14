"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";
import { stripLocalePrefix } from "@/lib/i18n/switch-href";
import { useMockAuth } from "@/lib/auth/MockAuthContext";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function MobileDrawer({ open, onClose }: MobileDrawerProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("common");
  const pathname = usePathname();
  const { session, logout } = useMockAuth();
  const drawerRef = React.useRef<HTMLDivElement | null>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);
  const onCloseRef = React.useRef(onClose);

  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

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

  // Focus trap and keyboard handling
  React.useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const drawer = drawerRef.current;
    if (drawer) {
      const focusables =
        drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0]?.focus();
      } else {
        drawer.focus();
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }

      if (e.key === "Tab" && drawer) {
        const focusables = Array.from(
          drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );

        if (focusables.length === 0) {
          e.preventDefault();
          drawer.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !drawer.contains(document.activeElement)
          ) {
            e.preventDefault();
            last?.focus();
          }
        } else if (
          document.activeElement === last ||
          !drawer.contains(document.activeElement)
        ) {
          e.preventDefault();
          first?.focus();
        }
      }
    }

    // Prevent body scroll when drawer is open and restore previous value on cleanup
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleViewportChange() {
      if (window.innerWidth >= 1024) onCloseRef.current();
    }
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleViewportChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleViewportChange);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] lg:hidden">
      {/* Overlay */}
      <div
        data-testid="drawer-backdrop"
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-text-primary/40"
      />

      {/* Drawer panel */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("aria.mobile_drawer")}
        tabIndex={-1}
        className="fixed inset-y-0 left-0 z-10 flex w-[80vw] max-w-[320px] flex-col bg-bg-surface shadow-md motion-safe:animate-slide-in-left"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <span className="text-h3 font-bold text-brand-primary">
            {t("brand_name")}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("aria.close_drawer")}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-sm text-text-primary hover:bg-bg-surface-muted"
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
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          className="flex-1 overflow-y-auto px-4 py-4"
          aria-label={t("aria.main_navigation")}
        >
          <ul className="flex flex-col gap-1">
            {!isAdmin && (
              <>
                <DrawerNavLink
                  href={localePath("/")}
                  active={isActive("/")}
                  onClick={onClose}
                >
                  {t("nav.home")}
                </DrawerNavLink>

                <DrawerNavLink
                  href={localePath("/discover")}
                  active={isActive("/discover")}
                  onClick={onClose}
                >
                  {t("nav.discover")}
                </DrawerNavLink>

                <DrawerNavLink
                  href={localePath("/players")}
                  active={isActive("/players")}
                  onClick={onClose}
                >
                  {t("nav.players")}
                </DrawerNavLink>

                <DrawerNavLink
                  href={localePath("/matches")}
                  active={isActive("/matches")}
                  onClick={onClose}
                >
                  {t("nav.matches")}
                </DrawerNavLink>

                <DrawerNavLink href={localePath("/events")} active={isActive("/events")} onClick={onClose}>
                  {t("nav.events")}
                </DrawerNavLink>

                <DrawerNavLink
                  href={localePath("/about")}
                  active={isActive("/about")}
                  onClick={onClose}
                >
                  {t("nav.about")}
                </DrawerNavLink>
              </>
            )}

            {session.isAuthenticated && (
              <>
                <li className="mt-3 border-t border-border-subtle pt-3">
                  <Link
                    href={localePath(getDashboardPath(session.role))}
                    onClick={onClose}
                    className={`block min-h-[44px] rounded-sm px-3 py-2.5 text-[15px] font-medium no-underline transition-colors ${
                      isActive(getDashboardPath(session.role))
                        ? "bg-brand-primary-subtle text-brand-primary"
                        : "text-text-primary hover:bg-bg-surface-muted"
                    }`}
                  >
                    {t(
                      `nav.${getDashboardLabelKey(session.role)}`,
                    )}
                  </Link>
                </li>

                {session.role === "player" && (
                  <DrawerNavLink
                    href={localePath(`/players/${session.username}`)}
                    active={isActive(`/players/${session.username}`)}
                    onClick={onClose}
                  >
                    {t("nav.my_profile")}
                  </DrawerNavLink>
                )}
              </>
            )}
          </ul>
        </nav>

        {/* Bottom section */}
        <div className="border-t border-border-subtle px-4 py-4">
          {!session.isAuthenticated ? (
            <div className="flex flex-col gap-2">
              <Link
                href={localePath("/login")}
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-brand-primary px-4 text-sm font-medium text-brand-primary no-underline transition-colors hover:bg-brand-primary-subtle"
              >
                {t("nav.login")}
              </Link>

              <Link
                href={localePath("/register")}
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-brand-primary px-4 text-sm font-medium text-text-inverse no-underline transition-colors hover:bg-brand-primary-hover"
              >
                {t("nav.signup")}
              </Link>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                logout();
                onClose();
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-sm px-4 text-sm font-medium text-text-primary transition-colors hover:bg-bg-surface-muted"
            >
              {t("nav.logout")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function DrawerNavLink({
  href,
  active,
  onClick,
  children,
}: {
  href: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={`block min-h-[44px] rounded-sm px-3 py-2.5 text-[15px] font-medium no-underline transition-colors ${
          active
            ? "bg-brand-primary-subtle text-brand-primary"
            : "text-text-primary hover:bg-bg-surface-muted"
        }`}
      >
        {children}
      </Link>
    </li>
  );
}

function getDashboardPath(role: string): string {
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
