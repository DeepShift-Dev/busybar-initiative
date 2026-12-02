// The party named in the settings: "Mira wizard, Tobin knight, Ash" is Mira with the wizard's icon, Tobin with the
// knight's, and Ash with the plain hero's. Kept apart from config.ts so that tools/test_fight.ts can check it.
import type { Member } from "./fight.ts";
import { HEROES, LIMITS, PLAIN_HERO } from "./library.ts";

/** A text as the BUSY Bar's fonts can draw it: printable ASCII only. */
export function plain(value: string): string {
  let out = "";
  for (const letter of value) {
    const code = letter.charCodeAt(0);
    if (code >= 32 && code <= 126) out += letter;
  }
  return out.trim();
}

/** One entry of the names. A role alone ("wizard") is a hero named after the role, like one picked on the bar. */
function member(entry: string): Member | null {
  const words = plain(entry).split(" ").filter((word) => word !== "");
  if (words.length === 0) return null;
  let kind = PLAIN_HERO.id;
  const last = words[words.length - 1].toLowerCase();
  const role = HEROES.find((hero) => hero.id === last);
  if (role !== undefined) {
    kind = role.id;
    words.pop();
  }
  return { name: words.join(" ").slice(0, LIMITS.nameLetters).trim(), kind };
}

/** The members, in order; one named twice is taken once. */
export function readParty(names: string): Member[] {
  const out: Member[] = [];
  for (const entry of names.split(",")) {
    const one = member(entry);
    if (one === null || out.length >= LIMITS.party) continue;
    if (!out.some((other) => other.name === one.name && other.kind === one.kind)) out.push(one);
  }
  return out;
}

/** The party as one text: two readings name the same party when these are equal. */
export function partyKey(party: readonly Member[]): string {
  return party.map((one) => `${one.name}/${one.kind}`).join(",");
}
