/** Shared, browser-safe helpers for Madison food truck status logic. */

export const MADISON_TZ = "America/Chicago";
export const MADISON_CENTER = { lat: 43.0747, lng: -89.3841 };

export type Confidence = "CONFIRMED" | "PUBLISHED" | "ESTIMATED" | "UNKNOWN";
export type TruckStatus = "OPEN" | "OPENING_SOON" | "CLOSED" | "CLOSED_TODAY" | "UNKNOWN";

export type TruckEntry = {
  vendorId: string;
  googlePlaceId: string | null;
  slug: string;
  name: string;
  cuisine: string | null;
  description: string | null;
  website: string | null;
  imageUrl: string | null;
  vendorSource: string;
  vendorSourceUrl: string | null;
  lastVerified: string;
  scheduleId: string | null;
  date: string | null;
  openTime: string | null;
  closeTime: string | null;
  locationName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  source: string | null;
  sourceUrl: string | null;
  retrievedAt: string | null;
  confidence: Confidence;
};

/** Current date + minute-of-day in Madison, regardless of the device timezone. */
export function madisonNow(now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: MADISON_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = Number(get("hour")) % 24;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: hour * 60 + Number(get("minute")),
  };
}

export function toMinutes(time: string | null): number | null {
  if (!time) return null;
  const [h, m] = time.split(":");
  if (h === undefined || m === undefined) return null;
  return Number(h) * 60 + Number(m);
}

/** "14:30:00" -> "2:30 PM" */
export function formatTime(time: string | null): string | null {
  const mins = toMinutes(time);
  if (mins === null) return null;
  const h24 = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const suffix = h24 < 12 ? "AM" : "PM";
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export const SOON_WINDOW_MINUTES = 180;

/**
 * Status is always derived from today's published schedule. A truck is never
 * reported open just because it usually works this weekday.
 */
export function computeStatus(entry: TruckEntry, ref = madisonNow()): TruckStatus {
  if (!entry.date || entry.date !== ref.date) return "UNKNOWN";
  if (entry.confidence === "UNKNOWN") return "UNKNOWN";
  const open = toMinutes(entry.openTime);
  const close = toMinutes(entry.closeTime);
  if (open === null && close === null) return "UNKNOWN";
  const start = open ?? 0;
  const end = close !== null && close > start ? close : start + 240;
  if (ref.minutes >= start && ref.minutes < end) return "OPEN";
  if (ref.minutes < start) {
    return start - ref.minutes <= SOON_WINDOW_MINUTES ? "OPENING_SOON" : "CLOSED_TODAY";
  }
  return "CLOSED";
}

export const STATUS_LABEL: Record<TruckStatus, string> = {
  OPEN: "Open",
  OPENING_SOON: "Opening soon",
  CLOSED: "Closed for the day",
  CLOSED_TODAY: "Opens later today",
  UNKNOWN: "Status unknown",
};

export function statusLine(entry: TruckEntry, status: TruckStatus): string {
  const open = formatTime(entry.openTime);
  const close = formatTime(entry.closeTime);
  switch (status) {
    case "OPEN":
      return close ? `Open until ${close}` : "Open now";
    case "OPENING_SOON":
      return open ? `Opens at ${open}` : "Opening soon";
    case "CLOSED_TODAY":
      return open ? `Opens at ${open}` : "Scheduled later today";
    case "CLOSED":
      return close ? `Closed at ${close}` : "Closed for the day";
    default:
      return "No schedule published for today";
  }
}

/** Plain-language freshness note, never stated as certainty. */
export function freshnessLine(entry: TruckEntry): string {
  if (entry.source === 'TEST DATA') return 'TEST DATA · Fictional schedule, not a verified stop';
  switch (entry.confidence) {
    case "CONFIRMED":
      return "Confirmed by multiple public sources";
    case "PUBLISHED":
      return entry.date ? "Schedule published for today" : "Published schedule";
    case "ESTIMATED":
      return "Based on a past pattern — may be outdated";
    default:
      return "No current information";
  }
}

export function haversineMiles(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 3958.8;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function directionsUrl(entry: TruckEntry): string | null {
  if (entry.latitude != null && entry.longitude != null) {
    return `https://www.google.com/maps/dir/?api=1&destination=${entry.latitude},${entry.longitude}`;
  }
  const query = entry.address ?? entry.locationName;
  if (!query) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${query}, Madison, WI`)}`;
}

export function statusRank(status: TruckStatus): number {
  return { OPEN: 0, OPENING_SOON: 1, CLOSED_TODAY: 2, CLOSED: 3, UNKNOWN: 4 }[status];
}
