# Reproduce a graphics comparison

Use the repository version containing this guide. All diagnostics run on disposable local origins. No account, API key, network provider, shared database, uploaded replay or production URL is required. Keep all secrets out of both checkouts. The diagnostic scripts never belong in `dist`.

The shipped application is not the test harness. `capture.mjs` uses the ordinary guest command surface. `isolate.mjs` builds a separate test entry in a temporary Vite directory, serves it at a routed local URL, and rejects other origins. The isolated plates can show a raw normal, a light-space error or a deliberately unsupported capability. Do not attribute their controls to the game.

## Identities

| Name in the records | Repository snapshot | Why retain it |
|---|---|---|
| before / control | `b336c3c29a5201a614a36c88eec559d709f44657` | Original flight, before the graphics plan |
| plan | `dd6bf0ecf2244dabacf59945575906588ae7d74c` | Locked vocabulary, scene definitions and guardrails |
| ice | `dc203a9fbae7888aa1f7d9d6fbff14b6d22408b7` | First complete art comparison, including the two headline JPEGs |
| heat / AIR | `c6b872f2c8bbd7d4fc40fbdd0cab972a7c76fb2a` | Fitted detail and cheaper nonhero work. First full timing campaign, labelled `release` in filenames, **not a release** |
| ferry | `1d1b9810b8baa600ad3c8c6bfbd51ea746ee3838` | Rejected change to the distant light |
| summit | `a39309aac4afd53d272a8417fb7776e4a5ee6d48` | Corrected horizon and smaller shadow footprint. Second full timing campaign, labelled `recheck` |

Local measurement commits have different IDs from the corresponding GitHub commits because the latter group related changes. Compare the application tree, not a branch label. The separate test copies contain identical diagnostic scripts and no application changes. The `dirty` flag seen on those copies is not evidence that historical code was edited. The stock verification suite must run in a clean checkout and reports that separately.

## Fresh worktrees

Use Node 24 with the pinned packages, a Chromium compatible with the pinned Playwright, FFmpeg/ffprobe, ImageMagick and the DejaVu Sans fonts. If Playwright cannot find the pinned browser, set `CHROME_BIN` to the local Chromium executable. Do not invoke the optional live provider probe. Allow ample temporary disk space for lossless film masters and a second copy of the captures.

```bash
set -eu
npm ci
npm run verify

for entry in \
  control:b336c3c29a5201a614a36c88eec559d709f44657 \
  ice:dc203a9fbae7888aa1f7d9d6fbff14b6d22408b7 \
  heat:c6b872f2c8bbd7d4fc40fbdd0cab972a7c76fb2a \
  ferry:1d1b9810b8baa600ad3c8c6bfbd51ea746ee3838 \
  summit:a39309aac4afd53d272a8417fb7776e4a5ee6d48
do
  dest="../flight-realism-${entry%%:*}"
  git worktree add --detach "$dest" "${entry#*:}"
  mkdir -p "$dest/scripts/realism"
  cp scripts/realism/*.mjs "$dest/scripts/realism/"
  if [ "${entry%%:*}" = summit ]; then cp scripts/shared.mjs "$dest/scripts/"; fi
  (cd "$dest" && npm ci && npm run build && git diff --exit-code -- src public index.html package-lock.json)
done
node scripts/realism/revisions.mjs --worktrees
```

Preserve all older evidence. To rerun, use new worktrees and write to `.test-output`, never replace the approved images or a recorded guardrail. The original visual reference is part of the historical record.

## Timing

Use the same machine and browser. Stop every other render, capture and encode job first. No concurrent render or encode tests. Reserve the machine separately for each campaign; a preflight for a sibling interface overlapped part of one WebGPU Economy run during the second campaign. Keep that run and its caveat in the record. Work in paired batches, not in a pool. Before, candidate, candidate, before, before, candidate. For each profile, 60 warm draws, then 240 draws with two 120 Hz ticks per draw. The data includes the warm frames. The number compared is the median of each pair’s candidate/control ratio, separately at p50 and p95. The absolute 60 Hz or 120 Hz target is a hardware question, not a quotient of these software timings.

```bash
for entry in heat:release summit:recheck; do
  d="../flight-realism-${entry%%:*}"
  name="${entry#*:}"
  node scripts/realism/order.mjs --after="$d" --tag="$name"
  (cd ../flight-realism-control && node scripts/realism/timers.mjs)
  (cd "$d" && node scripts/realism/timers.mjs)
  node scripts/realism/throughput.mjs --tag="$name" --after="$d"
done

for q in economy balanced; do
  for d in control ice heat ferry summit; do
    (cd "../flight-realism-$d" && node scripts/realism/bench.mjs --tag=chain \
      --backend=webgl2 --profile="$q" --warm=14 --count=48)
  done
done
for d in heat ferry summit; do
  (cd "../flight-realism-$d" && node scripts/realism/cost.mjs --tag=pose \
    --quality=economy,balanced --variant=msaa --count=9 --split)
done
node scripts/realism/chain.mjs --stages=control,ice,heat,ferry,summit
```

The short chain is an attribution pilot, not the three-pair gate. The original four-revision pilot ran before the corrected sky was built; Summit was appended as a separate short run. The first 704 × 396 CSS diagnostic read an expired default framebuffer and got a transparent image. Its timings are retained in `fences/rejected-first-ablation.json.gz`, excluded from the comparison. The corrected diagnostic uses 760 × 480 CSS at DPR 1. After each timed section, it draws an additional frame and reads it synchronously. It checks the number of opaque colors, the actual internal dimensions and exact pixel identity between full, frozen-depth and repeated-full controls. The frozen shadow map is valid only at that fixed pose.

