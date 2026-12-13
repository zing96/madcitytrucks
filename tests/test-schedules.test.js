import { describe, test, expect } from 'bun:test';
import { testScheduleFeed, TEST_MINUTES } from '../src/lib/test-schedules';
import { computeStatus, freshnessLine } from '../src/lib/madison';
import { filterTrucks, validateTruckSearch } from '../src/lib/truck-filters';

describe('opt-in fictional schedules', () => {
  test('test mode is off unless explicitly enabled', () => {
    for (const test of [undefined, false, 'false', 1, 'yes']) expect(validateTruckSearch({ test })).toEqual({});
    expect(validateTruckSearch({ test: true })).toEqual({ test: true });
    expect(validateTruckSearch({ test: 'true' })).toEqual({ test: true });
  });
  test('simulated noon provides open, soon, later, and closed examples', () => {
    const feed = testScheduleFeed('2026-12-13');
    const ref = { date: feed.madisonDate, minutes: TEST_MINUTES };
    expect(feed.today.map(entry => computeStatus(entry, ref))).toEqual(['OPEN', 'OPEN', 'OPENING_SOON', 'CLOSED_TODAY', 'CLOSED']);
    expect(filterTrucks(feed.all, { status: 'OPEN' }, ref)).toHaveLength(2);
    expect(filterTrucks(feed.all, { status: 'today' }, ref)).toHaveLength(5);
  });
  test('all fixtures stay visibly fictional with no public-source links', () => {
    for (const entry of testScheduleFeed('2026-12-14').all) {
      expect(entry.name).toContain('(TEST)');
      expect(entry.source).toBe('TEST DATA');
      expect(freshnessLine(entry)).toContain('Fictional schedule');
      expect(entry.sourceUrl).toBeNull();
      expect(entry.vendorSourceUrl).toBeNull();
      expect(entry.date).toBe('2026-12-14');
      expect(entry.latitude).not.toBeNull();
      expect(entry.longitude).not.toBeNull();
    }
  });
});