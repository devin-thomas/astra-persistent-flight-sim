# Private hangar and shared snapshots

Guest flight, local IndexedDB, import/export and inline configuration links do not need a server. The Logbook asks about sign-in only after **Open private hangar**. The app never migrates a guest file silently. Upload writes a new private object. Replace is a confirmed compare-and-swap against the displayed revision. If another tab wins, the service returns 409; the active flight stays loaded. Save a new copy or refresh and load the winner.

## Loopback and hosted setup

Run `npm run dev:isolated` on a private development machine. Its Better Auth + node:sqlite store is in ignored `.cache/flight.sqlite`, bound to a literal loopback host only. Its random signing key intentionally changes at restart, so sign in again. Playwright uses a fresh in-memory database and generated test identities under the reserved .invalid domain. Never open this test service to the internet. The local provider is disabled on Vercel.

Hosted mode requires an **empty, isolated Neon project/database**, a scoped database role, no shared production data and these server-only variables:

- ASTRA_STORAGE = isolated
- ASTRA_DATABASE_URL: TLS Neon endpoint. The adapter enforces verify-full.
- ASTRA_AUTH_SECRET: independent random signing secret of at least 32 characters.
- ASTRA_ORIGIN: one exact HTTPS origin (no path). At runtime a single VERCEL_URL origin is a fallback. Use an explicit isolated preview origin for migration.

Do not set VITE_ prefixes. On a trusted runner, after verifying the isolated database identity and available free capacity, set the above variables using the deployment environment, then run `npm run migrate`. It invokes the pinned Better Auth migration planner and idempotent app DDL. No automatic production DDL. The app fails closed if unconfigured. Smoke test a fresh preview identity, create, conflict, revoke, delete and sign out before any promotion. Passwords are processed by Better Auth. Cookies are HTTP-only, secure over HTTPS. Email is an account identifier, **not** proof of ownership of an email address; there is no outbound mail, email-verified privilege, password reset or cross-account account matching. Do not reuse passwords or assume access to an email address conveys privileges. Deployment protection and application identity are separate layers.

Before upgrades, take a provider-supported backup/snapshot and verify restoration outside production. `npm run migrate -- --rollback-empty` locks and drops only the four app tables, only if all are empty. It leaves identity tables intact. For populated databases restore the snapshot into a separate isolated database, validate, then switch the connection and roll back the app build. Do not erase active saves to roll back. The test suite exercises Better Auth migration on SQLite and application DDL/rollback in isolated PostgreSQL via PGlite. Those are **not** hosted Neon receipts.

## Sharing and deletion

- Inline #flight links embed only a configuration. They do not confer authority, enable live providers, start sound or request stress profiles. Copies cannot be revoked.
- Cloud publication is a separate, confirmed write with an opaque ID, not an ACL change on the private object. The public endpoint serves a projection, never the private file. Configuration includes custom names and launch coordinates; world includes terrain settings and coordinates; routes/ghosts add a path and timeline; replay adds observations, terrain, controls and camera keyframes; discoveries contain the world, visited indices and exploration results. Inspect these before publishing.
- Revoking a link stops future reads. Deleting a private object cascades to all its shares. Copies already downloaded remain outside the server's control. Updating an original does not mutate published copies.
- JSON is schema checked. Private writes require same-origin requests, an authenticated session and owner scope. Cloud transfers use a 4 MiB request buffer with space for transport overhead. Larger flights stay local. The file import buffer is 16 MiB. These are serialization boundaries, not flight or account quotas.

Run `npm run identity` after a production build to test two isolated accounts and a guest in independent browser contexts. No hosted credentials or actual customer data are used.
