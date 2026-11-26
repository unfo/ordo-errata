import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inferEffect, inferMode, parseMarkdown, resolveChangelog, type Aliases } from "./changelog";
import { formerNames, type Snapshot } from "./data";

const root = new URL("../../", import.meta.url);
const builds = JSON.parse(readFileSync(new URL("data/builds.json", root), "utf8"));
const read = (p: string) => JSON.parse(readFileSync(new URL(`data/${builds.latest}/${p}.json`, root), "utf8"));
const readFrom = (b: string, p: string) => JSON.parse(readFileSync(new URL(`data/${b}/${p}.json`, root), "utf8"));
const others = builds.builds.filter((b: string) => b !== builds.latest).map((b: string) => readFrom(b, "names_index"));
const snap: Snapshot = {
  buildId: builds.latest,
  classes: read("classes"),
  weapons: read("weapons"),
  names: read("names_index"),
  formerNames: formerNames(read("names_index"), others, read("classes"), read("weapons")),
  namesByBuild: Object.fromEntries(builds.builds.map((b: string) => [b, readFrom(b, "names_index")])),
};
const aliases: Aliases = JSON.parse(readFileSync(new URL("changelogs/aliases.json", root), "utf8"));
const log = (name: string) => readFileSync(new URL(`changelogs/${name}`, root), "utf8");

describe("markdown parsing", () => {
  it("tracks headings, bold sub-headings and nested bullets", () => {
    const { title, items } = parseMarkdown(
      "# Patch 1\n## **A**\n### **B**\n**Melta Rifle**\n- Top:\n    - Nested *x*.\n> *dev note*\n",
    );
    expect(title).toBe("Patch 1");
    expect(items.map((i) => [i.section, i.text, i.kind])).toEqual([
      [["A", "B", "Melta Rifle"], "Top:", "bullet"],
      [["A", "B", "Melta Rifle"], "Top › Nested x.", "bullet"],
      [["A", "B", "Melta Rifle"], "dev note", "note"],
    ]);
    expect(items[1].emphasized).toEqual(["x"]);
  });
});

describe("classification", () => {
  it.each([
    ["Base damage is increased by 10%.", "buff"],
    ["Cooldown is decreased to 15 seconds.", "buff"],
    ["Secure Stockpile: cooldown is increased from 60 to 90 seconds.", "nerf"],
    ["Iron Halo health is reduced by 25%.", "nerf"],
    ["Fixed a bug where players could take damage.", "fixed"],
    ["Steady Aim has been removed and replaced with Focused Strike", "replaced"],
    ["Damage fall off distance start point is changed from 2 to 3 meters.", "changed"],
  ])("%s -> %s", (text, effect) => expect(inferEffect(text)).toBe(effect));

  it("reads mode from headings and prefixes", () => {
    expect(inferMode(["GAMEPLAY", "Firearms in PvP"], "x")).toBe("pvp");
    expect(inferMode(["GAMEPLAY", "Melee in PvE"], "x")).toBe("pve");
    expect(inferMode(["GENERAL FIXES"], "PvP: Fixed a bug")).toBe("pvp");
    expect(inferMode(["GENERAL FIXES"], "Fixed a bug")).toBe("both");
  });
});

const perkByName = (name: string) => {
  for (const w of snap.weapons.weapons) for (const p of w.tiers.flatMap((t) => t.layers.flat())) if (p.name === name) return p;
  for (const c of snap.classes.classes)
    for (const p of [...c.pve.columns.flatMap((x) => x.slots.flatMap((s) => s.perks)), ...c.pve.prestige.flatMap((s) => s.perks)])
      if (p.name === name) return p;
  throw new Error(name);
};

describe("hotfix 15.1", () => {
  const parsed = resolveChangelog("15.1-hotfix", log("15.1-hotfix.md"), snap, aliases);

  it("links one-handed hammer perks within the hammer's scope", () => {
    const co = parsed.highlights.get(`perk:${perkByName("Charge Overflow").id}`);
    expect(co?.[0].text).toMatch(/20 seconds/);
    expect(co?.[0].mode).toBe("pve");
    expect(parsed.highlights.get(`perk:${perkByName("Brutal Reforge").id}`)).toBeDefined();
    expect(parsed.highlights.get(`perk:${perkByName("Preparedness").id}`)).toBeDefined();
  });

  it("links weapon-wide lines and variants", () => {
    expect(parsed.highlights.get("weapon:melee_thunder_hammer_one_handed")?.length).toBeGreaterThan(3);
    // Weapon-wide lines go on the weapon; variant-specific lines on the variants.
    expect(parsed.highlights.get("weapon:shotgun_meltagun")?.map((c) => c.text)).toEqual([
      "Default max ammo pool is increased by 2 (now 12).",
      "Default magazine size is increased by 1 (now 6).",
    ]);
    const variants = [...parsed.highlights.keys()].filter((k) => k.startsWith("variant:shotgun_meltagun/"));
    expect(variants.length).toBeGreaterThan(2);
  });
});

