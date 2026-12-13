import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { madisonNow } from '@/lib/madison';

type Position = { lat: number; lng: number };
type LocationState = { position: Position | null; locating: boolean; locationError: string | null; requestLocation: () => void; now: ReturnType<typeof madisonNow> };
const LocationContext = createContext<LocationState | null>(null);
export function TruckLocationProvider({ children }: { children: ReactNode }) {
  const [position, setPosition] = useState<Position | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [now, setNow] = useState({ date: '', minutes: 0 });
  useEffect(() => {
    setNow(madisonNow());
    const timer = setInterval(() => setNow(madisonNow()), 30_000);
    return () => clearInterval(timer);
  }, []);
  function requestLocation() {
    if (!navigator.geolocation) { setLocationError('Location isn’t available on this device.'); return; }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(result => {
      setPosition({ lat: result.coords.latitude, lng: result.coords.longitude });
      setLocating(false);
    }, () => { setLocationError('Location unavailable. Showing Madison instead.'); setLocating(false); }, { timeout: 10_000, maximumAge: 60_000 });
  }
  return <LocationContext.Provider value={{ position, locating, locationError, requestLocation, now }}>{children}</LocationContext.Provider>;
}
export function useTruckLocation() {
  const value = useContext(LocationContext);
  if (!value) throw new Error('TruckLocationProvider is required');
  return value;
}

export function TruckTestClock({ now, children }: { now: ReturnType<typeof madisonNow>; children: ReactNode }) {
  const location = useTruckLocation();
  return <LocationContext.Provider value={{ ...location, now }}>{children}</LocationContext.Provider>;
}