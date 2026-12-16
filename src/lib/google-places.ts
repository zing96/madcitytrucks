import { z } from 'zod';

export const placeIdSchema = z.string().min(1).max(255).regex(/^[A-Za-z0-9_-]+$/);
export const placeDetailsSchema = z.object({
  id: placeIdSchema,
  businessStatus: z.string().optional(),
  currentOpeningHours: z.object({ openNow: z.boolean().optional(), weekdayDescriptions: z.array(z.string()).optional() }).optional(),
  regularOpeningHours: z.object({ weekdayDescriptions: z.array(z.string()).optional() }).optional(),
  formattedAddress: z.string().optional(),
  googleMapsUri: z.string().url().refine(url => new URL(url).protocol === 'https:').optional(),
});
export type TruckLiveStatus = z.infer<typeof placeDetailsSchema>;
export type LiveStatusResult = { data: TruckLiveStatus | null; error: string | null };

export function googleStatusLabel(place: TruckLiveStatus) {
  if (place.businessStatus === 'CLOSED_PERMANENTLY') return 'Permanently closed';
  if (place.businessStatus === 'CLOSED_TEMPORARILY') return 'Temporarily closed';
  if (place.currentOpeningHours?.openNow === true) return 'Open now';
  if (place.currentOpeningHours?.openNow === false) return 'Closed now';
  return 'Hours unavailable';
}

// With an ID-only field mask, multiple results cannot be safely disambiguated.
export function singlePlaceId(value: unknown): string | null {
  const result = z.object({ places: z.array(z.object({ id: placeIdSchema })).optional() }).safeParse(value);
  return result.success && result.data.places?.length === 1 ? result.data.places[0]?.id ?? null : null;
}