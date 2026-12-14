import { computeStatus, statusRank, toMinutes, type TruckEntry } from './madison';

export type TruckSearch = { q?: string; cuisine?: string; status?: string; test?: boolean; date?: string };
export function validScheduleDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
export function shiftScheduleDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
/** Every known truck appears; only this day's stops supply operating details. */
export function trucksForDay(all: TruckEntry[], schedules: TruckEntry[], date: string) {
  const stops = schedules.filter(entry => entry.date === date);
  const scheduled = new Set(stops.map(entry => entry.vendorId));
  return [...stops, ...all.filter(entry => !scheduled.has(entry.vendorId)).map(entry => ({ ...entry, scheduleId: null, date: null, openTime: null, closeTime: null, locationName: null, address: null, latitude: null, longitude: null, source: null, sourceUrl: null, retrievedAt: null, confidence: 'UNKNOWN' as const }))];
}
export function validateTruckSearch(search: Record<string, unknown>): TruckSearch {
  return {
    ...(validScheduleDate(search['date']) ? { date: search['date'] } : {}),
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