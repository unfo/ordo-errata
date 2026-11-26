import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Perk } from "./data";
import { errata, tooltipNote, tooltipNotes } from "./tooltip-notes";

const root = new URL("../../", import.meta.url);
const builds = JSON.parse(readFileSync(new URL("data/builds.json", root), "utf8"));
const read = (p: string) => JSON.parse(readFileSync(new URL(`data/${builds.latest}/${p}.json`, root), "utf8"));
const values: Record<string, Record<string, unknown>> = read("values");

const perks: Perk[] = [];
const walk = (o: unknown): void => {
  if (Array.isArray(o)) o.forEach(walk);
  else if (o && typeof o === "object") {
    const p = o as Perk;
    if (typeof p.type === "string" && "desc" in p) perks.push(p);
    Object.values(o).forEach(walk);
  }
};
walk(read("classes"));
walk(read("weapons"));

describe("tooltip notes", () => {
  it.each(Object.entries(tooltipNotes))("%s still matches the latest build's game logic", (key, n) => {
    const type = n.logicType ?? key;
    for (const [path, v] of Object.entries(n.logic)) expect(values[`perk:${type}`]?.[path], path).toBe(v);
  });

  it("warns on the Bolt Sniper's Reloaded Restoration only", () => {
    const copies = perks.filter((x) => x.type === "FirearmAmmoRestoreAmmoByHitCount");
    expect(copies.length).toBe(3);
    expect(copies.filter((p) => tooltipNote(p)).map((p) => p.id)).toEqual(["brifle_bolt_sniper_rifle_relic_2_2"]);
    expect(tooltipNote(copies.find((p) => p.id === "brifle_bolt_sniper_rifle_relic_2_2")!)?.kind).toBe("broken");
  });

  it("shows Retribution's note on the latest build", () => {
    const p = perks.find((x) => x.type === "PveBerserkIncreaseMeleeDamageWhenClipOut");
    expect(p && tooltipNote(p)?.note).toMatch(/swapped/);
  });

  it("hides a note once the tooltip values change", () => {
    const p = { id: "x", type: "PveBerserkIncreaseMeleeDamageWhenClipOut", params: [{ text: "20%" }, { text: "50%" }] };
    expect(tooltipNote(p)).toBeUndefined();
  });

  it("lists each known bug once for the front-page Errata", () => {
    expect(errata(perks).map((e) => [e.perk.id, e.note.kind])).toEqual([
      ["PveBerserkIncreaseMeleeDamageWhenClipOut", "tooltip"],
      ["brifle_bolt_sniper_rifle_relic_2_2", "broken"],
    ]);
  });
});
