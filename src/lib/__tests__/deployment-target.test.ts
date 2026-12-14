import { afterEach, describe, expect, it, vi } from "vitest";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from "next/constants";
import configureNext from "../../../next.config";
import { getSupabasePublicConfig, isFixtureMode } from "@/lib/supabase/config";

const staging = "https://buoijjanorijrzdrpkcc.supabase.co";
const production = "https://rylgyfhwhqkzfijqhpgj.supabase.co";
const publicKey = "sb_publishable_synthetic_for_config_test";

afterEach(() => vi.unstubAllEnvs());

function hosted(target: string, supabase: string, environment = "preview") {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", environment);
  vi.stubEnv("NEXT_PUBLIC_PLAYFINDER_TARGET", target);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", supabase);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publicKey);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://frontend.example.test");
  vi.stubEnv("PLAYER_SYNERGY_API_URL", "https://inference.example.test");
  vi.stubEnv("PLAYER_SYNERGY_API_KEY", "synthetic-config-test-key");
}

describe("PlayFinder deployment targets", () => {
  it("accepts a staging preview with its matching backend", () => {
    hosted("staging", staging);
    expect(() => configureNext(PHASE_PRODUCTION_BUILD)).not.toThrow();
    expect(getSupabasePublicConfig()?.url).toBe(staging);
  });

  it("blocks a staging preview from using the production database", () => {
    hosted("staging", production);
    expect(() => configureNext(PHASE_PRODUCTION_BUILD)).toThrow(/must match/);
    expect(getSupabasePublicConfig()).toBeNull();
    expect(isFixtureMode()).toBe(false);
  });

  it("accepts the explicit paired production build without making a network call", () => {
    hosted("production", production, "production");
    expect(() => configureNext(PHASE_PRODUCTION_BUILD)).not.toThrow();
    expect(() => configureNext(PHASE_DEVELOPMENT_SERVER)).toThrow(/Production Supabase requires/);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(() => configureNext(PHASE_PRODUCTION_BUILD)).toThrow(/Production Supabase requires/);
  });

  it("rejects an unlabelled local production target and missing hosted configuration", () => {
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("VERCEL_ENV", undefined);
    vi.stubEnv("NEXT_PUBLIC_PLAYFINDER_TARGET", undefined);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", production);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publicKey);
    expect(() => configureNext(PHASE_DEVELOPMENT_SERVER)).toThrow(/Local builds cannot/);
    expect(getSupabasePublicConfig()).toBeNull();
    hosted("staging", staging);
    vi.stubEnv("PLAYER_SYNERGY_API_URL", "https://localhost:8423");
    expect(() => configureNext(PHASE_PRODUCTION_BUILD)).toThrow(/hosted website/);
  });
});
