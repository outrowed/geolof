# Geolof

**Geo**spatial **Lo**st and **F**ound Service: a campus lost-and-found web app where every report is pinned to a place.

Geolof is a rework of the Fasilkom UI lost-and-found website into a location-first service. A student reports a lost or found item, places a pin on the campus map (or lets GPS place it), and everyone else can search, browse, and contact the reporter.

Built and maintained by Taruna Prasetya ([@outrowed](https://github.com/outrowed)).

## Status

Early development. Geolof starts from the [compsclub/lost-and-found](https://github.com/compsclub/lost-and-found) codebase as its base template. The inherited application works today: public report browsing, report submission, reference data, and report photos. The features that make Geolof its own project are planned, not yet implemented.

### Planned for Geolof

- **Map-pinned reports**: report a lost or found item with a pin on the campus map. The reporter's current position comes from the browser geolocation API, and the pin can be adjusted before submitting.
- **Map provider**: Google Maps or OpenStreetMap, to be decided during implementation.
- **UI SSO accounts**: sign in through the Universitas Indonesia SSO identity provider. Submitting a report will require a UI account; browsing published reports stays public.
- **Reports owned by their author**: each report is tied to the authenticated user who filed it.

### Inherited from the base

- **Public report list** with server-side search by item name, filters for type, category, and location, plus pagination.
- **Report detail** with category, location, description, occurrence date, and one public contact method.
- **Report form** for lost and found items, with client-side and server-side validation.
- **Reference data from the database**: category and location choices come from the API, so adding rows in the database shows up in the form without changing code.
- **Photo upload** to Cloudinary, server-side only; the API secret never reaches the browser.

## Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js 22 or newer, pnpm 12 |
| API | Express 5, Zod validation, Prisma 7 |
| Database | PostgreSQL |
| Frontend | React 19, Vite 8, CSS Modules |
| Tests | Vitest (API tests run against a real database) |
| Tooling | TypeScript, Biome |

## Running locally

Prerequisites: Node.js 22 or newer, pnpm 12, and PostgreSQL.

```bash
cp .env.example .env   # prepare configuration first
pnpm install
```

Prepare a database, then start the app:

```bash
pnpm dev:db && pnpm db:deploy && pnpm db:seed   # throwaway Prisma dev database
pnpm dev
```

`pnpm dev` runs two processes: the Express API at <http://localhost:3100/api/v1> and the Vite frontend at <http://localhost:5273>. Vite proxies `/api/v1` to the API, so no extra CORS configuration is needed.

The full guide, including database choices and serving a production build, is in [docs/development.md](docs/development.md).

## Configuration

Values are read from `.env`; `.env.example` contains defaults that work as-is.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://lostfound:lostfound_dev@localhost:55432/lostfound` | PostgreSQL connection for the API and Prisma. |
| `PORT` | `3100` | Express API port. |
| `FRONTEND_ORIGIN` | `http://localhost:5273` | Allowed CORS origins, comma-separated. |
| `PREVIEW_PORT` | `8080` | Static build server port. |
| `API_TARGET` | `http://127.0.0.1:3100` | `/api/v1` proxy target for the static build server. |
| `CLOUDINARY_URL` | - | Cloudinary credentials in one value: `cloudinary://key:secret@cloud_name`. Wins over the separate variables below. |
| `CLOUDINARY_CLOUD_NAME` | - | Alternative: Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | - | Alternative: API key, used server-side only. |
| `CLOUDINARY_API_SECRET` | - | Alternative: API secret; never send this to the browser. |
| `CLOUDINARY_FOLDER` | `lost-and-found` | Folder for report photos in Cloudinary. |

The easiest way to configure Cloudinary is to copy the **API environment variable** from its console:

```bash
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
```

Without credentials the rest of the app still runs; only report creation with a photo answers `502`.

## API

All endpoints live under `/api/v1`:

| Endpoint | Purpose |
| --- | --- |
| `GET /reports` | List reports with `q`, `type`, `category`, `location`, `page`, `limit`. |
| `GET /reports/:id` | One report, including its public contact. |
| `POST /reports` | Create a report. |
| `GET /categories` | Categories for filters and the form. |
| `GET /locations` | Locations, including `other`. |
| `GET /health` | Service status. |

Request and response shapes, plus error codes, are documented in [docs/rest-api.md](docs/rest-api.md).

## Development

```bash
pnpm dev        # API and frontend together
pnpm check      # Biome, typecheck, and all tests
pnpm test       # tests only
pnpm build      # build API to dist/core and frontend to dist/client
```

API tests run against a real database rather than mocks, so run `pnpm db:deploy && pnpm db:seed` first.

Project layout:

| Directory | Contents |
| --- | --- |
| `core/` | Express API: routing, validation, Prisma repository. |
| `src/` | React frontend: pages, components, helpers. |
| `prisma/` | Schema, migration, and seed. |
| `tests/` | Vitest: `tests/api`, `tests/client`, fixtures in `tests/mock`. |
| `preview/` | Static build server that proxies `/api/v1`. |
| `db/` | Docker Compose for local PostgreSQL. |
| `docs/` | REST API contract, database design, development guide. |

## Deployment

The production build separates static files from the API:

```bash
pnpm build
pnpm start          # API on :3100
pnpm preview:serve  # static files on :8080, /api/v1 proxied to :3100
```

`preview/server.ts` serves `dist/client` and forwards `/api/v1` to `API_TARGET`, so the browser sees a single origin. Express stays API-only and does not serve static files; a production reverse proxy only needs to send `/` to the static files and `/api/v1` to Express.

## Lineage and credits

Geolof is derived from the Lost and Found Website built for Fasilkom UI (Pekan RISTEK 2026), originally published at [compsclub/lost-and-found](https://github.com/compsclub/lost-and-found). The fork keeps that project's history, documentation, and license.

Original authors:

- **Taruna Prasetya** / 2606888521: Backend Developer ([@outrowed](https://github.com/outrowed))
- **Aqila Callista Khansa** / 2606733204: Frontend Developer

Maintained by Taruna Prasetya.

## License

MIT. See [LICENSE](LICENSE) for the full text. The original copyright notice is preserved, and all contributions to Geolof are licensed under the same terms.
