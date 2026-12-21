import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GENERIC_EVENT_IMAGES, GENERIC_FACILITY_GALLERY, GENERIC_TURF_IMAGES, SITE_IMAGES, pickGeneric } from "../site-images";

describe("site images", () => {
  it("only references files that exist in public/", () => {
    const all = [...Object.values(SITE_IMAGES), ...GENERIC_TURF_IMAGES, ...GENERIC_FACILITY_GALLERY, ...GENERIC_EVENT_IMAGES];
    for (const path of all) expect(existsSync(join(process.cwd(), "public", path)), path).toBe(true);
  });

  it("never references a personal portrait or avatar path", () => {
    const all = [...Object.values(SITE_IMAGES), ...GENERIC_TURF_IMAGES, ...GENERIC_FACILITY_GALLERY, ...GENERIC_EVENT_IMAGES];
    for (const path of all) expect(path).not.toMatch(/avatar|portrait|player-card|rafi|siam|tanvir/i);
  });

  it("picks the same generic picture for the same seed", () => {
    expect(pickGeneric(GENERIC_TURF_IMAGES, "abc")).toBe(pickGeneric(GENERIC_TURF_IMAGES, "abc"));
  });
});
