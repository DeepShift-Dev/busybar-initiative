// What the screens and the controls both need to know about the fight as the settings shape it: how someone is
// shown on the main display, the rows of the list, and what can be picked or done.
import type { Config } from "./config.ts";
import { current, fromTurn, kindFor, nameOf, type Combatant, type Fight, type Member } from "./fight.ts";
import { HEROES, MONSTERS, PLAIN_FOE, kindOf } from "./library.ts";

export type Group = "party" | "heroes" | "monsters";

/** What can be done to someone from their menu. */
export type Option = "down" | "up" | "effect" | "delay" | "init" | "remove";

/** A row of the list: someone in the fight, or something to do. */
export type ListRow =
  | { is: "who"; c: Combatant }
  | { is: "add" }
  | { is: "roll" }
  | { is: "begin" }
  | { is: "clear" }
  | { is: "win" }
  | { is: "lose" }
  | { is: "end" };

/** Someone as the main display shows them. */
export interface Face {
  readonly icon: string;
  readonly name: string;
  readonly color: string;
}

/** True when monsters are kept from the players: the setting is on and the main display faces them. */
export function hidesFoes(config: Config): boolean {
  return config.secret && config.facing === "players";
}

export function face(c: Combatant, config: Config): Face {
  const kind = kindFor(c);
  if (hidesFoes(config) && kind.side === "foe") return { icon: PLAIN_FOE.id, name: "Foe", color: PLAIN_FOE.color };
  return { icon: kind.id, name: nameOf(c), color: kind.color };
}

/** The list: in a fight, from whoever has the turn; then what can be done. */
export function listRows(fight: Fight): ListRow[] {
  const rows: ListRow[] = fromTurn(fight).map((c) => ({ is: "who", c }));
  rows.push({ is: "add" });
  // The game master can call the fight either way, as a backup; one turn back from the turn is still End fight.
  if (fight.started) rows.push({ is: "win" }, { is: "lose" }, { is: "end" });
  else if (fight.order.length > 0) rows.push({ is: "roll" }, { is: "begin" }, { is: "clear" });
  return rows;
}

/** The members of the party named in the settings who are not in the fight. */
export function partyOut(fight: Fight, config: Config): Member[] {
  return config.party.filter((one) => !fight.order.some((c) => c.party && c.name === one.name && c.kind === one.kind));
}

export function groups(fight: Fight, config: Config): Group[] {
  return partyOut(fight, config).length > 0 ? ["party", "heroes", "monsters"] : ["heroes", "monsters"];
}

/** What a group offers: each kind, and for the party the name a member comes with. */
export function offers(fight: Fight, config: Config, group: Group): Member[] {
  if (group === "party") return partyOut(fight, config);
  return (group === "heroes" ? HEROES : MONSTERS).map((kind) => ({ name: "", kind: kind.id }));
}

export function offerName(one: Member): string {
  return one.name !== "" ? one.name : (kindOf(one.kind)?.name ?? "");
}

/** What the menu offers. Delay only on one's own turn: delaying after acting would give a second turn. */
export function options(fight: Fight, c: Combatant): Option[] {
  if (!fight.started) return ["init", "remove"];
  const all: Option[] = [c.down ? "up" : "down", "effect"];
  if (current(fight) === c && !c.down) all.push("delay");
  all.push("init", "remove");
  return all;
}
