# Riverbend: supplied Stitch pack, item by item

The original `stitch_riverbend_environment_art_redesign (2).zip` is preserved unchanged. It holds 26 flattened JPEGs and two Markdown documents. No source JPEG was overwritten. Flattened plates with captions, baked scenery or inconsistent footprints are not 3D models, layered sprites, or literal replacement map tiles.

| Sheet | Where it went |
| --- | --- |
| C • Gatehouse to Market | Market approach, stone/earth transition and architecture reference; not pasted as a map. |
| E • Troop types and factions | Role/faction reference. Live troop crops come from P/Q/I/J. |
| F • Formations in situ | Readability reference; original game formations retained. |
| G • Demolished buildings | House, hall and quay-specific ruin forms; redrawn world geometry. |
| H • Ruin footprints and dust | Dust, debris and low ruins; rebuilt as world-space effects. |
| I • Warriors battle sheet | Original pose crops, including drawn bow, shield, pike and cavalry frames. |
| J • Commander and King | Original portraits/poses on existing officer roles; 1v1 storyboard retained as reference, not a new scripted fight. |
| K • Material swatches | Reference for packed-earth roads, stone, wet masonry and timber. |
| L • Three building kits | Timber house, market hall and quay store rebuilt to existing footprints. |
| M • Gatehouse cross-section | Used to align arch, deck and thresholds; no new route. |
| N • Asset index | Original Markdown checklist retained. |
| O • Keep and quay | Keep massing and quay building reference. |
| P • Troop silhouettes | Original four-facing crops for shield infantry, pike infantry, bow and cavalry. |
| Q • Gatehouse action poses | Original brace/block/hit/archery crops where the background and guides could be cleanly removed. |
| R • Squad formations | Readability and spacing reference; no balance changes. |
| S • Gatehouse clash close-up | Choreography reference for real guard, block and step-up events. |
| T • Commander/King duel | Original story reference only; no scripted duel added. |
| U • Inner Keep Last Stand | Original story reference only; no scripted last stand added. |
| V • Developer handoff | Original Markdown retained; used for layer order, sun and cutaways. |
| W • Infantry layer breakdown | Gear/faction reference for the source crops; not an extra cosmetic system. |
| X • Cavalry and officer gear | Mounted and officer design reference; no new unit or item stats. |
| Y • Siege engines and crew | Ram, siege tower, ladder and catapult redrawn to match playable objects. |
| Z • Five architecture pieces | Joined walls, gate towers, recessed arch, buildings and thresholds. |
| AA • Battlefield redesign | Overall art direction; playable layouts unchanged. |
| AB • N-up gatehouse | Source for the existing gatehouse/market relationship, viewed from outside. |
| AC • W-up gatehouse | Source for checking interior view after camera rotation. |
| AD • Back face and stairs | Solid cheek walls, wall-walk deck and door clearance. |
| AE • Weapons, shields, masks | Guide for faction-specific colors and gear; source clips are keyed from the character sheets. |

## Later sheets supplied separately
- AL: live ram impact, inward door breakup, dust, wreckage kept to the threshold shoulders.
- AM: different craters/marks on grass, soil and setts; localized ignition, smoke and scorch on existing events.
- AN: cracked curtain, sheared breach, dust and clear opening on the existing damageable section. Corner towers remain reference-only as destructible objects because they have no damage state in the current rules.

The tactical art renderer chooses the closest available facing and plays source poses only for real game events. It mirrors when needed, keeps original positions/foot anchors, recolors only selected team fabrics, and retains a fallback for unpainted angles or poses. The overhead planning markers are unchanged.

The atlas is embedded in the standalone builds, so both play offline. The source character crops can also be rebuilt from the original ZIP with `python3 tools/build_stitch_atlas.py '/path/to/original.zip'` (Pillow, NumPy, SciPy).
