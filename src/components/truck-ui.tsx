import { Link, useRouter } from '@tanstack/react-router';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { lazy, Suspense, useEffect } from 'react';
import { ClientOnly } from '@tanstack/react-router';
import { ArrowRight, CalendarDays, Clock3, Compass, ExternalLink, LocateFixed, Map, MapPin, Navigation, Radio, RefreshCw, Search, SlidersHorizontal, Truck, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { TEST_MINUTES, testScheduleFeed } from '@/lib/test-schedules';
import { truckFeedForDate } from '@/lib/queries';
import { computeStatus, directionsUrl, formatTime, freshnessLine, haversineMiles, STATUS_LABEL, statusLine, type TruckEntry, type TruckStatus } from '@/lib/madison';
import { filterTrucks, trucksForDay, shiftScheduleDate, type TruckSearch } from '@/lib/truck-filters';
import { TruckTestClock, useTruckLocation } from './truck-location';
import { getTruckLiveStatus, prepareTruckLiveStatus } from '@/lib/trucks.functions';
import { googleStatusLabel } from '@/lib/google-places';

const TruckMap = lazy(() => import('./truck-map'));
export type Screen = 'now' | 'map' | 'today';
export function pageHead(title: string, description: string) {
  return { meta: [{ title: `${title} · Madison Food Trucks` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} · Madison Food Trucks` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] };
}
export function FeedError() {
  const router = useRouter();
  return <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-4 px-6 text-center"><Truck className="size-12 text-primary" /><h1 className="text-2xl font-bold">The truck list couldn’t load</h1><p className="text-muted-foreground">Please try again in a moment.</p><Button onClick={() => void router.invalidate()}><RefreshCw />Try again</Button></div>;
}
export function FeedNotFound() { return <FeedError />; }

export function StatusBadge({ status, estimated = false }: { status: TruckStatus; estimated?: boolean }) {
  const color = status === 'OPEN' ? 'bg-open-soft text-open' : status === 'OPENING_SOON' || status === 'CLOSED_TODAY' ? 'bg-soon-soft text-soon-foreground' : 'bg-closed-soft text-closed';
  return <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-semibold ${color}`}><span className="size-1.5 rounded-full bg-current" />{estimated ? 'Estimated · ' : ''}{STATUS_LABEL[status]}</span>;
}

export function TruckCard({ entry }: { entry: TruckEntry }) {
  const { now, position } = useTruckLocation();
  const prepareLiveStatus = useServerFn(prepareTruckLiveStatus);
  const checkLiveStatus = useServerFn(getTruckLiveStatus);
  const live = useMutation({ gcTime: 0, mutationFn: async () => {
    if (!entry.googlePlaceId) return { data: null, error: 'No Google place matched.' };
    await prepareLiveStatus();
    return checkLiveStatus({ data: { placeId: entry.googlePlaceId } });
  } });
  const google = live.data?.data;
  const status = computeStatus(entry, now);
  const otherDay = Boolean(entry.date && entry.date !== now.date);
  const directions = directionsUrl(entry);
  const distance = position && entry.latitude !== null && entry.longitude !== null ? haversineMiles(position, { lat: entry.latitude, lng: entry.longitude }) : null;
  const source = entry.sourceUrl ?? entry.vendorSourceUrl;
  return <article className="overflow-hidden rounded-lg border border-border bg-card shadow-card">
    {entry.imageUrl && <img src={entry.imageUrl} alt={entry.name} className="aspect-[2.4/1] w-full object-cover" loading="lazy" />}
    <div className="p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-medium uppercase text-muted-foreground">{entry.cuisine ?? 'Food truck'}</span>{otherDay ? <span className="rounded bg-muted px-2 py-1 text-xs font-semibold">Published schedule</span> : <StatusBadge status={status} estimated={entry.confidence === 'ESTIMATED'} />}</div>
      <h3 className="text-xl font-bold">{entry.name}</h3>
      <div className="mt-3 flex gap-2 text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div><p>{entry.locationName ?? entry.address ?? 'Location not published'}</p>{entry.locationName && entry.address && <p className="mt-0.5 text-xs text-muted-foreground">{entry.address}</p>}{distance !== null && <p className="mt-1 text-xs text-primary">{distance.toFixed(1)} miles away</p>}</div></div>
      <div className="mt-3 flex items-center gap-2 text-sm font-medium"><Clock3 className="size-4 text-muted-foreground" />{otherDay ? `${formatTime(entry.openTime)} – ${formatTime(entry.closeTime)}` : !entry.date ? 'No schedule published for this day' : statusLine(entry, status)}</div>
      {entry.date && entry.openTime && entry.closeTime && <p className="mt-1 pl-6 text-xs text-muted-foreground">{entry.date === now.date ? 'Today' : entry.date} · {formatTime(entry.openTime)} – {formatTime(entry.closeTime)}</p>}
      {entry.googlePlaceId && <div className="mt-4 rounded-md border border-border p-3">
        <Button size="sm" variant="secondary" disabled={live.isPending} onClick={() => live.mutate()}>{live.isPending ? 'Checking live hours…' : 'Check live hours'}</Button>
        {(live.data?.error || live.isError) && <p role="alert" className="mt-2 text-sm">{live.data?.error ?? 'Live hours could not be checked. Try again.'}</p>}
        {google && <div className="mt-3 space-y-2 text-sm" aria-live="polite">
          <p className="font-semibold">{googleStatusLabel(google)}</p>
          <p className="text-xs text-muted-foreground">Google listing hours, not confirmation of today’s truck stop.</p>
          {(google.currentOpeningHours?.weekdayDescriptions ?? google.regularOpeningHours?.weekdayDescriptions ?? []).map((hours, index) => <p key={index}>{hours}</p>)}
          {google.formattedAddress && <p>{google.formattedAddress}</p>}
          {google.googleMapsUri && <a href={google.googleMapsUri} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">View on Google Maps<ExternalLink className="size-3" /></a>}
          <p translate="no" className="whitespace-nowrap font-sans text-sm font-normal not-italic tracking-normal text-foreground">Google Maps</p>
        </div>}
        <p className="mt-2 text-xs text-muted-foreground"><Link to="/terms" className="underline">Terms</Link> · <Link to="/privacy" className="underline">Privacy</Link></p>
      </div>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3"><span className="max-w-full text-xs text-muted-foreground">{otherDay ? 'Published schedule for this date' : freshnessLine(entry)}</span><div className="flex gap-3">{source && <a href={source} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-4">Source<ExternalLink className="size-3" /></a>}{directions && <Button size="sm" variant="secondary" asChild><a href={directions} target="_blank" rel="noreferrer"><Navigation />Directions</a></Button>}</div></div>
    </div>
  </article>;
}

function EmptyState({ kind, filtered }: { kind: 'now' | 'soon' | 'today' | 'known'; filtered?: boolean }) {
  return <div className="empty-state relative flex flex-col items-center px-6 py-9 text-center">
    <div className="mb-5 flex h-20 w-32 items-center justify-center text-primary"><Truck strokeWidth={1.2} className="size-20" /><span className="relative -ml-2 -mt-8 size-3 rounded-full bg-accent" /></div>
    <h3 className="text-xl font-semibold">{filtered ? 'No trucks match your search' : kind === 'now' ? 'Nothing confirmed open right now' : kind === 'soon' ? 'No upcoming openings published' : kind === 'today' ? 'Today’s schedule is still quiet' : 'No trucks published yet'}</h3>
    <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">{filtered ? 'Try another cuisine or clear your filters.' : kind === 'now' ? 'No current opening hours have been published. Check today’s schedule before heading out.' : 'We’ll show trucks here when public information is available. No guessed hours or locations.'}</p>
    {kind === 'now' && !filtered && <Button asChild variant="link" className="mt-3"><Link to="/today">Check today’s schedule<ArrowRight /></Link></Button>}
  </div>;
}

export function TruckScreen({ screen, search, onSearch }: { screen: Screen; search: TruckSearch; onSearch: (next: TruckSearch) => void }) {
  const { data: liveFeed, refetch, isFetching } = useSuspenseQuery(truckFeedForDate(screen === 'today' ? search.date : undefined));
  const { now: liveNow, position, requestLocation, locating, locationError } = useTruckLocation();
  const testing = search.test === true;
  const now = testing ? { date: liveNow.date || liveFeed.madisonDate || '2026-12-13', minutes: TEST_MINUTES } : liveNow;
  const feed = testing ? testScheduleFeed(now.date) : liveFeed;
  useEffect(() => { const timer = setInterval(() => { void refetch(); }, 60_000); return () => clearInterval(timer); }, [refetch]);
  const cuisines = [...new Set(feed.all.map(entry => entry.cuisine).filter((value): value is string => Boolean(value)))].sort();
  const filtered = Boolean(search.q || (search.cuisine && search.cuisine !== 'all') || (search.status && search.status !== 'all' && screen !== 'map'));
  const selectedDate = screen === 'today' ? search.date ?? feed.madisonDate ?? now.date : now.date;
  const dayRef = { date: selectedDate, minutes: selectedDate === now.date ? now.minutes : 0 };
  const sourceEntries = screen === 'today' ? trucksForDay(feed.all, feed.today, selectedDate) : feed.all;
  const entries = filterTrucks(sourceEntries, screen === 'map' ? { ...search, status: search.status ?? 'OPEN' } : search, screen === 'today' ? dayRef : now);
  const open = entries.filter(entry => computeStatus(entry, now) === 'OPEN');
  const soon = entries.filter(entry => computeStatus(entry, now) === 'OPENING_SOON');
  const openCount = feed.today.filter(entry => computeStatus(entry, now) === 'OPEN').length;
  const dateLabel = selectedDate ? new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'long', month: 'short', day: 'numeric' }).format(new Date(`${selectedDate}T18:00:00Z`)) : 'Madison, Wisconsin';
  const updated = feed.refreshedAt ? new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(feed.refreshedAt)) : null;
    const modeSearch = testing ? { test: true } : {};
  return <TruckTestClock now={now}><div className="min-h-dvh pb-24">
    <header className="border-b border-border bg-card"><div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8"><Link to="/" search={modeSearch} className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Truck className="size-6" /></span><span className="font-display text-base font-bold leading-tight">MADISON<span className="block text-xs font-medium text-muted-foreground">FOOD TRUCKS</span></span></Link><div className="flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="size-3.5 text-primary" />Madison, WI</div></div></header>
    <main className={screen === 'map' ? 'mx-auto max-w-5xl' : 'mx-auto max-w-5xl px-5 sm:px-8'}>
      <div className={`mt-4 rounded-lg border border-border bg-card px-4 py-3 ${screen === 'map' ? 'mx-5 sm:mx-8' : ''}`}>
        <div className="flex items-center justify-between gap-4"><label htmlFor="test-schedules" className="text-sm font-semibold">Test schedules</label><Switch id="test-schedules" checked={testing} onCheckedChange={enabled => onSearch(enabled ? { test: true } : {})} /></div>
        <p className="mt-1 text-xs text-muted-foreground">{testing ? 'TEST MODE · Fictional trucks, hours, and stops. Simulated Madison time: 12:00 PM today. Do not travel based on these listings.' : 'Off · Showing real published information only. Turn on to preview fictional trucks and map pins.'}</p>
      </div>
      {feed.unavailable && <div role="alert" className={`mt-4 border-l-2 border-soon bg-soon-soft px-4 py-3 text-sm text-soon-foreground ${screen === 'map' ? 'mx-5 sm:mx-8' : ''}`}><p className="font-semibold">Truck schedules are temporarily unavailable</p>{screen !== 'map' && <p className="mt-1 text-xs">We can’t reach the published listings. Please refresh in a moment.</p>}</div>}
      <div className={screen === 'map' ? 'map-heading px-5 pt-6 sm:px-8' : 'pt-7 sm:pt-10'}><div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground"><span className="h-px w-5 bg-accent" />{dateLabel}</div><div className="flex items-end justify-between gap-3"><h1 className="font-display text-4xl font-bold sm:text-5xl">{screen === 'now' ? 'Good food. Right now.' : screen === 'today' ? 'On the menu today.' : 'Find your next bite.'}</h1><Button variant="ghost" size="icon" title="Refresh truck listings" aria-label="Refresh truck listings" disabled={isFetching} onClick={() => void refetch()}><RefreshCw className={isFetching ? 'animate-spin' : ''} /></Button></div><p className="mt-3 text-sm text-muted-foreground">{screen === 'now' ? 'A little local flavor, wherever the day takes you.' : screen === 'today' ? 'Every known truck. All published stops for your selected day — not just what’s open.' : 'Madison’s food trucks, one stop at a time.'}</p>
        <div className="mt-6 flex items-center justify-between gap-2 border-y border-border py-3"><span className="flex flex-wrap items-center gap-2 text-xs font-medium"><span className={`size-2 rounded-full ${feed.unavailable ? 'bg-soon' : 'bg-open'}`} />{feed.unavailable ? 'Awaiting published schedules' : <>{screen === 'today' ? `${feed.all.length} known trucks` : `${openCount} open now`}<span className="ml-1 text-muted-foreground">· {feed.today.length} published stops{screen === 'today' && selectedDate !== now.date ? ' on this date' : ' today'}</span></>}</span><Button variant="ghost" size="sm" className="h-7 px-1 text-primary" onClick={requestLocation} disabled={locating} title="Use your location"><LocateFixed />{locating ? 'Locating…' : position ? 'Nearby' : 'Near me'}</Button></div>
        {locationError && <p role="status" className="mt-2 text-xs text-muted-foreground">{locationError}</p>}
        {screen === 'today' && selectedDate && <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center gap-2"><label htmlFor="schedule-date" className="text-sm font-semibold">Schedule date</label><Input id="schedule-date" type="date" className="w-auto bg-card" value={selectedDate} onChange={event => { if (event.target.value) onSearch({ ...search, date: event.target.value }); }} /><Button size="sm" variant="secondary" onClick={() => onSearch({ ...search, date: now.date || feed.madisonDate })}>Today</Button></div>
          <div role="group" aria-label="Upcoming days" className="flex gap-2 overflow-x-auto pb-2">{Array.from({ length: 8 }, (_, offset) => shiftScheduleDate(now.date || feed.madisonDate, offset)).map(date => <Button key={date} size="sm" className="shrink-0" variant={date === selectedDate ? 'default' : 'secondary'} aria-pressed={date === selectedDate} onClick={() => onSearch({ ...search, date })}>{new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${date}T12:00:00Z`))}</Button>)}</div>
          <p className="text-xs text-muted-foreground">Trucks without a published stop are shown as unknown, not closed.</p>
        </div>}
        <div className="relative mt-5"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label="Search trucks" placeholder="Search trucks, food, or a neighborhood" value={search.q ?? ''} onChange={event => onSearch({ ...search, q: event.target.value })} className="h-10 bg-card pl-10 pr-10 text-sm shadow-none" />{search.q && <Button size="icon" variant="ghost" className="absolute right-0 top-0 h-10" aria-label="Clear search" onClick={() => onSearch({ ...search, q: '' })}><X /></Button>}</div>
        <div className="my-4 flex flex-wrap items-center gap-2"><SlidersHorizontal className="mr-1 size-4 text-muted-foreground" /><select aria-label="Filter cuisine" className="h-9 max-w-full rounded-md border border-input bg-card px-3 text-xs" value={search.cuisine ?? 'all'} onChange={event => onSearch({ ...search, cuisine: event.target.value })}><option value="all">All cuisines</option>{cuisines.map(cuisine => <option key={cuisine} value={cuisine}>{cuisine}</option>)}</select>
          {screen !== 'map' && <select aria-label="Filter status" className="h-9 max-w-full rounded-md border border-input bg-card px-3 text-xs" value={search.status ?? 'all'} onChange={event => onSearch({ ...search, status: event.target.value })}><option value="all">All statuses</option><option value="OPEN">Open now</option><option value="OPENING_SOON">Opening soon</option>{screen === 'today' && <><option value="CLOSED_TODAY">Opens later</option><option value="CLOSED">Closed</option><option value="UNKNOWN">Unknown</option></>}</select>}
          {filtered && <Button variant="ghost" size="sm" onClick={() => onSearch(modeSearch)}><X />Clear</Button>}
        </div>
      </div>
      {screen === 'map' ? <><div className="mb-4 flex gap-1 px-5 sm:px-8" role="group" aria-label="Map status filter">{[{ value: 'OPEN', label: 'Open now' }, { value: 'today', label: 'Today' }, { value: 'all', label: 'All trucks' }].map(item => <Button key={item.value} size="sm" variant={(search.status ?? 'OPEN') === item.value ? 'default' : 'secondary'} aria-pressed={(search.status ?? 'OPEN') === item.value} onClick={() => onSearch({ ...search, status: item.value })}>{item.label}</Button>)}</div><ClientOnly fallback={<MapLoading />}><Suspense fallback={<MapLoading />}><TruckMap entries={entries} /></Suspense></ClientOnly></> : screen === 'now' ? <><section className="mt-7"><SectionTitle icon="open" title="Open now" count={open.length} /><div className="mt-4 grid gap-4 sm:grid-cols-2">{open.map(entry => <TruckCard key={entry.scheduleId ?? entry.vendorId} entry={entry} />)}</div>{open.length === 0 && <EmptyState kind="now" filtered={filtered} />}</section><section className="mt-4 border-t border-border pt-6"><SectionTitle icon="soon" title="Opening soon" count={soon.length} /><div className="mt-4 grid gap-4 sm:grid-cols-2">{soon.map(entry => <TruckCard key={entry.scheduleId ?? entry.vendorId} entry={entry} />)}</div>{soon.length === 0 && <EmptyState kind="soon" filtered={filtered} />}</section><div className="mt-4 flex items-center justify-between border-y border-border py-5"><div><h2 className="font-display text-lg font-semibold">More on the menu</h2><p className="mt-1 text-xs text-muted-foreground">See today’s published stops.</p></div><Button asChild variant="secondary" size="icon" aria-label="View today’s trucks"><Link to="/today" search={modeSearch}><ArrowRight /></Link></Button></div></> : <section className="mt-6"><SectionTitle icon="today" title="All trucks & daily schedules" count={entries.length} /><div className="mt-4 grid gap-4 sm:grid-cols-2">{entries.map(entry => <TruckCard key={entry.scheduleId ?? entry.vendorId} entry={entry} />)}</div>{entries.length === 0 && <EmptyState kind="today" filtered={filtered} />}</section>}
      {screen !== 'map' && <footer className="py-7 text-center text-xs leading-relaxed text-muted-foreground"><p className="flex items-center justify-center gap-1.5"><Radio className="size-3" />Public schedules. Local eats.</p><p className="mt-1">{testing ? 'Test schedules only · Simulated 12:00 PM Madison time' : updated ? `Schedules last checked ${updated} · Madison time` : 'No published schedule updates yet.'}</p>{feed.rosterRefreshedAt && <p className="mt-1">City roster checked {new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' }).format(new Date(feed.rosterRefreshedAt))} · {feed.all.length} known carts</p>}</footer>}
    </main>
    <nav aria-label="Main navigation" className="safe-bottom fixed inset-x-0 bottom-0 z-[1000] border-t border-border bg-card"><div className="mx-auto grid max-w-lg grid-cols-3 pt-2">{[{ screen: 'now', to: '/', label: 'Now', icon: Compass }, { screen: 'map', to: '/map', label: 'Map', icon: Map }, { screen: 'today', to: '/today', label: 'Today', icon: CalendarDays }].map(item => <Button key={item.screen} asChild variant="ghost" className={`h-14 flex-col gap-1 rounded-none hover:bg-muted ${screen === item.screen ? 'text-primary' : 'text-muted-foreground'}`}><Link to={item.to} search={modeSearch} aria-current={screen === item.screen ? 'page' : undefined}><item.icon className="size-5" /><span className="text-xs">{item.label}</span></Link></Button>)}</div></nav>
  </div></TruckTestClock>;
}
function SectionTitle({ title, count, icon }: { title: string; count: number; icon: 'open' | 'soon' | 'today' }) { return <div className="flex items-center gap-2.5">{icon === 'open' ? <span className="size-2.5 rounded-full bg-open" /> : icon === 'soon' ? <Clock3 className="size-4 text-soon" /> : <CalendarDays className="size-4 text-primary" />}<h2 className="font-display text-lg font-semibold">{title}</h2><span className="ml-auto text-xs text-muted-foreground">{count} {count === 1 ? 'truck' : 'trucks'}</span></div>; }
function MapLoading() { return <div className="flex h-[55dvh] min-h-72 items-center justify-center gap-2 bg-muted text-muted-foreground"><Map className="size-5" />Loading Madison map…</div>; }