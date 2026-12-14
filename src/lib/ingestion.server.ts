import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { CITY_ROSTER_URL, MADISON_TRUCKS_URL, parseMadisonTruckSchedules, parseCityRoster, vendorSlug, parseDatedEvents } from './ingestion';
import { madisonNow } from './madison';

async function publicHtml(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': 'MadisonFoodTrucks/1.0 (public schedule aggregation)' } });
  if (!response.ok) throw new Error(`Public source returned ${response.status}`);
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error('Source exceeds supported size');
  return text;
}

export async function runIngestion() {
  const stamp = new Date().toISOString();
  const { data: run, error: startError } = await supabaseAdmin.from('ingestion_runs').insert({ source: 'madison-public-sources', status: 'RUNNING' }).select('id').single();
  if (startError) throw startError;
  let vendors = 0;
  let schedules = 0;
  const errors: string[] = [];
  try {
    const names = parseCityRoster(await publicHtml(CITY_ROSTER_URL));
    // Sparse upserts intentionally preserve enriched fields and previously verified schedules.
    const result = await supabaseAdmin.from('vendors').upsert(names.map(name => ({ name, slug: vendorSlug(name), source: 'City of Madison Food Cart Review', source_url: CITY_ROSTER_URL, last_verified: stamp })), { onConflict: 'slug' });
    if (result.error) throw result.error;
    vendors = names.length;
  } catch (error) { errors.push(`City roster: ${error instanceof Error ? error.message : 'Import failed'}`); }

  try {
    const stops = parseMadisonTruckSchedules(await publicHtml(MADISON_TRUCKS_URL));
    const uniqueVendors = [...new Map(stops.map(stop => [stop.slug, stop])).values()];
    if (uniqueVendors.length) {
      const imported = await supabaseAdmin.from('vendors').upsert(uniqueVendors.map(stop => ({ name: stop.name, slug: stop.slug, cuisine: stop.cuisine, source: 'Madison Food Trucks', source_url: stop.memberUrl, last_verified: stamp })), { onConflict: 'slug' }).select('id,slug');
      if (imported.error) throw imported.error;
      const ids = new Map(imported.data.map(vendor => [vendor.slug, vendor.id]));
      const saved = await supabaseAdmin.from('vendor_schedules').upsert(stops.map(stop => {
        const vendorId = ids.get(stop.slug);
        if (!vendorId) throw new Error('Imported vendor missing');
        return { vendor_id: vendorId, date: stop.date, open_time: stop.openTime, close_time: stop.closeTime, location_name: stop.locationName, address: stop.address, latitude: stop.latitude, longitude: stop.longitude, source: 'Madison Food Trucks', source_url: MADISON_TRUCKS_URL, confidence: 'PUBLISHED' as const, retrieved_at: stamp };
      }), { onConflict: 'vendor_id,date,open_time,location_name' });
      if (saved.error) throw saved.error;
      vendors += uniqueVendors.length;
      schedules += stops.length;
    }
  } catch (error) { errors.push(`Madison Food Trucks: ${error instanceof Error ? error.message : 'Import failed'}`); }

  // Fixed, verified official sources; new adapters can be added independently.
  const sources = [{ slug: 'curd-girl', url: 'https://www.curdgirl.com/', cuisine: 'Cheese curds' }];
  for (const source of sources) {
    try {
      const html = await publicHtml(source.url);
      const { data: vendor, error } = await supabaseAdmin.from('vendors').select('id').eq('slug', source.slug).maybeSingle();
      if (error) throw error;
      if (!vendor) continue;
      const enrichment = await supabaseAdmin.from('vendors').update({ website: source.url, cuisine: source.cuisine }).eq('id', vendor.id);
      if (enrichment.error) throw enrichment.error;
      for (const event of parseDatedEvents(html).slice(0, 50)) {
        const start = new Date(event.startDate), end = new Date(event.endDate);
        const localStart = madisonNow(start), localEnd = madisonNow(end);
        const today = madisonNow().date;
        if (localStart.date < today || localStart.date !== localEnd.date || end <= start) continue;
        const time = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00`;
        const saved = await supabaseAdmin.from('vendor_schedules').upsert({ vendor_id: vendor.id, date: localStart.date, open_time: time(localStart.minutes), close_time: time(localEnd.minutes), location_name: event.location.name, address: `${event.location.address.streetAddress}, Madison, WI`, source: 'Vendor published event', source_url: source.url, confidence: 'PUBLISHED', retrieved_at: stamp }, { onConflict: 'vendor_id,date,open_time,location_name' });
        if (saved.error) throw saved.error;
        schedules++;
      }
    } catch (error) { errors.push(`${source.slug}: ${error instanceof Error ? error.message : 'Import failed'}`); }
  }
  const status = errors.length ? (vendors || schedules ? 'PARTIAL' : 'FAILED') : 'SUCCESS';
  const finished = await supabaseAdmin.from('ingestion_runs').update({ status, vendors_upserted: vendors, schedules_upserted: schedules, error_message: errors.length ? errors.join('; ').slice(0, 2000) : null, finished_at: new Date().toISOString() }).eq('id', run.id);
  if (finished.error) throw finished.error;
  return { status, vendors, schedules };
}