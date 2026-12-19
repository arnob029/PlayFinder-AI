// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

let dir = "";
const read = (prefix: string) => readdirSync(dir).filter((f) => f.startsWith(prefix)).sort().map((f) => readFileSync(path.join(dir, f), "utf8")).join("\n");
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "seed-v2-"));
  execFileSync(process.execPath, ["tools/synergy-seed/generate-v2.mjs", dir], { encoding: "utf8" });
}, 60000);

describe("district coverage seed (v2)", () => {
  it("is deterministic", () => {
    const again = mkdtempSync(path.join(tmpdir(), "seed-v2b-"));
    execFileSync(process.execPath, ["tools/synergy-seed/generate-v2.mjs", again], { encoding: "utf8" });
    for (const file of readdirSync(dir)) expect(readFileSync(path.join(again, file), "utf8")).toBe(readFileSync(path.join(dir, file), "utf8"));
  }, 60000);
  const players = () => [...read("players-").matchAll(/\('00000000-0000-0000-0000-000000000000','([0-9a-f-]{36})','authenticated','authenticated','([a-z0-9]+)@playfinder-seed\.test','',now\(\),'(\{[^']*\})'::jsonb/g)].map(([, id, name, meta]) => ({ id, name, meta }));
  it("creates 22 players in each of the 64 districts with unique names, the internal marker and no password", () => {
    const rows = players();
    expect(rows).toHaveLength(64 * 22);
    expect(new Set(rows.map((r) => r.name)).size).toBe(rows.length);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    for (const r of rows) expect(JSON.parse(r.meta).synthetic_seed).toBe("synergy-v2");
    const districts = [...read("players-").matchAll(/,'((?:[^']|'')+)','(\[[^\]]*\])'::jsonb,[\d.]+::numeric\)/g)].map((m) => m[1]);
    const counts = new Map<string, number>(); for (const d of districts) counts.set(d, (counts.get(d) ?? 0) + 1);
    expect(counts.size).toBe(64); for (const n of counts.values()) expect(n).toBe(22);
  });
  it("gives every district at least 12 players for each supported sport", () => {
    const sql = read("players-"); const bySportDistrict = new Map<string, Set<string>>(); const home = new Map<string, string>();
    for (const m of sql.matchAll(/\('([0-9a-f-]{36})'::uuid,'(\w+)','(\w+)',\d+,'([^']+)','((?:[^']|'')+)'/g)) home.set(m[1], m[5]);
    for (const m of sql.matchAll(/\('([0-9a-f-]{36})'::uuid,'(football|cricket|badminton)','(\w+)'\)/g)) {
      const key = `${m[2]}|${home.get(m[1])}`; if (!bySportDistrict.has(key)) bySportDistrict.set(key, new Set()); bySportDistrict.get(key)!.add(m[1]);
    }
    expect(bySportDistrict.size).toBe(64 * 3);
    for (const set of bySportDistrict.values()) expect(set.size).toBeGreaterThanOrEqual(12);
  });
  it("keeps all match, member and review rows inside marked accounts and internally consistent", () => {
    const matches = [...read("activity-1-").matchAll(/\('([0-9a-f-]{36})'::uuid,'([0-9a-f-]{36})'::uuid,'(\w+)'/g)];
    const members = [...read("activity-2-").matchAll(/\('([0-9a-f-]{36})'::uuid,'([0-9a-f-]{36})'::uuid,'[AB]'\)/g)];
    const reviews = [...read("activity-3-").matchAll(/\('([0-9a-f-]{36})'::uuid,'([0-9a-f-]{36})'::uuid,'([0-9a-f-]{36})'::uuid,(\d)::smallint,(\d)::smallint,(\d)::smallint,(\d)::smallint,(\d)::smallint/g)];
    expect(matches.length).toBeGreaterThan(1000); expect(members.length).toBeGreaterThan(9000); expect(reviews.length).toBeGreaterThan(15000);
    for (const sql of [read("activity-1-"), read("activity-2-"), read("activity-3-")]) {
      expect(sql).toContain("synthetic_seed' LIKE 'synergy-%'");
      expect(sql).not.toMatch(/\bDELETE\b|\bTRUNCATE\b|\bDROP\b/i);
    }
    const matchIds = new Set(matches.map((m) => m[1])); const inMatch = new Set(members.map((m) => `${m[1]}|${m[2]}`));
    expect(inMatch.size).toBe(members.length);
    for (const m of members) expect(matchIds.has(m[1])).toBe(true);
    for (const r of reviews) {
      expect(r[2]).not.toBe(r[3]);
      expect(inMatch.has(`${r[1]}|${r[2]}`) && inMatch.has(`${r[1]}|${r[3]}`)).toBe(true);
      for (const d of r.slice(4, 9)) { expect(+d).toBeGreaterThanOrEqual(1); expect(+d).toBeLessThanOrEqual(5); }
    }
    expect(read("activity-1-")).toContain("'Completed'");
    expect(read("activity-1-")).not.toMatch(/'Verified'/);
  });
  it("derives XP from the recorded rows (50 per match, 10 per review received)", () => {
    const members = [...read("activity-2-").matchAll(/\('([0-9a-f-]{36})'::uuid,'([0-9a-f-]{36})'::uuid,'[AB]'\)/g)];
    const reviews = [...read("activity-3-").matchAll(/\('([0-9a-f-]{36})'::uuid,'([0-9a-f-]{36})'::uuid,'([0-9a-f-]{36})'::uuid,/g)];
    const expected = new Map<string, number>();
    for (const m of members) expected.set(m[2], (expected.get(m[2]) ?? 0) + 50);
    for (const r of reviews) expected.set(r[3], (expected.get(r[3]) ?? 0) + 10);
    const xp = [...read("activity-4-").matchAll(/\('([0-9a-f-]{36})'::uuid,(\d+)\)/g)];
    expect(xp.length).toBeGreaterThan(1400);
    for (const [, id, value] of xp) expect(+value).toBe(expected.get(id) ?? 0);
  });
  it("uses neutral, honest review wording", () => {
    expect(read("activity-3-")).not.toMatch(/\b(demo|fake|synthetic|sample|test|dummy|mock)\b/i);
  });
});
