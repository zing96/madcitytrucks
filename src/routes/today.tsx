import { createFileRoute } from '@tanstack/react-router';
import { TruckScreen, FeedError, FeedNotFound, pageHead } from '@/components/truck-ui';
import { truckFeedQuery } from '@/lib/queries';
import { validateTruckSearch } from '@/lib/truck-filters';
export const Route = createFileRoute('/today')({
  validateSearch: validateTruckSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(truckFeedQuery),
  head: () => pageHead('Today’s trucks', 'Browse today’s published Madison food truck schedules, cuisines, serving hours, and locations.'),
  errorComponent: FeedError,
  notFoundComponent: FeedNotFound,
  component: TodayPage,
});
function TodayPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return <TruckScreen screen="today" search={search} onSearch={next => { void navigate({ search: next, replace: true }); }} />;
}