import { describe, test, expect } from 'bun:test';
import { parseCityRoster, parseDatedEvents, parseMadisonTruckSchedules, vendorSlug } from '../src/lib/ingestion';

describe('public-source integrity', () => {
  const row = (overrides = {}) => {
    const data = { epoch: '1797267600', hours: '11am-4pm', city: 'Madison, WI 53706', lat: '43.075073', ...overrides };
    return `<div class="eve_row" day="Tomorrow" st="${data.epoch}" lat="${data.lat}" lng="-89.397598"><h3 class="eve_name"><a href="/member/caracasempanadas">Caracas Empanadas</a></h3><div class="eve_cuis">Latin American</div><div class="eve_addy">Library Mall</div><div class="eve_st1">700 State St</div><div class="eve_st2">${data.city}</div><div class="eve_time">${data.hours}</div></div>`;
  };
  const reference = new Date('2026-12-14T18:00:00Z');
  test('public schedule uses its explicit Madison date and hours, not the relative day label', () => {
    expect(parseMadisonTruckSchedules(row(), reference)[0]).toMatchObject({ slug: 'caracas-empanadas', date: '2026-12-14', openTime: '11:00:00', closeTime: '16:00:00', latitude: 43.075073, longitude: -89.397598 });
  });
  test('duplicate display rows produce only one stop', () => {
    expect(parseMadisonTruckSchedules(row() + row(), reference)).toHaveLength(1);
  });
  test('missing dates, incomplete hours, stale dates, and non-Madison stops are rejected', () => {
    for (const overrides of [{ epoch: '' }, { hours: '11am' }, { hours: '11am-10am' }, { city: 'Middleton, WI' }, { epoch: '1797181200' }, { hours: '10am-4pm' }]) expect(parseMadisonTruckSchedules(row(overrides), reference)).toEqual([]);
  });
  test('invalid coordinates remain unknown rather than creating a guessed map pin', () => {
    expect(parseMadisonTruckSchedules(row({ lat: '0' }), reference)[0]?.latitude).toBeNull();
  });
  test('unrecognized source pages preserve existing information by failing', () => {
    expect(() => parseMadisonTruckSchedules('<h1>Unavailable</h1>', reference)).toThrow();
  });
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