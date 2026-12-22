// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const english = /\b(demo|fake|synthetic|sample|seeded|mock|dummy|test player|generated profile)\b/i;
const bangla = /ডেমো|নমুনা|সিন্থেটিক|কৃত্রিম|ভুয়া|ডামি|টেস্ট|মক সেশন|পরীক্ষামূলক/;
const strings = (value: unknown, path = ""): [string, string][] =>
  typeof value === "string" ? [[path, value]] : value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => strings(v, `${path}.${k}`)) : [];

describe("user-facing wording", () => {
  for (const locale of ["en", "bn"] as const) {
    it(`has no demo, fake or placeholder wording in ${locale} messages`, () => {
      const offenders: string[] = [];
      // payments.json is the one deliberate exception: the university-project payment mode must be labelled as a simulation.
      for (const file of readdirSync(`messages/${locale}`).filter((name) => name !== "payments.json")) {
        for (const [key, text] of strings(JSON.parse(readFileSync(`messages/${locale}/${file}`, "utf8")), file)) {
          if (english.test(text) || bangla.test(text)) offenders.push(`${key}: ${text}`);
        }
      }
      expect(offenders).toEqual([]);
    });
  }
  it("keeps recommendation disclaimers free of the prohibited words", () => {
    for (const file of ["src/components/player/PlayerRecommendations.tsx", "src/app/api/ai/synergy/route.ts", "src/components/player/PlayerActivity.tsx"]) {
      const text = readFileSync(file, "utf8");
      for (const [, literal] of text.matchAll(/"([^"\n]{12,})"/g)) expect(`${file}: ${literal}`).not.toMatch(english);
    }
  });
});
