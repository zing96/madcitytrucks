import { computeStatus, statusRank, toMinutes, type TruckEntry } from './madison';

export type TruckSearch = { q?: string; cuisine?: string; status?: string; test?: boolean };
export function validateTruckSearch(search: Record<string, unknown>): TruckSearch {
  return {
    ...(search['test'] === true || search['test'] === 'true' ? { test: true } : {}),
    ...(typeof search['q'] === 'string' ? { q: search['q'] } : {}),
    ...(typeof search['cuisine'] === 'string' ? { cuisine: search['cuisine'] } : {}),
    ...(typeof search['status'] === 'string' ? { status: search['status'] } : {}),
  };
}
export function filterTrucks(entries: TruckEntry[], search: TruckSearch, ref: { date: string; minutes: number }) {
  const query = (search.q ?? '').trim().toLowerCase();
  return entries.filter((entry) => {
    const status = computeStatus(entry, ref);
    return (!query || [entry.name, entry.cuisine, entry.locationName, entry.address].some(value => value?.toLowerCase().includes(query)))
      && (!search.cuisine || search.cuisine === 'all' || entry.cuisine === search.cuisine)
      && (!search.status || search.status === 'all' || (search.status === 'today' ? entry.date === ref.date : status === search.status));
  }).sort((a, b) => statusRank(computeStatus(a, ref)) - statusRank(computeStatus(b, ref)) || (toMinutes(a.openTime) ?? 1440) - (toMinutes(b.openTime) ?? 1440) || a.name.localeCompare(b.name));
}