## Browser matrices

```bash
(cd ../flight-realism-control && node scripts/realism/matrix.mjs --control \
  --steps=stills,deck,inspection,residency,tours,extra --resume)
(cd ../flight-realism-summit && node scripts/realism/matrix.mjs \
  --steps=stills,deck,inspection,residency,controls,inputs,tours,extra --resume)
node scripts/realism/plates.mjs --after=../flight-realism-summit
node scripts/realism/memory.mjs --after=../flight-realism-summit --base=base
node scripts/realism/capsule.mjs --after=../flight-realism-summit
node scripts/realism/film.mjs --after=../flight-realism-summit/.test-output/realism/motion \
  --extras --decode --reel
```

Do not skip a failed API. `--resume` is for an interrupted run on the same checkout and browser. A paused profile boundary leaves earlier lossless masters intact. Re-record a changed cell in a separate directory, or start over on a changed revision. The film checker verifies each clip’s frame count, dimensions, source and tick-by-tick state. The optional decode path reads back the lossless RGB stream. Display reels use 60 frame slots per second; an offline render is not a demonstration of real-time playback.

For a blinded repeat, prepare all subjects with the same `capture.mjs` scene names and script revision. Keep the key outside the shared gallery until a reviewer logs a verdict. Example, replay the rejected skyline:

```bash
for d in heat ferry summit; do
  (cd "../flight-realism-$d" && node scripts/realism/capture.mjs \
    --tag=sample --only='^hop$|^tour-prop|^tour-halo|^threshold|^glint|^coast' \
    --backend=webgl2 --rounds=1 --clean-only)
done
node scripts/realism/blind.mjs --kind=plate --prefix=pass --out=.test-output/new-sky \
  --after=../flight-realism-summit --off=../flight-realism-heat --offTag=sample \
  --before=../flight-realism-ferry --beforeTag=sample --tag=sample \
  '--rows=tour-prop-242,hop-1330,hop-1855;threshold-0,tour-halo-242,hop-4651;tour-prop-242:530x224+748+0,hop-1855:710x181+560+0,threshold-0:620x224+620+0'
```

## Optional investigations

Run only in the checkout containing this guide. All study modes remain offline unless explicitly selected in the decision ledger. A trial can fail the first technical or visual condition. In that case, preserve the cause and stop before multiplying the failing mode into every game state. For each study, the paired cost gate would still be required before promotion.

```bash
npm run build
node --experimental-strip-types scripts/realism/apron.mjs
node --experimental-strip-types scripts/realism/nearbank.mjs
node scripts/realism/lenses.mjs
node scripts/realism/lenses.mjs --width=192 --modes=gtao,ssgi,normals,validity,ssr-hit
node scripts/realism/sweep.mjs
node scripts/realism/optics.mjs
node scripts/realism/forest.mjs
node scripts/realism/contact.mjs
node scripts/realism/trim.mjs
node scripts/realism/studies.mjs
```

## Verify the frozen checkpoint without a browser

```bash
node docs/graphics/verify-plan.mjs
node scripts/realism/check-proof.mjs checkpoint
```

This checks the archived camera match, reference values, study measurements, historical costs, both stock-suite summaries and the four-cut reel receipt. The [selection record](SELECTION.md) explains the ten decisions. It does **not** mark all matrix cells complete. For a clean repeat of that exact project suite use the verification tree from [the index](README.md). To re-create the included film instead of rendering every cell, first build the two worktrees above and then:

```bash
(cd ../flight-realism-control && node scripts/realism/matrix.mjs --control \
  --steps=tours --backend=webgl2 --profile=balanced --resume)
(cd ../flight-realism-summit && node scripts/realism/matrix.mjs \
  --steps=tours --backend=webgl2 --profile=balanced --resume)
node scripts/realism/film.mjs --after=../flight-realism-summit/.test-output/realism/motion \
  --only=webgl2-balanced --decode --reel
```

A resumed shot needs the same revision, viewport, browser, profile, adapter and fixture. Capture only reuses a complete checked context, not an interrupted one. For the four no-input-change tours, an in-progress receipt advances every five frames. Before accepting a retained prefix, the recorder verifies every stored PNG hash and the control's state at every stored tick. It renders one frame again and requires identical PNG bytes and simulation state there. If an overlap fails, repeat that take in a fresh directory. Cuts with changing commands never resume mid-take.

The checkpoint lists exact frame cells, not a list of files that must already exist on another machine. On a fresh checkout regenerate the needed sources. In a retained checkout the matrix skips only verified earlier cuts and complete minimum-context shots; controls, inputs and resource cycles run as full suites. The older smoke observations are historical records, not part of the later full run.

## After completing the remaining matrix

The writers default to a private scratch output. For a new acceptance pack, supply `--to=evidence/realism` to plates, memory, capsule and film **in a fresh branch** after the corresponding image suites finish. Keep the current checkpoint and original golden files. The following full replay requires the new artifacts; the checkpoint command above is the one that works on this frozen archive.

```bash
for tag in release recheck; do
  node scripts/realism/throughput.mjs --tag="$tag" \
    --read="evidence/realism/fences/$tag-raw.json.gz"
done
node scripts/realism/chain.mjs --read=evidence/realism/fences/chain-raw.json.gz
node scripts/realism/capsule.mjs --read=evidence/realism/controls.json.gz
node scripts/realism/memory.mjs --read=evidence/realism/allocation.json.gz
node scripts/realism/readback.mjs --check
node scripts/realism/studies.mjs --read=evidence/realism/studies.json.gz
node scripts/realism/optics.mjs --pilot --read=evidence/realism/optics-pilot.json.gz
node scripts/realism/check-proof.mjs
```
