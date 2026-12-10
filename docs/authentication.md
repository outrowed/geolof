# Authentication with SSO UI

Geolof uses Universitas Indonesia's Central Authentication Service (CAS) as its only identity provider. Anyone with a valid UI SSO account may publish a report; access is not limited to Fasilkom. Browsing the map, directory, and report details remains public.

## Endpoints

| Environment | CAS base |
| --- | --- |
| Development and integration | `https://sso.ui.ac.id/cas2` |
| Registered production service | `https://sso.ui.ac.id/cas` |

`/cas2` is the development endpoint used by the referenced UI integrations and has accepted service URLs on arbitrary domains. `/cas` is the production endpoint and checks service URLs against UI's whitelist. Using a `ui.ac.id` hostname does not register a service by itself; the exact callback must be accepted by UI.

## Sign-in flow

1. `GET /api/v1/auth/login?next=report` creates a random flow state and redirects to `${CAS_BASE}/login?service=...`.
2. The service URL is `${AUTH_PUBLIC_ORIGIN}/api/v1/auth/cas/callback?state=...&next=...`. The same exact URL is used during login and ticket validation.
3. UI returns to the callback with a one-time service ticket. Geolof validates it server-side at `${CAS_BASE}/serviceValidate`.
4. Geolof accepts a successful CAS 2.0 response, finds or creates the account by the immutable `cas:user` subject, and stores an account session.
5. The browser receives an `HttpOnly`, `SameSite=Lax` session cookie. HTTPS deployments use `Secure` and the `__Host-` cookie prefix.

Geolof never receives or stores the user's UI password. The CAS response parser accepts only the CAS namespace, one successful authentication, one user element, and an optional `cas:nama` display name. A `cas:user` that contains whitespace or is longer than 255 characters is rejected.

Ticket validation allows up to 10 minutes because first-time SSO authentication can be slower than subsequent logins. The browser is never asked to submit its password to Geolof.

## Accounts and sessions

The database stores:

| Table | Purpose |
| --- | --- |
| `users` | Internal UUID and display name; `disabled_at` can revoke a Geolof account without changing the SSO identity |
| `external_identities` | Unique `(provider, subject)` link, currently `ui-cas2` + `cas:user` |
| `sessions` | SHA-256 digest of a random session token, owner, and expiry |

Sessions last eight hours and can be revoked immediately by deleting their row. `GET /api/v1/auth/logout` removes the current session and cookie, then redirects the browser to `${CAS_BASE}/logout?url=...`. CAS clears its ticket-granting session and returns to `/account?loggedout=1`. The browser may briefly show CAS's logout page before following its refresh. Signing out of Geolof therefore signs out of SSO UI as well.

Report ownership is stored in `reports.owner_id`. Publishing, editing, changing status, and accessing My Reports require a session. The owner is taken from the session, never from the request body. Existing reports may have no owner.

## Configuration

| Variable | Development | Production |
| --- | --- | --- |
| `AUTH_PUBLIC_ORIGIN` | `http://localhost:5273` | The exact public HTTPS origin, without a trailing slash |
| `CAS_BASE` | `https://sso.ui.ac.id/cas2` | `https://sso.ui.ac.id/cas` after registration |

The API refuses to start with an insecure `AUTH_PUBLIC_ORIGIN` outside loopback development. Point this at the same origin the browser uses; `localhost` and `127.0.0.1` are different origins for cookies and CSRF checks.

When using `pnpm preview:serve` on `http://localhost:8080`, start the API with `AUTH_PUBLIC_ORIGIN=http://localhost:8080`. Otherwise the CAS callback and session cookie belong to the Vite origin (`5273`) and sign-in will not return to the preview.

## Frontend

`/account` shows the current session and provides **Masuk dengan SSO UI** and **Keluar dari SSO UI**. `/new` requires a session before the unified public report form is rendered, including its optional map pin. **Laporan saya** opens `/account/reports`; a visitor who signs in from that page returns there directly.

## Tests

The API tests use an isolated PostgreSQL database and a fake CAS server. They cover successful and failed ticket validation, state mismatch, account creation, origin checks on report publishing, owner assignment, session lookup, and logout. Run the suite against a non-development database:

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:51214/geolof_auth_test?sslmode=disable pnpm test
```
