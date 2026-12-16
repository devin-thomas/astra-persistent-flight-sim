# Astra · Flight laboratory

A browser simcade built with TypeScript and Three.js. Fly a prop, jet, glider or lift ring. Take the runway at Northpoint, use a real Earth approach or generate a new archipelago. No sign-in, API key, paid tile service or purchase is needed to fly, experiment, save locally or export.

**For play, not for training or navigation.** Aircraft behavior, weather effects, geography and structures are illustrative.

## First flight

**Watch a wet takeoff and landing:** from the hangar, open **Showcases → Living Earth → Watch wet takeoff and landing**. The Kestrel flies Northpoint for 59 simulation seconds. Move a flight control to take over. [See the runway comparison, camera settings and test results](evidence/realism/northpoint/README.md).

1. Start with **Cobalt Sound → Navigation → In the air**. Press **Fly now**. Hold the course to cross the green ring.
2. Pull down to climb, push up to descend. Bank with left/right, use W/S for power and A/D for rudder. C cycles cameras. Esc opens the menu. P pauses. R restarts. The map and controls also have on-screen buttons.
3. From the runway: full power, hold a gentle pull and release once airborne. For a complete demonstration choose **Showcases → Agent Pilot → Run Northpoint hop**. Move a flight control to take over.
4. Try **Internet Atlas → Compose postcard**. A place becomes a seeded race and a camera move. Press C to chase. **Lab** changes aircraft, terrain and experiment parameters. **Logbook** keeps private files and replay. **Shift + Escape** restores safe graphics; reload with `?safe=1&backend=webgl2` for recovery.

Controls include keyboard, mouse drag, touch and configurable Gamepad API devices, including independent axes for a stick and throttle. A browser has to expose them first. The app does not request HID or device permissions at launch. Use a modern secure-context browser with WebGPU or WebGL2. Tested software browser and build versions are in the [verification index](evidence/README.md). No performance or compatibility claim is made about untested devices.

## Run and verify

Node 24.24.0, npm 11.21.3. Start with `npm ci`, then `npm run dev` or `npm run dev:isolated` (loopback-only accounts and rooms). `npm run build` produces the static assets, exact OpenAPI and license notices. For optional endpoints serve through Vite preview or deploy the Node route with the static build.

```sh
npm ci
npx playwright install --with-deps chromium
# Install ffmpeg/ffprobe if the runner lacks them.
npm run verify
```

CI pins the matching Linux Chrome for Testing headless shell archive by digest. Set CHROME_BIN to an existing compatible runner. Software graphics flags are confined to local test pages. The suite checks both rendering paths, fixed-step physics, three entry points for all ten showcases, companion and multiplayer sessions, access denial, schema drift, camera/video capture, layout, accessibility, reproducibility and telemetry handling. A separately invoked `node scripts/probe.mjs` contacts only the listed public providers. It is not a prerequisite for verification or flight.

## Reference

- [Experiments, art and gameplay](docs/EXPERIMENTS.md) · [Agent commands](public/agent.html) · [Pairing and roles](docs/SHARED.md)
- [Private saves and migration](docs/IDENTITY.md) · [Privacy and recovery](docs/OPERATIONS.md) · [Staging smoke](docs/PREVIEW.md)
- [Data and attribution](docs/SOURCES.md) · [Runtime license inventory](docs/LICENSES.md)
- [Scope, decisions and tickets](docs/README.md) · [Cloud evidence](evidence/README.md) · [Physical validation](docs/HARDWARE.md)

This branch is for review. Hosted services, preview accessibility, production promotion and physical results have separate acceptance gates. Check the evidence index for their actual status.
