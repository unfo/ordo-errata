// Human wording for the game's internal identifiers. The game ships no player-facing text for
// these (they are engine enum names), so this is our own translation: a few curated terms plus
// mechanical word splitting for everything else.

/** How a modifier's bonus combines with others. */
export const APPLY_TYPES: Record<string, { unit: string; note: string; short: string }> = {
  PERCENT_SUM: { unit: "%", note: "adds up with other % bonuses", short: "add" },
  PERCENT_MULT: { unit: "%", note: "multiplies with other bonuses", short: "mult" },
  ABSOLUTE: { unit: "", note: "flat amount", short: "flat" },
};

/** Whole-identifier overrides where word splitting reads badly. */
const TERMS: Record<string, string> = {
  SCALE_DAMAGE_AMOUNT_FROM_MELEE: "melee damage dealt",
  SCALE_DAMAGE_AMOUNT_FROM_FIREARM: "ranged damage dealt",
  SCALE_DAMAGE_AMOUNT_FROM_MELEE_PER_SPENT_STACK: "melee damage per spent charge",
  FIREARM_CHARGE_DURATION: "time to charge a shot",
  FIREARM_RELOAD_RATE: "reload speed",
  FIREARM_FIRE_RATE: "rate of fire",
  FIREARM_SCALE_SPREAD: "spread",
  SCALE_RECOIL: "recoil",
  FIREARM_SWITCH_SPEED: "weapon switch speed",
  healthDmgPercent: "damage %",
  strikeUids: "attacks it applies to",
  maxDamagedActors: "max enemies hit (cleave)",
  radiusScale: "radius multiplier",
  shouldForceHeavyHit: "always staggers (heavy hit)",
  cooldownTime: "cooldown (s)",
  delayedResetSec: "duration (s)",
  resetMultiplierDelay: "bonus window (s)",
  headshotMult: "headshot multiplier",
  heavyHitDamage: "stagger damage",
  shotsPerMin: "rate of fire (shots/min)",
  shouldDelayTrigger: "waits until the parried enemy is known",
  archetypes: "enemy types",
  firearms: "weapons",
  firearmUid: "weapon",
  firearmVersions: "weapon versions",
  versionsList: "weapon versions",
  isBlacklist: "blacklist (all tiers except listed)",
};

/**
 * Explanations for engine fields whose name alone says little. Keyed by the last part of the field
 * path. Quote the game's own editor hints (meta_desc_ssl.ps) where there are any, and say what is inferred.
 */
const FIELD_NOTES: Record<string, string> = {
  shouldDelayTrigger:
    "Parry trigger setting. The game's editor hint: enable it when the perk targets the last parried attacker. " +
    "Likely makes the effect land on the enemy you just parried instead of missing it (inferred; it holds no delay length).",
  isBlacklist:
    "Enemy-tier condition. The game's editor hint: when true, every tier except the listed ones passes. " +
    "Usually lists Minoris tiers to mean \"Majoris or higher\"; with no tiers listed, any enemy counts.",
};

/** Explanation for a game-data field path, if we have one. */
export function fieldNote(path: string): string | undefined {
  return FIELD_NOTES[path.split(".").pop()!.replace(/\[.*$/, "")];
}

/** Word replacements applied after splitting. */
const WORDS: Record<string, string> = {
  se: "status effect",
  dmg: "damage",
  hp: "health",
  sensitivity: "damage taken", // e.g. ..._SENSITIVITY modifiers change how much damage the target takes
  pve: "PvE",
  pvp: "PvP",
};

/** "FIREARM_CHARGE_DURATION" / "maxDamagedActors" -> readable words. */
export function humanize(id: string): string {
  if (TERMS[id]) return TERMS[id];
  const words = id.includes("_") && id === id.toUpperCase() ? id.toLowerCase().split("_") : id.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase().split(/[\s_]+/);
  return words.map((w) => WORDS[w] ?? w).join(" ");
}

/** Stats where a lower number is better, so a decrease is a buff. */
export function lowerIsBetter(item: string): boolean {
  return /cooldown|time to charge|charge duration|spread|recoil|damage taken|heat|reload time|delay/i.test(item);
}
