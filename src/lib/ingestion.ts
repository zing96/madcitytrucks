import { load } from 'cheerio';
import { z } from 'zod';

export const CITY_ROSTER_URL = 'https://www.cityofmadison.com/news/2026-11-12/annual-food-cart-review-results-finalized';
export const ingestBody = z.object({ kind: z.literal('daily') }).strict();

export function vendorSlug(name: string) {
  return name.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Only ranked rows from the named City review table are vendor records. */
export function parseCityRoster(html: string) {
  const $ = load(html);
  const names: string[] = [];
  $('table').each((_, table) => {
    if (!$(table).text().includes('Cart Name')) return;
    $(table).find('tr').each((_, row) => {
      const cells = $(row).find('td');
      if (!/^\d+$/.test(cells.eq(0).text().trim())) return;
      const name = cells.eq(1).text().trim();
      if (name && name.length <= 160) names.push(name);
    });
  });
  const unique = [...new Set(names)];
  if (unique.length < 10 || unique.length > 100) throw new Error('City roster format changed; previous records retained');
  return unique;
}

const eventSchema = z.object({
  '@type': z.literal('FoodEvent').or(z.literal('Event')),
  startDate: z.string().datetime({ offset: true }),
  endDate: z.string().datetime({ offset: true }),
  eventStatus: z.literal('https://schema.org/EventScheduled').optional(),
  location: z.object({ name: z.string(), address: z.object({
    streetAddress: z.string(), addressLocality: z.literal('Madison'),
    addressRegion: z.literal('WI'),
  }) }),
});

/** Dated events only. Regular business hours, private events, and permits never become today's stops. */
export function parseDatedEvents(html: string) {
  const $ = load(html);
  const events: z.infer<typeof eventSchema>[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (!value || typeof value !== 'object') return;
    const row = value as Record<string, unknown>;
    const parsed = eventSchema.safeParse(value);
    if (parsed.success && row['isAccessibleForFree'] !== false && row['eventAttendanceMode'] !== 'https://schema.org/OnlineEventAttendanceMode') events.push(parsed.data);
    if (row['@graph']) visit(row['@graph']);
  };
  $('script[type="application/ld+json"]').each((_, script) => {
    try { visit(JSON.parse($(script).text())); } catch { /* Malformed metadata cannot produce stops. */ }
  });
  return events;
}