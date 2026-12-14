import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import messages from "../../../../messages/en/owner.json";
import type { OwnerFacilityData } from "@/lib/data/contracts/owner-facility";
import { OwnerFacilitiesPanel } from "../OwnerFacilitiesPanel";

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/lib/data/services/owner-facility-actions", () => ({ saveOwnerFacility: save }));

const data: OwnerFacilityData = {
  facilities: [{
    id: "01000000-0000-4000-8000-000000000001", slug: "synthetic", name: "Synthetic QA Facility",
    verification_status: "active", description: "Synthetic test data", facility_type: "commercial_turf",
    ground_type: "indoor_turf", booking_mode: "request", division: "Dhaka", district: "Dhaka",
    area: "Mirpur", display_address: "Synthetic test address", business_phone: null,
    business_email: null, latitude: null, longitude: null, sports: ["football"], amenities: [],
  }],
  sports: [{ slug: "football", name_en: "Football", name_bn: "Football" }],
  amenities: [],
};

it("loads the saved facility, displays approval status, and reports a failed edit", async () => {
  save.mockResolvedValue({ status: "unavailable" });
  render(<NextIntlClientProvider locale="en" messages={{ owner: messages }}>
    <OwnerFacilitiesPanel data={data} />
  </NextIntlClientProvider>);

  fireEvent.change(screen.getByLabelText("Choose a facility"), { target: { value: data.facilities[0].id } });
  expect(screen.getByLabelText("Facility name")).toHaveValue("Synthetic QA Facility");
  expect(screen.getByLabelText("Area or upazila")).toHaveValue("mirpur");
  expect(screen.getByText("Approved")).toBeVisible();
  expect(screen.getByRole("checkbox", { name: "Football" })).toBeChecked();
  expect(screen.getByText(/Images are previewed on this device only/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Facility management is unavailable");
});
