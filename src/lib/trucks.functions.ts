import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from 'zod';
import { validScheduleDate } from './truck-filters';
import { placeIdSchema, type LiveStatusResult } from './google-places';

import { madisonNow, type Confidence, type TruckEntry } from "./madison";

type VendorRow = {
  id: string;
  google_place_id: string | null;
  name: string;
  slug: string;
  cuisine: string | null;
  description: string | null;
  website: string | null;
  image_url: string | null;
  source: string;
  source_url: string | null;
  last_verified: string;
};

type ScheduleRow = {
  id: string;
  vendor_id: string;
  date: string;
  open_time: string | null;
  close_time: string | null;
  location_name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  source: string;
  source_url: string | null;
  retrieved_at: string;
  confidence: Confidence;
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const url = process.env["SUPABASE_URL"]!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function entry(vendor: VendorRow, schedule: ScheduleRow | null): TruckEntry {
  return {
    vendorId: vendor.id,
    googlePlaceId: vendor.google_place_id,
    slug: vendor.slug,
    name: vendor.name,
    cuisine: vendor.cuisine,
    description: vendor.description,
    website: vendor.website,
    imageUrl: vendor.image_url,
    vendorSource: vendor.source,
    vendorSourceUrl: vendor.source_url,
    lastVerified: vendor.last_verified,
    scheduleId: schedule?.id ?? null,
    date: schedule?.date ?? null,
    openTime: schedule?.open_time ?? null,
    closeTime: schedule?.close_time ?? null,
    locationName: schedule?.location_name ?? null,
    address: schedule?.address ?? null,
    latitude: schedule?.latitude ?? null,
    longitude: schedule?.longitude ?? null,
    source: schedule?.source ?? null,
    sourceUrl: schedule?.source_url ?? null,
    retrievedAt: schedule?.retrieved_at ?? null,
    confidence: schedule?.confidence ?? "UNKNOWN",
  };
}

export type TruckFeed = {
  today: TruckEntry[];
  all: TruckEntry[];
  refreshedAt: string | null;
  rosterRefreshedAt: string | null;
  unavailable?: boolean;
  madisonDate: string;
};

/** Public, read-only feed of Madison trucks: today's schedule plus last-known info. */
export const getTruckFeed = createServerFn({ method: "GET" }).inputValidator(z.object({ date: z.string().refine(validScheduleDate).optional() }).optional()).handler(
  async ({ data }): Promise<TruckFeed> => {
    const supabase = publicClient();
    const date = data?.date ?? madisonNow().date;
    const windowStart = new Date(`${date}T00:00:00Z`);
    windowStart.setUTCDate(windowStart.getUTCDate() - 45);
    const since = windowStart.toISOString().slice(0, 10);

    const [vendorsRes, schedulesRes] = await Promise.all([
      supabase
        .from("vendors")
        .select(
          "id,google_place_id,name,slug,cuisine,description,website,image_url,source,source_url,last_verified",
        )
        .eq("active", true)
        .order("name"),
      supabase
        .from("vendor_schedules")
        .select(
          "id,vendor_id,date,open_time,close_time,location_name,address,latitude,longitude,source,source_url,retrieved_at,confidence",
        )
        .gte("date", data?.date ? date : since)
        .lte("date", date)
        .order("date", { ascending: false }),
    ]);

    if (vendorsRes.error) throw new Error(vendorsRes.error.message);
    if (schedulesRes.error) throw new Error(schedulesRes.error.message);

    const vendors = (vendorsRes.data ?? []) as VendorRow[];
    const schedules = (schedulesRes.data ?? []) as ScheduleRow[];

    const today: TruckEntry[] = [];
    const latestByVendor = new Map<string, ScheduleRow>();
    for (const s of schedules) {
      if (!latestByVendor.has(s.vendor_id)) latestByVendor.set(s.vendor_id, s);
    }

    const vendorById = new Map(vendors.map((v) => [v.id, v]));
    for (const s of schedules) {
      if (s.date !== date) continue;
      const vendor = vendorById.get(s.vendor_id);
      if (vendor) today.push(entry(vendor, s));
    }

    const all = vendors.map((v) => {
      const latest = latestByVendor.get(v.id) ?? null;
      const scheduled = latest && latest.date === date ? latest : latest;
      const built = entry(v, scheduled);
      if (scheduled && scheduled.date !== date && built.confidence !== "UNKNOWN") {
        built.confidence = "ESTIMATED";
      }
      return built;
    });

    const refreshedAt =
      schedules.reduce<string | null>(
        (acc, s) => (acc === null || s.retrieved_at > acc ? s.retrieved_at : acc),
        null,
      ) ?? null;

    const rosterRefreshedAt = vendors.reduce<string | null>((acc, vendor) => acc === null || vendor.last_verified > acc ? vendor.last_verified : acc, null);
    return { today, all, refreshedAt, rosterRefreshedAt, madisonDate: date };
  },
);

// Only initialized by a user click; Start's CSRF middleware guards this POST.
export const prepareTruckLiveStatus = createServerFn({ method: 'POST' }).handler(async () => {
  const { googleBrowserSession } = await import('./google-places.server');
  const session = await googleBrowserSession();
  await session.update({ verified: true });
  return { ready: true };
});

export const getTruckLiveStatus = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ placeId: placeIdSchema }).strict())
  .handler(async ({ data }): Promise<LiveStatusResult> => {
    const { hasGoogleBrowserSession, fetchGoogleLiveStatus } = await import('./google-places.server');
    const { setResponseHeader } = await import('@tanstack/react-start/server');
    setResponseHeader('Cache-Control', 'private, no-store');
    if (!await hasGoogleBrowserSession()) return { data: null, error: 'A verified browser session is required. Allow cookies and try again.' };
    // Not an arbitrary public Google proxy: only existing active vendor IDs qualify.
    const vendor = await publicClient().from('vendors').select('id').eq('active', true).eq('google_place_id', data.placeId).maybeSingle();
    if (vendor.error || !vendor.data) return { data: null, error: 'No matching active truck was found.' };
    return fetchGoogleLiveStatus(data.placeId);
  });
