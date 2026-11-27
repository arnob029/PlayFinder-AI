import type { MockSession } from "@/lib/auth/mock-session";
import type {
  AdminDashboardData,
  OwnerDashboardData,
  PlayerDashboardData,
} from "@/lib/data/contracts";
import {
  MOCK_ADMIN_DASHBOARD,
  MOCK_OWNER_DASHBOARD_BY_FACILITY,
  MOCK_PLAYER_DASHBOARD,
} from "@/lib/data/mocks/dashboards.mock";
import type { DashboardService } from "./types";

export const mockDashboardService: DashboardService = {
  async getPlayerDashboard(
    session: MockSession,
  ): Promise<PlayerDashboardData | null> {
    if (!session.isAuthenticated || session.role !== "player") {
      return null;
    }
    return MOCK_PLAYER_DASHBOARD;
  },

  async getOwnerDashboard(
    session: MockSession,
    facilityId = "mock-fac-1",
  ): Promise<OwnerDashboardData | null> {
    if (!session.isAuthenticated || session.role !== "owner") {
      return null;
    }
    return (
      MOCK_OWNER_DASHBOARD_BY_FACILITY[facilityId] ??
      MOCK_OWNER_DASHBOARD_BY_FACILITY["mock-fac-1"]
    );
  },

  async getAdminDashboard(
    session: MockSession,
  ): Promise<AdminDashboardData | null> {
    if (
      !session.isAuthenticated ||
      (session.role !== "super_admin" && session.role !== "moderator")
    ) {
      return null;
    }
    return MOCK_ADMIN_DASHBOARD;
  },
};
