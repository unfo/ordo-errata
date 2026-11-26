# In-game test plan #3: Bolt Sniper ammo perks after 16.0 (Battle Simulator)

**Why.** 16.0 changed which weapons' hits feed two ammo perks (raw `perk_server_factory.sso`, 15.2 vs 16.0):

- **Reloaded Restoration** ("After reloading, your Ammo Reserve is restored by 50% of the number of enemies hit")
  is on three Sniper weapons: Bolt Sniper Rifle (Relic, column 2, bottom), Stalker Bolt Rifle (Relic, column 1, bottom)
  and Instigator Bolt Carbine (Master-Crafted, column 1, bottom). The hits it counts are filtered by weapon:
  - 15.2: (Bolt Sniper Rifle AND version not 05/heroic) OR Stalker Bolt Rifle OR Instigator Bolt Carbine
  - 16.0: Stalker Bolt Rifle OR Instigator Bolt Carbine. **The Bolt Sniper Rifle branch is gone**, so read
    literally, Bolt Sniper hits no longer count at all.
- **Versatile Precision** (Sniper prestige: "a kill with your Secondary Weapon restores 15% of your Primary Weapon's
  Ammo", cooldown 15 s): 15.2 excluded a heroic Bolt Sniper primary (version 05, "Wrapped"); 16.0 dropped that
  exclusion and added "not a Tyranid Spore Mine". The heroic has 3 rounds of reserve, so 15% is 0.45 of a round;
  how the game rounds that is unknown.

**Setup.** Sniper, Battle Simulator, PvE. Before each test, empty some reserve so it is **below maximum** (the perks
cannot exceed max ammo). "Reserve" = the second ammo number on the HUD. Steam screenshot key (F12) at each step;
the numbers alone are enough if writing them down is easier.

| # | Loadout | Steps | What to capture | Expected if it works | Crop preset |
|---|---|---|---|---|---|
| 1 | **Stalker Bolt Rifle**, Relic version, **Reloaded Restoration** selected (control) | Lower reserve; hit 4 different enemies, one hit each (don't kill and don't reload in between); screenshot; reload; screenshot | Reserve before and after the reload | Reserve +2 (50% of 4 enemies) | `ui` |
| 2 | **Bolt Sniper Rifle**, Relic version (Gathalamor Crusade), **Reloaded Restoration** selected | Same as 1 | Reserve before and after the reload | Same as 1 if the perk still works; **no change** if 16.0 broke it | `ui` |
| 3 | Same as 2 | Hit 4 enemies with a single penetrating shot (line them up), then reload | Reserve before and after | +2 if one shot counts each enemy it passes through | `ui` |
| 4 | **Bolt Sniper Rifle, heroic (Wrapped)**, Versatile Precision in a prestige slot, any pistol secondary | Fire until reserve < 3; kill an enemy (not a Spore Mine) with the pistol; screenshot reserve before and after | Reserve before and after the pistol kill | Reserve rises (by 1 if 0.45 rounds up); in 15.2 nothing happened | `ui` |
| 5 | Same as 4, optional | If the simulator can spawn Tyranid Spore Mines: kill one with the pistol after the 15 s cooldown | Reserve before and after | No change (Spore Mines are excluded since 16.0) | `ui` |

Crop afterwards with `uv run tools/crop.py ui --last N`. If the ammo counter falls outside the `ui` crop, send
uncropped screenshots and a `hud_ammo` preset can be added from them.

## Results (2026-11-26, owner, Battle Simulator, game build 16.0)

1. **Stalker Bolt Rifle works.** 18 + 58 → 4 Minoris hit, 2 misses → 12 + 58 → reload → 18 + 52, then the reserve
   ticked up to **54** (+2 = 50% of 4).
   Versatile Precision on the same (non-heroic) primary: 18 + 36 → pistol kill on a **Spore Mine**: no change →
   pistol kill on a Minoris: **18 + 44** (+8 ≈ 15% of max reserve). The 16.0 Spore Mine exclusion is real.
2. **Bolt Sniper Rifle (Relic): Reloaded Restoration does nothing.** 9 + 22 → 4 Minoris hit, 2 misses → 3 + 22 →
   reload → 9 + 16, no increase; repeated several times (the perk has no cooldown). Matches the data: 16.0's hit
   filter no longer includes the Bolt Sniper Rifle. **Game bug in 16.0**, shown as a warning on the site.
3. Skipped (2 already shows the perk gives nothing).
4. **Heroic Bolt Sniper (Wrapped): Versatile Precision now works.** Reserve is 4 with the owner's perks; a pistol
   kill gave **+1** round (15% of 4 = 0.6, so it rounds up, or has a minimum of 1). Reloaded Restoration also
   gives nothing on the heroic.
5. Covered by 1 (Spore Mine kill gave nothing).
