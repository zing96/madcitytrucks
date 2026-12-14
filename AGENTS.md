<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Public truck screens share a Query-backed feed and URL-validated search filters so navigation and refresh preserve shareable state.
- Keep geolocation and Madison-time updates in the shared client-effect provider to avoid hydration mismatches.
- Load the Leaflet map lazily behind ClientOnly; keep truck data and filtering browser-safe so SSR never evaluates the map SDK.
- Keep ingestion in server-only source adapters behind managed cron authentication; roster eligibility never creates hours or coordinates.
- Parse Madison Food Trucks stops from explicit epoch dates and complete published hours, deduplicating display rows and matching vendors by normalized name; never derive dates from relative labels.
- Load the Netlify adapter only in Netlify's environment so the Lovable preview does not execute incompatible adapter initialization.

- Keep fictional test schedules in a browser-safe fixture module, opt-in via validated URL state; override the shared clock only within test screens and never persist fixtures to public tables.
