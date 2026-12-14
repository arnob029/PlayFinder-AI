"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/lib/i18n/config";
import { stripLocalePrefix } from "@/lib/i18n/switch-href";
import { useMockAuth } from "@/lib/auth/MockAuthContext";
import { MOCK_OWNER_DASHBOARD_BY_FACILITY } from "@/lib/data/mocks/dashboards.mock";

interface SidebarItem {
  labelKey: string;
  anchor: string;
  /** Optional override path (e.g. player's public profile `/players/[username]`) */
  absolutePath?: string;
}

function getPlayerSidebarItems(username: string | null): SidebarItem[] {
  return [
    { labelKey: "overview", anchor: "" },
    { labelKey: "matches", anchor: "#matches" },
    { labelKey: "bookings", anchor: "#bookings" },
    { labelKey: "favourites", anchor: "#favourites" },
    { labelKey: "notifications", anchor: "#notifications" },
    {
      labelKey: "my_profile",
      anchor: "#profile",
      absolutePath: username ? `/players/${username}` : undefined,
    },
    { labelKey: "settings", anchor: "#settings" },
  ];
}

const OWNER_SIDEBAR_ITEMS: SidebarItem[] = [
  { labelKey: "overview", anchor: "" },
  { labelKey: "bookings", anchor: "#bookings" },
  { labelKey: "availability", anchor: "#availability" },
  { labelKey: "promotions", anchor: "#promotions" },
  { labelKey: "analytics", anchor: "#analytics" },
  { labelKey: "settings", anchor: "#settings" },
];

const SUPER_ADMIN_SIDEBAR_ITEMS: SidebarItem[] = [
  { labelKey: "overview", anchor: "" },
  { labelKey: "verification", anchor: "#facilities" },
  { labelKey: "reports", anchor: "#reports" },
  { labelKey: "users", anchor: "#users" },
  { labelKey: "appeals", anchor: "#appeals" },
  { labelKey: "audit_log", anchor: "#moderation-log" },
  { labelKey: "analytics", anchor: "#analytics" },
];

const MOCK_OWNER_FACILITIES =
  MOCK_OWNER_DASHBOARD_BY_FACILITY["mock-fac-1"].facilities;

export interface DashboardSidebarProps {
  connected?: boolean;
  selectedFacilityId?: string;
  onFacilityChange?: (facilityId: string) => void;
}

