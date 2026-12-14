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

## Graphics extension to FLT-031

Use the same device session and report above. Do not start a second owner checklist. The [proof matrix](graphics/PROOF.md) names the fixtures. The software renderer cannot establish any of the results below.

1. On each available backend, hold browser zoom, CSS size, DPR, quality, controls and seed fixed. Log the real canvas dimensions. Compare the old and candidate S02 Kestrel pass, S07 recorded Earth pass and S09 Lucid pass. Then let Automatic downshift on its own. Manual overrides must hold until cancelled. Verify Shift + Escape, rotation and a safe reload.
2. Watch the **moving image**. Bank through the sun streak, look across a wing root, cross the beach and pass a ring. Check for duplicate highlights, texture swimming, tree flashes, seams at the moving origin or overbright mineral cracks. Repeat a no-sun holdout. On approach, note the distance where threshold markings become clear without guidance.
3. In the hop, inspect the main tyre shadow, propeller and body load at rotation and touchdown. Check the instrument tapes and touch target reach in portrait and landscape. Try a track seek, pause, take over and turn on reduced motion. Note strobe, edge shimmer, readability, latency, audio or discomfort separately. A strong image does not compensate for lost input.
4. Keep the same 30-second warm-up and two-minute sample from FLT-031. Report the first interactive frame and cold compilation separately. Record median, p95, p99, slowest interval and number over 25 ms on the intended 60 Hz route. If testing 120 Hz, count intervals over 12.5 ms separately. The planning ceilings are 16.67 / 8.33 ms per displayed frame and 13.3 / 6.7 ms of GPU time respectively. Label the tool: issue time, completed GPU work, callback cadence and actual presentation are not interchangeable. Leave missing GPU or presentation data unknown.
5. Repeat the slowest scene warm. Note thermal throttling, fan noise, battery saver and power source. Include standalone browser/device behavior if different. Never attach account or room details. Stop stress testing on sustained unresponsiveness or a thermal warning.

### Open device finding: iPhone controls

The owner opened the protected Summit preview (`a39309aac4afd53d272a8417fb7776e4a5ee6d48`) on an iPhone. The interface felt cramped and difficult to use. This is a **failed usability check**, not a pending first test. Synthetic input at 390 × 844 and 844 × 390 can prove that a command reached the game; it cannot prove that a hand can comfortably reach it, read the HUD or see enough of the runway.

Keep this open until the mobile layout revision is checked on the phone in portrait and landscape. Record the revision, whether the pilot can start, turn and land without fighting the controls, and what the thumbs obscure. A cloud screenshot or a passing scripted manoeuvre does not close the finding. The device report did not measure graphics throughput.

The separate [touch-layout candidate, PR #4](https://github.com/devin-thomas/astra-persistent-flight-sim/pull/4) starts at the same Summit revision. It moves secondary readouts into Flight, reserves separate thumb and gauge areas, and keeps four large actions at the top. The sibling QA record reports passing scripted control and hit tests at 320 × 568, 402 × 722 and 874 × 292 with simulated side clearance, plus a desktop toolbar check. The renderer branch does **not** include that patch. Recheck the [candidate revision](https://github.com/devin-thomas/astra-persistent-flight-sim/commit/30d019449ea470623117a2f4ded04fa9061483a9) on the actual phone as part of [S12: Player view](graphics/PROOF.md#s12). Do not infer that this fixes the complaint from scripted touch alone.
