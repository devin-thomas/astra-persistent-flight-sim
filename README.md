# Astra · Flight laboratory

An original browser simcade and creative instrument built with TypeScript and Three.js. Not for flight training or navigation.

See the [accepted scope](docs/README.md) and [evidence index](evidence/README.md) for tests and remaining checks.

Node 24.24.0 with npm 11.21.3. Install with `npm ci`; start locally with `npm run dev`. No account or cloud credential is required for guest flight. Run `npx playwright install chromium`, then `npm run verify` for a clean build, deterministic tests and local browser checks. Set CHROME_BIN to use an existing matching Chrome for Testing binary. In a restricted cloud runner without browser singleton sockets, use the matching chrome-headless-shell binary with ASTRA_SINGLE_PROCESS=1 for isolated local test pages only. Do not enable software graphics test flags for ordinary browsing.
