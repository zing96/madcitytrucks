import { describe, test, expect } from 'bun:test';
import { parseCityRoster, parseDatedEvents, vendorSlug } from '../src/lib/ingestion';

describe('public-source integrity', () => {
  test('roster eligibility creates names only, never hours or coordinates', () => {
    const html = '<table><tr><th>Rank</th><th>Cart Name</th></tr>' + Array.from({ length: 10 }, (_, i) => `<tr><td>${i + 1}</td><td>Cart ${i}</td></tr>`).join('') + '</table>';
    expect(parseCityRoster(html)).toEqual(Array.from({ length: 10 }, (_, i) => `Cart ${i}`));
    expect(vendorSlug("Braisin' Hussies Food Cart")).toBe('braisin-hussies-food-cart');
  });
  test('changed or empty city pages fail instead of deleting previous data', () => {
    expect(() => parseCityRoster('<h1>Unavailable</h1>')).toThrow();
  });
  test('weekly hours do not create dated stops', () => {
    expect(parseDatedEvents('<script type="application/ld+json">{"@type":"FoodEstablishment","openingHours":"Mo-Fr 11:00-14:00"}</script>')).toEqual([]);
  });
  test('only dated Madison events with explicit start and end are accepted', () => {
    const event = { '@type': 'FoodEvent', startDate: '2026-12-14T11:00:00-06:00', endDate: '2026-12-14T14:00:00-06:00', location: { name: 'Public stop', address: { streetAddress: '1 E Main St', addressLocality: 'Madison', addressRegion: 'WI' } } };
    const html = value => `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
    expect(parseDatedEvents(html(event))).toHaveLength(1);
    expect(parseDatedEvents(html({ ...event, endDate: undefined }))).toEqual([]);
    expect(parseDatedEvents(html({ ...event, eventStatus: 'https://schema.org/EventCancelled' }))).toEqual([]);
    expect(parseDatedEvents(html({ ...event, location: { ...event.location, address: { ...event.location.address, addressLocality: 'Milwaukee' } } }))).toEqual([]);
  });
});