export function DashboardSidebar({
  connected = false,
  selectedFacilityId,
  onFacilityChange,
}: DashboardSidebarProps) {
  const locale = useLocale() as AppLocale;
  const tCommon = useTranslations("common");
  const { session } = useMockAuth();
  const pathname = usePathname();
  const cleanPath = stripLocalePrefix(pathname);
  const [internalFacilityId, setInternalFacilityId] = React.useState(
    MOCK_OWNER_FACILITIES[0]?.facilityId ?? "mock-fac-1",
  );

  const activeFacilityId = selectedFacilityId ?? internalFacilityId;

  function handleFacilitySelect(id: string) {
    if (onFacilityChange) {
      onFacilityChange(id);
    } else {
      setInternalFacilityId(id);
    }
  }

  const { items, namespace, basePath, showFacilitySwitcher } =
    getSidebarConfig(session.role, session.username, connected);

  const tNamespace = useTranslations(namespace);

  return (
    <aside
      aria-label={tCommon("aria.dashboard_sidebar")}
      className="hidden w-[240px] shrink-0 border-r border-border-subtle bg-bg-surface lg:block"
    >
      {/* Owner multi-facility switcher */}
      {showFacilitySwitcher && (
        <div className="border-b border-border-subtle p-4">
          <label
            htmlFor="facility-switcher"
            className="mb-1.5 block text-xs font-medium text-text-secondary"
          >
            {tNamespace("sidebar.facility_switcher")}
          </label>
          <select
            id="facility-switcher"
            value={activeFacilityId}
            onChange={(e) => handleFacilitySelect(e.target.value)}
            className="w-full min-h-[40px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm text-text-primary"
          >
            {MOCK_OWNER_FACILITIES.map((f) => (
              <option key={f.facilityId} value={f.facilityId}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Sidebar navigation */}
      <nav className="p-2">
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => {
            const href = item.absolutePath
              ? `/${locale}${item.absolutePath}`
              : `/${locale}${basePath}${item.anchor}`;
            const isItemActive =
              item.anchor === "" && !item.absolutePath
                ? cleanPath === basePath
                : false;

            return (
              <li key={item.labelKey}>
                <Link
                  href={href}
                  aria-current={isItemActive ? "page" : undefined}
                  className={`flex min-h-[40px] items-center rounded-sm px-4 py-2.5 text-sm font-medium no-underline transition-colors ${
                    isItemActive
                      ? "border-l-[3px] border-brand-primary bg-brand-primary-subtle text-brand-primary"
                      : "text-text-primary hover:bg-bg-surface-muted"
                  }`}
                >
                  {tNamespace(`sidebar.${item.labelKey}`)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

/** Responsive mobile tab strip for < lg breakpoints */
export function DashboardTabStrip({
  connected = false,
  selectedFacilityId,
  onFacilityChange,
}: DashboardSidebarProps) {
  const locale = useLocale() as AppLocale;
  const tCommon = useTranslations("common");
  const { session } = useMockAuth();
  const pathname = usePathname();
  const cleanPath = stripLocalePrefix(pathname);
  const [internalFacilityId, setInternalFacilityId] = React.useState(
    MOCK_OWNER_FACILITIES[0]?.facilityId ?? "mock-fac-1",
  );

  const activeFacilityId = selectedFacilityId ?? internalFacilityId;

  function handleFacilitySelect(id: string) {
    if (onFacilityChange) {
      onFacilityChange(id);
    } else {
      setInternalFacilityId(id);
    }
  }

  const { items, namespace, basePath, showFacilitySwitcher } =
    getSidebarConfig(session.role, session.username, connected);

  const tNamespace = useTranslations(namespace);

  return (
    <div className="border-b border-border-subtle bg-bg-surface lg:hidden">
      {/* Owner facility switcher for mobile */}
      {showFacilitySwitcher && (
        <div className="border-b border-border-subtle px-4 py-3">
          <select
            aria-label={tNamespace("sidebar.facility_switcher")}
            value={activeFacilityId}
            onChange={(e) => handleFacilitySelect(e.target.value)}
            className="w-full min-h-[44px] rounded-sm border border-border-strong bg-bg-surface px-3 text-sm text-text-primary"
          >
            {MOCK_OWNER_FACILITIES.map((f) => (
              <option key={f.facilityId} value={f.facilityId}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav
        aria-label={tCommon("aria.dashboard_sidebar")}
        className="overflow-x-auto"
      >
        <div className="flex min-w-max gap-0 px-2">
          {items.map((item) => {
            const href = item.absolutePath
              ? `/${locale}${item.absolutePath}`
              : `/${locale}${basePath}${item.anchor}`;
            const isItemActive =
              item.anchor === "" && !item.absolutePath
                ? cleanPath === basePath
                : false;

            return (
              <Link
                key={item.labelKey}
                href={href}
                aria-current={isItemActive ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center whitespace-nowrap px-3 py-2 text-sm font-medium no-underline transition-colors ${
                  isItemActive
                    ? "border-b-2 border-brand-primary text-brand-primary"
                    : "text-text-primary hover:text-brand-primary"
                }`}
              >
                {tNamespace(`sidebar.${item.labelKey}`)}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function getSidebarConfig(
  role: string,
  username: string | null,
  connected: boolean,
): {
  items: SidebarItem[];
  namespace: string;
  basePath: string;
  showFacilitySwitcher: boolean;
} {
  switch (role) {
    case "owner":
      return {
        items: connected ? [
          OWNER_SIDEBAR_ITEMS[0],
          { labelKey: "facilities", anchor: "#manage-facilities" },
          OWNER_SIDEBAR_ITEMS[1],
          OWNER_SIDEBAR_ITEMS[2],
          OWNER_SIDEBAR_ITEMS[5],
        ] : OWNER_SIDEBAR_ITEMS,
        namespace: "owner",
        basePath: "/owner/dashboard",
        showFacilitySwitcher: !connected,
      };
    case "super_admin":
      return {
        items: connected ? [
          SUPER_ADMIN_SIDEBAR_ITEMS[0],
          SUPER_ADMIN_SIDEBAR_ITEMS[1],
          { labelKey: "bookings", anchor: "#bookings" },
          { labelKey: "contact_requests", anchor: "#contact-requests" },
        ] : SUPER_ADMIN_SIDEBAR_ITEMS,
        namespace: "admin",
        basePath: "/admin/dashboard",
        showFacilitySwitcher: false,
      };
    default:
      return {
        items: getPlayerSidebarItems(username).filter((item) => !connected || ["", "#bookings", "#notifications", "#settings"].includes(item.anchor)),
        namespace: "dashboard",
        basePath: "/dashboard",
        showFacilitySwitcher: false,
      };
  }
}