describe("patch 15", () => {
  const parsed = resolveChangelog("15.0-patch", log("15.0-patch.md"), snap, aliases);

  it("links the Tactical rework to Tactical perks", () => {
    for (const name of ["Passive Chambering", "Focused Strike", "Marksman's Mandate", "Pulse Auspex", "Tactical Reserve"]) {
      const ch = parsed.highlights.get(`perk:${perkByName(name).id}`);
      expect(ch, name).toBeDefined();
    }
  });

  it("links replaced perks through their former names", () => {
    const steady = parsed.items.find((r) => r.item.ownText.startsWith("Steady Aim has been removed"));
    expect(steady?.keys).toContain(`perk:${perkByName("Focused Strike").id}`);
    expect(parsed.unmatched.map((u) => u.name)).not.toContain("Steady Aim");
    // "Exigency Charge" is a current Vanguard perk name, but under "Tactical" it is the old Tactical slot.
    const exigency = parsed.items.find((r) => r.item.ownText.includes("Exigency Charge"));
    expect(exigency?.keys).toContain(`perk:${perkByName("Passive Chambering").id}`);
    expect(exigency?.labels.some((l) => l.label.includes("Vanguard"))).toBe(false);
  });

  it("separates PvP changes", () => {
    const pvpMelta = parsed.highlights.get("weapon:shotgun_meltagun")?.filter((c) => c.mode === "pvp");
    expect(pvpMelta?.[0].text).toMatch(/Rate of fire/);
  });
});

describe("patch 16", () => {
  const parsed = resolveChangelog("16.0-patch", log("16.0-patch.md"), snap, aliases);
  const keysOf = (start: string) => parsed.items.find((r) => r.item.ownText.includes(start))?.keys ?? [];

  it("links a perk shared by several weapons to the weapons the line or heading names", () => {
    expect(keysOf("Tide of Battle")).toEqual(
      expect.arrayContaining(["perk:melee_power_fist_artificer_1_2", "perk:melee_combat_knife_artificer_1_2"]),
    );
    expect(keysOf("Rapid Cooling")).toContain("perk:support_plasma_incinerator_mastercrafted_1_1");
  });

  it("reads names as of the patch: Improved Efficiency is not Marksman's Mandate in 16.0", () => {
    const keys = keysOf("Improved Efficiency");
    expect(keys).toContain("perk:PveSoldierReduceAuspexCooldownForTargetArchetype");
    expect(keys).not.toContain("perk:PveSoldierRestoreChargeForAuspexTargetsQuantity");
  });

  it("links the One Handed Hammer section to the one-handed Thunder Hammer (alias)", () => {
    expect(keysOf("Base damage increased by 10%")).toContain("weapon:melee_thunder_hammer_one_handed");
    expect(keysOf("would not deal damage with Underhand Swing")).toContain("weapon:melee_thunder_hammer_one_handed");
  });

  it("tolerates spacing differences and ignores change markers", () => {
    expect(keysOf("Strong Point")).toContain("perk:PveSoldierAuspexBuffBonusDebuffDuration");
    expect(parsed.unmatched.map((u) => u.name)).not.toContain("🟡");
  });
});

describe("coverage report", () => {
  it("lists names that matched nothing", () => {
    for (const f of readdirSync(new URL("changelogs/", root)).filter((f) => f.endsWith(".md"))) {
      const p = resolveChangelog(f, log(f), snap, aliases);
      const linked = p.items.filter((i) => i.keys.length).length;
      console.log(`${f}: ${linked}/${p.items.length} lines linked; unmatched names: ${JSON.stringify(p.unmatched.map((u) => u.name))}`);
    }
  });
});

