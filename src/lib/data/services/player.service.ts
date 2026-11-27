import type {
  PlayerDiscoveryData,
  PlayerDiscoveryFilters,
  PlayerProfileData,
} from "@/lib/data/contracts";
import {
  MOCK_PLAYERS,
  MOCK_PLAYER_PROFILES,
} from "@/lib/data/mocks/players.mock";
import type { PlayerService } from "./types";

export const mockPlayerService: PlayerService = {
  async discoverPlayers(
    filters: PlayerDiscoveryFilters = {},
  ): Promise<PlayerDiscoveryData> {
    const filtered = MOCK_PLAYERS.filter((player) => {
      if (
        filters.sport &&
        !player.preferredSports.some(
          (s) => s.toLowerCase() === filters.sport?.toLowerCase(),
        )
      ) {
        return false;
      }
      if (filters.skillLevel && player.skillLevel !== filters.skillLevel) {
        return false;
      }
      if (
        filters.position &&
        player.playingPosition?.toLowerCase() !== filters.position.toLowerCase()
      ) {
        return false;
      }
      if (
        filters.area &&
        player.preferredArea?.toLowerCase() !== filters.area.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

    return {
      players: filtered,
      totalCount: filtered.length,
    };
  },

  async getPlayerProfile(username: string): Promise<PlayerProfileData | null> {
    return (
      MOCK_PLAYER_PROFILES.find(
        (p) => p.username.toLowerCase() === username.toLowerCase(),
      ) ?? null
    );
  },
};
