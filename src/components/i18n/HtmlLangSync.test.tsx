import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HtmlLangSync } from "./HtmlLangSync";

describe("HtmlLangSync", () => {
  it("keeps <html lang> aligned with the active locale", () => {
    const { rerender } = render(<HtmlLangSync locale="bn" />);
    expect(document.documentElement.lang).toBe("bn");
    rerender(<HtmlLangSync locale="en" />);
    expect(document.documentElement.lang).toBe("en");
  });
});
