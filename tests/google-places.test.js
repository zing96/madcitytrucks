import { describe, test, expect } from 'bun:test';
import { googleStatusLabel, placeDetailsSchema, singlePlaceId, placeIdSchema } from '../src/lib/google-places';

describe('Google Places data boundaries', () => {
  test('only one unambiguous ID is selected; no Google content is persisted', () => {
    expect(singlePlaceId({ places: [{ id: 'place-1', formattedAddress: 'Never persist this' }] })).toBe('place-1');
    expect(singlePlaceId({ places: [{ id: 'place-1' }, { id: 'place-2' }] })).toBeNull();
    expect(singlePlaceId({})).toBeNull();
  });
  test('missing opening hours remain unknown, not closed', () => {
    expect(googleStatusLabel({ id: 'place-1' })).toBe('Hours unavailable');
    expect(googleStatusLabel({ id: 'place-1', currentOpeningHours: { openNow: true } })).toBe('Open now');
    expect(googleStatusLabel({ id: 'place-1', currentOpeningHours: { openNow: false } })).toBe('Closed now');
  });
  test('business closures override hours', () => {
    expect(googleStatusLabel({ id: 'place-1', businessStatus: 'CLOSED_PERMANENTLY', currentOpeningHours: { openNow: true } })).toBe('Permanently closed');
    expect(googleStatusLabel({ id: 'place-1', businessStatus: 'CLOSED_TEMPORARILY' })).toBe('Temporarily closed');
  });
  test('photos and reviews are discarded, unsafe links and invalid IDs rejected', () => {
    expect(placeDetailsSchema.parse({ id: 'place-1', photos: ['discard'], reviews: ['discard'] })).toEqual({ id: 'place-1' });
    expect(placeDetailsSchema.safeParse({ id: 'place-1', googleMapsUri: 'javascript:alert(1)' }).success).toBe(false);
    expect(placeIdSchema.safeParse('../other').success).toBe(false);
  });
});