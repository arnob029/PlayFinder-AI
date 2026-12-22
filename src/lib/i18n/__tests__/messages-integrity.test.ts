import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.join(process.cwd(), "messages");

function flatten(value: unknown, prefix = ""): [string, string][] {
  if (typeof value === "string") return [[prefix, value]];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => flatten(child, prefix ? `${prefix}.${key}` : key));
  }
  return [];
}

const load = (locale: string, file: string) =>
  flatten(JSON.parse(readFileSync(path.join(root, locale, file), "utf8")));
const files = readdirSync(path.join(root, "en")).filter((file) => file.endsWith(".json"));

describe("translation catalogs", () => {
  it.each(files)("%s has identical keys in English and Bengali", (file) => {
    expect(load("bn", file).map(([key]) => key).sort()).toEqual(load("en", file).map(([key]) => key).sort());
  });

  it.each(files)("%s Bengali text has no encoding-loss placeholders", (file) => {
    const broken = load("bn", file).filter(([, text]) => /\?{2,}/.test(text)).map(([key]) => key);
    expect(broken).toEqual([]);
  });

  it("the footer carries no preview or demo notice", () => {
    for (const locale of ["en", "bn"]) {
      expect(load(locale, "common.json").map(([key]) => key)).not.toContain("footer.demo_notice");
    }
  });
  it.each(files)("%s shows no preview, demo, mock or sample wording to users", (file) => {
    // payments.json deliberately labels the simulated university-project payment mode.
    if (file === "payments.json") return;
    const banned = /\b(preview|previews|previewed|demo|mock|synthetic|sample|dummy|fake)\b|প্রিভিউ|ডেমো|নমুনা|সিন্থেটিক/i;
    for (const locale of ["en", "bn"]) {
      const hits = load(locale, file).filter(([, text]) => banned.test(text)).map(([key]) => key);
      expect(hits, `${locale}/${file}`).toEqual([]);
    }
  });
});
