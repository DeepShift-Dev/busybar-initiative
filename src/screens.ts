// What each screen of the app shows: a panel for the main display (an icon, a name, a line under it) and a list
// or a number for the back display. Nothing here draws or changes anything; views.ts turns these into elements.
import { rounds } from "./cards.ts";
import type { Config } from "./config.ts";
import { current, delayChoices, find, foesBeaten, nameOf, nextUp, turnsUntil, type Combatant, type Fight } from "./fight.ts";
import { effectIcon } from "./icons.ts";
import { EFFECTS, effectOf, kindOf } from "./library.ts";
import type { Stage } from "./stages.ts";
import { face, groups, listRows, offerName, offers, options, type Group, type ListRow, type Option } from "./table.ts";
import { AMBER, GOLD, GREEN, PURPLE, RED, SOFT, WHITE, type BackView, type Help, type Panel, type Row } from "./views.ts";

const OPTION_LABEL: Record<Option, string> = {
  down: "Mark down",
  up: "Back up",
  effect: "Add effect",
  delay: "Delay",
  init: "Initiative",
  remove: "Remove",
};
const OPTION_ICON: Record<Option, string> = { down: "skull", up: "plus", effect: "sand", delay: "later", init: "die", remove: "cross" };

const GROUP_NAME: Record<Group, string> = { party: "Party", heroes: "Heroes", monsters: "Monsters" };
const GROUP_ICON: Record<Group, string> = { party: "hero", heroes: "knight", monsters: "goblin" };
const GROUP_WORD: Record<Group, string> = { party: "party", heroes: "hero", monsters: "monster" };

/**
 * The back display's two help lines, by screen: Start/Pause, OK and the wheel first, then holds and Back. In a fight,
 * Start/Pause on a menu or a number closes it (the turn passes only from the list); while setting up it does nothing
 * there, so it is not named. The tips' and the questions' help lines are in views.ts.
 */
export const HELP = {
  setup: ["START: BEGIN   OK: OPEN   TURN: PICK", "BACK: LEAVE"],
  // Start held takes a turn back too, but the line has no room for it: Back names the same thing.
  fight: ["START: NEXT   OK: OPEN   TURN: LOOK", "HOLD OK: ADD   BACK: UNDO"],
  fightNoUndo: ["START: NEXT   OK: OPEN   TURN: LOOK", "HOLD OK: ADD   BACK: LEAVE"],
  pick: ["OK: TAKE   TURN: PICK", "BACK: CANCEL"],
  pickInFight: ["START: CLOSE   OK: TAKE   TURN: PICK", "BACK: CANCEL"],
  dial: ["OK: SAVE   TURN: SET", "BACK: CANCEL"],
  dialInFight: ["START: CLOSE   OK: SAVE   TURN: SET", "BACK: CANCEL"],
} as const satisfies Record<string, Help>;

/**
 * A row of the back display's list holds about this many letters, name and effects together; past it the effects
 * are counted instead of named, so that the two never run into each other.
 */
const ROW_LETTERS = 35;

/** What the app's state is, as far as the screens are concerned. */
export interface Look {
  readonly fight: Fight;
  readonly config: Config;
  /** The stages open over the list; the last is on top. */
  readonly stack: readonly Stage[];
  /** The row of the list the wheel is on. */
  readonly cursor: number;
  /** Which line shows under the name of whoever has the turn. */
  readonly flip: number;
  /** True when Back has a turn to take back (otherwise it leaves). */
  readonly canUndo: boolean;
}

export interface Shown {
  readonly front: Panel;
  readonly back: BackView;
  /** A question before something is taken away: the main display asks it in place of the panel. */
  readonly ask?: string;
}

