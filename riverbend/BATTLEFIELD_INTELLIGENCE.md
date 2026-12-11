# Battlefield intelligence · field recovery pass

## Baseline and regression

GitHub campaign baseline: `7bed9b9e2a065ca9b658e3d7ab573abaa6a07444` (`riverbend-final-playtest`). The newer `de2d862` is War Mode, not a newer story build. This candidate branches from the campaign. It does not merge War Mode or change the published private site.

Compared `4e7955b`, `ea4b3a2`, `5000ec9`, `561b7ee` and the campaign baseline. The siege's staged reserves, constrained crossings, initiative, spacing and formations were not removed. The story maps use a separate wrapper that builds from the common combat engine. The wrapper had two overlapping order writers: explicit field commands and the bow fallback. Choosing Skirmish Fire then Hold produced a native RETREAT under pressure on the baseline. The exact same scenario now keeps HOLD and its coordinates. Previous field “Cover squad” was escort-style supporting fire. It did not select terrain protection.

## Authority and implementation

| Layer | Owner and boundaries |
| --- | --- |
| Commander | Player commands, campaign task state, existing rival commander. Rival commitments follow observed units and existing objective pressure; campaign mission anchors retain priority when a tempting target is far from the assignment. Existing Venn, Sable and house contexts weight engagement distance and reserve timing differently, not through combat buffs. |
| Officer | Hold, Move, Attack, retreats, waypoints, group routes and explicit support assignments take priority. Advance may make a temporary shelter hop but retains its destination. Delegate lets an officer choose reachable spots near a task, supporting sightlines, reinforcement or a flank. Existing escorts, parley, rally, retreat, and reserve ownership still win over autonomous moves. Losing the officer or deputy removes these player decisions rather than inventing a report. |
| Soldier | One native queue and existing geometry, collision, formation contact, ranged and melee resolver. No new locomotion loop. Field bow experts use the same team visibility check; strict and delegated movement never competes with the independent skirmish move. Field cavalry filters out frontal braced pikes in deliberate target choice. Close contact can still occur and weapons are not magically disabled. |

Physical shelter uses the existing native shot ray without the brush/concealment shortcut. It starts from an actual visible shooter, scores samples across the destination footprint, checks a direct traversable hop and reserves spacing against friendly positions and destinations. A nearby enemy or evasive move too far from the objective can reject a position. Moving behind the wrong side of a rock gives no cover credit. A successful hop and a reported arrival are distinct. A quiet/changed threat allows resuming the original Advance, with a short cooldown to prevent repeated oscillation. This is a limited local search for authored cover, not a new global navigation or occlusion solution. It does not cancel an arrow that was already in flight.

## Open-source decisions and attribution

No third-party source, packages, art, WASM, or dependencies imported. No new runtime license obligations. The routines added here call Riverbend primitives.

