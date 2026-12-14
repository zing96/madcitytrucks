import { load } from 'cheerio';
import { z } from 'zod';
import { madisonNow } from './madison';

export const MADISON_TRUCKS_URL = 'https://www.madisonfoodtrucks.com/';

function publishedTime(value: string) {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]), minute = Number(match[2] ?? 0);
  if (hour < 1 || hour > 12 || minute > 59) return null;
  const minutes = (hour % 12 + (match[3]?.toLowerCase() === 'pm' ? 12 : 0)) * 60 + minute;
  return { minutes, time: `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00` };
}

/** Use explicit epoch dates, never relative labels or recurring weekday assumptions. */
export function parseMadisonTruckSchedules(html: string, now = new Date()) {
  const $ = load(html);
  const rows = $('.eve_row');
  if (!rows.length && !html.includes('whats_open')) throw new Error('Madison Food Trucks format changed; previous schedules retained');
  const results = [];
  const seen = new Set<string>();
  const today = madisonNow(now).date;
  for (const element of rows.toArray().slice(0, 500)) {
    const row = $(element);
    const text = (selector: string) => row.find(selector).text().replace(/\s+/g, ' ').trim();
    const epoch = row.attr('st') ?? '';
    if (!/^\d{10}$/.test(epoch)) continue;
    const local = madisonNow(new Date(Number(epoch) * 1000));
    const times = text('.eve_time').split(/[-–—]/);
    const open = publishedTime(times[0] ?? ''), close = publishedTime(times[1] ?? '');
    if (!open || !close || times.length !== 2 || close.minutes <= open.minutes || local.minutes !== open.minutes || local.date < today) continue;
    const name = text('.eve_name');
    const city = text('.eve_st2');
    const locationName = text('.eve_addy');
    if (!name || name.length > 160 || !/^Madison,\s*WI\b/i.test(city) || !locationName) continue;
    const member = new URL(row.find('.eve_name a').attr('href') ?? '/', MADISON_TRUCKS_URL);
    if (member.origin !== new URL(MADISON_TRUCKS_URL).origin || !member.pathname.startsWith('/member/')) continue;
    const lat = Number(row.attr('lat')), lng = Number(row.attr('lng'));
    const coordinates = row.attr('lat') && row.attr('lng') && Number.isFinite(lat) && Number.isFinite(lng) && lat >= 42.95 && lat <= 43.2 && lng >= -89.65 && lng <= -89.2;
    const slug = vendorSlug(name);
    const key = `${slug}|${local.date}|${open.time}|${locationName}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({ name, slug, cuisine: text('.eve_cuis') || null, memberUrl: member.href, date: local.date, openTime: open.time, closeTime: close.time, locationName, address: [text('.eve_st1'), city].filter(Boolean).join(', '), latitude: coordinates ? lat : null, longitude: coordinates ? lng : null });
  }
  return results;
}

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