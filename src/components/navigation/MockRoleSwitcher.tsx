"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import type { AuthSessionRole } from "@/lib/data/contracts";
import { useMockAuth } from "@/lib/auth/MockAuthContext";

const AVAILABLE_ROLES: AuthSessionRole[] = [
  "guest",
  "player",
  "owner",
  "super_admin",
  "moderator",
];

/**
 * UI-ONLY MOCK ROLE SWITCHER (Phase 1.3 Milestone 6)
 *
 * This component is strictly for Phase 1.3/1.4 UI demonstration.
 * It does NOT provide real authentication or authorization.
 * Phase 2 replaces this with Supabase Auth.
 */
export function MockRoleSwitcher() {
  const t = useTranslations("common");
  const { session, setRole } = useMockAuth();

  return (
    <div className="flex items-center gap-1.5">
      <label
        htmlFor="mock-role-select"
        className="hidden text-xs font-medium text-text-secondary lg:inline"
      >
        {t("nav.mock_role_switcher_label")}
      </label>
      <select
        id="mock-role-select"
        value={session.role}
        onChange={(e) => setRole(e.target.value as AuthSessionRole)}
        aria-label={t("nav.mock_role_switcher_label")}
        className="min-h-[36px] rounded-sm border border-border-subtle bg-bg-surface px-2 text-xs text-text-primary"
      >
        {AVAILABLE_ROLES.map((roleValue) => (
          <option key={roleValue} value={roleValue}>
            {t(`roles.${roleValue}`)}
          </option>
        ))}
      </select>
    </div>
  );
}
