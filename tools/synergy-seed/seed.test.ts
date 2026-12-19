// @vitest-environment node
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const sql = () => execFileSync(process.execPath, ["tools/synergy-seed/generate.mjs"], { encoding: "utf8" });
const rows = (text: string) => [...text.matchAll(/UPDATE public\.player_profiles pp SET skill_level='(\w+)', playing_style='(\w+)', experience_years=(\d+), preferred_division='[^']+', preferred_district='([^']+)', availability_windows='(\[[^\]]*\])'::jsonb, reliability_score=([\d.]+), xp_points=(\d+)/g)]
  .map(([, skill, style, exp, district, windows, rel, xp]) => ({ skill, style, exp: +exp, district, windows: JSON.parse(windows) as string[], rel: +rel, xp: +xp }));

describe("synthetic Player Synergy seed", () => {
  const text = sql();
  const players = rows(text);
  it("is deterministic and has 45 players", () => {
    expect(sql()).toBe(text);
    expect(players).toHaveLength(45);
    expect(text.match(/INSERT INTO auth\.users/g)).toHaveLength(45);
  });
  it("only creates reserved .test accounts with an internal marker and no usable password", () => {
    const emails = [...text.matchAll(/'([a-z0-9]+@playfinder-seed\.test)'/g)].map((m) => m[1]);
    expect(new Set(emails).size).toBe(45);
    expect(text).not.toMatch(/crypt\(/);
    expect(text.match(/synthetic_seed/g)!.length).toBeGreaterThanOrEqual(45);
  });
  it("is idempotent and never touches unmarked accounts", () => {
    expect(text.match(/ON CONFLICT \(id\) DO NOTHING/g)).toHaveLength(45);
    expect(text).not.toMatch(/\bDELETE\b|\bTRUNCATE\b/i);
    for (const stmt of text.split("\n").filter((l) => l.startsWith("WHERE pp.user_id") || l.includes("INTO public.player_sport_positions"))) expect(stmt).toContain("synthetic_seed");
  });
  it("keeps profiles internally consistent and within model/database ranges", () => {
    const ranges = { beginner: [0, 1, 0, 250], intermediate: [1, 4, 200, 1200], advanced: [3, 8, 1000, 3200], professional: [6, 15, 3000, 7500] } as const;
    for (const p of players) {
      const [e0, e1, x0, x1] = ranges[p.skill as keyof typeof ranges];
      expect(p.exp).toBeGreaterThanOrEqual(e0); expect(p.exp).toBeLessThanOrEqual(e1);
      expect(p.xp).toBeGreaterThanOrEqual(x0); expect(p.xp).toBeLessThanOrEqual(x1);
      expect(p.rel).toBeGreaterThanOrEqual(0.55); expect(p.rel).toBeLessThanOrEqual(0.99);
      expect(p.windows.length).toBeGreaterThanOrEqual(2);
      expect(["attacking", "balanced", "defensive", "strategic", "supportive"]).toContain(p.style);
    }
    expect(new Set(players.map((p) => p.skill)).size).toBe(4);
    expect(new Set(players.map((p) => p.district)).size).toBeGreaterThanOrEqual(6);
  });
  it("assigns only positions the model supports", () => {
    const valid = new Set(["goalkeeper", "defender", "midfielder", "forward", "batter", "bowler", "all_rounder", "wicket_keeper", "singles", "doubles"]);
    const positions = [...text.matchAll(/SELECT '[^']+',s\.id,'(\w+)' FROM public\.sports s WHERE s\.slug='(\w+)'/g)];
    expect(positions.length).toBeGreaterThan(45);
    for (const [, position] of positions) expect(valid.has(position)).toBe(true);
  });
});
