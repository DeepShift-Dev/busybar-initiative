// The screens that open over the list, one on top of another: a menu, a pick from a list, a number set with the
// wheel, a question. Back takes the top one away. This file says what each one holds and what the wheel does on
// it; what OK does is in menu.ts (someone's menu) and setup.ts (the list's own screens), since it changes the fight.
import type { Config } from "./config.ts";
import { delayChoices, find, type Fight } from "./fight.ts";
import { EFFECTS, LIMITS } from "./library.ts";
import { groups, offers, options, type Group } from "./table.ts";

export type Stage =
  /** The menu for someone: `pick` is the option the wheel is on. */
  | { at: "menu"; who: number; pick: number }
  /** Add: which group to pick from. */
  | { at: "group"; pick: number }
  /** Add: which kind of the group, or which member of the party. */
  | { at: "kind"; group: Group; pick: number }
  /** A new initiative for someone in the list. */
  | { at: "init"; who: number; value: number }
  /** The initiative of someone about to be added. */
  | { at: "new"; kind: string; name: string; party: boolean; value: number }
  /** Everyone's initiative, one after another; then the wheel goes to the row `then`. */
  | { at: "roll"; ids: number[]; i: number; value: number; then: "add" | "begin" }
  /** How many monsters of a kind are added at once. */
  | { at: "count"; kind: string; init: number; value: number }
  /** Which effect to put on someone. */
  | { at: "effect"; who: number; pick: number }
  /** How many rounds the effect lasts; 0, for one they carry, ends it now. */
  | { at: "rounds"; who: number; effect: string; carried: boolean; value: number }
  /** Who someone who delays goes after. */
  | { at: "delay"; who: number; pick: number }
  /** Take someone out of the fight? Start/Pause says yes, Back no. */
  | { at: "remove"; who: number }
  /** End the fight, or empty the list? Start/Pause says yes, Back no. */
  | { at: "confirm"; what: "end" | "clear" | "win" | "lose" };

/** The screens of someone's menu, and the screens of setting up (adding, roll call) and the questions of the list. */
export type MenuStage = Extract<Stage, { at: "menu" | "effect" | "rounds" | "delay" | "init" | "remove" }>;
export type ListStage = Exclude<Stage, MenuStage>;

/** The questions asked before something is taken away. */
export type AskStage = Extract<Stage, { at: "remove" | "confirm" }>;

export function asks(stage: Stage): stage is AskStage {
  return stage.at === "remove" || stage.at === "confirm";
}

export function inMenu(stage: Stage): stage is MenuStage {
  return stage.at === "menu" || stage.at === "effect" || stage.at === "rounds" || stage.at === "delay" || stage.at === "init" || stage.at === "remove";
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** How many choices a picking stage offers; 0 for a stage that sets a number or asks a question. */
function choices(stage: Stage, fight: Fight, config: Config): number {
  switch (stage.at) {
    case "menu": {
      const c = find(fight, stage.who);
      return c === undefined ? 0 : options(fight, c).length;
    }
    case "group":
      return groups(fight, config).length;
    case "kind":
      return offers(fight, config, stage.group).length;
    case "effect":
      return EFFECTS.length;
    case "delay":
      return delayChoices(fight, stage.who).length;
    default:
      return 0;
  }
}

/**
 * Keeps a stage true to the fight and the settings, which may have changed while it was open (someone left, the
 * party names changed). False when it can no longer be shown, and should close.
 */
export function settleStage(stage: Stage, fight: Fight, config: Config): boolean {
  if ("who" in stage && find(fight, stage.who) === undefined) return false;
  if (stage.at === "roll" && find(fight, stage.ids[stage.i]) === undefined) return false;
  if ("pick" in stage) {
    const count = choices(stage, fight, config);
    if (count === 0) return false;
    stage.pick = Math.min(stage.pick, count - 1);
  }
  return true;
}

/**
 * The wheel on a stage: along its choices, which go round, or up and down its number, which stops at its ends.
 * False when the wheel could not move it (a number at its end, a question), so that the app can say so.
 */
export function turnStage(stage: Stage, clicks: number, fight: Fight, config: Config): boolean {
  const before = JSON.stringify(stage);
  switch (stage.at) {
    case "init":
    case "new":
    case "roll":
      stage.value = clamp(stage.value + clicks, LIMITS.initMin, LIMITS.initMax);
      break;
    case "count":
      stage.value = clamp(stage.value + clicks, 1, Math.max(1, Math.min(LIMITS.countMax, LIMITS.combatants - fight.order.length)));
      break;
    case "rounds":
      stage.value = clamp(stage.value + clicks, stage.carried ? 0 : 1, LIMITS.roundsMax);
      break;
    case "remove":
    case "confirm":
      // A question is answered with Start/Pause or Back: the wheel goes nowhere.
      break;
    default: {
      const count = choices(stage, fight, config);
      if (count > 0) stage.pick = (stage.pick + clicks + count) % count;
    }
  }
  return JSON.stringify(stage) !== before;
}
