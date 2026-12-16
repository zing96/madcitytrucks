import { getCookie, getRequestUrl, setResponseHeader, useSession } from '@tanstack/react-start/server';
import { placeDetailsSchema, singlePlaceId, type LiveStatusResult } from './google-places';

// The explicitly supplied plain project secret takes precedence over the older name.
export function googleApiKey() {
  return process.env['GOOGLE_API_KEY'] || process.env['GOOGLE_MAPS_API_KEY'];
}

export async function googleBrowserSession() {
  const password = process.env['GOOGLE_PLACES_SESSION_SECRET'];
  if (!password) throw new Error('Live hours session is not configured.');
  const local = getRequestUrl().hostname === 'localhost';
  return useSession<{ verified?: boolean }>({
    password, name: 'truck-live-hours', maxAge: 3600,
    cookie: { httpOnly: true, secure: !local, sameSite: local ? 'lax' : 'none', path: '/' },
  });
}

export async function hasGoogleBrowserSession() {
  if (!getCookie('truck-live-hours')) return false;
  const session = await googleBrowserSession();
  return session.data.verified === true;
}

async function googleJson(response: Response) {
  if (!response.ok) {
    // Never log provider bodies: they can echo credentials or Google content.
    console.error(`Google Places request failed [${response.status}]`);
    if (response.status === 403) {
      const body = await response.json().catch(() => null);
      const details = body?.error?.details as Array<{ reason?: string }> | undefined;
      const reason = details?.find(detail => detail.reason)?.reason;
      if (reason === 'API_KEY_HTTP_REFERRER_BLOCKED') throw new Error('Google’s server key is website-restricted. Set its application restriction to IP addresses or None in Google Cloud Console; keep browser keys website-restricted.');
      if (reason === 'API_KEY_SERVICE_BLOCKED') throw new Error('Enable Places API (New) and allow it on the server key in Google Cloud Console.');
      throw new Error('Google denied this request (403). Check Places API (New), key restrictions, and billing in Google Cloud Console.');
    }
    if (response.status === 429) throw new Error('Google Places usage limit reached. Try again later.');
    throw new Error(`Google Places is unavailable (${response.status}).`);
  }
  return response.json();
}

export async function findGooglePlaceId(name: string) {
  const key = googleApiKey();
  if (!key) return null;
  const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST', signal: AbortSignal.timeout(12_000),
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id' },
    body: JSON.stringify({ textQuery: `${name} food cart Madison WI`, locationBias: { circle: { center: { latitude: 43.0747, longitude: -89.3841 }, radius: 15000 } } }),
  });
  return singlePlaceId(await googleJson(response));
}

export async function fetchGoogleLiveStatus(placeId: string): Promise<LiveStatusResult> {
  setResponseHeader('Cache-Control', 'private, no-store');
  const key = googleApiKey();
  if (!key) return { data: null, error: 'Google live hours are not configured.' };
  try {
    const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      signal: AbortSignal.timeout(12_000),
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'id,businessStatus,currentOpeningHours,regularOpeningHours,formattedAddress,googleMapsUri' },
    });
    const parsed = placeDetailsSchema.safeParse(await googleJson(response));
    if (!parsed.success || parsed.data.id !== placeId) return { data: null, error: 'Google did not return matching place information.' };
    return { data: parsed.data, error: null };
  } catch (error) {
    return { data: null, error: error instanceof Error && error.name !== 'TimeoutError' ? error.message : 'Google live hours could not be checked. Try again.' };
  }
}