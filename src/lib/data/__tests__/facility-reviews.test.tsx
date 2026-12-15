import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { getPendingFacilityReviews } from "@/lib/data/services/facility-reviews";
import { FacilityReviewPanel } from "@/components/dashboards/FacilityReviewPanel";
import admin from "../../../../messages/en/admin.json";

const { session, client, response, range, select, eq } = vi.hoisted(() => ({
  session: vi.fn(), client: vi.fn(), response: vi.fn(), range: vi.fn(), select: vi.fn(), eq: vi.fn(),
}));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: client }));
vi.mock("@/lib/auth/facility-review-actions", () => ({ reviewFacility: vi.fn() }));

// Synthetic local contract fixtures; these are not the staging intake records.
const rows = Array.from({ length: 101 }, (_, i) => ({
  id: `dc150000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
  slug: `synthetic-pending-${i + 1}`, name: `Synthetic pending facility ${i + 1}`,
  area: "Synthetic area", district: "Synthetic district", division: "Synthetic division", display_address: "Synthetic address",
  description: "Synthetic local contract fixture", verification_status: "pending_verification" as const,
}));
const account = { role: "super_admin", isAuthenticated: true, isMockSession: false, userId: "synthetic-admin" };

beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue(account);
  const query = { select, eq, order: vi.fn().mockReturnThis(), range, overrideTypes: response };
  select.mockReturnValue(query); eq.mockReturnValue(query); range.mockReturnValue(query);
  client.mockResolvedValue({ from: vi.fn().mockReturnValue(query) });
});

describe("authorized pending facility service", () => {
  it("returns all 20 distinct slugs and renders every queue row without extra private fields", async () => {
    response.mockResolvedValue({ data: rows.slice(0, 20).map(row => ({ ...row, private_phone: "private-test-value" })), count: 20, error: null });
    const result = await getPendingFacilityReviews();
    expect(result?.map(row => row.slug)).toEqual(rows.slice(0, 20).map(row => row.slug));
    expect(result).not.toEqual(expect.arrayContaining([expect.objectContaining({ private_phone: "private-test-value" })]));
    expect(select).toHaveBeenCalledWith("id,slug,name,area,district,division,display_address,description,verification_status", { count: "exact" });
    expect(eq).toHaveBeenCalledWith("verification_status", "pending_verification");
    const { container } = render(<NextIntlClientProvider locale="en" messages={{ admin }}>
      <FacilityReviewPanel facilities={result} />
    </NextIntlClientProvider>);
    expect(screen.getByRole("status")).toHaveTextContent("20 facilities awaiting review");
    expect(container.querySelectorAll("form[data-facility-slug]")).toHaveLength(20);
    for (const row of rows.slice(0, 20)) expect(screen.getByRole("heading", { name: row.name })).toBeVisible();
    expect(screen.queryByText("private-test-value")).not.toBeInTheDocument();
  });

  it("fetches the complete queue beyond the previous 100-record truncation", async () => {
    response.mockResolvedValueOnce({ data: rows.slice(0, 100), count: 101, error: null })
      .mockResolvedValueOnce({ data: rows.slice(100), count: 101, error: null });
    expect(await getPendingFacilityReviews()).toEqual(rows);
    expect(range.mock.calls).toEqual([[0, 99], [100, 199]]);
  });

  it.each([
    { ...account, role: "guest", isAuthenticated: false }, { ...account, role: "player" },
    { ...account, role: "owner" }, { ...account, isMockSession: true },
    { ...account, isAuthenticated: false }, { ...account, userId: null },
  ])("does not issue a facility query for an unauthorized identity: %j", async (identity) => {
    session.mockResolvedValue(identity);
    expect(await getPendingFacilityReviews()).toBeNull();
    expect(client).not.toHaveBeenCalled();
  });

  it.each([
    { data: null, count: 20, error: null }, { data: [], count: null, error: null },
    { data: [], count: 20, error: null }, { data: [null], count: 1, error: null },
    { data: [{ ...rows[0], slug: "" }], count: 1, error: null },
    { data: [{ ...rows[0], verification_status: "active" }], count: 1, error: null },
    { data: [rows[0], rows[0]], count: 2, error: null },
    { data: [rows[0], { ...rows[1], slug: rows[0].slug }], count: 2, error: null },
    { data: [rows[0]], count: 0, error: null }, { data: null, count: null, error: { code: "42501" } },
  ])("fails closed without partial or fixture results: %j", async (result) => {
    response.mockResolvedValue(result);
    expect(await getPendingFacilityReviews()).toBeNull();
  });

  it("rejects a changing count or failed later page instead of silently truncating", async () => {
    response.mockResolvedValueOnce({ data: rows.slice(0, 100), count: 101, error: null })
      .mockResolvedValueOnce({ data: rows.slice(100), count: 102, error: null });
    expect(await getPendingFacilityReviews()).toBeNull();
    response.mockResolvedValueOnce({ data: rows.slice(0, 100), count: 101, error: null })
      .mockRejectedValueOnce(new Error("Synthetic transport failure"));
    expect(await getPendingFacilityReviews()).toBeNull();
  });

  it("distinguishes a genuine empty queue from an unavailable queue", async () => {
    response.mockResolvedValue({ data: [], count: 0, error: null });
    expect(await getPendingFacilityReviews()).toEqual([]);
    client.mockResolvedValue(null);
    expect(await getPendingFacilityReviews()).toBeNull();
  });
});
