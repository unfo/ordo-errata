// Hand-written warnings for perks whose tooltip disagrees with the game logic, or that don't work
// in game (see tooltip-notes.json).
import type { Perk } from "./data";
import raw from "./tooltip-notes.json";

export interface TooltipNote {
  kind: "tooltip" | "broken";
  params: string[];
  note: string;
  /** Perk type whose values.json entry `logic` refers to (default: the key's own type). */
  logicType?: string;
  logic: Record<string, string | number | boolean>;
}

export const tooltipNotes: Record<string, TooltipNote> = Object.fromEntries(
  Object.entries(raw).filter(([k]) => !k.startsWith("_")),
) as Record<string, TooltipNote>;

export const NOTE_HEADING: Record<TooltipNote["kind"], string> = {
  tooltip: "The game's tooltip is wrong.",
  broken: "Doesn't work in game.",
};

/** The note for this perk (by id first, then type), if its tooltip still has the values the note was written for. */
export function tooltipNote(perk: Perk): TooltipNote | undefined {
  const n = tooltipNotes[perk.id] ?? tooltipNotes[perk.type];
  const params = perk.params?.map((p) => p.text) ?? [];
  return n && n.params.length === params.length && n.params.every((p, i) => p === params[i]) ? n : undefined;
}
