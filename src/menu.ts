// OK on someone's menu, and on the screens it opens: down or back up, an effect and its rounds, a delay, a new
// initiative, removal (once Start/Pause says yes). Marking the last monster down is a victory.
import { backToList, cursorOn, type App } from "./app.ts";
import { defeatCards, delayCard, downCard, effectCard, endsCard, leftCard, upCard, victoryCards } from "./cards.ts";
import { canTake, delay, delayChoices, find, foesBeaten, markDown, remove, setEffect, setInit, type Combatant } from "./fight.ts";
import { EFFECTS, LIMITS } from "./library.ts";
import type { MenuStage } from "./stages.ts";
import { face, options } from "./table.ts";
import type { Turns } from "./turns.ts";

function setDown(app: App, c: Combatant, down: boolean): void {
  const beatenBefore = foesBeaten(app.fight);
  markDown(c, down);
  app.save();
  backToList(app);
  const who = face(c, app.config);
  if (!down) {
    app.say(upCard(who));
    return;
  }
  app.say(downCard(who));
  if (!beatenBefore && foesBeaten(app.fight)) {
    // The last monster is down: the game master is asked "Declare victory?" (Start/Pause: yes, Back: no) once the
    // card has gone. The question waits on the stack, not behind the card, so no press on the card can lose it.
    app.stack.push({ at: "confirm", what: "win" });
    // The back display shows the question at once, under the card on the main display.
    app.draw();
  }
}

/** The heroes have won (the last monster is down, or the game master says so): the victory, then End fight is next. */
export function declareVictory(app: App): void {
  backToList(app);
  for (const card of victoryCards(app.config.animation)) app.say(card);
  cursorOn(app, (row) => row.is === "end");
}

/** The game master says the heroes have lost: the broken sword and the word Defeat, then End fight is next. */
export function declareDefeat(app: App): void {
  backToList(app);
  for (const card of defeatCards(app.config.animation)) app.say(card);
  cursorOn(app, (row) => row.is === "end");
}

/** Takes someone out of the fight; if it was their turn, it passes on. */
function takeOut(app: App, turns: Turns, c: Combatant): void {
  const gone = leftCard(face(c, app.config));
  const result = remove(app.fight, c.id);
  if (result.moved) {
    turns.passed(result, [gone]);
    return;
  }
  app.save();
  app.stack = [];
  if (app.fight.started) app.cursor = 0;
  app.say(gone);
}

/** OK on the menu itself: what the option the wheel is on does. */
function chooseOption(app: App, stage: { who: number; pick: number }, c: Combatant): void {
  switch (options(app.fight, c)[stage.pick]) {
    case "down":
      setDown(app, c, true);
      return;
    case "up":
      setDown(app, c, false);
      return;
    case "effect":
      app.stack.push({ at: "effect", who: c.id, pick: 0 });
      break;
    case "delay":
      if (delayChoices(app.fight, c.id).length === 0) {
        app.refuse("Nobody else", "to go after");
        return;
      }
      app.stack.push({ at: "delay", who: c.id, pick: 0 });
      break;
    case "init":
      app.stack.push({ at: "init", who: c.id, value: c.init });
      break;
    case "remove":
      app.stack.push({ at: "remove", who: c.id });
      break;
  }
  app.draw();
}

export function chooseInMenu(app: App, turns: Turns, stage: MenuStage): void {
  const c = find(app.fight, stage.who);
  if (c === undefined) return;
  switch (stage.at) {
    case "menu":
      chooseOption(app, stage, c);
      return;
    case "effect": {
      const effect = EFFECTS[stage.pick];
      if (!canTake(c, effect.id)) {
        app.refuse("Too many", `${LIMITS.effects} at most`);
        return;
      }
      const carried = c.effects.find((each) => each.e === effect.id);
      app.stack.push({ at: "rounds", who: c.id, effect: effect.id, carried: carried !== undefined, value: carried?.left ?? LIMITS.roundsStart });
      break;
    }
    case "rounds": {
      setEffect(app.fight, c, stage.effect, stage.value);
      app.save();
      backToList(app);
      const who = face(c, app.config);
      app.say(stage.value === 0 ? endsCard(who, stage.effect) : effectCard(who, stage.effect, stage.value));
      return;
    }
    case "delay": {
      const after = delayChoices(app.fight, stage.who)[stage.pick];
      if (after === undefined) return;
      const waits = delayCard(face(c, app.config), face(after, app.config));
      const result = delay(app.fight, c.id, after.id);
      if (result.moved) {
        turns.passed(result, [waits]);
        return;
      }
      app.save();
      backToList(app);
      app.say(waits);
      return;
    }
    case "init":
      setInit(app.fight, stage.who, stage.value);
      app.save();
      app.stack = [];
      if (app.fight.started) app.cursor = 0;
      else cursorOn(app, (row) => row.is === "who" && row.c.id === stage.who);
      break;
    case "remove":
      // Answered with Start/Pause or Back (main.ts): OK goes nowhere.
      return;
  }
  app.draw();
}

/** Start/Pause on "Remove them?": they leave the fight (or the list). */
export function removeNow(app: App, turns: Turns, who: number): void {
  const c = find(app.fight, who);
  if (c !== undefined) takeOut(app, turns, c);
}
