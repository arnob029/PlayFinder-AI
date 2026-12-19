import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PlayerPreferencesForm } from "../PlayerPreferencesForm";
import { PlayerAvailabilityForm } from "../PlayerAvailabilityForm";
import { PersonalAccountSettings } from "../PersonalAccountSettings";

const actions = vi.hoisted(() => ({ preferences: vi.fn(), availability: vi.fn(), account: vi.fn(), username: vi.fn() }));
vi.mock("@/lib/auth/username-actions", () => ({ updateUsername: actions.username }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/lib/auth/player-preference-actions", () => ({ savePlayerPreferences: actions.preferences }));
vi.mock("@/lib/auth/player-availability-actions", () => ({ savePlayerAvailability: actions.availability }));
vi.mock("@/lib/auth/profile-actions", () => ({ updatePersonalAccount: actions.account }));
vi.mock("../AvatarSettings", () => ({ AvatarSettings: () => null }));
beforeEach(() => vi.clearAllMocks());

const options = (...values: string[]) => values.map((value) => ({ value, label: value }));
const field = (name: string) => document.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)!;
const submit = (name: string) => fireEvent.submit(field(name).closest("form")!);

// Regression: React's automatic form reset put these fields back on their old values.
describe("Profile forms keep their values after submitting", () => {
  it.each(["saved", "unavailable"])("preferences, result %s", async (result) => {
    actions.preferences.mockResolvedValue(result);
    render(<PlayerPreferencesForm skill="intermediate" selected={[]} skills={options("intermediate", "advanced")} positions={options("football:forward")} />);
    fireEvent.change(field("skill"), { target: { value: "advanced" } });
    fireEvent.click(screen.getByRole("checkbox"));
    submit("skill");
    await screen.findByRole(result === "saved" ? "status" : "alert");
    expect(actions.preferences.mock.calls[0][1].get("skill")).toBe("advanced");
    expect(actions.preferences.mock.calls[0][1].getAll("position")).toEqual(["football:forward"]);
    expect(field("skill").value).toBe("advanced");
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("sports profile follows the saved data when it changes and keeps unsaved choices otherwise", () => {
    const props = { skills: options("intermediate", "advanced"), positions: options("football:forward", "cricket:bowler") };
    const { rerender } = render(<PlayerPreferencesForm skill="intermediate" selected={["football:forward"]} {...props} />);
    const boxes = () => screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes().map((box) => box.checked)).toEqual([true, false]);
    fireEvent.click(boxes()[1]);
    fireEvent.change(field("skill"), { target: { value: "advanced" } });
    // The same saved data arriving again does not discard the Player's choices.
    rerender(<PlayerPreferencesForm skill="intermediate" selected={["football:forward"]} {...props} />);
    expect(boxes().map((box) => box.checked)).toEqual([true, true]);
    expect(field("skill").value).toBe("advanced");
    // New saved data replaces them, ticks included.
    rerender(<PlayerPreferencesForm skill="advanced" selected={["cricket:bowler"]} {...props} />);
    expect(boxes().map((box) => box.checked)).toEqual([false, true]);
    expect(field("skill").value).toBe("advanced");
  });

  it.each(["saved", "unavailable"])("availability, result %s", async (result) => {
    actions.availability.mockResolvedValue(result);
    render(<PlayerAvailabilityForm district="dhaka" style="balanced" selected={[]} districts={options("dhaka", "khulna")} styles={options("balanced", "defensive")} windows={options("weekday_evening")} />);
    fireEvent.change(field("district"), { target: { value: "khulna" } });
    fireEvent.change(field("style"), { target: { value: "defensive" } });
    fireEvent.click(screen.getByRole("checkbox"));
    submit("district");
    await screen.findByText(`availability_${result}`);
    expect(field("district").value).toBe("khulna");
    expect(field("style").value).toBe("defensive");
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it.each(["saved", "error"])("personal details, result %s", async (result) => {
    actions.account.mockResolvedValue(result);
    render(<PersonalAccountSettings name="Old Name" />);
    fireEvent.change(field("name"), { target: { value: "New Name" } });
    submit("name");
    await waitFor(() => expect(screen.getByText(result)).toBeInTheDocument());
    expect(actions.account.mock.calls[0][1].get("name")).toBe("New Name");
    expect(field("name").value).toBe("New Name");
  });

  it("shows the username form only when a username is supplied", () => {
    const { unmount } = render(<PersonalAccountSettings name="Owner" />);
    expect(document.querySelector('[name="username"]')).toBeNull();
    unmount();
    render(<PersonalAccountSettings name="Player" username="player_one" />);
    expect(field("username").value).toBe("player_one");
  });

  it("checks the username while typing, with no Check button", async () => {
    vi.useFakeTimers();
    try {
      actions.username.mockResolvedValue("available");
      render(<PersonalAccountSettings name="Player" username="player_one" />);
      expect(document.querySelector('button[value="check"]')).toBeNull();
      fireEvent.change(field("username"), { target: { value: "new_name" } });
      expect(actions.username).not.toHaveBeenCalled();
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      expect(actions.username).toHaveBeenCalledTimes(1);
      expect(actions.username.mock.calls[0][1].get("intent")).toBe("check");
      expect(actions.username.mock.calls[0][1].get("username")).toBe("new_name");
      expect(screen.getByRole("status")).toHaveTextContent("available");
      expect(screen.getByRole("status").className).toContain("text-status-success-text");
      actions.username.mockResolvedValue("taken");
      fireEvent.change(field("username"), { target: { value: "taken_name" } });
      await act(async () => { await vi.advanceTimersByTimeAsync(500); });
      expect(screen.getByRole("alert")).toHaveTextContent("taken");
      expect(screen.getByRole("alert").className).toContain("text-status-error-text");
    } finally { vi.useRealTimers(); }
  });

  it("does not ask the server about own, empty or badly formatted usernames", async () => {
    vi.useFakeTimers();
    try {
      render(<PersonalAccountSettings name="Player" username="player_one" />);
      for (const value of ["PLAYER_ONE", "", "ab", "bad-name"]) fireEvent.change(field("username"), { target: { value } });
      await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
      expect(actions.username).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("invalid");
    } finally { vi.useRealTimers(); }
  });

  it("keeps the typed username and shows the result after saving", async () => {
    actions.username.mockResolvedValue("saved");
    render(<PersonalAccountSettings name="Player" username="player_one" />);
    fireEvent.change(field("username"), { target: { value: "typed_name" } });
    submit("username");
    expect(await screen.findByRole("status")).toHaveTextContent("saved");
    expect(actions.username.mock.calls.at(-1)![1].get("intent")).toBe("save");
    expect(field("username").value).toBe("typed_name");
  });
});
