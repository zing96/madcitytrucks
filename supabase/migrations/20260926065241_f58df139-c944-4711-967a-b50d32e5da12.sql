CREATE TYPE public.data_confidence AS ENUM ('CONFIRMED','PUBLISHED','ESTIMATED','UNKNOWN');

CREATE TABLE public.vendors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  cuisine TEXT,
  description TEXT,
  website TEXT,
  image_url TEXT,
  phone TEXT,
  source TEXT NOT NULL,
  source_url TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  last_verified TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.vendor_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vendor_id UUID NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  open_time TIME,
  close_time TIME,
  location_name TEXT,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  source TEXT NOT NULL,
  source_url TEXT,
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confidence public.data_confidence NOT NULL DEFAULT 'UNKNOWN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (vendor_id, date, open_time, location_name)
);

CREATE INDEX vendor_schedules_date_idx ON public.vendor_schedules (date);
CREATE INDEX vendor_schedules_vendor_idx ON public.vendor_schedules (vendor_id);

CREATE TABLE public.ingestion_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  vendors_upserted INTEGER NOT NULL DEFAULT 0,
  schedules_upserted INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

GRANT SELECT ON public.vendors TO anon, authenticated;
GRANT ALL ON public.vendors TO service_role;
GRANT SELECT ON public.vendor_schedules TO anon, authenticated;
GRANT ALL ON public.vendor_schedules TO service_role;
GRANT ALL ON public.ingestion_runs TO service_role;

ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingestion_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vendors are publicly readable" ON public.vendors FOR SELECT TO anon, authenticated USING (active = true);
CREATE POLICY "Schedules are publicly readable" ON public.vendor_schedules FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER vendors_touch BEFORE UPDATE ON public.vendors FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER vendor_schedules_touch BEFORE UPDATE ON public.vendor_schedules FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();