import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { getPendingFacilityPreviews } from "@/lib/data/services/pending-facility-previews";
import { DiscoverPageContent } from "@/components/discover/DiscoverPageContent";
import discover from "../../../../messages/en/discover.json";

const { session, connect, rpc } = vi.hoisted(() => ({ session: vi.fn(), connect: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth/account-session", () => ({ getAccountSession: session }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: connect }));
vi.mock("@/lib/data/PlatformStoreContext", () => ({ useOptionalPlatformStore: () => null }));
vi.mock("@/components/map/FacilityMap", () => ({ FacilityMap: () => null }));
const identity = { role: "player", userId: "synthetic-player", isAuthenticated: true, isMockSession: false };
// Clearly synthetic contract fixtures; never evidence of hosted staging records.
const rows = Array.from({ length: 101 }, (_, index) => ({ id: `e1000000-0000-4000-8000-${String(index+1).padStart(12,"0")}`,slug: `synthetic-turf-${index+1}`,name: `Synthetic Turf ${index+1}`,division: "Dhaka",district: "Dhaka",area: "Synthetic area",facility_type: "commercial_turf",ground_type: null,verification_status: "pending_verification",sports: [index%2 ? "football" : "cricket"] }));
beforeEach(() => { vi.resetAllMocks();session.mockResolvedValue(identity);connect.mockResolvedValue({ rpc }); });

describe("Pending preview service", () => {
  it("projects only permitted fields for all twenty records", async () => {
    rpc.mockResolvedValue({ data: rows.slice(0,20).map((row) => ({ ...row,private_phone: "PRIVATE-SYNTHETIC",description: "PRIVATE NOTE" })),error: null });
    const data = await getPendingFacilityPreviews();
    expect(data).toHaveLength(20);
    expect(data?.map((row) => row.slug)).toEqual(rows.slice(0,20).map((row) => row.slug));
    expect(JSON.stringify(data)).not.toContain("PRIVATE");
    expect(data?.every((row) => row.priceFrom===null && row.ratingAvg===null && row.imageUrl===null)).toBe(true);
  });
  it("reads every page without truncation", async () => {
    rpc.mockResolvedValueOnce({ data: rows.slice(0,100),error: null }).mockResolvedValueOnce({ data: rows.slice(100),error: null });
    expect(await getPendingFacilityPreviews()).toHaveLength(101);
    expect(rpc).toHaveBeenLastCalledWith("list_player_facility_details",{ p_after: rows[99].id,p_limit:100,p_slug:null });
  });
  it.each(["guest","owner"])("does not request previews for %s", async (role) => {
    session.mockResolvedValue({ ...identity,role });
    expect(await getPendingFacilityPreviews()).toBeNull();
    expect(connect).not.toHaveBeenCalled();
  });
  it("fails closed for a missing migration, malformed projection or duplicate page", async () => {
    rpc.mockResolvedValueOnce({ data:null,error:{ code:"PGRST202" } }).mockResolvedValueOnce({ data:[{ ...rows[0],verification_status:"rejected" }],error:null }).mockResolvedValueOnce({ data:[rows[0],rows[0]],error:null });
    expect(await getPendingFacilityPreviews()).toBeNull();
    expect(await getPendingFacilityPreviews()).toBeNull();
    expect(await getPendingFacilityPreviews()).toBeNull();
  });
});

describe("Player pending discovery", () => {
  it("renders twenty labeled previews, searches them, and never enables map pins or booking", async () => {
    rpc.mockResolvedValue({ data:rows.slice(0,20),error:null });
    const facilities = (await getPendingFacilityPreviews())!;
    render(<DiscoverPageContent facilities={[]} pendingFacilities={facilities} markers={[]} locale="en" useFixtureStore={false} />);
    expect(screen.getAllByText(discover.pending.badge)).toHaveLength(20);
    for (const button of screen.getAllByRole("button",{ name:discover.results.show_on_map })) expect(button).toBeEnabled();
    fireEvent.click(screen.getAllByRole("button",{name:discover.results.show_on_map})[0]);
    expect(screen.getByText(/Verified coordinates unavailable/)).toBeInTheDocument();
    expect(screen.queryByRole("link",{name:discover.results.directions})).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("checkbox",{ name:new RegExp(discover.comparison.select) })[0]);
    expect(within(screen.getByRole("region",{ name:discover.comparison.title })).getByText(discover.pending.badge)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(discover.filter.search_label),{ target:{ value:"Synthetic Turf 20" } });
    expect(screen.getByRole("heading",{ name:"Synthetic Turf 20" })).toBeInTheDocument();
    expect(screen.queryByRole("heading",{ name:"Synthetic Turf 2" })).not.toBeInTheDocument();
  });
});
