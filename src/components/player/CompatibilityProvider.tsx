"use client";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { RecommendedPlayer } from "@/lib/ai/recommendations";
import type { CompatSport } from "@/lib/ai/compatibility-factors";

export interface RecommendationSnapshot { players: RecommendedPlayer[]; candidateCount: number; sport: CompatSport }
export interface CompareSelection { username: string; displayName: string; avatarUrl?: string | null; sport: CompatSport }

interface CompatibilityState {
  snapshot: RecommendationSnapshot | null;
  selection: CompareSelection | null;
  setSnapshot: (snapshot: RecommendationSnapshot | null) => void;
  /** Selects the exact recommended player (by username) and brings the compatibility section into view. */
  compare: (selection: CompareSelection) => void;
  clear: () => void;
}

const Context = createContext<CompatibilityState | null>(null);
export const COMPATIBILITY_SECTION_ID = "estimate-compatibility";

/**
 * Shares ONE set of AI recommendation results (and the player chosen from it) between the Player page's
 * recommendation list and the Estimate Player Compatibility section. It holds data only; the
 * recommendations themselves still come from /api/ai/recommendations.
 */
export function CompatibilityProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<RecommendationSnapshot | null>(null);
  const [selection, setSelection] = useState<CompareSelection | null>(null);
  const compare = useCallback((next: CompareSelection) => {
    setSelection(next);
    requestAnimationFrame(() => document.getElementById(COMPATIBILITY_SECTION_ID)?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
  }, []);
  const clear = useCallback(() => setSelection(null), []);
  const value = useMemo(() => ({ snapshot, selection, setSnapshot, compare, clear }), [snapshot, selection, compare, clear]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Returns null outside a provider (for example in fixture-mode pages), so callers can hide Compare actions. */
export function useCompatibility() {
  return useContext(Context);
}