describe("diff path labels", async () => {
  const { prettyPath } = await import("./diff-view");
  it.each([
    ["pve.cartridgeDescriptions.bolts.shotCreatorSettings.coeffDamage.spline[0]", "PvE · bolts · damage falloff point 1 distance (m)"],
    ["pve.clipsSettings.default_clip.maxAmmo", "PvE · magazine size"],
    ["pve.ammoSettings.typeData.ammo_shotgun.maxAmount", "PvE · ammo_shotgun · max ammo pool"],
    ["activationController.delayedResetSec", "duration (s)"],
  ])("%s", (path, label) => expect(prettyPath(path)).toBe(label));
});

describe("diff modifier grouping", async () => {
  const { describeAll } = await import("./diff-view");
  it("folds type/applyType/bonus into one readable line", () => {
    const base = "application.permanentModifiers[FIREARM_CHARGE_DURATION]";
    const lines = describeAll([
      { kind: "value", field: `${base}.applyType`, new: "PERCENT_SUM" },
      { kind: "value", field: `${base}.bonus`, new: -10 },
      { kind: "value", field: `${base}.type`, new: "FIREARM_CHARGE_DURATION" },
    ]);
    expect(lines).toEqual([
      {
        text: "time to charge a shot (permanent bonus): — → -10% (adds up with other % bonuses)",
        mode: "both",
        effect: "added",
        item: "time to charge a shot (permanent bonus)",
        old: "—",
        new: "-10%",
        note: "adds up with other % bonuses",
      },
    ]);
  });

  it("shows a stacking-rule change with its unchanged bonus (Melee Mastery 16.0)", () => {
    const base = "application.permanentModifiers[SCALE_MELEE_DAMAGE_TO_ELITE]";
    const [l] = describeAll([
      { kind: "value", field: `${base}.applyType`, old: "PERCENT_SUM", new: "PERCENT_MULT" },
      { kind: "value", field: `${base}.bonus`, old: 10, new: 10, context: true },
    ]);
    expect([l.old, l.new, l.effect, l.note]).toEqual(["+10% (add)", "+10% (mult)", "changed", undefined]);
    // Diffs written before the bonus was kept as context still say what changed.
    const [l2] = describeAll([{ kind: "value", field: `${base}.applyType`, old: "PERCENT_SUM", new: "PERCENT_MULT" }]);
    expect([l2.old, l2.new, l2.effect]).toEqual(["add", "mult", "changed"]);
  });

  it("tells temporary and permanent bonuses apart (Perfect Reprisal)", () => {
    const lines = describeAll([
      { kind: "value", field: "application.modifiers[SCALE_DAMAGE_AMOUNT_FROM_MELEE].bonus", old: 25 },
      { kind: "value", field: "application.modifiers[SCALE_DAMAGE_AMOUNT_FROM_MELEE].applyType", old: "PERCENT_SUM" },
      { kind: "value", field: "application.permanentModifiers[SCALE_DAMAGE_AMOUNT_FROM_MELEE].bonus", new: 25 },
      { kind: "value", field: "application.permanentModifiers[SCALE_DAMAGE_AMOUNT_FROM_MELEE].applyType", new: "PERCENT_SUM" },
    ]);
    expect(lines.map((l) => [l.item, l.old, l.new])).toEqual([
      ["melee damage dealt (temporary bonus)", "+25%", "—"],
      ["melee damage dealt (permanent bonus)", "—", "+25%"],
    ]);
  });
});

describe("value labels", async () => {
  const { prettyPath } = await import("./diff-view");
  const { lowerIsBetter } = await import("./glossary");
  it("drops repeated segments and knows lower-is-better stats", () => {
    expect(prettyPath("activationController.cooldown.cooldownTime")).toBe("cooldown (s)");
    expect(lowerIsBetter("cooldown (s)")).toBe(true);
    expect(lowerIsBetter("damage %")).toBe(false);
  });
});

describe("variant specialties", async () => {
  const { specialtyLabel } = await import("./variant-info");
  const label = (wid: string, vid: string) => {
    const w = snap.weapons.weapons.find((x) => x.id === wid)!;
    return specialtyLabel(snap.weapons, w, w.variants.find((v) => v.id === vid)!);
  };
  it("names variants by what they do best within their tier", () => {
    expect(label("shotgun_meltagun", "03_a")).toBe("Ammo version"); // Drogos Reclamation - Alpha
    expect(label("shotgun_meltagun", "03")).toBe("Range version"); // Salvation of Bakka
    expect(label("arifle_bolt_rifle", "03_c")).toBe("Damage version"); // Drogos Reclamation - Beta
    expect(label("melee_chainsword", "03_a")).toMatch(/^Fencing/); // Drogos Reclamation
    expect(label("melee_power_sword", "02_a")).toMatch(/^Block/); // defence defaults to Block
    expect(label("shotgun_meltagun", "01")).toBeUndefined(); // only variant in its tier
  });
});

