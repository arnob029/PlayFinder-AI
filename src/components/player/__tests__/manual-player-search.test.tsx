import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ManualPlayerSearch } from "../ManualPlayerSearch";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function setup() {
  return render(
    <ManualPlayerSearch action="/en/players" stateKey="k" submitLabel="Search" loadingLabel="Searching players…"
      fields={<><input name="search" aria-label="search" defaultValue="" /><input name="sport" aria-label="sport" defaultValue="" /><input type="hidden" name="booking" value="b1" /></>}>
      <p>results</p>
    </ManualPlayerSearch>,
  );
}

describe("ManualPlayerSearch", () => {
  it("submits as a client-side navigation instead of a document load", () => {
    setup();
    fireEvent.change(screen.getByLabelText("search"), { target: { value: "  Rafsan " } });
    const form = screen.getByRole("button", { name: "Search" }).closest("form")!;
    const prevented = !fireEvent.submit(form);
    expect(prevented).toBe(true);
    expect(push).toHaveBeenCalledWith("/en/players?search=Rafsan&booking=b1", { scroll: false });
  });

  it("omits empty filters and goes to the bare URL when nothing is set", () => {
    push.mockClear();
    render(<ManualPlayerSearch action="/bn/players" stateKey="k" submitLabel="Go" loadingLabel="…" fields={<input name="search" aria-label="s" />}><p>r</p></ManualPlayerSearch>);
    fireEvent.submit(screen.getByRole("button", { name: "Go" }).closest("form")!);
    expect(push).toHaveBeenCalledWith("/bn/players", { scroll: false });
  });

  it("keeps a plain GET form as the no-JavaScript fallback and renders results in a region", () => {
    setup();
    const form = screen.getByRole("button", { name: "Search" }).closest("form")!;
    expect(form.getAttribute("method")).toBe("get");
    expect(form.getAttribute("action")).toBe("/en/players");
    expect(screen.getByTestId("player-search-results")).toHaveTextContent("results");
  });
});
