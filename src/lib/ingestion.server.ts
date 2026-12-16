import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { CITY_ROSTER_URL, parseCityRoster, vendorSlug, parseDatedEvents } from './ingestion';
import { madisonNow } from './madison';
import { findGooglePlaceId, googleApiKey } from './google-places.server';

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
  // Bounded, sequential matching; only IDs are persisted, never Google content.
  if (googleApiKey()) {
    try {
      let cursor: string | null = null;
      // At most 100 lookups per explicitly invoked ingestion, 10 rows per page.
      for (let batch = 0; batch < 10; batch++) {
        let query = supabaseAdmin.from('vendors').select('id,name').eq('active', true).is('google_place_id', null).order('id').limit(10);
        if (cursor) query = query.gt('id', cursor);
        const pending = await query;
        if (pending.error) throw pending.error;
        if (!pending.data.length) break;
        for (const vendor of pending.data) {
          cursor = vendor.id;
          const placeId = await findGooglePlaceId(vendor.name);
          if (!placeId) continue;
          const saved = await supabaseAdmin.from('vendors').update({ google_place_id: placeId }).eq('id', vendor.id).is('google_place_id', null);
          if (saved.error && saved.error.code !== '23505') throw saved.error;
        }
      }
    } catch (error) { errors.push(`Google place matching: ${error instanceof Error ? error.message : 'Matching failed'}`); }
  }
  const status = errors.length ? (vendors || schedules ? 'PARTIAL' : 'FAILED') : 'SUCCESS';
  const finished = await supabaseAdmin.from('ingestion_runs').update({ status, vendors_upserted: vendors, schedules_upserted: schedules, error_message: errors.length ? errors.join('; ').slice(0, 2000) : null, finished_at: new Date().toISOString() }).eq('id', run.id);
  if (finished.error) throw finished.error;
  return { status, vendors, schedules };
}