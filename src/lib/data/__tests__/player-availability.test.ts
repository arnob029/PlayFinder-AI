import { beforeEach, describe, expect, it, vi } from "vitest";
import { savePlayerAvailability } from "@/lib/auth/player-availability-actions";
import { parsePlayerAvailability } from "@/lib/data/player-availability";

const service = vi.hoisted(() => ({ rpc: vi.fn(), session: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ rpc: service.rpc }) }));
vi.mock("@/lib/auth/account-session", () => ({ readAccountSession: service.session }));
vi.mock("next/cache", () => ({ revalidatePath: service.revalidate }));

function form(district: string, style: string, windows: string[]) {
  const data = new FormData();
  data.set("district", district);
  data.set("style", style);
  for (const window of windows) data.append("window", window);
  return data;
}

beforeEach(() => {
  vi.resetAllMocks();
  service.session.mockResolvedValue({ role: "player", isAuthenticated: true, isMockSession: false });
});

describe("Player availability", () => {
  it("accepts only canonical districts, supported styles and windows, in a stable order", () => {
    expect(parsePlayerAvailability("dhaka", "balanced", ["weekend_evening", "weekday_morning", "weekend_evening"]))
      .toEqual({ district: "dhaka", style: "balanced", windows: ["weekday_morning", "weekend_evening"] });
    expect(parsePlayerAvailability("Dhaka", "balanced", [])).toBeNull();
    expect(parsePlayerAvailability("invented", "balanced", [])).toBeNull();
    expect(parsePlayerAvailability("dhaka", "competitive", [])).toBeNull();
    expect(parsePlayerAvailability("dhaka", "balanced", ["midnight"])).toBeNull();
    expect(parsePlayerAvailability("dhaka", "balanced", "weekend_evening")).toBeNull();
  });

  it("validates before calling Supabase and saves through the Player RPC", async () => {
    expect(await savePlayerAvailability("idle", form("dhaka", "balanced", ["midnight"]))).toBe("invalid");
    expect(service.rpc).not.toHaveBeenCalled();
    service.rpc.mockResolvedValue({ error: null });
    expect(await savePlayerAvailability("idle", form("gazipur", "attacking", ["weekend_evening"]))).toBe("saved");
    expect(service.rpc).toHaveBeenCalledWith("save_my_player_availability", {
      p_district: "gazipur", p_style: "attacking", p_windows: ["weekend_evening"],
    });
    expect(service.revalidate).toHaveBeenCalled();
  });

  it("refuses non-Player sessions and reports database failures honestly", async () => {
    service.session.mockResolvedValue({ role: "owner", isAuthenticated: true, isMockSession: false });
    expect(await savePlayerAvailability("idle", form("dhaka", "balanced", []))).toBe("denied");
    expect(service.rpc).not.toHaveBeenCalled();
    service.session.mockResolvedValue({ role: "player", isAuthenticated: true, isMockSession: false });
    for (const [code, status] of [["42501", "denied"], ["22023", "invalid"], ["PGRST202", "unavailable"]]) {
      service.rpc.mockResolvedValue({ error: { code } });
      expect(await savePlayerAvailability("idle", form("dhaka", "balanced", []))).toBe(status);
    }
  });
});
