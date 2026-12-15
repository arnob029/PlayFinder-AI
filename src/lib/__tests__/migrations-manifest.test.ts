import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../../..");

describe("migration checksum manifest", () => {
  it("pins every migration file contiguously and byte for byte", () => {
    const result = spawnSync(process.execPath, ["tools/migrations/manifest.mjs", "--check"], { cwd: root, encoding: "utf8" });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/^PASS: \d+ migrations are contiguous/);
  });
});
