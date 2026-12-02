// Initiative: the turn order of a tabletop RPG fight, on the table.
//
//   Setting up   wheel: along the rows (everyone in the fight, Add, Roll call, Begin fight, Clear all)
//                OK: on Add, pick a group, a kind, its initiative (and how many monsters);
//                    on someone, change their initiative or remove them;
//                    on Roll call, set everyone's initiative, one after another
//                Start (or held): begin the fight                    Back: leave
//   The fight    Start: next turn, from the list; with a menu open it only closes it, and the turn does not pass
//                wheel: look through the order, then Add, Declare victory, Declare defeat and End fight
//                OK: a menu for the one picked: down, effect, delay (on their turn), initiative, remove
//                OK held: add someone                       Start held: take the last turn back, as Back does
//                Back: close a card or menu; on the list, take the last turn back (up to 10, kept when the app is
//                left); with none left, "Fight saved / Back: leave", and a second Back within 4 s leaves
//                The last monster down asks "Declare victory?": victory is never automatic
//   Questions    "Remove them?", "End fight?", "Clear all?", "Declare victory?", "Declare defeat?":
//                only Start/Pause says yes, Back says no
//   Everywhere   Back goes one screen back. The wheel or OK that goes nowhere nudges the line.
//
// This file only wires the parts together and routes each control:
//   fight.ts      the rules, tested by tools/test_fight.ts      turns.ts    passing the turn, undo, begin and end
//   setup.ts      the list and adding someone                    menu.ts     OK on someone's menu
//   display.ts    both displays, from screens.ts and views.ts   hints.ts    the tips
//   queue.ts      cards shown for a moment (cards.ts)            saver.ts    when the fight is written (store.ts)
//   config.ts     the settings, read again every few seconds    input.ts    what a control means
import { device } from "@shared/device";
import manifest from "./appmeta/manifest.json";
import { cursorOn, type App } from "./app.ts";
import { leaveCard, refuseCard, resumeCard, type Card } from "./cards.ts";
import { DEFAULTS, loadConfig, sameConfig, watchConfig, type Config } from "./config.ts";
import { createDisplay } from "./display.ts";
import { fillParty } from "./fight.ts";
import { createHints } from "./hints.ts";
import { decode, type Intent } from "./input.ts";
import { chooseInMenu, removeNow } from "./menu.ts";
import { createCardQueue, onCard } from "./queue.ts";
import { createSaver } from "./saver.ts";
import { createScreen } from "./screen.ts";
import { chooseInSetup, chooseRow, confirmNow } from "./setup.ts";
import { createPlayer } from "./sound.ts";
import { asks, inMenu, turnStage, type AskStage } from "./stages.ts";
import { hintSeen, loadFight, loadSteps, markHintSeen, saveFight } from "./store.ts";
import { listRows } from "./table.ts";
import { createTurns } from "./turns.ts";
import { UNDO_STEPS, createUndo } from "./undo.ts";

const APP = manifest.id;

