"use client";

import * as React from "react";
import { DashboardSidebar, DashboardTabStrip } from "./DashboardSidebar";
import { MOCK_OWNER_DASHBOARD_BY_FACILITY } from "@/lib/data/mocks/dashboards.mock";

/**
 * Shared dashboard layout wrapper for all role-specific dashboards.
 * Renders DashboardSidebar (desktop) + DashboardTabStrip (mobile) + main content area.
 * Note: GlobalHeader & Footer are provided by [locale]/layout.tsx.
 */
export function DashboardLayout({ children, connected = false }: { children: React.ReactNode; connected?: boolean }) {
  const [selectedFacilityId, setSelectedFacilityId] = React.useState(
    MOCK_OWNER_DASHBOARD_BY_FACILITY["mock-fac-1"].activeFacilityId,
  );

  return (
    <div className="sports-dashboard flex min-h-[calc(100vh-56px)] lg:min-h-[calc(100vh-64px)]">
      {/* Desktop sidebar */}
      <DashboardSidebar
        selectedFacilityId={selectedFacilityId}
        onFacilityChange={setSelectedFacilityId}
        connected={connected}
      />

      {/* Main content area */}
      <div className="min-w-0 flex-1">
        {/* Mobile tab strip */}
        <DashboardTabStrip
          selectedFacilityId={selectedFacilityId}
          onFacilityChange={setSelectedFacilityId}
          connected={connected}
        />

        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
