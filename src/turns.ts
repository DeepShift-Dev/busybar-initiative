// The fight's turns: beginning a fight, passing the turn (with what wore off and a new round), taking a turn back,
// and ending the fight. The slash, the sound and the lights of a turn change start here.
import { backToList, type App } from "./app.ts";
import { endsCard, fightCard, overCard, roundCard, undoCard, type Card } from "./cards.ts";
import type { Display } from "./display.ts";
import { advance, begin, current, endFight, fillParty, kindFor, type Passed } from "./fight.ts";
import type { Hints } from "./hints.ts";
import { face } from "./table.ts";
import type { Undo } from "./undo.ts";
import { BLUE, RED, type Panel } from "./views.ts";

export interface Turns {
  /** Start, in a fight: the next turn. */
  next(): void;
  /** The turn has passed some other way (a delay, someone leaving): `first` is said before the rest. */
  passed(passed: Passed, first: Card[]): void;
  /** Back, or Start held: the last turn taken back. */
  takeBack(): void;
  begin(): void;
  /** End fight: the heroes stay, and a roll call asks their new initiative. */
  finish(): void;
}

export function createTurns(app: App, display: Display, hints: Hints, undo: Undo): Turns {
  /** The turn has passed to someone: the slash across the display, the sound, the lights. */
  const announce = (outgoing: Panel | null = null): void => {
    const c = current(app.fight);
    if (c === undefined) {
      app.draw();
      return;
    }
    const foe = kindFor(c).side === "foe";
    display.firstLine();
    display.slash(foe, outgoing);
    app.player.play(foe ? "foe" : "hero");
    app.draw(foe ? RED : BLUE);
  };

  /** What wore off, a new round, then the turn. */
  const passed = (result: Passed, first: Card[] = [], outgoing: Panel | null = null): void => {
    undo.remember(result.step);
    app.save();
    backToList(app);
    const queue = first.concat(result.ended.map((ended) => endsCard(face(ended.who, app.config), ended.effect)));
    if (result.newRound) queue.push(roundCard(app.fight.round));
    if (queue.length === 0) announce(outgoing);
    else app.cards.sayThen(queue, () => announce());
  };

  return {
    next() {
      const outgoing = display.turnShown();
      const result = advance(app.fight);
      if (!result.moved) {
        app.stack = [];
        app.refuse("Nobody up", "everyone is down");
        return;
      }
      passed(result, [], outgoing);
    },
    passed,
    takeBack() {
      const result = undo.takeBack(app.fight);
      if (result === "none") {
        app.refuse("Can't undo", "no turn before");
        return;
      }
      if (result === "gone") {
        // The turns before it were dropped too: the saved fight forgets them.
        app.save();
        app.refuse("Can't undo", "they have left");
        return;
      }
      app.save();
      backToList(app);
      display.firstLine();
      app.say(undoCard(face(result, app.config)));
    },
    begin() {
      if (app.fight.order.length === 0) {
        app.refuse("Nobody yet", "add someone");
        return;
      }
      begin(app.fight);
      undo.clear();
      app.save();
      backToList(app);
      app.cards.sayThen([fightCard()], () => hints.then("fight", () => announce()));
    },
    finish() {
      const played = app.fight.round;
      endFight(app.fight);
      // Party names changed during the fight take effect now.
      fillParty(app.fight, app.config.party, app.config.partyKey);
      undo.clear();
      display.stayPut();
      app.save();
      app.cursor = 0;
      // The heroes stay: each is asked for a new initiative, one after another.
      const ids = app.fight.order.map((c) => c.id);
      app.stack = ids.length > 0 ? [{ at: "roll", ids, i: 0, value: app.fight.order[0].init, then: "add" }] : [];
      app.say(overCard(played));
    },
  };
}