function main(): void {
  const report = (err: unknown): void => console.error(`${APP}: ${err instanceof Error ? err.message : String(err)}`);
  /** False until the settings were read once (or could not be): until then the app does not know its party. */
  let ready = false;
  let stopped = false;
  let stopWatching = (): void => undefined;

  const fight = loadFight(report);
  const undo = createUndo(loadSteps(fight, UNDO_STEPS, report));
  const saver = createSaver(() => saveFight(fight, undo.list()), report);
  const cards = createCardQueue(
    (card) => {
      display.cardShown(card);
      if (card.sound !== undefined) app.player.play(card.sound);
      app.draw(card.led);
    },
    () => {
      app.draw();
      setupTips();
    },
  );
  const app: App = {
    fight,
    config: DEFAULTS,
    stack: [],
    cursor: 0,
    cards,
    player: createPlayer(APP, () => app.config.sounds, report),
    save: saver.save,
    draw: (led) => display.draw(led),
    say: cards.say,
    canUndo: () => fight.started && undo.list().length > 0,
    refuse: (title, note, buttons) => cards.say(refuseCard(title, note, buttons)),
  };
  const hints = createHints(() => app.draw(), { seen: hintSeen, mark: markHintSeen, always: () => app.config.tips === "always" }, report);
  const display = createDisplay(app, createScreen(APP, device, report), hints);
  const turns = createTurns(app, display, hints, undo);

  /**
   * The setting-up tips come the first time the list of setting up shows with nothing over it: at launch, or when
   * the roll call after a fight closes (a fight saved before they were seen no longer skips them).
   */
  const setupTips = (): void => {
    if (stopped || !ready || fight.started || app.stack.length > 0 || cards.top() !== undefined || hints.showing() !== null) return;
    hints.then("setup", () => app.draw());
  };

  /** The wheel or OK went nowhere: the line under it nudges a pixel that way and back, with the soft low note. */
  const limit = (dx: number): void => {
    app.player.play("edge");
    display.nudge(dx);
    app.draw();
  };

  const leave = (): void => {
    stopped = true;
    saver.flush();
    stopWatching();
    hints.close();
    cards.close();
    app.player.stop();
    display.close();
    // Not from inside the handler: with nothing else left, the unbind ends the app while this still runs.
    setTimeout(unbind, 0);
  };

  /**
   * Start (or Start held, where it has no job of its own): in a fight, the next turn from the list, and with a menu
   * open only the menu closes, since a turn passed by accident is the costliest slip there is; the fight's beginning
   * from the setup's list.
   */
  const start = (): void => {
    if (fight.started && app.stack.length > 0) {
      app.stack = [];
      app.draw();
    } else if (fight.started) turns.next();
    else if (app.stack.length === 0) turns.begin();
    // Halfway through adding someone or setting a number, Start would lose it.
    else app.refuse("Not now", "finish or Back", true);
  };

  /** A question before something is taken away: Start/Pause (or held) says yes, Back says no, the rest nudges. */
  const answer = (stage: AskStage, intent: Intent): void => {
    if (intent.kind === "start" || intent.kind === "hold") {
      if (stage.at === "remove") removeNow(app, turns, stage.who);
      else confirmNow(app, turns, stage.what);
    } else if (intent.kind === "back") {
      app.stack.pop();
      app.draw();
    } else {
      limit(intent.kind === "turn" ? intent.delta : 1);
    }
  };

  /**
   * A card on the display (rules in onCard, queue.ts): most controls only put it away; Start on news in a fight puts
   * the cards away and passes the turn. True when the control is used up.
   */
  const throughCard = (intent: Intent): boolean => {
    const stage = app.stack[app.stack.length - 1];
    const asking = stage !== undefined && asks(stage);
    const kind = intent.kind === "holdOk" ? "ok" : intent.kind;
    if (onCard(kind, { leads: cards.leads(), keep: cards.top()?.keep === true, asking, started: fight.started }) === "away") {
      cards.clear(false);
      return true;
    }
    cards.clear(true);
    return false;
  };

  /** The wheel, OK and Back on the list itself, with nothing open over it. */
  const onList = (intent: Intent): void => {
    const rows = listRows(fight);
    if (intent.kind === "turn") {
      app.cursor = (app.cursor + intent.delta + rows.length) % rows.length;
      display.looked();
      app.draw();
    } else if (intent.kind === "ok") {
      chooseRow(app, turns, rows[app.cursor]);
    } else if (intent.kind === "back") {
      // In a fight Back takes the last turn back. With none left, the first Back says the fight is saved and a second
      // Back within 4 s leaves; setting up, Back leaves at once.
      if (app.canUndo()) turns.takeBack();
      else if (fight.started) {
        leaving = leaveCard();
        app.say(leaving);
      } else leave();
    }
  };

  /** The "Back again: leave" card while it shows: a second Back leaves, anything else stays. */
  let leaving: Card | null = null;

  const onIntent = (held: Intent): void => {
    // OK held adds someone in a fight, from the list with nothing over it; anywhere else it counts as OK.
    if (held.kind === "holdOk" && fight.started && app.stack.length === 0 && hints.showing() === null && cards.top() === undefined) {
      chooseRow(app, turns, { is: "add" });
      return;
    }
    const intent: Intent = held.kind === "holdOk" ? { kind: "ok" } : held;
    if (leaving !== null && cards.top() === leaving && intent.kind === "back") {
      leave();
      return;
    }
    if (hints.showing() !== null) {
      // A control moves on one tip and does nothing else; Back puts the tips away.
      if (intent.kind === "back") hints.end();
      else hints.step(intent.kind === "turn");
      return;
    }
    if (cards.top() !== undefined && throughCard(intent)) return;
    const stage = app.stack[app.stack.length - 1];
    if (stage !== undefined && asks(stage)) {
      answer(stage, intent);
      return;
    }
    if (intent.kind === "hold" && fight.started && app.stack.length === 0) {
      turns.takeBack();
      return;
    }
    if (intent.kind === "start" || intent.kind === "hold") {
      start();
      return;
    }
    if (stage === undefined) onList(intent);
    else if (intent.kind === "turn") {
      // A number at its end: say so, rather than nothing.
      if (turnStage(stage, intent.delta, fight, app.config)) app.draw();
      else limit(intent.delta);
    } else if (intent.kind === "ok") {
      if (inMenu(stage)) chooseInMenu(app, turns, stage);
      else chooseInSetup(app, stage);
    } else {
      // Back: one screen back; the roll call is left altogether.
      if (stage.at === "roll") app.stack = [];
      else app.stack.pop();
      app.draw();
    }
  };

  const unbind = listen("input", (event) => {
    const intent = decode(event);
    if (stopped || !ready || intent === null) return;
    // Firmware 1.3.1 clears the app's elements on a short Back: start from a clean display.
    if (intent.kind === "back") display.reset();
    onIntent(intent);
    setupTips();
  });

  /** Takes the settings as just read. Before a fight, the party named in them is filled in. */
  const take = (loaded: Config): void => {
    const changed = !sameConfig(loaded, app.config);
    app.config = loaded;
    let filled = false;
    if (!fight.started && app.stack.length === 0 && fight.party !== loaded.partyKey) {
      // The wheel stays on the row it was on, wherever the party's arrival puts that row.
      const row = listRows(fight)[app.cursor];
      fillParty(fight, loaded.party, loaded.partyKey);
      app.save();
      filled = true;
      if (row?.is === "who") cursorOn(app, (each) => each.is === "who" && each.c.id === row.c.id);
      else if (row !== undefined) cursorOn(app, (each) => each.is === row.is);
    }
    if (changed || filled) app.draw();
  };

  void loadConfig()
    .catch(() => null)
    .then((loaded) => {
      if (stopped) return;
      ready = true;
      display.start();
      // A first reading that failed leaves the defaults, and the party as saved: the next reading brings the rest.
      if (loaded !== null) take(loaded);
      // A fight comes back with its tips if they are due (never seen, or Show tips is Always), after the card.
      if (fight.started && hints.due("fight")) cards.sayThen([resumeCard(fight.round)], () => hints.then("fight", () => app.draw()));
      else if (fight.started) app.say(resumeCard(fight.round));
      else setupTips();
      stopWatching = watchConfig(take, report);
    })
    .catch(report);
}

main();
