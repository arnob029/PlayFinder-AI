import type { MockSession } from "@/lib/auth/mock-session";
import type {
  AdminDashboardData,
  BookingSlot,
  DiscoverFilters,
  DiscoverPageData,
  FacilityDetailData,
  HomepageData,
  MatchDetailResponse,
  MatchDiscoveryData,
  MatchDiscoveryFilters,
  OwnerDashboardData,
  PlayerDashboardData,
  PlayerDiscoveryData,
  PlayerDiscoveryFilters,
  PlayerProfileData,
} from "@/lib/data/contracts";

export interface FacilityService {
  getHomepageData(): Promise<HomepageData>;
  discoverFacilities(filters?: DiscoverFilters): Promise<DiscoverPageData>;
  getFacilityBySlug(slug: string): Promise<FacilityDetailData | null>;
  getFacilitySlots(slug: string, date: string): Promise<BookingSlot[]>;
}

export interface PlayerService {
  discoverPlayers(filters?: PlayerDiscoveryFilters): Promise<PlayerDiscoveryData>;
  getPlayerProfile(username: string): Promise<PlayerProfileData | null>;
}

export interface MatchService {
  discoverMatches(
    filters?: MatchDiscoveryFilters,
    referenceDate?: Date,
  ): Promise<MatchDiscoveryData>;
  getMatchDetail(
    matchId: string,
    session: MockSession,
  ): Promise<MatchDetailResponse | null>;
}

export interface DashboardService {
  getPlayerDashboard(session: MockSession): Promise<PlayerDashboardData | null>;
  getOwnerDashboard(
    session: MockSession,
    facilityId?: string,
  ): Promise<OwnerDashboardData | null>;
  getAdminDashboard(session: MockSession): Promise<AdminDashboardData | null>;
}
