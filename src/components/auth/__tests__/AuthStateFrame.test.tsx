import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthStateFrame } from "../AuthStateFrame";

describe("AuthStateFrame", () => {
  it("renders its children inside a centered card with a decorative icon", () => {
    const { container } = render(<AuthStateFrame icon="mail"><h1>Verify</h1><button type="submit">Go</button></AuthStateFrame>);
    expect(screen.getByRole("heading", { name: "Verify" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Go" })).toBeTruthy();
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector(".auth-state-card")).toBeTruthy();
  });
});
