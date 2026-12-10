# Short Kings longsword

A hero-only variant of the authored Short Kings infantry. This bake retains the
original FBX model, armour, helmet, faction colors and locomotion pose sampling,
but hides its original one-handed sword and shield. The new game prop is built
from original blade, guard, hilt and pommel geometry. A two-bone solve places the
palms, then the prop axis is taken from the two solved palm centers so both stay
attached throughout all clips. Neither the prop nor animation changes damage,
collision, footing, facing, formation orders or the duel engine.

Original authored knight model and animations: Quaternius Animated Knight, CC0
(see `src/ASSET-CREDITS.txt`). Original prototype gameplay setup is not
embedded. The bake expects the same Short Kings Squad Clash FBX bundle used by
the existing pike/shield adapters; no new third-party assets or dependencies
are shipped to the browser. The renderer retains the normal atlas for all
non-hero soldiers. Selection must come from the gameplay engine's explicit
`unit.longSword` flag, not a role-wide render override.

From the checkout root, with Node and Pillow installed:

```sh
node asset-tools/longsword/bake-longsword.cjs /path/to/short-kings-source /tmp/longsword.ndjson /tmp/longsword.json
python asset-tools/longsword/pack-longsword.py /tmp/longsword.json /tmp/longsword.ndjson src/longsword-atlas.js /tmp/longsword-review.png
```

The source input directory must contain `source/game.bundle.js` and the
original `assets/fbx/{knight,helm,shield,sword}.fbx`. The original bundle is
executed only in the bake environment. The runtime asset stores inline WebP
pages with eight authored directions, both faction colors (no mirroring), and
the same 176×152 logical cell and 111.3 foot anchor as the original atlas.

## Contact and challenge presentation

The river battle now uses the approved Crescent Guard and Comet Arc on
existing longsword heroes. Crescent follows confirmed cover; Comet uses the
same-tick Last Stand event. Pike and bow timing, the painted arrow arc and
brief hit recoil follow existing combat events. None of these poses change
positions, damage, target choice, morale or the terms of a challenge.

The challenge camera uses a separate lightweight, lazily loaded animation
atlas. Its two profile views are independently authored. Contact gaps are
measured in the sprite plane using the blade, shield and body masks; practice
shows a prescribed sample, while an accepted challenge stages its existing
native score. Heroes → Watch practice duel runs without modifying campaign
or battle state. Run `node test-duel-staging.cjs` and
`node test-class-contact.cjs` after `python build.py`.
