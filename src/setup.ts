// OK on a row of the list, and on the screens of setting up: adding someone (group, kind, initiative, how many),
// the roll call of initiatives, and the answers to ending the fight or clearing the list.
import { cursorOn, type App } from "./app.ts";
import { joinCard } from "./cards.ts";
import { add, clearAll, find, isFull, setInit, type Combatant } from "./fight.ts";
import { LIMITS, kindOf } from "./library.ts";
import { declareDefeat, declareVictory } from "./menu.ts";
import type { ListStage } from "./stages.ts";
import { face, groups, hidesFoes, offers, type ListRow } from "./table.ts";
import type { Turns } from "./turns.ts";

/** Somebody new is in the fight: back to the list; in a fight, with a word to the table. */
function added(app: App, list: Combatant[]): void {
  app.stack = [];
  app.save();
  if (list.length === 0) {
    app.refuse("Full", `${LIMITS.combatants} at most`);
    return;
  }
  if (!app.fight.started) {
    app.player.play("add");
    cursorOn(app, (row) => row.is === "add");
    app.draw();
    return;
  }
  app.cursor = 0;
  const who = face(list[0], app.config);
  // Several of a kind are named by their kind, not by the first of them; kept monsters stay "Foe".
  const title = list.length > 1 && !hidesFoes(app.config) ? (kindOf(list[0].kind)?.name ?? who.name) : who.name;
  app.say(joinCard(who, title, list.length));
}

/** OK on a row of the list. */
export function chooseRow(app: App, turns: Turns, row: ListRow): void {
  switch (row.is) {
    case "who":
      app.stack.push({ at: "menu", who: row.c.id, pick: 0 });
      break;
    case "add":
      if (isFull(app.fight)) {
        app.refuse("Full", `${LIMITS.combatants} at most`);
        return;
      }
      app.stack.push({ at: "group", pick: 0 });
      break;
    case "roll":
      app.stack.push({ at: "roll", ids: app.fight.order.map((c) => c.id), i: 0, value: app.fight.order[0].init, then: "begin" });
      break;
    case "begin":
      turns.begin();
      return;
    case "clear":
    case "win":
    case "lose":
    case "end":
      app.stack.push({ at: "confirm", what: row.is });
      break;
  }
  app.draw();
}

/** OK on a screen of setting up, or on a question of the list. */
export function chooseInSetup(app: App, stage: ListStage): void {
  const { fight, config } = app;
  switch (stage.at) {
    case "group":
      app.stack.push({ at: "kind", group: groups(fight, config)[stage.pick], pick: 0 });
      break;
    case "kind": {
      const one = offers(fight, config, stage.group)[stage.pick];
      app.stack.push({ at: "new", kind: one.kind, name: one.name, party: stage.group === "party", value: LIMITS.initStart });
      break;
    }
    case "new": {
      if (kindOf(stage.kind)?.side === "foe") {
        app.stack.push({ at: "count", kind: stage.kind, init: stage.value, value: 1 });
        break;
      }
      const c = add(fight, stage.kind, stage.name, stage.value, stage.party);
      added(app, c !== null ? [c] : []);
      return;
    }
    case "count": {
      const list: Combatant[] = [];
      for (let i = 0; i < stage.value; i += 1) {
        const c = add(fight, stage.kind, "", stage.init, false);
        if (c !== null) list.push(c);
      }
      added(app, list);
      return;
    }
    case "roll": {
      setInit(fight, stage.ids[stage.i], stage.value);
      app.save();
      const next = find(fight, stage.ids[stage.i + 1] ?? -1);
      if (next === undefined) {
        app.stack = [];
        cursorOn(app, (row) => row.is === stage.then);
      } else {
        stage.i += 1;
        stage.value = next.init;
      }
      break;
    }
    case "confirm":
      // Answered with Start/Pause or Back (main.ts): OK goes nowhere.
      return;
  }
  app.draw();
}

/** Start/Pause on "End fight?" or "Clear all?". */
export function confirmNow(app: App, turns: Turns, what: "end" | "clear" | "win" | "lose"): void {
  if (what === "end") {
    turns.finish();
    return;
  }
  if (what === "win" || what === "lose") {
    if (what === "win") declareVictory(app);
    else declareDefeat(app);
    return;
  }
  clearAll(app.fight, app.config.party, app.config.partyKey);
  app.save();
  app.stack = [];
  app.cursor = 0;
  app.draw();
}
