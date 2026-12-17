# Anime Picker (Jikan API)

A local web app that suggests anime based on selected types using real MyAnimeList data from the **Jikan API** (`https://api.jikan.moe/v4`), powered by a small Node.js + Express backend with 24-hour caching and rate limiting.

## Start Locally

Start the server with one command (if you are setting up a fresh clone, run `npm install` once first):

```bash
npm start
```

Then open **http://localhost:3000** in your browser.

To run the automated tests:

```bash
npm test
```

## Note on Jikan Data Availability

- All anime types, titles, pictures, synopses, episode counts, release years, and scores come from the free **Jikan v4 API**.
- **Jikan can be slow or temporarily down at times**, and enforces strict rate limits (3 requests/second and 60 requests/minute).
- To keep browsing fast and reliable:
  - All Jikan requests are made on the Express backend (never directly from the browser).
  - Responses are cached in memory and on disk (`cache/`) for **24 hours**.
  - Outgoing Jikan requests are queued with spacing to stay within 3 req/s and 60 req/min.
  - If Jikan fails or times out, the app shows a clear status message and serves previously cached Jikan data when available (or falls back to AniList's free SFW GraphQL API if no Jikan cache exists yet).
  - Adult entries are filtered out using `sfw=true` plus explicit-genre/rating guards.

## Features

- **Type Picker:** Loads anime types from `/genres/anime` as clickable buttons, displays selected types with `×` remove chips, and prompts you if none are selected.
- **Audio / Dub Filter:** Filter suggestions and search results by dub language (**Hindi**, **English**, **Japanese**, **Spanish**, **French**, **German**, **Portuguese**, **Italian**, **Korean**) and view available audio/dub badges on each card.
- **Match-Scored Suggestions:** Displays 3–6 anime sorted from highest to lowest match score (number of selected types the anime has), along with title, picture, types, short synopsis, episodes, year, MAL score, audio/dub badges, and **Where to watch** OTT platform links.
- **Show Another:** Cycles through unseen results for the selected types (and fetches additional pages when available).
- **Title Search:** Search anime by title via the backend.
- **Watch Later:** Save titles in `localStorage` and manage them on `watch-later.html`.
- **Animated Background Themes:** Each anime resolves a mood, particle style, and 3–5 color palette from `data/anime-themes.json` (plus blurred poster backdrop when available), fading smoothly over 0.8s on new results or card selection while pausing when hidden and respecting `prefers-reduced-motion`.
- **Light & Dark Theme:** Toggleable theme persisted in `localStorage`.

## Project Structure

- `server.js` — Express server entry point
- `app.js` — API routes (`/api/genres`, `/api/suggestions`, `/api/search`) and static page serving
- `lib/jikan-client.js` — Jikan v4 client with 24-hour disk/memory cache, stale fallback, and rate limiting
- `lib/anime-helpers.js` — SFW checks, response normalization, synopsis trimming, and match-score sorting
- `index.html` / `js/home.js` — Home page UI
- `watch-later.html` / `js/watch-later.js` — Saved Watch Later page
- `js/card-renderer.js` / `js/storage.js` / `js/anime-logic.js` — Shared frontend card rendering, `localStorage`, and result rotation
- `css/styles.css` — Responsive light/dark styles
- `tests/anime-logic.test.js` — Automated unit and route tests
