import { createFileRoute } from '@tanstack/react-router';
import { TruckScreen, FeedError, FeedNotFound, pageHead } from '@/components/truck-ui';
import { truckFeedQuery } from '@/lib/queries';
import { validateTruckSearch } from '@/lib/truck-filters';
export const Route = createFileRoute('/map')({
  validateSearch: validateTruckSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(truckFeedQuery),
  head: () => pageHead('Truck map', 'Explore Madison food truck locations on an interactive map with open-now, today, and all-truck filters.'),
  errorComponent: FeedError,
  notFoundComponent: FeedNotFound,
  component: MapPage,
});
function MapPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return <TruckScreen screen="map" search={search} onSearch={next => { void navigate({ search: next, replace: true }); }} />;
}