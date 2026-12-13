# Physical check sheet · not yet run

Run **after** cloud acceptance on a build explicitly selected for device review. This is not a request for remote access to any machine. Each result needs the build SHA, browser version, OS, display size, power mode, controller model and observed backend. Log failures and skipped items separately. Do not substitute SwiftShader, touch emulation or an emulator for physical evidence.

| Device | Checks | Status |
| --- | --- | --- |
| Titan / RTX 4090 | Real WebGPU path, WebGL2 fallback, 4K if available, density sweep, stress and recovery, 60 fps recording request, available controllers | Pending owner |
| Mac | Actual browser and adapter, automatic and manual quality, external display if available, energy and thermal behavior, trackpad and controller | Pending owner |
| Phone | Portrait and landscape, notches, browser controls, touch travel and power, rotation during flight, resume after tab suspension, visibility in glare | Pending owner |
| Companion | Separate browser or device, authenticated observer, trim grant, revoke, reconnect and handoff | Pending owner |

## One reproducible pass

1. Start a fresh guest session. Confirm the hangar appears before sign-in and data calls. Record the backend and active profile in Controls & graphics. Run Cobalt Sound, Kestrel, Navigation, airborne. Repeat from a fresh tab with `?backend=webgl2`.
2. For each relevant profile, warm for 30 seconds, then observe two minutes of the same route. Record actual resolution, representative frame times, any sustained stalls and whether automatic settings retreat. Where available use the browser performance trace for median and 95th percentile. Record CPU/GPU and thermal observations as observations, not guarantees. Test one workload change at a time, never start at uncapped.
3. Exercise keyboard and pointer, pitch direction, stick dead zone, yaw, independent throttle and brake. Disconnect, check that steering releases, reconnect and rebind. Mark unexposed hardware unavailable. On touch, check simultaneous steering and power, opening map and returning to flight.
4. Try Dreamspace sound after a gesture, Anatomy plus Director, a saved capture, an exported sequence and a replay. Confirm playable controls after Shift + Escape. If needed reload with `?safe=1&backend=webgl2`. Save work before testing stress.
5. Open Split Cockpit locally. If the selected environment has identity enabled, pair a second account. Verify read-only default, trim, revocation, loss of signal, no automatic control restoration and return to solo. Test the same flow across two devices, not just two windows.
6. Record an issue for each regression with expected/observed behavior, repeatable steps, reproduction frequency and a short non-sensitive screenshot or clip. Do not include room codes, account addresses, cookies, private flight files or credentials.

```text
Build / date:
Device, browser, display, controls:
Backend / profile / resolution:
Scenario / warmup / sample duration:
Median and p95 frame time (source):
Input feel / device loss / fallback:
Capture / audio / storage / pairing:
Pass, fail or skipped with reason:
Evidence:
```
