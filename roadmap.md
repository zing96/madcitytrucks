# Google Places replacement
- [x] Remove directory scraping and its tests.
- [x] Apply cleanup migration and regenerate Cloud types.
- [x] Add bounded place-ID matching and click-only live hours.
- [x] Verify tests and truck screens; confirm cron remains disabled.

Verification limitation: live Google responses were not exercised in the sandbox. The live vendor table is currently empty, so no place IDs have been backfilled and no live-hours buttons appear yet. The retained roster sync and ID matching run only when ingestion is explicitly invoked; no scheduled job was created.
