// Hand-written warnings for perks whose tooltip disagrees with the game logic (see tooltip-notes.json).
import type { Perk } from "./data";
import raw from "./tooltip-notes.json";

export interface TooltipNote {
  params: string[];
  note: string;
  logic: Record<string, string | number | boolean>;
}

export const tooltipNotes: Record<string, TooltipNote> = Object.fromEntries(
  Object.entries(raw).filter(([k]) => !k.startsWith("_")),
) as Record<string, TooltipNote>;

/** The note for this perk, if its tooltip still has the values the note was written for. */
export function tooltipNote(perk: Perk): TooltipNote | undefined {
  const n = tooltipNotes[perk.type];
  const params = perk.params?.map((p) => p.text) ?? [];
  return n && n.params.length === params.length && n.params.every((p, i) => p === params[i]) ? n : undefined;
}
