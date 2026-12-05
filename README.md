# ZELIT Music Discovery

ZELIT is a public music-discovery application built with React/Vite, Express and MongoDB. Visitors can browse the real Deezer worldwide chart, search provider catalogs, filter by verified artist origin and provider genre metadata, view track/artist/album details, and use available playback without registering. A free account is required for playlists, favourites, listening history and settings. Administrators use a separate protected console.

## Features

- Public Explore, Trending, Search, track, artist and album pages backed by the Deezer worldwide chart and Apple/iTunes catalog APIs.
- Searchable country filters for the complete 250-entry ISO 3166-1 alpha-2 list, with flags generated from country codes.
- Country discovery requires verified artist-origin evidence from MusicBrainz and/or Wikidata `P495` linked by MusicBrainz ID; aliases and exact artist-credit matches are supported. Listener-country charts, names, genres and playback availability are never used to guess origin.
- Twenty-three independently combinable genre filters use Deezer genre-chart membership where that provider category exists and exact iTunes genre metadata otherwise. Country+genre results require both verified origin and provider genre evidence; Afrobeats is not inferred from generic African music.
- Country results remain discoverable without a resolved playback source. iTunes catalog results are preferred; Deezer Search order is a country-only fallback when iTunes is unavailable and is explicitly not presented as a chart rank.
- Provider calls use three bounded attempts, exponential backoff with jitter, Retry-After handling, per-request timeouts, duplicate-call coalescing and a small global concurrency/queue limit.
- Successful chart/search/lookups are cached in memory by endpoint and normalized parameters (including search term and country). On transient provider failure only, a still-valid last-known-good response can be served with source headers; invalid/failed data is never cached.
- Full-length playback is attempted through a title/artist-matched YouTube video that is public, embeddable, US-available and duration-checked when catalog duration is available. YouTube playback requires a server-side `YOUTUBE_API_KEY`.
- An Apple-provided preview is offered only as a clearly labeled, user-selected fallback. It is not full-length playback.
- Authorized direct audio sources may provide full-length MP3, M4A, AAC, OGG or WAV URLs through `directAudioUrl` and optional `directAudioFormat` track metadata. Zelit accepts HTTPS sources only, prefers them before YouTube, and does not discover, download or convert protected provider streams.
- Authenticated user playlists, favourites, listening history and profile/settings.
- Separate ADMIN-only dashboard: platform overview, date-filtered analytics, paginated user search/management, account details and administrator activity log.
- ACTIVE/SUSPENDED account state; suspended users cannot log in or call protected APIs. Older accounts missing a status are treated as ACTIVE.
- Responsive navigation, dashboards, player and admin views; SweetAlert2 prompts share one lazy-loaded utility.

## Requirements and local development

- Node.js supported by the installed Vite version.
- MongoDB database accessible to the server.

Configure `server/.env` locally (never commit credentials):

```text
PORT=5000
MONGO_URI=<your MongoDB connection URI>
JWT_SECRET=<a long random signing secret>
YOUTUBE_API_KEY=<optional YouTube Data API key>
```

Run the full app from the repository root:

```sh
npm run dev
```

Or run the pieces separately with `npm run dev --prefix server` and `npm run dev --prefix client`. The client calls same-origin `/api`; Vite proxies it to the local Express server during development.

## Deploy to Render

The root `render.yaml` configures one Node web service. Push the repository to GitHub, then create a Blueprint in Render from that repository. Provide `MONGO_URI` for a MongoDB database reachable from Render; Render generates `JWT_SECRET`. The build installs the server and client from their lockfiles and builds the React app; Express serves the built app and API from the same origin. Render sets `PORT` automatically, and `/health` is used for health checks. `.node-version` pins a Vite-compatible Node release.

Set `YOUTUBE_API_KEY` in the Render service environment if full-length YouTube playback is needed. `MUSICBRAINZ_USER_AGENT` is optional. In MongoDB Atlas, configure a database user and network access that allow the Render service to connect. Do not set a client-side API URL for production; the app uses same-origin `/api`. Provision an administrator separately with the documented `seed:admin` command and a strong password; do not commit secrets or place them in the frontend.

## Administrator provisioning

There is no public admin registration endpoint and no default admin credential. Set `ADMIN_USERNAME`, `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (12–72 UTF-8 bytes) in the server process environment, confirm `MONGO_URI` is the intended database, then run:

```sh
npm run seed:admin --prefix server
```

The command creates the account or promotes the matching username/email account, hashes the password, and never prints it. Keep the credentials server-side and remove temporary environment variables after provisioning. Admin pages are frontend-guarded and every `/api/admin` endpoint independently authenticates and checks the database role.

## Tests and verification

```sh
npm run lint --prefix client
npm test --prefix client
npm run test:e2e --prefix client
npm run build --prefix client
npm test --prefix server
npm run test:cypress
```

`test:e2e` starts the Express music routes and Vite client, checks a mocked combined country+genre interaction, and checks public-page overflow and mobile navigation at 1920, 1366, 1024, 768, 390 and 360 pixels. Cases requiring iTunes-enriched catalog details or previews are skipped when the live iTunes Search endpoint is unavailable. If needed, install the browser from the client directory with `npx playwright install chromium`.

The Cypress playlist CRUD test uses stubbed API responses and only needs the Vite client running (`npm run dev:client` in another terminal). Cypress records its video and screenshot locally under `cypress/videos` and `cypress/screenshots`; those generated files are excluded from Git.

Provider cache TTLs are 90 seconds for the worldwide chart, 2 minutes for each exact iTunes search query, and 1 hour for track/artist/album lookups. Last-known-good entries remain eligible for transient-failure fallback for up to 24 hours. Cache contents are process-local (not shared across server replicas). Manual Retry sends `Cache-Control: no-cache`; responses include `X-Music-Data-Source` (`provider`, `cache`, or `stale-cache`) and, when cached, `X-Music-Data-Cached-At`.

Worldwide default discovery preserves the Deezer worldwide chart order and does not require playback resolution. Country discovery accepts MusicBrainz country evidence or Wikidata `P495` evidence linked to the artist's MusicBrainz ID. The country selector is complete ISO data, but provider catalog coverage is not: a valid country can have few verified artists or no returned tracks. iTunes Search returned HTTP 403 during the current live verification, so sampled country-only checks exercised Deezer Search fallback; some genre/country combinations could not be live-verified. A Deezer genre chart establishes membership in that provider's genre chart; categories without one depend on exact iTunes genre metadata and return provider errors/empty results rather than inferred genres when unavailable. Deezer Search result order and iTunes relevance are not popularity rankings. Set `MUSICBRAINZ_USER_AGENT` to a descriptive application value if needed; MusicBrainz requests are rate-limited to one request per second.

Mongo integration tests are destructive only within test data and run only when `TEST_MONGO_URI` points to a dedicated database ending in `_test` or `-test`. Never point it at production. The current environment did not provide a test URI or YouTube key; database-backed admin flows and real full-length video playback remain unverified. The public responsive Playwright suite passes, but it does not replace admin-with-database/browser testing. See [PROJECT_AUDIT.md](PROJECT_AUDIT.md), [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and [API.md](API.md) for tested scope and limitations.
