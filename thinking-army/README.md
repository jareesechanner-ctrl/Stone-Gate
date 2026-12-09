# Gate Ward: An Army That Thinks
First observer lab. Open `Gate-Ward-Thinking-Army.html` to play without dependencies.
Regenerate it with `python3 build.py`, then run `node test.cjs` from this folder.

## The test
Two 100-soldier armies, five squads each, on an open-field slice of Riverbend. The exact 200 are roster entries at time zero, including the officers. Begin with Thinking Army, watch without intervening, and check the decision feed. Reset, pick the Uncoordinated baseline, and use the same seed for an A/B check. This is a comparison of policies in one scenario, not a claim of faction balance. No arbitrary winner script; the 70-second cap reports surviving non-routing troops if neither side broke.

- **Squad level:** cavalry seeks a wide approach/open target; pikes can move to screen archers and brace; archers fall back behind infantry; reserves wait, then respond to pressure. These are first-pass rules that use visible enemies and real decisions, not full commanders with feints or persistent learning.
- **Soldier level:** independent Riverbend positions, gait, turn, local combat target and cooldown; bounded Guardian support movement, Ambitious pursuit when discipline allows, and Pragmatist shot selection. Bow checks use local target visibility, shield facing and a short friendly-fire lane check. The log distinguishes a soldier acting from a formation receiving an order. Officers trigger actual rally effects; original morale, contact and projectile logic remain.
- **Readability:** each dot is a soldier. Select one on the field, or use the three named examples. Notes show what happened in the current battle, not authored backstory. Traits change behavior in specific interactions, not damage stats. No persistent promotions, relationships, or sophisticated personal objectives in this build.
- **Orders:** select a Cobalt dot, then issue Hold, Fall back, or Advance to point. The selected squad's autonomous officer yields for eight simulation seconds. Soldiers continue their local decisions within the order. Crimson is not player-controlled.
- **Later:** test wider spaces, weather and terrain, morale recovery and a second formation scenario. Include a carefully limited 2D check against the same replay after movement passes. Tactical animated view remains the long-term default; strategic dots remain a separate view.

`engine/` is an isolated snapshot from the Riverbend remake. The only combat-core additions are optional initiative callbacks in this local copy. No 2D/3D rigs, art, notes from private conversations, or other project changes are included.
