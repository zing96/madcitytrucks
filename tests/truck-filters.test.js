import { describe, test, expect } from 'bun:test';
import { filterTrucks, validateTruckSearch } from '../src/lib/truck-filters';
import { computeStatus, madisonNow } from '../src/lib/madison';

const ref = { date: '2026-12-03', minutes: 720 };
const entry = { vendorId: 'test', name: 'Test Tacos', cuisine: 'Mexican', locationName: 'Capitol Square', address: null, date: ref.date, openTime: '11:00:00', closeTime: '14:00:00', confidence: 'PUBLISHED' };
describe('published Madison truck listings', () => {
  test('only today’s published hours produce an open status', () => {
    expect(computeStatus(entry, ref)).toBe('OPEN');
    expect(computeStatus({ ...entry, date: '2026-12-02' }, ref)).toBe('UNKNOWN');
    expect(computeStatus({ ...entry, confidence: 'UNKNOWN' }, ref)).toBe('UNKNOWN');
  });
  test('closing time is excluded from open-now results', () => {
    expect(filterTrucks([entry], { status: 'OPEN' }, { ...ref, minutes: 840 })).toEqual([]);
  });
  test('opening-soon trucks are separate from open-now trucks', () => {
    const soon = { ...entry, vendorId: 'soon', openTime: '13:00:00' };
    expect(filterTrucks([entry, soon], { status: 'OPENING_SOON' }, ref)).toEqual([soon]);
    expect(filterTrucks([entry, soon], { status: 'OPEN' }, ref)).toEqual([entry]);
  });
  test('search matches truck name, cuisine, and published location', () => {
    for (const q of ['tacos', 'MEXICAN', ' capitol ']) expect(filterTrucks([entry], { q }, ref)).toEqual([entry]);
    expect(filterTrucks([entry], { q: 'pizza' }, ref)).toEqual([]);
  });
  test('cuisine and status filters both apply', () => {
    expect(filterTrucks([entry], { cuisine: 'Mexican', status: 'OPEN' }, ref)).toEqual([entry]);
    expect(filterTrucks([entry], { cuisine: 'Pizza', status: 'OPEN' }, ref)).toEqual([]);
  });
  test('today excludes old schedules while all-known includes them', () => {
    const old = { ...entry, date: '2026-12-02' };
    expect(filterTrucks([entry, old], { status: 'today' }, ref)).toEqual([entry]);
    expect(filterTrucks([entry, old], { status: 'all' }, ref)).toHaveLength(2);
  });
  test('status follows Madison time rather than the device timezone', () => {
    expect(madisonNow(new Date('2026-12-04T04:38:00Z'))).toEqual({ date: '2026-12-03', minutes: 1358 });
  });
  test('invalid URL filter types are safely discarded', () => {
    expect(validateTruckSearch({ q: 123, status: [], cuisine: null })).toEqual({});
  });
});