import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider, createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import enPlayers from "../../../../messages/en/players.json";
import bnPlayers from "../../../../messages/bn/players.json";
import { PlayerContact } from "@/components/player/PlayerContact";
import { PlayerContactForm } from "@/components/player/PlayerContactForm";
import { computeWhatsappDistribution, formatPhoneDisplay, normalizePhone, whatsappUrl } from "@/lib/data/services/player-contact-format";
import { getCommunityPlayerContact } from "@/lib/data/services/player-contact";
import { readFileSync } from "node:fs";
import { parseCsv, toSql, validateContacts } from "../../../../tools/player-contacts/validate-contacts.mjs";

const { rpc, client, save } = vi.hoisted(() => ({ rpc: vi.fn(), client: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: client }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data/services/player-contact", async (original) => ({ ...(await original<typeof import("@/lib/data/services/player-contact")>()), saveMyPlayerContact: save }));
beforeEach(() => { vi.resetAllMocks(); client.mockResolvedValue({ rpc }); });

const translator = (locale: "en" | "bn") => {
  const t = createTranslator({ locale, messages: { players: locale === "en" ? enPlayers : bnPlayers }, namespace: "players" });
  return (key: string, values?: Record<string, string>) => t(key as never, values as never);
};

describe("number normalisation and formatting", () => {
  it.each([
    ["01300000001", "+8801300000001"], ["8801300000001", "+8801300000001"], ["+880 1300-000001", "+8801300000001"],
    ["008801300000001", "+8801300000001"], ["+1 (202) 555-0123", "+12025550123"],
  ])("normalises %s to %s", (input, expected) => expect(normalizePhone(input)).toBe(expected));
  it.each(["", "abc", "0130000000", "01000000001", "12345678", "+880100000000", null, undefined])("rejects %s", (input) => expect(normalizePhone(input as string)).toBeNull());
  it("maps every Bangladesh form of one number to the same value, so duplicates are caught", () => {
    expect(new Set(["01300000001", "8801300000001", "+8801300000001", "+880 13000-00001"].map(normalizePhone)).size).toBe(1);
  });
  it("formats a readable international number and builds a direct chat link only for valid numbers", () => {
    expect(formatPhoneDisplay("+8801300000001")).toBe("+880 1300-000001");
    expect(whatsappUrl("+8801300000001")).toBe("https://wa.me/8801300000001");
    expect(whatsappUrl("01300000001")).toBeNull(); expect(whatsappUrl(null)).toBeNull(); expect(whatsappUrl("+8801300000001 ")).toBeNull();
  });
});

describe("WhatsApp distribution", () => {
  it("reports the actual coverage and the gap without counting unverified numbers", () => {
    expect(computeWhatsappDistribution(1454, 0, 0)).toEqual({ total: 1454, withContact: 0, verifiedWhatsapp: 0, withoutWhatsapp: 1454, verifiedPercent: 0, targetPercent: 60, targetCount: 873, additionalNeeded: 873 });
    const partial = computeWhatsappDistribution(1454, 1000, 400);
    expect(partial.verifiedPercent).toBe(27.5); expect(partial.additionalNeeded).toBe(473);
    expect(computeWhatsappDistribution(1454, 1454, 873)).toMatchObject({ verifiedPercent: 60, additionalNeeded: 0, withoutWhatsapp: 581 });
    expect(computeWhatsappDistribution(0, 0, 0).verifiedPercent).toBe(0);
  });
});

describe("contact section", () => {
  const verified = { shared: true, phone: "+8801300000001", whatsapp: "+8801300000001" };
  it.each(["en", "bn"] as const)("shows number and WhatsApp button for a verified, shared contact in %s", (locale) => {
    render(<PlayerContact locale={locale} username="a" viewer="player" contact={verified} t={translator(locale)} />);
    expect(screen.getByTestId("contact-number")).toHaveTextContent("+880 1300-000001");
    const button = screen.getByTestId("whatsapp-button");
    expect(button).toHaveAttribute("href", "https://wa.me/8801300000001");
    expect(button).toHaveAttribute("target", "_blank"); expect(button).toHaveAttribute("rel", expect.stringContaining("noopener"));
    expect(button).toHaveTextContent(locale === "en" ? "Contact via WhatsApp" : "হোয়াটসঅ্যাপে যোগাযোগ করুন");
  });
  it("shows exactly 'WhatsApp not available' without a verified WhatsApp number but still shows the shared number", () => {
    render(<PlayerContact locale="en" username="a" viewer="player" contact={{ shared: true, phone: "+8801300000002", whatsapp: null }} t={translator("en")} />);
    expect(screen.getByTestId("whatsapp-unavailable").textContent).toBe("WhatsApp not available");
    expect(screen.queryByTestId("whatsapp-button")).toBeNull();
    expect(screen.getByTestId("contact-number")).toHaveTextContent("+880 1300-000002");
  });
  it("keeps each Player's own number on their own chat link", () => {
    const { unmount } = render(<PlayerContact locale="en" username="a" viewer="player" contact={verified} t={translator("en")} />);
    expect(screen.getByTestId("whatsapp-button")).toHaveAttribute("href", "https://wa.me/8801300000001"); unmount();
    render(<PlayerContact locale="en" username="b" viewer="player" contact={{ shared: true, phone: "+8801300000009", whatsapp: "+8801300000009" }} t={translator("en")} />);
    expect(screen.getByTestId("whatsapp-button")).toHaveAttribute("href", "https://wa.me/8801300000009");
    expect(document.body.textContent).not.toContain("1300-000001");
  });
  it("hides numbers that are not shared and every number from guests", () => {
    const { unmount } = render(<PlayerContact locale="en" username="a" viewer="player" contact={{ shared: false, phone: null, whatsapp: null }} t={translator("en")} />);
    expect(screen.getByTestId("contact-number")).toHaveTextContent("Not shared"); unmount();
    render(<PlayerContact locale="en" username="a" viewer="guest" contact={verified} t={translator("en")} />);
    expect(document.body.textContent).not.toMatch(/1300|wa\.me/); expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.queryByTestId("whatsapp-button")).toBeNull();
  });
  it("reports unavailable data and gives the owner a management link", () => {
    const { unmount } = render(<PlayerContact locale="en" username="a" viewer="player" contact={null} t={translator("en")} />);
    expect(screen.getByRole("status")).toHaveTextContent("could not be loaded"); unmount();
    render(<PlayerContact locale="en" username="a" viewer="self" contact={verified} t={translator("en")} />);
    expect(screen.getByRole("link", { name: "Manage your contact details" })).toHaveAttribute("href", "/en/dashboard/profile");
    expect(document.body.textContent).not.toContain("1300");
  });
  it("lays out in one column on narrow screens and two from the sm breakpoint", () => {
    render(<PlayerContact locale="en" username="a" viewer="player" contact={verified} t={translator("en")} />);
    expect(screen.getByTestId("player-contact").querySelector("dl")?.className).toMatch(/grid .*sm:grid-cols-2/);
  });
});

describe("generated Bangladesh contact numbers for generated profiles", () => {
  const sql = readFileSync("supabase/migrations/029_generated_player_contacts.sql", "utf8");
  // TypeScript mirror of app_private.generated_contact_phone / generated_contact_whatsapp in migration 029.
  const MULTIPLIER = 48271, OFFSET = 31415927;
  const generated = (i: number) => `+88012${String((i * MULTIPLIER + OFFSET) % 100000000).padStart(8, "0")}`;
  const showsButton = (ordinal: number) => ordinal % 5 < 3;
  const digitsOnly = (e164: string) => e164.replace(/\D/g, "");
  it("keeps the mirror in step with the migration's constants", () => {
    expect(sql).toContain(`* ${MULTIPLIER}) + ${OFFSET}) % 100000000`);
    expect(sql).toContain("'+88012'");
    expect(sql).toContain("p_rank % 5 < 3");
  });
  it("gives all 1,454 generated profiles distinct +880 numbers in one valid format", () => {
    const numbers = Array.from({ length: 1454 }, (_, i) => generated(i));
    expect(new Set(numbers).size).toBe(1454);
    numbers.forEach((n) => {
      expect(n).toMatch(/^\+88012[0-9]{8}$/);
      expect(n).not.toMatch(/^\+8801[3-9]/); // never an operator prefix
      expect(n.startsWith("+1")).toBe(false);
      expect(whatsappUrl(n)).toBe(`https://wa.me/${n.slice(1)}`);
    });
  });
  it("splits 60% / 40% deterministically: 873 show the button, 581 show 'WhatsApp not available'", () => {
    const withButton = Array.from({ length: 1454 }, (_, i) => showsButton(i)).filter(Boolean).length;
    expect(withButton).toBe(873);
    expect(1454 - withButton).toBe(581);
    expect(Array.from({ length: 1454 }, (_, i) => showsButton(i))).toEqual(Array.from({ length: 1454 }, (_, i) => showsButton(i)));
  });
  it("builds the wa.me link from digits only, with no plus, spaces or hyphens", () => {
    const n = generated(0);
    expect(whatsappUrl(n)).toBe(`https://wa.me/${digitsOnly(n)}`);
    expect(whatsappUrl(n)).toMatch(/^https:\/\/wa\.me\/[0-9]+$/);
    expect(whatsappUrl("+880 12-34")).toBeNull();
  });
  it("shows the number and a working wa.me button without any verification step or claim", () => {
    const n = generated(0);
    render(<PlayerContact locale="en" username="a" viewer="player" contact={{ shared: true, phone: n, whatsapp: n }} t={translator("en")} />);
    expect(screen.getByTestId("contact-number")).toHaveTextContent(formatPhoneDisplay(n));
    expect(formatPhoneDisplay(n)).toMatch(/^\+880 12[0-9]{2}-[0-9]{6}$/);
    const button = screen.getByTestId("whatsapp-button");
    expect(button).toHaveAttribute("href", `https://wa.me/${digitsOnly(n)}`);
    expect(button).toHaveAttribute("target", "_blank");
    expect(screen.queryByText(/not shared/i)).toBeNull();
    expect(document.body.textContent).not.toMatch(/verified|otp|demo|fake|synthetic|seeded|generated|\btest\b|sample|mock|dummy/i);
  });
  it("shows 'WhatsApp not available' for the remaining 40% and still shows the number, never 'Not shared'", () => {
    const n = generated(3);
    render(<PlayerContact locale="en" username="a" viewer="player" contact={{ shared: true, phone: n, whatsapp: null }} t={translator("en")} />);
    expect(screen.getByTestId("whatsapp-unavailable").textContent).toBe("WhatsApp not available");
    expect(screen.queryByTestId("whatsapp-button")).toBeNull();
    expect(screen.getByTestId("contact-number")).toHaveTextContent(formatPhoneDisplay(n));
    expect(screen.queryByText(/not shared/i)).toBeNull();
  });
  it("shows nothing to a guest, and only a Player who chose not to share shows 'Not shared'", () => {
    const n = generated(0);
    const { unmount } = render(<PlayerContact locale="en" username="a" viewer="guest" contact={{ shared: true, phone: n, whatsapp: n }} t={translator("en")} />);
    expect(document.body.textContent).not.toContain(formatPhoneDisplay(n)); unmount();
    render(<PlayerContact locale="en" username="a" viewer="player" contact={{ shared: false, phone: null, whatsapp: null }} t={translator("en")} />);
    expect(screen.getByText(/not shared/i)).toBeInTheDocument();
  });
  it("uses no fake/demo/synthetic wording in either language", () => {
    const words = /demo|fake|synthetic|seeded|generated|\btest\b|sample|mock|dummy|ডেমো|নকল|কৃত্রিম|পরীক্ষামূলক/i;
    expect(JSON.stringify(enPlayers.contact)).not.toMatch(words);
    expect(JSON.stringify(bnPlayers.contact)).not.toMatch(words);
    render(<PlayerContact locale="bn" username="a" viewer="player" contact={{ shared: true, phone: generated(1), whatsapp: generated(1) }} t={translator("bn")} />);
    expect(document.body.textContent).not.toMatch(words);
  });
  it("exposes no provenance or availability fields through the service", async () => {
    rpc.mockResolvedValue({ data: { shared: true, phone: generated(0), whatsapp: generated(0), source: "project_generated", whatsapp_available: true }, error: null });
    expect(await getCommunityPlayerContact("gen_0001")).toEqual({ shared: true, phone: generated(0), whatsapp: generated(0) });
  });
  it("needs no provider: a shared, displayed contact is enough for the button", async () => {
    rpc.mockResolvedValue({ data: { shared: true, phone: generated(1), whatsapp: generated(1) }, error: null });
    const contact = await getCommunityPlayerContact("gen_0002");
    expect(contact?.whatsapp).toBe(generated(1));
  });
});

describe("service parsing never trusts inconsistent data", () => {
  const give = (data: unknown) => rpc.mockResolvedValue({ data, error: null });
  it("accepts a consistent payload", async () => { give({ shared: true, phone: "+8801300000001", whatsapp: "+8801300000001" }); expect(await getCommunityPlayerContact("a")).toEqual({ shared: true, phone: "+8801300000001", whatsapp: "+8801300000001" }); });
  it.each([
    [{ shared: true, phone: "+8801300000001", whatsapp: "+8801300000002" }], [{ shared: false, phone: "+8801300000001", whatsapp: null }],
    [{ shared: true, phone: "01300000001", whatsapp: null }], [{ shared: true, phone: null, whatsapp: "+8801300000001" }], [null], ["x"],
  ])("rejects %o", async (payload) => { give(payload); expect(await getCommunityPlayerContact("a")).toBeNull(); });
  it("returns null on a denied call", async () => { rpc.mockResolvedValue({ data: null, error: { code: "42501" } }); expect(await getCommunityPlayerContact("a")).toBeNull(); });
});

describe("own contact form", () => {
  const form = (initial = null as Parameters<typeof PlayerContactForm>[0]["initial"]) => render(<NextIntlClientProvider locale="en" messages={{ players: enPlayers }}><PlayerContactForm initial={initial} /></NextIntlClientProvider>);
  it("validates, reports duplicates without revealing the owner, and saves the normalised number", async () => {
    form();
    fireEvent.change(screen.getByLabelText(/Contact Number/), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    expect(screen.getByRole("alert")).toHaveTextContent("valid mobile number"); expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Contact Number/), { target: { value: "01300000001" } });
    save.mockResolvedValueOnce("duplicate");
    fireEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("cannot be used");
    save.mockResolvedValueOnce("saved");
    fireEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    expect(await screen.findByRole("status")).toHaveTextContent("saved");
    expect((screen.getByLabelText(/Contact Number/) as HTMLInputElement).value).toBe("+8801300000001");
    expect(save).toHaveBeenLastCalledWith({ phone: "01300000001", share: false, whatsappConsent: false });
    expect(screen.getByTestId("whatsapp-state")).toHaveTextContent("not verified");
  });
  it("shows verification as unverified after the number changes", async () => {
    form({ phone: "+8801300000001", share: true, whatsappConsent: true, whatsappVerified: true });
    expect(screen.getByTestId("whatsapp-state")).toHaveTextContent("WhatsApp verified");
    fireEvent.change(screen.getByLabelText(/Contact Number/), { target: { value: "01300000002" } });
    save.mockResolvedValueOnce("saved");
    fireEvent.click(screen.getByRole("button", { name: "Save contact details" }));
    await screen.findByRole("status");
    expect(screen.getByTestId("whatsapp-state")).toHaveTextContent("not verified");
  });
});

