"use client";

import * as React from "react";
import type { AuthSessionRole } from "@/lib/data/contracts";
import { MOCK_SESSIONS, type MockSession } from "./mock-session";

/**
 * UI-ONLY MOCK AUTH CONTEXT (Phase 1.3 Milestone 6)
 *
 * IMPORTANT SECURITY NOTICE:
 * - This context is strictly for Phase 1.3/1.4 UI demonstration.
 * - Frontend role switching NEVER provides real authentication or authorization.
 * - Phase 2 replaces this with Supabase Auth and database-level RLS.
 */
interface MockAuthContextValue {
  session: MockSession;
  setRole: (role: AuthSessionRole) => void;
}

const MockAuthContext = React.createContext<MockAuthContextValue | null>(null);

export function MockAuthProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = React.useState<AuthSessionRole>("guest");

  const value = React.useMemo<MockAuthContextValue>(
    () => ({
      session: MOCK_SESSIONS[role],
      setRole,
    }),
    [role],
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
