# Riverbend | Houses of Riverbend

This is the complete standalone Riverbend playtest, with the Short Kings art, Hold and Assault, the command-post scroll, native siege equipment, optional Duel Watch, and deterministic battle replays. It is separate from the older Stonegate prototype and from Ironbloom Chapter One.

## Play
Open `dist/index.html` locally, or serve the `dist/` folder using `python3 -m http.server --directory dist 8000`. Use the scenario links to switch sides. No account or external server is needed for this copy.

1. **Plan first** starts paused, so you can select troops and issue orders.
2. Click a squad card, then use **Combat** for its three role-specific options. Click the map to issue a destination, or **Draw route** to plan waypoints.
3. In Assault, use **Ram → Crew & Advance** with a ground infantry squad. The ram advances automatically once its crew reaches it.
4. Turn **Captain mode** on before battle for scrolls that pause on arrival. Replies and riding take in-game travel time.
5. When two visible named heroes make isolated melee contact, **Watch close-up** shows the real clash without taking over the main camera or altering orders, damage, or the clock.
6. During a stalled siege, the rival can send a **Champion’s Challenge**. It pauses on arrival. Choose an eligible hero, decline, accept withdrawal stakes, or counter with a morale-only bout. The match is first to three clean touches; choose **Skip to result** to apply the same outcome without watching. Captured objectives are never invented.
7. The connected outer wall walk has **10 shared places**. Watch **Battle plans → Town defenses and artillery** for known occupancy and queues. Defenders start with North and South Relief files at the foot of the stairs; Hold or Fall back remain in **Defense**. Blue waits when its wall approach is full or held and redirects once another way opens.

## The Captain for Hire: Chapter I
Open `dist/campaign/` from the same HTTP origin as Riverbend, or choose **Campaign** in the battle header. The browser saves the campaign journal locally. Muster at Gate Ward, choose Millbrook Ford or Oakenshield Glade, fight the native Hold Riverbend siege, and close at Frostcrag Pass or Ashenford Canyon. Victories and defeats change the company’s pay and reputation without stopping the chapter. Scout or spend provisions to choose a frontier posture.

A campaign battle records its real result only when you choose to report it. A standalone Riverbend battle still exports JSON independently. Progress is browser-local, not synced across devices. Port Halcyon, Ironpeak Citadel, and Sunscar Bastion are marked as future chapters, not playable arenas.

Primary region and field art are from the player-provided Stitch ZIP. The campaign field maps align their controls and geography to the painted images; the existing Riverbend siege uses its original geometry and art. **Art and terrain references** includes alternate maps and the Riverbend road, wall, engine, and terrain study sheets.

## The succession story
Chapter I introduces **value of information** through a series of scouting and preparation decisions. A finished journal carries its rewards and outcomes into **Chapter II: The Price of a Crown**. The company takes contracts, negotiates with rival claimants, chooses retainers, and spends silver on a recruit or lasting drill. Finding the bottleneck becomes the new skill, but information still matters. Chapter III inherits Chapter II’s resources, relationships, and promises; its opportunity-cost decisions turn those consequences into competing claims on the crown. The ledger distinguishes immediate effects, later responses, and the way reputation and resources feed back into your options.

The later chapters include linked zone control, a supply wagon escort, and dispatch capture and extraction. The painted battlefields reuse the existing Short Kings movement and combat. These modes don't replace the standalone Riverbend siege or Chapter I's existing battle objectives. Chapter saves are browser-local. If you skip ahead, you can explicitly start with a fresh company; that does not overwrite the earlier chapter's save.

## Build and check
Requires Python 3.9+ with Pillow and Node.js 20+ for tests.
Run `python3 build.py` from this directory, then `for f in test-*.cjs; do node "$f" || exit; done`. Source art credits are in `src/ASSET-CREDITS.txt` and `src/STITCH-ASSET-INDEX.md`.

## Riverbend release check

- Open **Hold Riverbend** or **Assault Riverbend** directly from `dist/`; the old `index.html` link still works and retains its query string.
- **Nessa · Road word** appears under the camp or town HUD in eligible Chapter I–II scenes. A deeper report costs one camp coin, no energy, and goes in the company journal. A dead or departed Nessa does not pass her contacts on to a substitute. See [the supplied design and shipping notes](src/campaign/NESSA-DAILY-ECHO-SPEC.md).
- Check the real three-chapter campaign with `node test-release-playthrough.cjs`. It plays the native battle engines, files their real receipts, and checks the council verdict. Check the daily report edge cases with `node src/campaign/camp/test-daily-echo.cjs`.
- Run `python3 build.py` from this folder using Python with Pillow. Source art is retained for rebuilding. The published build loads siege atlases as cacheable images rather than embedding them in the startup scripts.
- Chapter I’s Millbrook patrol and Oakenshield levy offer terms after 3 of 8 go down or their leader is wounded, if they have an escape. The receipt distinguishes safe passage, disarming, a guarded withdrawal, and continuing the fight. A cleared bridge does not deliver the wagon. Later field missions use their own mercenary, regular, and levy morale rules.
- Campaign field squads can ask to pull out, yield, tighten the line, or hold. A yielded squad’s survivors must regroup in camp for 1 coin or 1 energy. Sworn guards and the standalone siege are not replaced by the field patrol rules.
