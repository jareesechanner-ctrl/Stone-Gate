# Break the Line — Hold Stonegate

Open **Break-the-Line-Hold-Stonegate.html**. The two offline HTML files belong in the same folder; **Assault Stonegate** lets you play the other side. Tactical Command remains a separate, unchanged release.

## Play the defense

- Choose **Plan first** to start paused, place the garrison, and inspect the approaches. Your squads are the Cinder Guard in red.
- Open **Defense**. North Wall, South Wall, Gatehouse and Inner Keep show local pressure and cohesion, and report the attack’s approach, first wave and follow-up. A falling wall or a broken gate does not end the battle.
- **Reinforce** sends the available reserve to that site. It must march there before it changes the fight. **Fall back** gives the current holder an actual route to the next line. A timely withdrawal protects part of its cohesion, but cannot recover dead soldiers. **Hold here** keeps the holder in place.
- Hold the Keep until relief arrives, or rout the attackers. If the Keep is taken or your garrison breaks, you lose. A fresh Inner Ward is stationed inside the Keep in the defense scenario; there are no mid-battle replacements.
- On the assault side, the rival sees local pressure and can issue the same Reinforce or Fall back orders. No attack plan is read from the player’s order queue. The Defense panel there is read-only.

## Battle rhythm

The blue attacker has an approach and staging period. Its first wave depends on a route that opens in the simulation; its second wave follows separately. At contested fortified posts, intact lines sustain less direct melee damage, but cohesion pressure still grows. Success depends on a readable decision, not changing the playback speed.

## Developer notes
- defense-rules.js: shared site pressure, warnings, reserve and fallback decisions.
- attack-ai.js: playable defense scenario’s separate blue commander.
- battle.js and orders.js: team ownership, fortified contact, relief and defeat, replay.
- build.py makes both standalone HTML files. No external dependencies for play.
- Checks: node --test *.test.cjs; node hold-playtest.cjs hold; node hold-playtest.cjs withdraw; node hold-playtest.cjs abandon; node defense-browser.cjs (macOS Chrome).

## Playtest fixes

- The top bar says **YOU: RED GARRISON** in Hold and **YOU: BLUE ASSAULT** in Assault. Use the two linked HTML files to switch modes.
- Courtyard and wall movement can use the clicked spot, but sealed gates still block routes. Shift-click queues ground or enemy orders. Reinforce closes up on its friendly target rather than waiting at the ordinary Guard distance.
- The clash readout now distinguishes first contact, building pressure, and full engagement. Combat still happens in each phase. Flanks and fresh reserves can still change a fight.
- Open **Attacks**, select a profile for a squad, then attack a target. Switching profiles while engaged keeps the existing target. A new profile is not an order to move on its own.
  - Archers: **Long Shot / Close Volley / Skirmish**.
  - Swords: **Press / Shield Push / Break Ranks**.
  - Spears: **Pike Thrust / Shield Advance / Brace**.
  - Cavalry: **Line Charge / Wedge Charge / Harass**.

## Defense desk

Use **Defense → How to defend** in Hold mode. A site can show an incoming reserve before it arrives. Retreating the holder does not cancel the reserve's separate march, and a direct order can redirect the reserve immediately. You cannot Fall Back beyond the keep. Watch for Arrow fire before relying on the melee gauge.

