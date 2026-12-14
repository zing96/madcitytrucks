import { createFileRoute } from '@tanstack/react-router';
import { TruckScreen, FeedError, FeedNotFound, pageHead } from '@/components/truck-ui';
import { truckFeedForDate } from '@/lib/queries';
import { validateTruckSearch } from '@/lib/truck-filters';
export const Route = createFileRoute('/today')({
  validateSearch: validateTruckSearch,
  loaderDeps: ({ search }) => ({ date: search.date }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(truckFeedForDate(deps.date)),
  head: () => pageHead('Today & upcoming trucks', 'Browse all known Madison food trucks and their published daily schedules, serving hours, and locations.'),
  errorComponent: FeedError,
  notFoundComponent: FeedNotFound,
  component: TodayPage,
});
function TodayPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return <TruckScreen screen="today" search={search} onSearch={next => { void navigate({ search: next, replace: true }); }} />;
}