/** The lines that take turns under the name of whoever has the turn: each effect they carry first, then who is next. */
export function turnNotes(fight: Fight, config: Config, c: Combatant): { text: string; color: string }[] {
  if (c.down) return [{ text: "is down", color: RED }];
  const notes = c.effects.map((effect) => ({ text: `${effectOf(effect.e).name} ${rounds(effect.left)}`, color: AMBER }));
  const next = nextUp(fight);
  notes.push({ text: next !== undefined ? `next: ${face(next, config).name}` : "no one else up", color: SOFT });
  return notes;
}

/** Whoever has the turn, as the table sees it. */
export function turnPanel(fight: Fight, config: Config, flip: number): Panel {
  const c = current(fight);
  if (c === undefined) return { icon: "swords", title: "Get ready", color: GOLD, note: "no fight yet" };
  const shown = face(c, config);
  const notes = turnNotes(fight, config, c);
  const note = notes[flip % notes.length];
  return { icon: shown.icon, title: shown.name, color: shown.color, note: note.text, noteColor: note.color };
}

function whoPanel(look: Look, c: Combatant): Panel {
  const { fight, config } = look;
  const shown = face(c, config);
  if (!fight.started) return { icon: shown.icon, title: shown.name, color: shown.color, note: `initiative ${c.init}` };
  if (c === current(fight)) return turnPanel(fight, config, look.flip);
  const turns = turnsUntil(fight, c);
  const note = c.down ? "is down" : turns === 1 ? "next turn" : `in ${turns} turns`;
  return { icon: shown.icon, title: shown.name, color: shown.color, note };
}

function listPanel(look: Look, row: ListRow): Panel {
  const { fight, config } = look;
  switch (row.is) {
    case "who":
      return whoPanel(look, row.c);
    case "add":
      return {
        icon: "plus",
        title: "Add",
        color: GREEN,
        note: fight.started ? "to this fight" : fight.order.length === 0 ? "hero or monster" : "someone else",
      };
    case "roll":
      return { icon: "die", title: "Roll call", color: GOLD, note: "all initiatives" };
    case "begin":
      return { icon: "swords", title: "Begin fight", color: GOLD, note: "or press Start", buttons: true };
    case "clear":
      return { icon: "cross", title: "Clear all", color: RED, note: config.party.length > 0 ? "the party stays" : "empty the list" };
    case "win":
      return { icon: "flag", title: "Victory", color: GOLD, note: "declare it" };
    case "lose":
      return { icon: "skull", title: "Defeat", color: SOFT, note: "declare it" };
    case "end":
      return { icon: "flag", title: "End fight", color: WHITE, note: "heroes stay" };
  }
}

/**
 * Effects at a row's right end. One effect says its rounds in words ("Poison 2 rounds"); two or three stand close
 * up with the rounds left as numbers; with a long name they are counted, not named.
 */
function effectsText(c: Combatant, name: string): string {
  if (c.effects.length === 1) {
    const one = c.effects[0];
    const full = `${effectOf(one.e).name} ${rounds(one.left)}`;
    if (name.length + full.length <= ROW_LETTERS) return full;
  }
  const text = c.effects.map((effect) => `${effectOf(effect.e).name} ${effect.left}`).join(c.effects.length > 2 ? " " : "  ");
  return name.length + text.length > ROW_LETTERS ? `${c.effects.length} effects` : text;
}

function whoRow(fight: Fight, c: Combatant): Row {
  const text = `${c.init < 10 ? "  " : ""}${c.init}  ${nameOf(c)}`;
  return {
    text,
    right: c.down ? "down" : effectsText(c, text),
    tone: c.down ? "dim" : c === current(fight) ? "bright" : "soft",
  };
}

function listRow(fight: Fight, row: ListRow): Row {
  switch (row.is) {
    case "who":
      return whoRow(fight, row.c);
    case "add":
      return { text: "+ Add someone" };
    case "roll":
      return { text: "Roll call: every initiative" };
    case "begin":
      return { text: "Begin fight" };
    case "clear":
      return { text: "Clear all" };
    case "win":
      return { text: "Declare victory" };
    case "lose":
      return { text: "Declare defeat" };
    case "end":
      return { text: "End fight" };
  }
}