describe("authorized contact validation tool", () => {
  const csv = (rows: string[]) => parseCsv(["username,phone,share_consent,whatsapp_consent,whatsapp_verification_ref", ...rows].join("\n"));
  it("rejects duplicates after normalisation, missing consent and invalid numbers; verifies only with a provider reference", () => {
    const { accepted, rejected } = validateContacts(csv([
      "pla,01300000001,yes,yes,ref-1", "plb,+8801300000001,yes,no,", "plc,01300000002,no,yes,ref-2", "pld,12,yes,no,", "ple,01300000003,yes,yes,", "plf,01300000004,yes,yes,ref-4",
    ]));
    expect(accepted.map((r) => r.username)).toEqual(["ple", "plf"]);
    expect(accepted.find((r) => r.username === "ple")?.verified).toBe(false);
    expect(accepted.find((r) => r.username === "plf")?.verified).toBe(true);
    expect(rejected.map((r) => `${r.row.username}:${r.reason}`).sort()).toEqual([
      "pla:duplicate number after normalisation", "plb:duplicate number after normalisation", "plc:no documented consent to share", "pld:invalid phone number",
    ]);
  });
  it("emits SQL that never overwrites and never marks unverified numbers as verified", () => {
    const sql = toSql(validateContacts(csv(["ple,01300000003,yes,yes,", "plf,01300000004,yes,yes,ref-4"])).accepted);
    expect(sql).toContain("ON CONFLICT DO NOTHING");
    expect(sql).toMatch(/'\+8801300000003', true, true, NULL, NULL, NULL/);
    expect(sql).toMatch(/'\+8801300000004', true, true, '\+8801300000004', now\(\), 'ref-4'/);
  });
});
