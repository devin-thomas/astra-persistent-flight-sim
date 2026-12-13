# Operation and recovery

## What is counted

The browser batches fixed event names: visits, renderer family, activity type on completion, impact and fault categories, and connected-flight status. It never sends an aircraft position, route, game input, score, device model, hardware ID, account, page URL, exception string or referrer in those events. A random batch ID is validated and discarded. There is no cross-visit session identifier. Counts are best effort and can be duplicated or missing. They are not unique visitors and cannot prove demand.

**Controls & graphics → Privacy** turns participation off on this device. Global Privacy Control and Do Not Track override the checkbox. Browser privacy settings may block storage, in which case browser counts default off. Upstream service request, cache hit, 429 and failure totals are tracked separately without query keys. A provider failure never gates flight. Hosting, identity and infrastructure providers can have separate operational logs. Live Earth queries inherently reveal the selected tile or airport to the data service; do not enable live feeds if that is a concern.

## Classification and retention

- Automation uses the test category; local fixtures always use test. A tester can also append `?traffic=test`.
- An owner can mark their browser with `?traffic=owner`; this sets a local exclusion flag. Trusted operator-supplied owner account digests also exclude authenticated traffic. The owner and test buckets never count as demand.
- The default is **unknown**. A client cannot claim verified status. An authenticated account may be classified as confirmed-nonowner only after an independent review of its identity. The optional server variables ASTRA_OWNER_DIGESTS and ASTRA_VERIFIED_DIGESTS take comma-separated SHA-256 digests of internal account IDs, never email addresses. Neither is needed to play. No account was preclassified for this build.
- PostgreSQL stores daily grouped totals only. Fourteen calendar days including today are retained. Purge runs on the next accepted batch after an hour and on `npm run operations -- --purge`. Stale room rows are also removed at cleanup. When traffic stops there is no autonomous scheduler; run cleanup before reopening or on a trusted maintenance schedule. `npm run operations` prints only grouped results. Never interpret these numbers as permission to turn on a limit or paywall.

## Boundaries

- Same-origin JSON writes; HTTP-only sessions; explicit ownership and revision checks; no cookie in JSON responses. Requests cannot select their account ID. Per-tab room principals are distinct. No unauthenticated control, file mutation, administrative access or public event query. The only public writes are a constrained best-effort event sink and new-account registration. Unknown free text cannot enter event fields.
- No mandatory guest identity, signup quota, credits, key or payment. Real upstream failures affect only their adapters. Retries use backoff. Browser buffer/decoder checks, technical graphics bounds, account security and time-limited grants do not limit the number of flights.
- Public data paths use fixed upstream hosts, validated IDs, bounded formats, no redirects and no caller-supplied fetch URL. Shared and imported content is schema validated. Embedded article links use integer IDs only. Server-only configuration is never serialized into a flight, evidence or static bundle.
- Stop a runaway visual workload with Shift + Escape or reload with `?safe=1&backend=webgl2`. Remove an effect to release its audio, texture or scene resources. If a hosted provider is unavailable, keep flying locally, export files, then retry explicitly.
- See [identity and rollback](IDENTITY.md), [permissions and service boundaries](SHARED.md), [source rights](SOURCES.md) and [evidence](../evidence/README.md). Dependency audit is point-in-time metadata, not a guarantee. Never disable Vercel protection to test an unfinished build. Keep staging credentials branch-scoped. Promote only after review.