function listBack(look: Look, rows: ListRow[]): BackView {
  const { fight, cursor } = look;
  const lines = rows.map((row) => listRow(fight, row));
  const count = fight.order.length;
  if (!fight.started) {
    const note = count === 0 ? ["Nobody yet: press OK", "to add a hero or a monster."] : undefined;
    return { kind: "list", title: "Set up the fight", right: count > 0 ? `${count} ready` : "", rows: lines, cursor, help: HELP.setup, rule: count, note };
  }
  // The thin line shows where the round ends: before whoever is first in the order.
  return {
    kind: "list",
    title: `Round ${fight.round}, by initiative`,
    right: `${count} in fight`,
    rows: lines,
    cursor,
    help: look.canUndo ? HELP.fight : HELP.fightNoUndo,
    rule: count - fight.turn,
  };
}

/** A stage's two screens; null when it is about someone who is no longer in the fight (settleStage closes it). */
function stageShown(look: Look, stage: Stage): Shown | null {
  const { fight, config } = look;
  const dial = (title: string, right: string, label: string, value: string): BackView => ({
    kind: "dial",
    title,
    right,
    label,
    value,
    help: fight.started ? HELP.dialInFight : HELP.dial,
  });
  const list = (title: string, right: string, rows: Row[], pick: number): BackView => ({
    kind: "list",
    title,
    right,
    rows,
    cursor: pick,
    help: fight.started ? HELP.pickInFight : HELP.pick,
  });
  switch (stage.at) {
    case "menu": {
      const c = find(fight, stage.who);
      if (c === undefined) return null;
      const all = options(fight, c);
      const option = all[stage.pick];
      const shown = face(c, config);
      return {
        front: { icon: OPTION_ICON[option], title: shown.name, color: shown.color, note: OPTION_LABEL[option], noteColor: AMBER },
        back: list(nameOf(c), `initiative ${c.init}`, all.map((each) => ({ text: OPTION_LABEL[each] })), stage.pick),
      };
    }
    case "group": {
      const all = groups(fight, config);
      const group = all[stage.pick];
      return {
        front: { icon: GROUP_ICON[group], title: GROUP_NAME[group], color: WHITE, note: `${offers(fight, config, group).length} to pick from` },
        back: list("Add someone", "", all.map((each) => ({ text: GROUP_NAME[each], right: `${offers(fight, config, each).length} to pick from` })), stage.pick),
      };
    }
    case "kind": {
      const all = offers(fight, config, stage.group);
      const one = all[stage.pick];
      const of = `${stage.pick + 1} of ${all.length}`;
      return {
        front: { icon: one.kind, title: offerName(one), color: kindOf(one.kind)?.color ?? WHITE, note: `${GROUP_WORD[stage.group]} ${of}` },
        back: list(`Add: ${GROUP_NAME[stage.group]}`, of, all.map((each) => ({ text: offerName(each) })), stage.pick),
      };
    }
    case "init":
    case "roll": {
      const c = find(fight, stage.at === "init" ? stage.who : stage.ids[stage.i]);
      if (c === undefined) return null;
      const shown = face(c, config);
      return {
        front: { icon: shown.icon, title: shown.name, color: shown.color, note: `initiative ${stage.value}`, noteColor: AMBER },
        back: dial(nameOf(c), stage.at === "roll" ? `roll call ${stage.i + 1} of ${stage.ids.length}` : "", "Initiative", String(stage.value)),
      };
    }
    case "new": {
      const name = offerName({ name: stage.name, kind: stage.kind });
      return {
        front: { icon: stage.kind, title: name, color: kindOf(stage.kind)?.color ?? WHITE, note: `initiative ${stage.value}`, noteColor: AMBER },
        back: dial(`Add: ${name}`, "", "Initiative", String(stage.value)),
      };
    }
    case "count": {
      const kind = kindOf(stage.kind);
      const name = kind?.name ?? "";
      return {
        front: { icon: stage.kind, title: name, color: kind?.color ?? WHITE, note: `how many: ${stage.value}`, noteColor: AMBER },
        back: dial(`Add: ${name}`, `initiative ${stage.init}`, "How many", String(stage.value)),
      };
    }
    case "effect": {
      const c = find(fight, stage.who);
      if (c === undefined) return null;
      const effect = EFFECTS[stage.pick];
      const rows = EFFECTS.map((each) => {
        const carried = c.effects.find((one) => one.e === each.id);
        return { text: each.name, right: carried !== undefined ? rounds(carried.left) : "" };
      });
      return {
        front: { icon: effectIcon(effect.id), title: effect.name, color: PURPLE, note: `on ${face(c, config).name}` },
        back: list(`Effect on ${nameOf(c)}`, "", rows, stage.pick),
      };
    }
    case "rounds": {
      const c = find(fight, stage.who);
      if (c === undefined) return null;
      const name = effectOf(stage.effect).name;
      const ends = stage.value === 0;
      return {
        front: {
          icon: effectIcon(stage.effect),
          title: name,
          color: PURPLE,
          note: ends ? "ends now" : `for ${rounds(stage.value)}`,
          noteColor: ends ? RED : AMBER,
        },
        back: dial(`${name} on ${nameOf(c)}`, stage.carried ? "0 ends it" : "", "Rounds it lasts", ends ? "Ends now" : String(stage.value)),
      };
    }
    case "delay": {
      const c = find(fight, stage.who);
      const choices = delayChoices(fight, stage.who);
      if (c === undefined || choices.length === 0) return null;
      const shown = face(c, config);
      return {
        front: { icon: "later", title: shown.name, color: shown.color, note: `after ${face(choices[stage.pick], config).name}`, noteColor: AMBER },
        back: list(`${nameOf(c)} goes after`, "", choices.map((each) => ({ text: nameOf(each) })), stage.pick),
      };
    }
    case "remove": {
      const c = find(fight, stage.who);
      if (c === undefined) return null;
      const shown = face(c, config);
      return {
        front: { icon: "cross", title: shown.name, color: shown.color, note: "remove?" },
        ask: `Remove ${shown.name}?`,
        back: { kind: "ask", title: `Remove ${nameOf(c)}?`, label: fight.started ? "They leave the fight." : "They leave the list." },
      };
    }
    case "confirm": {
      if (stage.what === "win" || stage.what === "lose") {
        const win = stage.what === "win";
        return {
          front: { icon: win ? "flag" : "skull", title: win ? "Victory?" : "Defeat?", color: win ? GOLD : SOFT, note: "" },
          ask: win ? "Declare victory?" : "Declare defeat?",
          back: {
            kind: "ask",
            title: win ? "Declare victory?" : "Declare defeat?",
            label: win ? (foesBeaten(fight) ? "All foes are down." : "The heroes have won.") : "The heroes have fallen.",
          },
        };
      }
      const end = stage.what === "end";
      const label = end ? "Monsters go; the heroes stay." : config.party.length > 0 ? "Everyone goes but the party." : "Everyone goes.";
      return {
        front: { icon: end ? "flag" : "cross", title: end ? "End fight?" : "Clear all?", color: WHITE, note: "" },
        ask: end ? "End fight?" : "Clear all?",
        back: { kind: "ask", title: end ? "End the fight?" : "Clear the list?", label },
      };
    }
  }
}

/** Both screens of what is open: the stage on top, or the list. */
export function shown(look: Look): Shown {
  const stage = look.stack[look.stack.length - 1];
  const open = stage !== undefined ? stageShown(look, stage) : null;
  if (open !== null) return open;
  const rows = listRows(look.fight);
  return { front: listPanel(look, rows[look.cursor]), back: listBack(look, rows) };
}