- [Yuka](https://github.com/Mugen87/yuka), [obstacle avoidance](https://mugen87.github.io/yuka/docs/ObstacleAvoidanceBehavior.html): keep as first option for a future measured local steering/perception gap. A second steering layer now would compete with existing formation movement.
- [Mistreevous](https://nikkorn.github.io/mistreevous/docs.html) and [Ego](https://github.com/oguzeroglu/ego): both organizing options. Current priorities and bounded scoring can remain explicit; no second decision runtime.
- [0 A.D. simulation](https://github.com/0ad/0ad/tree/master/binaries/data/mods/public/simulation), [license](https://github.com/0ad/0ad/blob/master/LICENSE.txt): study the separation of formation and unit behavior as an architectural reference; no source copied.
- [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js) and [EasyStar.js](https://github.com/prettymuchbryce/easystarjs): existing A* and terrain clearance already work for the proven scenarios. Reconsider only against a failing routing test. No dependency brought in, so no bundled dependency license assumed.

## How to run

From this repository's `riverbend/` directory, run `python3 build-campaign.py`, then `python3 -m http.server --directory dist 8000`. Open `http://localhost:8000/campaign/` for story or `http://localhost:8000/campaign-field/?map=oakenshield` for a practice battle without touching a campaign save. Plan first, choose a squad, and issue Hold, Advance, or Delegate. Resume when ready. An explicit order supersedes delegation.

Run `node src/campaign-field/test-intent.cjs` and `node src/campaign-field/test-fields.cjs`. The new regression runs against the assembled real engine and fires live arrows. It checks the explicit Hold, actual sheltered arrival, solid line blocking, saved intent and return, and a delegated start across Millbrook, Oakenshield, Frostcrag and Ashenford. Existing suites exercise real receipts and save safety, route/formation roles, and the standalone siege. `test-class-contact.cjs` references historical Site commit `4bc5b6c`; to reproduce in GitHub-only checkouts provide access to that historical Site object. No save key or report schema changed.

## Remaining verification

This is a campaign-field milestone, not the final all-map release. Standalone Hold and Assault were not given new autonomy in this checkpoint. Their existing engines and distributed HTML stay byte-identical. Full real-browser unattended wins across all battlefields, high-load frame-time profiling, tuning low-morale and depleted-officer cases, and richer rival counterstrategies remain open. Do not infer satisfying play from automated tests or from seeing a squad start a flank.

## Browser before / after: Oakenshield practice

In Chrome, picked Delegate for all four identical starting squads, set 2×, resumed and issued no orders after the start. The first officer candidate won the crossroads in 15 in-game seconds with seven down, including all five Light Horse. That was a bad win. The follow-up makes delegated horse screen until the infantry is engaged, reject exposed ride-in lanes, and pull away from braced pikes or unfavourable close contact before trying again. The repeat won in 16 seconds with four down and all five horse alive. This is one comparative browser scenario, not a general balance claim. The targeted simulation additionally confirms that cavalry really creates distance from braced pikes, and a direct Hold overrides that disengagement. The practice debrief never wrote campaign results.

## Linked objectives and stalled approaches

The follow-up gives delegated pikes the secondary approach when another foot squad is securing the crossroads. A delegated dispatch carrier reuses the real extraction zone, and foot officers can recover a dropped packet. The linked and extraction fixtures run the real campaign objectives without opposition; this does not prove a contested extraction win.

In a fully delegated browser run Ashenford took the bridge, then stalled without advancing the ruined-courtyard timer. The engine replay reproduced the two fronts facing each other without productive movement: `ATTACK_MOVE` repeatedly chose the same contact instead of its path. The officer now checks for sustained lack of progress while not in contact, then reissues the same reachable destination as a native movement order with a cooldown. The fixed-seed opposed run completed both objectives in 76.222 game seconds, with 15 company down; it neither teleported nor changed the victory check. Millbrook’s browser run still timed out at the far bank. Frostcrag held its gate approach for 11 seconds, but took 15 losses. Better bridge pacing, fewer unnecessary losses, and siege-specific autonomy remain work, not proven results.

## Campaign and War Mode integration

- Serve `dist/` with a static HTTP server. Open `/campaign/` for story, `/campaign/war/` for War Mode, or `/campaign-field/?map=oakenshield` for field practice. All three use the same field controller. War Mode retains its own training, company roster, injuries, pay, save key and objectives.
- Verified in Chrome from a fresh War Mode save: train Ward Infantry, muster at Briar-Ridge, delegate all four squads, cover the pikes' withdrawal on a live report, accept the patrol's terms, and file the real victory. Millbrook unlocked and Ward Infantry retained Level 1. No story save was used.
- Automated checks: independent saves, War Mode company and receipt behavior, native field objectives, campaign from hiring to council, and siege parity.
- The Hold and Assault siege files are unchanged from the War Mode parent. They retain the existing native siege AI; the field-only controller is not installed in the siege or practice duel. This is not a full War Mode playthrough: contested Ashenford extraction remains unverified.
