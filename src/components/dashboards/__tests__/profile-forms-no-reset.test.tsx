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
  describe("sports profile editor", () => {
    const props = { skill: "advanced", selected: ["football:forward", "cricket:bowler"], skills: options("beginner", "intermediate", "advanced"),
      positions: options("football:forward", "football:goalkeeper", "cricket:bowler") };
    const boxes = () => screen.getAllByRole("checkbox") as HTMLInputElement[];

    it("starts empty even though a profile is saved, and shows the saved profile read-only", () => {
      render(<PlayerPreferencesForm {...props} />);
      expect(boxes().map((box) => box.checked)).toEqual([false, false, false]);
      expect(field("skill").value).toBe("");
      expect(document.querySelector("form")).toHaveAttribute("autocomplete", "off");
      const saved = screen.getByLabelText("saved_heading");
      expect(saved).toHaveTextContent("advanced");
      expect(saved).toHaveTextContent("football:forward, cricket:bowler");
    });

    it("saves the choices, then empties the editor while the saved profile stays", async () => {
      actions.preferences.mockResolvedValue("saved");
      render(<PlayerPreferencesForm {...props} />);
      fireEvent.change(field("skill"), { target: { value: "beginner" } });
      fireEvent.click(boxes()[1]);
      submit("skill");
      await screen.findByRole("status");
      expect(actions.preferences.mock.calls[0][1].get("skill")).toBe("beginner");
      expect(actions.preferences.mock.calls[0][1].getAll("position")).toEqual(["football:goalkeeper"]);
      expect(boxes().map((box) => box.checked)).toEqual([false, false, false]);
      expect(field("skill").value).toBe("");
      expect(screen.getByLabelText("saved_heading")).toHaveTextContent("football:forward, cricket:bowler");
    });

    it("can be used again to update, and empties again after the second save", async () => {
      actions.preferences.mockResolvedValue("saved");
      render(<PlayerPreferencesForm {...props} />);
      for (const [skill, index] of [["beginner", 1], ["advanced", 2]] as const) {
        fireEvent.change(field("skill"), { target: { value: skill } });
        fireEvent.click(boxes()[index]);
        submit("skill");
        await waitFor(() => expect(actions.preferences).toHaveBeenCalledTimes(skill === "beginner" ? 1 : 2));
        await waitFor(() => expect(field("skill").value).toBe(""));
        expect(boxes().every((box) => !box.checked)).toBe(true);
      }
      expect(actions.preferences.mock.calls[1][1].get("skill")).toBe("advanced");
    });

    it("never saves an empty selection, which would wipe the saved positions", () => {
      render(<PlayerPreferencesForm {...props} />);
      submit("skill");
      expect(actions.preferences).not.toHaveBeenCalled();
      fireEvent.change(field("skill"), { target: { value: "beginner" } });
      submit("skill");
      expect(actions.preferences).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("positions_required");
    });

    it("keeps nothing in browser storage, so an unsaved selection is gone after a refresh", () => {
      const before = [Object.keys(localStorage).length, Object.keys(sessionStorage).length];
      const { unmount } = render(<PlayerPreferencesForm {...props} />);
      fireEvent.change(field("skill"), { target: { value: "beginner" } });
      fireEvent.click(boxes()[0]);
      expect([Object.keys(localStorage).length, Object.keys(sessionStorage).length]).toEqual(before);
      unmount();
      render(<PlayerPreferencesForm {...props} />);
      expect(boxes().every((box) => !box.checked)).toBe(true);
      expect(field("skill").value).toBe("");
    });

    it("shows that nothing is saved yet for a new profile", () => {
      render(<PlayerPreferencesForm {...props} selected={[]} />);
      expect(screen.getByLabelText("saved_heading")).toHaveTextContent("saved_none");
    });
  });

  it.each(["unavailable", "denied"])("preferences keep what was chosen when the save fails (%s)", async (result) => {
    actions.preferences.mockResolvedValue(result);
    render(<PlayerPreferencesForm skill="intermediate" selected={[]} skills={options("intermediate", "advanced")} positions={options("football:forward")} />);
    fireEvent.change(field("skill"), { target: { value: "advanced" } });
    fireEvent.click(screen.getByRole("checkbox"));
    submit("skill");
    await screen.findByRole("alert");
    expect(field("skill").value).toBe("advanced");
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  describe("match availability editor", () => {
    const renderForm = (props: Partial<React.ComponentProps<typeof PlayerAvailabilityForm>> = {}) => render(
      <PlayerAvailabilityForm district="dhaka" style="balanced" selected={["weekday_evening"]} districts={options("dhaka", "khulna")}
        styles={options("balanced", "defensive")} windows={options("weekday_evening", "weekend_morning")} {...props} />,
    );
    const fill = () => {
      fireEvent.change(field("district"), { target: { value: "khulna" } });
      fireEvent.change(field("style"), { target: { value: "defensive" } });
      fireEvent.click(screen.getAllByRole("checkbox")[1]);
    };

    it("starts empty and shows the saved availability read-only", () => {
      renderForm();
      expect(field("district").value).toBe("");
      expect(field("style").value).toBe("");
      for (const box of screen.getAllByRole("checkbox")) expect(box).not.toBeChecked();
      const saved = screen.getByRole("region", { name: "availability_saved_heading" });
      expect(saved).toHaveTextContent("dhaka");
      expect(saved).toHaveTextContent("balanced");
      expect(saved).toHaveTextContent("weekday_evening");
    });

    it("saves, then clears the editor while the saved summary stays", async () => {
      actions.availability.mockResolvedValue("saved");
      renderForm();
      fill();
      submit("district");
      await screen.findByText("availability_saved");
      expect(actions.availability).toHaveBeenCalledTimes(1);
      const sent = actions.availability.mock.calls[0][1] as FormData;
      expect(sent.get("district")).toBe("khulna");
      expect(sent.get("style")).toBe("defensive");
      expect(sent.getAll("window")).toEqual(["weekend_morning"]);
      expect(field("district").value).toBe("");
      expect(field("style").value).toBe("");
      for (const box of screen.getAllByRole("checkbox")) expect(box).not.toBeChecked();
      expect(screen.getByRole("region", { name: "availability_saved_heading" })).toHaveTextContent("dhaka");
    });

    it.each(["unavailable", "denied", "invalid"])("keeps every entry after a failed save (%s)", async (result) => {
      actions.availability.mockResolvedValue(result);
      renderForm();
      fill();
      submit("district");
      await screen.findByText(`availability_${result}`);
      expect(field("district").value).toBe("khulna");
      expect(field("style").value).toBe("defensive");
      expect(screen.getAllByRole("checkbox")[1]).toBeChecked();
    });

    it("can be edited and saved again after a save", async () => {
      actions.availability.mockResolvedValue("saved");
      renderForm();
      fill(); submit("district");
      await waitFor(() => expect(field("district").value).toBe(""));
      fireEvent.change(field("district"), { target: { value: "dhaka" } });
      fireEvent.change(field("style"), { target: { value: "balanced" } });
      fireEvent.click(screen.getAllByRole("checkbox")[0]);
      submit("district");
      await waitFor(() => expect(actions.availability).toHaveBeenCalledTimes(2));
      expect((actions.availability.mock.calls[1][1] as FormData).getAll("window")).toEqual(["weekday_evening"]);
    });

    it("refuses an incomplete form without calling the server or clearing anything", () => {
      renderForm();
      fireEvent.change(field("district"), { target: { value: "khulna" } });
      submit("district");
      expect(actions.availability).not.toHaveBeenCalled();
      expect(screen.getByRole("alert")).toHaveTextContent("availability_invalid");
      expect(field("district").value).toBe("khulna");
    });

    it("blocks a second submit while a save is in progress", async () => {
      let finish!: (value: string) => void;
      actions.availability.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
      renderForm();
      fill();
      submit("district"); submit("district");
      expect(actions.availability).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("button")).toBeDisabled();
      finish("saved");
      await screen.findByText("availability_saved");
    });

    it("shows an empty summary when nothing is saved", () => {
      renderForm({ district: "", selected: [] });
      expect(screen.getByText("availability_saved_none")).toBeInTheDocument();
    });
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
