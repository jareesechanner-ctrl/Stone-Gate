# Nessa’s Daily Offscreen Echo — supplied design brief

Shipping notes: the company ledger owns the daily quota and cost. Reports are not proof. The Oakenshield lead opens route hints; the dry-axle lead grants a no-delay bypass in the existing carriage encounter (which does not launch a battle). This does not introduce a new favor currency.

Here is the complete, drop-in specification for **Nessa’s Daily Offscreen Echo** system—data rules, UI placement, mortality fallbacks, and ready-to-paste content for Chapters I and II.

### 1. Logic & State Rules

* **Trigger Window:** Fires **once** upon loading a new Camp Day or entering a new Town/Location (`daily_echo_shown_today == false`).
* **Truthfulness Gate:** Never play an echo that contradicts live state (e.g., never mention Millbrook’s bridge if `route_chosen == oakenshield` and Millbrook is already behind you; never mention Isel’s archers if `isel_alive == false` or `company_size == 0`).
* **Mortality / Absence Rule:**
* If `nessa_alive == true` AND `nessa_in_company == true`: Nessa delivers the Echo + offers the `1 Coin` (or `Owe Favor`) follow-up.
* If `nessa_alive == false` OR `nessa_in_company == false`: **Disable the network.** Do *not* transfer her riverfolk contacts to Rook or a generic scout. Show a quiet fallback banner (`"No word came up from the road today."`) with **no** paid follow-up option.


* **No Plot Shortcuts:** Deep intel can reveal **tactical warnings, trap tells, rival timing, or squad loyalty risks**. It can **never** fabricate legal proof (`evidence_verified`) or replace a witness.

---

### 2. Data Structure (JSON / Schema)

```json
{
  "echo_id": "ECHO_CH1_SABLE_BOAT",
  "condition": "nessa_alive && nessa_in_company && chapter == 1 && !sable_met_oakenshield",
  "surface_line": "Sable’s scouts bought flatboat passage upriver before dawn. She’s trying to beat us to Oakenshield.",
  "followup_cost": { "coin": 1, "energy": 0 },
  "followup_button": "Pay 1 Coin for Nessa’s contact",
  "deep_line": "She paid the licensed warden double rate. She either expects a fat payout—or knows the main bridge is watched.",
  "effect": { "unlock_flag": "knows_sable_took_river", "battle_bonus": "oakenshield_anticipation" }
}

```

---

### 3. UI Placement (Fits Your Current Build)

1. **Banner Strip (On Scene Load):** Place a compact, dismissible 1-line strip directly under the top HUD (`By Rowan’s Fire` / `Riverbend · Town`):
`[NESSA · ROAD WORD]: "Sable’s scouts bought flatboat passage upriver before dawn..."` + `[Ask Deeper · 1 Coin]` / `[Dismiss]`.
2. **Camp / Town Hotspot Sync:** Clicking `[Ask Deeper · 1 Coin]` deducts `1 Coin`, reveals `deep_line` inline, and logs the unlocked warning in the **Journal / Ledger**—without consuming Energy or forcing a full dialogue screen.
3. **Interactive Map Tie-In:** If the player clicks Nessa at the Camp Fire or Town Gate later that same day, she doesn’t repeat the Echo; she moves straight to her regular 4-tone camp/town topics.

---

### 4. Ready-to-Paste Content Pool (Chapters I & II)

| Echo ID | Trigger Condition | Free Surface Line (Nessa) | Paid Follow-Up (`1 Coin`) | Gameplay / Flag Effect |
| --- | --- | --- | --- | --- |
| **`ECHO_CH1_SABLE_BOAT`** | Ch 1, before Oakenshield | *"Sable’s scouts bought flatboat passage upriver before dawn. She’s trying to beat us to Oakenshield."* | *"She paid the licensed warden double rate. She either expects a fat payout—or knows the main bridge is watched."* | Logs `knows_sable_took_river`; removes surprise penalty if racing Sable. |
| **`ECHO_CH1_VENN_SADDLES`** | Ch 1, `route_chosen == millbrook` | *"Stable boy at the bend says Venn’s outriders have been sitting on that bridge since Tuesday with cold saddles."* | *"No seal-clerk’s ridden down from Cael’s camp all week. Venn’s wearing Cael’s clasp, Captain, not carrying his ink."* | Logs `venn_no_written_order` (helps Rowan call Venn’s bluff in `CH1_MILLBROOK_VENN`). |
| **`ECHO_CH1_SABLE_YARD`** | Ch 1–2, `contract_taken == false` | *"Sable’s wagons rolled into Iona’s yard before noon. Her teamsters are already drinking on factor’s silver."* | *"She undercut your rate by a third and took the accounting clause anyway. She’s gunning for the guild’s winter charter."* | Sets `sable_holds_riverbend = true`; updates Riverbend backdrop state. |
| **`ECHO_CH2_ISEL_TAVERN`** | Ch 2, `archer_squad_loyalty == disaffected` & `isel_alive` | *"Isel and two of the longbows were drinking on someone else’s silver at the back table last night."* | *"Sable’s lieutenant paid the tab. Square their back pay before noon or don’t count on those bows tomorrow."* | Arms early warning for `CH2_ARCHER_WARNING` (prevents blind betrayal). |
| **`ECHO_CH2_DRY_AXLE`** | Ch 2, before road travel (`ENC_TRAP_01` armed) | *"Teamsters coming south say there’s an overturned flour cart past the ditch—and nobody’s touched it since morning."* | *"Rain stopped an hour ago, and my cousin’s boy says the cart’s wheels are dry. Don’t send a squad in blind."* | Grants `trap_01_spotted = true` (unlocks **First-Strike Advantage** on `ENC_TRAP_01`). |
| **`ECHO_CH2_ELARA_AUDIT`** | Ch 2, `riverbend` | *"Two of Elara’s seal-clerks rode into town before breakfast and went straight to the guild hall."* | *"They’re auditing Iona’s winter tallies. If she looks soft on an unverified manifest, they’ll pull her post."* | Clarifies why Iona won’t bend her ledger even if `iona_interest == true`. |
| **`ECHO_CH2_CAEL_YARD`** | Ch 2, before `CH2_CAEL_PARLEY` (`Crown Heat` high) | *"Cael’s forward camp doubled the gate watch tonight. No cookfires lit behind the stable."* | *"My river contact saw shuttered crossbows carried up to the mill loft. If you walk in there alone, you’re not walking out."* | Reinforces `[LETHAL RISK]` telegraph before `CH2_CAEL_PARLEY`. |

---

### 5. Developer Checklist

* [ ] Add `daily_echo_shown_today` reset on Day/Town transition.
* [ ] Gate all Echoes behind `nessa_alive && nessa_in_company`.
* [ ] Add `"No word came up from the road today."` fallback when Nessa is dead/gone.
* [ ] Hook `1 Coin` follow-up button to deduct Coin, reveal `deep_line`, and set the corresponding `unlock_flag`.
* [ ] Ensure `unlock_flag` only grants tactical/warning advantages—never alters `promise_kept` or `evidence_verified`.
