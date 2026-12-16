import type { TruckEntry } from './madison';

// Fictional fixtures only: never write these to the public-source tables.
export const TEST_MINUTES = 12 * 60;
export function testScheduleFeed(date: string) {
  const fixtures = [
    { name: 'Lakefront Tacos', cuisine: 'Mexican', locationName: 'Capitol Square', address: '2 E Main St', latitude: 43.0747, longitude: -89.3841, openTime: '11:00:00', closeTime: '14:00:00' },
    { name: 'Badger Bowl Co.', cuisine: 'Rice bowls', locationName: 'Library Mall', address: '728 State St', latitude: 43.0751, longitude: -89.3987, openTime: '11:30:00', closeTime: '15:00:00' },
    { name: 'Isthmus Pizza', cuisine: 'Pizza', locationName: 'Breese Stevens Field', address: '917 E Mifflin St', latitude: 43.0831, longitude: -89.3734, openTime: '13:00:00', closeTime: '18:00:00' },
    { name: 'Capital Curds', cuisine: 'Cheese curds', locationName: 'Garver Feed Mill', address: '3241 Garver Green', latitude: 43.0933, longitude: -89.3337, openTime: '17:00:00', closeTime: '21:00:00' },
    { name: 'Morning Maple', cuisine: 'Breakfast', locationName: 'Monona Terrace', address: '1 John Nolen Dr', latitude: 43.0715, longitude: -89.3805, openTime: '08:00:00', closeTime: '11:00:00' },
  ];
  const all: TruckEntry[] = fixtures.map((fixture, index) => ({
    ...fixture, name: `${fixture.name} (TEST)`, address: `${fixture.address}, Madison, WI`,
    vendorId: `test-vendor-${index}`, slug: `test-truck-${index}`, scheduleId: `test-schedule-${index}`,
    description: 'Fictional truck and stop for testing only.', website: null, imageUrl: null, googlePlaceId: null,
    vendorSource: 'TEST DATA', vendorSourceUrl: null, lastVerified: `${date}T18:00:00Z`,
    date, source: 'TEST DATA', sourceUrl: null, retrievedAt: null, confidence: 'PUBLISHED',
  }));
  return { all, today: all, refreshedAt: null, rosterRefreshedAt: null, madisonDate: date, unavailable: false };
}