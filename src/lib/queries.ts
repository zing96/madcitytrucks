import { queryOptions } from "@tanstack/react-query";

import { getTruckFeed } from "./trucks.functions";

export const truckFeedQuery = queryOptions({
  queryKey: ["truck-feed"],
  queryFn: async () => {
    try {
      return { ...await getTruckFeed(), unavailable: false };
    } catch {
      // A connection failure is not an empty published schedule. Expose it to
      // the screens while keeping navigation and the map available for retry.
      return { today: [], all: [], refreshedAt: null, rosterRefreshedAt: null, madisonDate: '', unavailable: true };
    }
  },
  staleTime: 60_000,
});
