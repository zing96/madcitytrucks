# Mad City Trucks

A food-truck discovery app for Madison, Wisconsin, built to answer one question: what is actually open right now?

## Status: paused

The app depends on a Supabase database that is currently unreachable (it returns HTTP 530), so the live site shows no listings. It is not linked from the portfolio for that reason. The remaining roadmap item, verifying populated listings against real data, is blocked by the same problem.

## What is built

- Now and Today listings with search, cuisine filters, and status filters.
- A map view with status filters and location support.
- Data confidence labels (confirmed, published, estimated, unknown), so the app never guesses hours or locations.
- Filter logic covered by tests in `tests/`.

## Stack

TanStack Start, React 19, TypeScript, Tailwind CSS, and Supabase.

## Run locally

```sh
npm install
npm run dev
```

A working Supabase project is required.
