import { queryOptions } from "@tanstack/react-query";

import { getTruckFeed } from "./trucks.functions";

export const truckFeedQuery = queryOptions({
  queryKey: ["truck-feed"],
  queryFn: () => getTruckFeed(),
  staleTime: 60_000,
});