Run \`node defense-reaction-report.cjs watch\`, \`withdraw\`, or \`reinforce\` to compare the default scenario’s decision window and results in game seconds. \`node --test defense-guidance.test.cjs\` checks order overrides, pressure timing, and the castellan’s response to changing scout sightings.

## Castle front line

The battlefield marks North Wall, South Wall, Gatehouse, and Inner Keep. A solid green line is held, striped amber is under pressure, a pale dotted line is an open post, and blue dashes mark a withdrawal. An amber **Arrow fire** alert includes the current holder’s remaining strength. The warning is independent of the melee gauge and appears even if **Defense** is closed. **Lines: on/off** toggles the display without changing orders. It is available in Hold and Assault; an open post does not mean a physical gate is open.

Verify: \`node --test front-line.test.cjs\` and \`node front-line-browser.cjs\` (macOS Chrome).

## Cover Withdrawal

In **Hold Stonegate → Defense**, pick a wall or Gatehouse and click **Cover withdrawal**. Assign a nearby covering squad. With the default garrison, try South Watch as the lead and Court Bows as cover. Choose the recommended rally point or click a valid spot inside the courtyard. The lead withdraws first. The covering squad holds its ground until the lead reaches the rally, then withdraws too. A new direct order to either squad cancels the paired plan without canceling your new order. The rival garrison uses the same sequence if it has a covering squad in position.

Settled defenders behind the wall’s parapet take less damage from arrows fired from below outside. That protection does not follow them on stairs, on the march, or in the open. In the default battle, South Watch reaches the first melee at 7/11; the previous build reached it at 4/11. The hold-with-reinforcement and fallback playtests both now reach relief.

Check with \`node defense-reaction-report.cjs covered\` or \`node cover-withdrawal-browser.cjs\` (macOS Chrome).

## Battle presentation

Real events now have their own visual cues: ram impacts throw dust from the gate, a breach throws a larger spray, and major beats such as new waves, a completed withdrawal, or a breaking line get a short banner. Camera position, time, morale, and orders are unchanged. **Sound** is off by default and adds short synthesized cues when enabled. Turn visual cues off from **Help → Battle effects**; the game respects the system’s reduced-motion setting.

Verify: \`node --test cinematics.test.cjs\` and \`node cinematics-browser.cjs\` (macOS Chrome). Hero and duel mechanics are not part of this presentation pass.

## Army balance

Hold and Assault now use the same garrison roster: Blue starts with 81, Red with 77 including the Inner Ward. Individual soldiers and officers have the same health on both teams. The **Ridge Marshal** (Ridge Reserve) and **Castellan** both apply the same morale loss to their own army when killed. The **Objectives** panel shows fighting versus alive troops, so a squad fleeing the field is not counted as still fighting.

### Last Stand
Mara Flint (blue Gatebreakers) and Ser Osric (red Castellan’s Guard) are marked with gold diamonds up close. When a named veteran is the sole surviving squad member and at least two fighting enemies are in melee range, actual blows can trigger a block, then a parry and brief counter opportunity. Further pressure can force the veteran to give ground where terrain permits. The sequence is once per battle, never stops other attackers or arrows, does not heal the veteran, and ends when a disengage order takes over. Last Stand uses the same rules for both sides and never takes over the camera.

### Terrain and troop weaknesses
Use infantry on ladders, tower, stairs and the narrow inner gate. Cavalry can pass the 68-unit outer gate when open, but the 48-unit inner gate is below the 56-unit mounted clearance. Riders halt instead of clipping at forbidden routes; a selected blocked rider shows the outer-gate or courtyard alternative. In Hold, the rival sends riders to the courtyard and infantry to the keep. Cavalry loses charge momentum on sharp bends and in the castle, pike blocks turn slower and are more exposed to side hits, open-ground unshielded swords take more arrow damage, and a dense close line of friendly melee troops can block same-level archery. Higher firing positions clear the friendly screen.

### Castle and siege visuals
The wide approach and narrow inner passage have separate paving and route labels, and stair treads follow the playable stair connections. Gate art shows intact, damaged, splintered, and open from actual hit points. The ram follows its live strike timer; ladders and siege tower show approach, setup, crossing and loss from their existing state. The effects toggle and reduced-motion preference disable the repeated ram motion. No routes, rules or timings were changed.

### Concealment and the castle veil
Move a squad into the marked Ashfall Copse to hide individual troops under the canopy. An enemy close on the same level can scout them, and attacking reveals the shooter briefly. Click the Workshop to garrison it on foot, and issue a movement order to leave. A friendly roof or canopy fades without revealing the squad to the opponent; covered ram and tower occupants are hidden from the other side while the equipment remains visible. The attacker sees the courtyard after a gate breach or reaching its floor from a wall stair, and the keep only after the inner gate opens. Defenders see their own castle. Last-seen marks do not track a hidden squad's movements.

### Walled town
Stonegate now has Guild Row, a central Market Square, the South Works, and the separate Keep Precinct. Streets automatically route squads around solid roofs, market stalls and the canal; masonry blocks same-level attacks through these footprints. The Workshop, Guild Hall and South Storehouse are marked garrison points with friendly cutaways. The broad market road remains the mounted route, and the wall stairs give foot troops approaches from either side. The courtyard and keep still have independent reveal conditions.

### Battlefield scale
The field is now 1,500 × 660 map units, up from 1,100 × 660. The western approach is playable deployment and movement ground, with two more marked cover areas, High Wood and Old Orchard. Original starting posts, routes within the town and initial siege timing are preserved. Troops and standards are drawn smaller against doors and streets, without changing troop health, formation dimensions or speed. Zoom and the minimap can reach the expanded field; use Focus for individual figures.

### Deeper fortress
The footprint east of the outer wall stretches 34%. The distance from the outer gate to the inner gate is about 31% longer; the western approach, gate widths across the route, and troop sizes are unchanged. Town walls, streets, house entrances, and concealment all use the expanded coordinates.
