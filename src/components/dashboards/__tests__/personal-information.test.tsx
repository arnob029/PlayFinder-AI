import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { PersonalInformation } from "../PersonalInformation";
import { greetingName } from "@/lib/auth/greeting-name";

const actions = vi.hoisted(() => ({ account: vi.fn(), username: vi.fn(), contact: vi.fn() }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string, values?: Record<string, string>) => values?.field ? `${key}:${values.field}` : key }));
vi.mock("@/lib/auth/profile-actions", () => ({ updatePersonalAccount: actions.account }));
vi.mock("@/lib/auth/username-actions", () => ({ updateUsername: actions.username }));
vi.mock("@/lib/data/services/player-contact", () => ({ saveMyPlayerContact: actions.contact }));
vi.mock("../AvatarSettings", () => ({ AvatarSettings: () => null }));
beforeEach(() => { vi.clearAllMocks(); actions.account.mockResolvedValue("saved"); actions.contact.mockResolvedValue("saved"); });

const props = { name: "Arnob", username: "arnob_1", email: "a@example.test", contact: { phone: "+8801712345678", share: false, whatsappConsent: false, whatsappVerified: false } };
const edit = (field: string) => fireEvent.click(screen.getByRole("button", { name: `edit_field:${field}` }));
const save = () => screen.getByRole("button", { name: /^(save|saving)$/ });

describe("greetingName", () => {
  it("shows a name once", () => {
    expect(greetingName("arnob arnob")).toBe("arnob");
    expect(greetingName("  Arnob   ARNOB ")).toBe("Arnob");
    expect(greetingName("Ali Khan Ali Khan")).toBe("Ali Khan");
    expect(greetingName("Ali Khan")).toBe("Ali Khan");
    expect(greetingName(null)).toBe("");
    expect(greetingName("   ")).toBe("");
  });
});

describe("PersonalInformation", () => {
  it("lists the four real values, each with its own Edit button and one Save", () => {
    render(<PersonalInformation {...props} />);
    for (const field of ["name", "username", "email", "phone"]) expect(screen.getByRole("button", { name: `edit_field:${field}` })).toBeInTheDocument();
    expect(screen.getByText("Arnob")).toBeInTheDocument();
    expect(screen.getByText("a@example.test")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "save" })).toHaveLength(1);
    expect(save()).toBeDisabled();
  });

  it("saves several edited fields with one button and nothing before it", async () => {
    actions.username.mockResolvedValue("available");
    render(<PersonalInformation {...props} />);
    edit("name"); edit("phone");
    fireEvent.change(document.querySelector("#pi-name")!, { target: { value: "Arnob Rahman" } });
    fireEvent.change(document.querySelector("#pi-phone")!, { target: { value: "01812345678" } });
    expect(actions.account).not.toHaveBeenCalled();
    expect(actions.contact).not.toHaveBeenCalled();
    fireEvent.click(save());
    await waitFor(() => expect(actions.contact).toHaveBeenCalledTimes(1));
    expect(actions.account.mock.calls[0][1].get("name")).toBe("Arnob Rahman");
    expect(actions.account.mock.calls[0][1].has("phone")).toBe(false);
    expect(actions.contact).toHaveBeenCalledWith({ phone: "01812345678", share: false, whatsappConsent: false });
    expect(await screen.findByText("saved")).toBeInTheDocument();
    expect(screen.getByText("Arnob Rahman")).toBeInTheDocument();
  });

  it("cancel discards an edit and leaves nothing to save", () => {
    render(<PersonalInformation {...props} />);
    edit("name");
    fireEvent.change(document.querySelector("#pi-name")!, { target: { value: "Other" } });
    expect(save()).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "cancel_field:name" }));
    expect(save()).toBeDisabled();
    expect(screen.getByText("Arnob")).toBeInTheDocument();
  });

  it("blocks saving until the username is confirmed available, and ignores the own username", async () => {
    actions.username.mockResolvedValue("taken");
    render(<PersonalInformation {...props} />);
    edit("username");
    const input = document.querySelector<HTMLInputElement>("#pi-username")!;
    fireEvent.change(input, { target: { value: "ARNOB_1" } });
    expect(actions.username).not.toHaveBeenCalled();
    expect(save()).toBeDisabled();
    fireEvent.change(input, { target: { value: "bad name" } });
    expect(await screen.findByRole("alert")).toHaveTextContent("invalid");
    expect(save()).toBeDisabled();
    fireEvent.change(input, { target: { value: "someone" } });
    expect(await screen.findByText("taken")).toBeInTheDocument();
    expect(actions.username.mock.calls[0][1].get("intent")).toBe("check");
    expect(save()).toBeDisabled();
    actions.username.mockResolvedValue("available");
    fireEvent.change(input, { target: { value: "someone_free" } });
    expect(await screen.findByText("available")).toBeInTheDocument();
    expect(save()).toBeEnabled();
  });

  it("keeps failed fields editable, reports them, and preserves saved ones", async () => {
    actions.account.mockImplementation(async (_p: unknown, form: FormData) => form.get("operation") === "profile" ? "saved" : "error");
    render(<PersonalInformation {...props} />);
    edit("name"); edit("email");
    fireEvent.change(document.querySelector("#pi-name")!, { target: { value: "New Name" } });
    fireEvent.change(document.querySelector("#pi-email")!, { target: { value: "new@example.test" } });
    fireEvent.click(save());
    expect(await screen.findByText("partial")).toBeInTheDocument();
    expect(screen.getByText("New Name")).toBeInTheDocument();
    expect(document.querySelector("#pi-email")).toBeInTheDocument();
    expect(within(document.querySelector('[data-field="email"]')!).getByRole("alert")).toBeInTheDocument();
  });

  it("an email change keeps the shown email and explains confirmation", async () => {
    actions.account.mockResolvedValue("check_email");
    render(<PersonalInformation {...props} />);
    edit("email");
    fireEvent.change(document.querySelector("#pi-email")!, { target: { value: "new@example.test" } });
    fireEvent.click(save());
    expect(await screen.findByText("email_sent")).toBeInTheDocument();
    expect(screen.getByText("a@example.test")).toBeInTheDocument();
  });
});

describe("Change Password heading scope", () => {
  it("uses the new heading only when Player personal information is supplied", async () => {
    const { PersonalAccountSettings } = await import("../PersonalAccountSettings");
    const { unmount } = render(<PersonalAccountSettings name="A" username="a_b" personal={{ email: "a@example.test", contact: null }} />);
    expect(screen.getByRole("heading", { name: "personal.password_heading" })).toBeInTheDocument();
    unmount();
    render(<PersonalAccountSettings name="A" username="a_b" />);
    expect(screen.getByRole("heading", { name: "password_heading" })).toBeInTheDocument();
    expect(screen.queryByTestId("personal-information")).not.toBeInTheDocument();
  });
});
