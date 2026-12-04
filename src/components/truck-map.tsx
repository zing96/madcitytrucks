import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import { Expand, LocateFixed, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MADISON_CENTER, computeStatus, directionsUrl, formatTime, freshnessLine, type TruckEntry } from '@/lib/madison';
import { useTruckLocation } from './truck-location';
import { StatusBadge } from './truck-ui';

function MapPosition() {
  const map = useMap();
  const { position } = useTruckLocation();
  useEffect(() => { if (position) map.setView([position.lat, position.lng], 14); }, [map, position]);
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}
export default function TruckMap({ entries }: { entries: TruckEntry[] }) {
  const { now, position, requestLocation, locating } = useTruckLocation();
  const container = useRef<HTMLDivElement>(null);
  const requested = useRef(false);
  useEffect(() => {
    if (!position && !requested.current) { requested.current = true; requestLocation(); }
  }, [position, requestLocation]);
  const mapped = entries.filter(entry => entry.latitude !== null && entry.longitude !== null);
  const unmapped = entries.length - mapped.length;
  return <div ref={container} className="map-shell relative h-[calc(100dvh-360px)] min-h-80 w-full overflow-hidden border-y border-border bg-muted sm:min-h-[480px]" aria-label="Madison food truck map">
    <MapContainer center={[MADISON_CENTER.lat, MADISON_CENTER.lng]} zoom={13} className="h-full w-full" zoomControl={true}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
      <MapPosition />
      {position && <CircleMarker center={[position.lat, position.lng]} radius={7} pathOptions={{ className: 'user-location-marker' }}><Popup>Your location</Popup></CircleMarker>}
      {mapped.map(entry => {
        if (entry.latitude === null || entry.longitude === null) return null;
        const status = computeStatus(entry, now);
        const directions = directionsUrl(entry);
        return <CircleMarker key={entry.scheduleId ?? entry.vendorId} center={[entry.latitude, entry.longitude]} radius={11} pathOptions={{ className: status === 'OPEN' ? 'truck-marker truck-marker-open' : status === 'OPENING_SOON' ? 'truck-marker truck-marker-soon' : 'truck-marker truck-marker-other' }}><Popup minWidth={240}><div className="font-sans"><StatusBadge status={status} estimated={entry.confidence === 'ESTIMATED'} /><h2 className="mt-3 font-display text-lg font-bold">{entry.name}</h2><div className="mt-1 text-xs text-muted-foreground">{entry.cuisine ?? 'Food truck'}</div><div className="mt-3 text-sm">{entry.locationName ?? entry.address ?? 'Location not published'}</div>{entry.date && <div className="mt-1 text-xs text-muted-foreground">{entry.date === now.date ? 'Today' : `Last known: ${entry.date}`} · {formatTime(entry.openTime) ?? 'Hours unknown'}{entry.closeTime ? ` – ${formatTime(entry.closeTime)}` : ''}</div>}<div className="mt-3 text-xs text-muted-foreground">{freshnessLine(entry)}</div>{directions && <Button asChild size="sm" className="mt-3"><a href={directions} target="_blank" rel="noreferrer"><Navigation />Directions</a></Button>}</div></Popup></CircleMarker>;
      })}
    </MapContainer>
    <div className="absolute right-3 top-3 z-[500] flex flex-col gap-2"><Button size="icon" variant="secondary" className="bg-card shadow-card" title="Center on my location" aria-label="Center on my location" onClick={requestLocation} disabled={locating}><LocateFixed /></Button><Button size="icon" variant="secondary" className="bg-card shadow-card" title="Expand map" aria-label="Expand map" onClick={() => { const element = container.current; if (element && element.requestFullscreen) void element.requestFullscreen().catch(() => undefined); }}><Expand /></Button></div>
    <div className="pointer-events-none absolute inset-x-3 bottom-7 z-[500] flex justify-center"><div role="status" className="max-w-full rounded-md border border-border bg-card px-4 py-2 text-center text-xs shadow-card">{mapped.length === 0 ? 'No truck locations published for this filter' : `${mapped.length} ${mapped.length === 1 ? 'truck' : 'trucks'} on the map`}{unmapped > 0 && <span className="block pt-1 text-muted-foreground">{unmapped} without published coordinates</span>}</div></div>
  </div>;
}