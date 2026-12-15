import type { AuthSessionRole } from "@/lib/data/contracts";

/**
 * UI-ONLY MOCK SESSION BOUNDARY (Phase 1.3 Milestone 4)
 *
 * IMPORTANT SECURITY NOTICE:
 * - Mock session and role switching are strictly for Phase 1.3/1.4 UI demonstration.
 * - Frontend role checks NEVER provide authentication or authorization security.
 * - Phase 2 replaces this boundary with Supabase Auth and database-level RLS.
 */
export const IS_REAL_AUTH = false as const;

export interface AuthSession {
  isAuthenticated: boolean;
  role: AuthSessionRole;
  userId: string | null;
  username: string | null;
  displayName: string | null;
  avatarUrl?: string | null;
  readonly isMockSession: boolean;
}

export interface MockSession extends AuthSession {
  readonly isMockSession: true;
}

export const MOCK_SESSIONS: Record<AuthSessionRole, MockSession> = {
  guest: {
    isAuthenticated: false,
    role: "guest",
    userId: null,
    username: null,
    displayName: null,
    isMockSession: true,
  },
  player: {
    isAuthenticated: true,
    role: "player",
    userId: "mock-user-player-1",
    username: "mock_player_one",
    displayName: "Mock Player One",
    isMockSession: true,
  },
  owner: {
    isAuthenticated: true,
    role: "owner",
    userId: "mock-user-owner-1",
    username: "mock_owner_one",
    displayName: "Mock Turf Owner",
    isMockSession: true,
  },
  super_admin: {
    isAuthenticated: true,
    role: "super_admin",
    userId: "mock-user-admin-1",
    username: "mock_super_admin",
    displayName: "Mock Super Admin",
    isMockSession: true,
  },
};

export function getMockSessionByRole(role: AuthSessionRole): MockSession {
  return MOCK_SESSIONS[role];
}