describe("identifier list diffs", async () => {
  const { describeAll } = await import("./diff-view");
  it("shows only removed and added entries", () => {
    const [l] = describeAll([{ kind: "value", field: "activationTrigger.strikeUids", old: "A, B", new: "A, B, C" }]);
    expect([l.item, l.old, l.new]).toEqual(["activation trigger · attacks it applies to", "—", "+ C"]);
  });
});

describe("class prefix in general sections", () => {
  it("links 'Tactical: ... Versatility' to the Tactical perk", () => {
    const md = "# Hotfix\n## GENERAL FIXES\n- Tactical: Fixed a bug with the Plasma Pistol having the buff from \"*Versatility*\" even if no Primary Weapon was equipped.\n";
    const r = resolveChangelog("t", md, snap, aliases).items[0];
    expect(r.keys).toContain("perk:PveSoldierBuffSecondaryDamageAfterSwitching");
    expect(r.keys).toContain("weapon:hgun_plasma_pistol");
  });
});

describe("field notes", async () => {
  const { describeAll } = await import("./diff-view");
  it("explains shouldDelayTrigger (Battle Focus 16.0)", () => {
    const [l] = describeAll([{ kind: "value", field: "activationTrigger.shouldDelayTrigger", new: true }], "perkType:X");
    expect(l.item).toBe("activation trigger · waits until the parried enemy is known");
    expect(l.note).toMatch(/last parried attacker/);
  });
});

describe("helper perk paths", async () => {
  const { prettyPath } = await import("./diff-view");
  it("names helpers attached from a composite (Unmatched Zeal 16.0)", () => {
    expect(prettyPath("linked.AttachRestoreHPbyFinisherTeamExtremis.application.healPercent")).toBe(
      "linked (Restore HP By Finisher Team Extremis) · application · heal percent",
    );
    expect(prettyPath("linked.application.healPercent")).toBe("linked · application · heal percent");
  });
});

describe("condition labels", async () => {
  const { describeAll } = await import("./diff-view");
  const item = (field: string) => describeAll([{ kind: "value", field, new: "x" }], "perkType:X")[0];
  it("keeps the NOT of a negated condition (Versatile Precision 16.0: not a Spore Mine)", () => {
    expect(item("activationTrigger.hitCondition.conditions.HitConditionNot.condition.archetypes").item).toBe(
      "NOT · conditions · condition · enemy types",
    );
  });
  it("explains threat-class blacklists", () => {
    const l = item("activationTrigger.hitCondition.conditions.HitConditionThreatClasses.isBlacklist");
    expect(l.item).toMatch(/blacklist \(all tiers except listed\)$/);
    expect(l.note).toMatch(/any enemy counts/);
  });
});

describe("moved id lists", async () => {
  const { describeAll } = await import("./diff-view");
  it("shows a list that only moved as one row (Versatile Precision 16.0)", () => {
    const list = "hgun_bolt_carbine, hgun_bolt_pistol";
    const lines = describeAll(
      [
        { kind: "value", field: "activationTrigger.hitCondition.conditions.hitCondition.firearms", new: list },
        { kind: "value", field: "activationTrigger.hitCondition.firearms", old: list },
      ],
      "perkType:X",
    );
    expect(lines).toHaveLength(1);
    expect([lines[0].old, lines[0].new]).toEqual([list, "same (moved into a combined condition)"]);
  });
});

describe("status effect values", async () => {
  const { describeAll } = await import("./diff-view");
  it("labels a status effect's modifier with the effect (Strongpoint 16.0)", () => {
    const base = "effect.AuspexZoneSquadBuff.appliedModifiers[SCALE_DAMAGE_AMOUNT_FROM_MELEE]";
    const [l] = describeAll([
      { kind: "value", field: `${base}.applyType`, old: "PERCENT_SUM", new: "PERCENT_MULT" },
      { kind: "value", field: `${base}.bonus`, old: 20, new: 15 },
    ]);
    expect([l.item, l.old, l.new]).toEqual(["melee damage dealt (status effect Auspex Zone Squad Buff)", "+20% (add)", "+15% (mult)"]);
    const [r] = describeAll([{ kind: "value", field: "effect.ChainLightning.radius", new: 12 }], "perkType:X");
    expect(r.item).toBe("status effect Chain Lightning · radius");
  });
});
