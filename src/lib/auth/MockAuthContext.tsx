"use client";

import * as React from "react";
import type { AuthSessionRole } from "@/lib/data/contracts";
import { MOCK_SESSIONS, type AuthSession } from "./mock-session";
import { signOut } from "./actions";

/**
 * UI-ONLY MOCK AUTH CONTEXT (Phase 1.3 Milestone 6)
 *
 * IMPORTANT SECURITY NOTICE:
 * - This context is strictly for Phase 1.3/1.4 UI demonstration.
 * - Frontend role switching NEVER provides real authentication or authorization.
 * - Phase 2 replaces this with Supabase Auth and database-level RLS.
 */
interface MockAuthContextValue {
  session: AuthSession;
  setRole: (role: AuthSessionRole) => void;
  logout: () => void;
}

const MockAuthContext = React.createContext<MockAuthContextValue | null>(null);

export function MockAuthProvider({
  children,
  accountSession,
}: {
  children: React.ReactNode;
  accountSession?: AuthSession;
}) {
  const [role, setRole] = React.useState<AuthSessionRole>("guest");
  const setFixtureRole = React.useCallback((nextRole: AuthSessionRole) => {
    if (!accountSession && Object.hasOwn(MOCK_SESSIONS, nextRole)) {
      setRole(nextRole);
    }
  }, [accountSession]);

  const value = React.useMemo<MockAuthContextValue>(
    () => ({
      session: accountSession ?? MOCK_SESSIONS[role],
      setRole: setFixtureRole,
      logout() {
        if (!accountSession) {
          setRole("guest");
          return;
        }
        void signOut().then((ok) => {
          if (ok) window.location.reload();
        });
      },
    }),
    [accountSession, role, setFixtureRole],
  );

  return (
    <MockAuthContext.Provider value={value}>
      {children}
    </MockAuthContext.Provider>
  );
}

export function useMockAuth(): MockAuthContextValue {
  const context = React.useContext(MockAuthContext);
  if (!context) {
    throw new Error("useMockAuth must be used within a MockAuthProvider");
  }
  return context;
}
