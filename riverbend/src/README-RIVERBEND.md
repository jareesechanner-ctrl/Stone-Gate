# Stonegate: Riverbend playtest

Open Break-the-Line-Hold-Riverbend.html (red) or Break-the-Line-Assault-Riverbend.html (blue) in a browser. Keep both HTML files together to switch sides from the top bar. They work offline. This folder is independent: do not overwrite your existing Stonegate checkout. The map runs on a saved Stonegate source snapshot, not the latest Mac checkout.

- Market Square replaces the old gatehouse capture point. Capture it to open the citadel entrances.
- The shorter infantry stairs squeeze your formation and slow it. Cavalry must ride around through Quay, Bend, Ramp and the main citadel entrance.
- Roofs, curtain walls and water constrain movement. The mill bridge crosses the millrace. Closed chambers conceal opposing formations in Assault.
- The battlefield is redrawn from gameplay geometry. The concept illustration is not a map overlay.

To rebuild from these editable sources: `python3 build-riverbend.py`.
To test the map on Node: `node --test riverbend.test.cjs`.
To simulate full Assault with each wall crossing: `node -r ./riverbend-data.js -r ./riverbend-geometry.js battle-smoke.cjs tower`; replace `tower` with `ladder` for the second route.

## Campaign handoff contract (v1, manual)

On a completed **live** Hold or Assault battle, choose **Export battle result**
and download or copy JSON. There is no auto-transmission or campaign save
in this battle build.

```json
{"schemaVersion":1,"source":"riverbend-playtest","battleId":"riverbend-hold","runId":"3f8534b468f2ce6338073fab3c3899b5","outcome":"held","reason":"relief arrives","elapsedSeconds":70,"objectives":{"outerGateBreached":true,"marketCaptured":false,"keepCaptured":false}}
```

- Chapter One should accept only schema version 1 / source
  `riverbend-playtest` / battle ID `riverbend-hold`. The outcomes are
  `held` and `lost`. Outcome is the engine's result, not inferred from an
  objective. A garrison can break without the attackers taking the keep.
- Assault uses `riverbend-assault`, with `taken` or `lost`. The three
  objective flags are facts about attack progress at the end of that run
  in both modes. No casualties or player information are required.
- Seconds are simulated battle time, not real time. `runId` is stable on
  repeat exports of the same run; reject duplicates atomically in the ledger.
  There is no signed proof or anti-cheat; this is a user-controlled local import.
- A demo fixture must use a separate source/checkpoint from real imports.
  A partial **campaign** result, if desired later, is not an engine export.
  Do not add background cross-site access or connect the campaign to the battle
  internals. Review the AI Studio patch before bringing it into the game repo.

Run `python3 build-riverbend.py`, then `REQUIRE_REMAKE_CUES=1 node --test
--test-concurrency=3 camera.test.cjs riverbend*.test.cjs at-will.test.cjs`.
The cross-build replay test expects the original baseline checkout at
`../riverbend-dev` with its standalone builds already generated. It compares
state checkpoints, projectile timings, exact soldier HP changes and outcomes.

## Visual remake: Stitch reference pass

The (2) Stitch export contains flattened JPEGs. Its actual character artwork is
cut and keyed from the source sheets into an offline sprite atlas; architecture
and effects are redrawn in world space so all four headings share the layout.
See STITCH-ASSET-INDEX.md for the exact coverage and reference-only scenes.

- Roles: shield infantry, pike infantry, bow, mounted and existing officers.
  Cloth and shield identify faction; weapon poses react to actual combat,
  movement, and rally events. The duel sheet does not add a new scripted duel.
- Fortifications: joined curtain corners, intact-to-cracked surfaces, recessed
  gates, and masonry stairs. Destruction leaves low rubble in the old footprint.
  Lost buildings keep recognizable house, market or quay ruin shapes.
- Siege: covered ram, spoked wheels, catapult silhouette, tower bridge and
  raised ladder follow the same live craft state and original entry geometry.
- No map routes, cover decisions, order logic, combat timing or outcomes were changed.
