# Geolof

Geolof is the geospatial lost-and-found service for Universitas Indonesia. A student publishes a lost or found item with an optional pin on the campus map, and anyone can browse the directory or the map and reach the reporter through one public contact method.

> A production deployment runs at [geolof.taruna.me](https://geolof.taruna.me).

## What it does

- Publishing a report takes a single form: what was lost or found, a free-text area with an optional room or landmark detail, an occurrence date, one public contact method, and an optional photo of up to 5 MB in JPEG, PNG, or WebP.
- A report can carry a map pin. The reporter places it by clicking the campus map, right-clicking for a context menu, or asking the browser for the current position; the pin stays optional so a report can still be published without one.
- The lost-item directory supports search by name plus category, area, and status filters with pagination. The map shows every report that has coordinates as a category icon, opens a dismissible popup beside a marker, and offers a one-action reset back to the campus view.
- Reports belong to the account that published them. The owner can edit a report, mark it complete, or retract it with a private reason; completed reports leave the default listing but stay filterable, and retracted reports disappear from public views while the owner keeps access.
- A private **Laporan saya** page lists only the signed-in user's own reports with the same layout as the public directory.
- Signing in happens through SSO UI. Browsing the directory, the map, and report details stays public; publishing and managing reports requires an account.

## Quick start

Prerequisites are Node.js 24, pnpm 12.15, and a PostgreSQL 17 database. A local database is included through Docker Compose.

```bash
cp .env.example .env
pnpm install
docker compose -f db/compose.yml up -d
pnpm db:deploy && pnpm db:seed
pnpm dev
```

The `.env.example` defaults target that Compose database on `127.0.0.1:55432`. For a throwaway database instead, run `pnpm dev:db`, put the URL it prints into `DATABASE_URL`, then apply migrations and seed.

The API listens on <http://localhost:3100/api/v1> and the Vite frontend on <http://localhost:5273>. Vite proxies `/api/v1`, so the browser only talks to one origin. Sign-in also needs `AUTH_PUBLIC_ORIGIN` to match the origin you open, because the CAS callback and session cookie are bound to it.

The seed fills categories and locations, plus nine demo reports for development. Demo reports are skipped when `NODE_ENV` is `production`; set `SEED_DEMO_REPORTS=true` to include them anyway.

## Configuration

Values come from `.env`; [.env.example](.env.example) contains defaults that work for local development.

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://lostfound:lostfound_dev@localhost:55432/lostfound` | PostgreSQL connection for the API and Prisma. |
| `PORT` | `3100` | Express API port. |
| `FRONTEND_ORIGIN` | `http://localhost:5273` | Allowed CORS origins, comma-separated. |
| `AUTH_PUBLIC_ORIGIN` | `http://localhost:5273` | Public origin used for the CAS callback and cookies; must be HTTPS outside loopback development. |
| `CAS_BASE` | `https://sso.ui.ac.id/cas2` | SSO UI CAS endpoint; use `https://sso.ui.ac.id/cas` for a registered production service. |
| `REPORT_PHOTO_DIR` | `./data/report-photos` | Writable directory for uploaded report photos. |
| `SEED_DEMO_REPORTS` | `false` | Include the demo reports when seeding a production database. |
| `PREVIEW_PORT` | `8080` | Port of the static build server. |
| `API_TARGET` | `http://127.0.0.1:3100` | API origin the static build server proxies `/api/v1` to. |

Report photos are stored on the backend filesystem and served by the API, so `REPORT_PHOTO_DIR` needs persistent storage and belongs in the same backup plan as the database. [Development](docs/development.md) covers the storage layout and deployment requirements.

## API

Every endpoint lives under `/api/v1`. The public surface covers the directory and map data with `GET /reports`, report details with `GET /reports/:id`, publishing with `POST /reports`, and reference data with `GET /categories` and `GET /locations`. Signed-in owners additionally use `PATCH /reports/:id`, `PATCH /reports/:id/status`, `GET /reports/:id/manage`, and `GET /account/reports`, while `GET /reports/:id/photo/:key` serves stored photos. [REST API](docs/rest-api.md) documents request shapes, response envelopes, and error codes; [authentication](docs/authentication.md) covers the SSO flow.

## Development

```bash
pnpm dev        # API and frontend together
pnpm check      # Biome, typecheck, and every test
pnpm test       # tests only
pnpm build      # API, static server, and frontend bundles
pnpm db:deploy  # apply migrations
pnpm db:seed    # reference data and development demo reports
pnpm dev:db     # throwaway Prisma dev database, prints its URL
```

The API lives in `core/`, the React frontend in `src/`, the Prisma schema and seed in `prisma/`, and the static build server in `preview/`. Tests are split between `tests/api`, which runs against a real PostgreSQL database, and `tests/client`. API suites execute one file at a time because they share that database, so run `pnpm db:deploy` and `pnpm db:seed` before the suite.

## Deployment

`pnpm build` produces the API, the static server, and the frontend bundles. `pnpm start` runs the API on `PORT`, and `pnpm start:static` serves `dist/client` while proxying `/api/v1` to `API_TARGET`, which lets one reverse proxy route everything by path. The included Dockerfile builds a single image that runs both processes behind port `8080` and expects a persistent, writable mount at `/app/data/report-photos`.

Apply migrations with `pnpm db:deploy` before starting a new version. [Development](docs/development.md) documents the database choices, the static build server, and the production checklist.

## Further documentation

- [REST API](docs/rest-api.md) defines the public contract, filters, and error codes.
- [Database design](docs/database-design.md) explains the schema, constraints, and ownership relations.
- [Authentication](docs/authentication.md) covers SSO UI, sessions, and logout.
- [Map](docs/map.md) describes the map stack, campus view, and coordinate links.
- [Design system](docs/design-system.md) documents the CSS Modules components and tokens.
- [Development](docs/development.md) explains local setup, testing, builds, and deployment.

## Credits

Geolof began as the Lost and Found Website built for Fasilkom UI in Pekan RISTEK 2026 and is published at [compsclub/lost-and-found](https://github.com/compsclub/lost-and-found). The fork keeps that project's history and documentation.

Original authors:

- Taruna Prasetya / 2606888521, backend developer ([@outrowed](https://github.com/outrowed))
- Aqila Callista Khansa / 2606733204, frontend developer

## License

MIT. See [LICENSE](LICENSE) for the full text. The original copyright notice is preserved, and all contributions to Geolof are licensed under the same terms.
