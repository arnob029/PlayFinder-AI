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

function getPlayerSidebarItems(): SidebarItem[] {
  return [
    { labelKey: "overview", anchor: "", absolutePath: "/dashboard" },
    { labelKey: "matches", anchor: "", absolutePath: "/dashboard/matches" },
    { labelKey: "bookings", anchor: "", absolutePath: "/dashboard/bookings" },
    { labelKey: "favourites", anchor: "", absolutePath: "/dashboard/favourites" },
    { labelKey: "notifications", anchor: "", absolutePath: "/dashboard/notifications" },
    { labelKey: "my_profile", anchor: "", absolutePath: "/dashboard/profile" },
    { labelKey: "settings", anchor: "", absolutePath: "/dashboard/settings" },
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
    getSidebarConfig(session.role, connected);

  const tNamespace = useTranslations(namespace);

  return (
    <aside
      aria-label={tCommon("aria.dashboard_sidebar")}
      className="hidden w-[240px] shrink-0 border-r border-white/10 bg-[#102e26] lg:block"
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
      <nav className="sticky top-4 p-4">
        <ul className="flex flex-col gap-2">
          {items.map((item) => {
            const href = item.absolutePath
              ? `/${locale}${item.absolutePath}`
              : `/${locale}${basePath}${item.anchor}`;
            const isItemActive =
              item.absolutePath ? cleanPath === item.absolutePath : item.anchor === "" && cleanPath === basePath;

            return (
              <li key={item.labelKey}>
                <Link
                  href={href}
                  aria-current={isItemActive ? "page" : undefined}
                  className={`flex min-h-[48px] items-center rounded-xl px-4 py-3 text-sm font-medium no-underline transition-colors ${
                    isItemActive
                      ? "bg-brand-accent text-[#102e26]"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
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
    getSidebarConfig(session.role, connected);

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
              item.absolutePath ? cleanPath === item.absolutePath : item.anchor === "" && cleanPath === basePath;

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
          ...["overview","facilities","add-facility","availability","bookings","history","events","notifications","profile","settings"].map((key) => ({labelKey:key,anchor:"",absolutePath:`/owner/dashboard${key==="overview"?"":`/${key}`}`})),
        ] : OWNER_SIDEBAR_ITEMS,
        namespace: "owner",
        basePath: "/owner/dashboard",
        showFacilitySwitcher: !connected,
      };
    case "super_admin":
      return {
        items: connected ? [
          ...["overview","facilities","bookings","events","contacts","users","reports","audit","notifications","settings"].map((key) => ({labelKey:key,anchor:"",absolutePath:`/admin/dashboard${key==="overview"?"":`/${key}`}`})),
        ] : SUPER_ADMIN_SIDEBAR_ITEMS,
        namespace: "admin",
        basePath: "/admin/dashboard",
        showFacilitySwitcher: false,
      };
    default:
      return {
        items: getPlayerSidebarItems().filter((item) => !connected || item.labelKey !== "favourites"),
        namespace: "dashboard",
        basePath: "/dashboard",
        showFacilitySwitcher: false,
      };
  }
}
