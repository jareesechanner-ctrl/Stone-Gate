# Riverbend | Houses of Riverbend

This is the complete standalone Riverbend playtest, with the Short Kings art, Hold and Assault, the command-post scroll, native siege equipment, optional Duel Watch, and deterministic battle replays. It is separate from the older Stonegate prototype and from Ironbloom Chapter One.

## Play
Open `dist/index.html` locally, or serve the `dist/` folder using `python3 -m http.server --directory dist 8000`. Use the scenario links to switch sides. No account or external server is needed for this copy.

1. **Plan first** starts paused, so you can select troops and issue orders.
2. Click a squad card, then use **Combat** for its three role-specific options. Click the map to issue a destination, or **Draw route** to plan waypoints.
3. In Assault, use **Ram → Crew & Advance** with a ground infantry squad. The ram advances automatically once its crew reaches it.
4. Turn **Captain mode** on before battle for scrolls that pause on arrival. Replies and riding take in-game travel time.
5. **Watch duel** appears when a visible, isolated combat exchange involves an officer or champion. Watching is optional and does not alter damage, orders or the battle clock.

## Build and check
Requires Python 3.9+ with Pillow and Node.js 20+ for tests.
Run `python3 build.py` from this directory, then `for f in test-*.cjs; do node "$f" || exit; done`. Source art credits are in `src/ASSET-CREDITS.txt` and `src/STITCH-ASSET-INDEX.md`.
