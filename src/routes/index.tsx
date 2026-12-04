import { createFileRoute } from "@tanstack/react-router";
import { TruckScreen, FeedError, FeedNotFound, pageHead } from '@/components/truck-ui';
import { truckFeedQuery } from '@/lib/queries';
import { validateTruckSearch } from '@/lib/truck-filters';
export const Route = createFileRoute("/")({
  validateSearch: validateTruckSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(truckFeedQuery),
  head: () => pageHead('Open now', 'Find Madison food trucks open now, published serving hours, locations, and opening-soon stops.'),
  errorComponent: FeedError,
  notFoundComponent: FeedNotFound,
  component: Index,
});
function Index() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return <TruckScreen screen="now" search={search} onSearch={next => { void navigate({ search: next, replace: true }); }} />;
}
