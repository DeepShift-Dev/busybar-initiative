// Both displays, drawn from the app's state: a card if one is showing, the tips, whoever has the turn (with the slash
// of a turn change), or what is open over the list. It keeps the timers of what is on the display itself: the
// lines that take turns under a name, the return to the turn after looking ahead, the slash and its wipe.
import type { App } from "./app.ts";
import type { Card } from "./cards.ts";
import { current } from "./fight.ts";
import type { Hints } from "./hints.ts";
import type { Screen, Element } from "./screen.ts";
import { shown, turnNotes, turnPanel, type Shown } from "./screens.ts";
import { settleStage } from "./stages.ts";
import { hidesFoes, listRows } from "./table.ts";
import { createTimer } from "./timer.ts";
import { WHITE, askFront, backFrame, bannerFront, dimmed, hintFront, nudged as isNudged, panelFront, shade, wide, type Panel } from "./views.ts";

/** How long the slash of a turn change plays: the old name stays under it, dimmed, and the new one follows. */
const SWEEP_MS = 520;
/** The view goes back to whoever has the turn when the wheel was not used for this long. */
const PEEK_MS = 6000;
/** How long each line stays under the name of someone who carries effects. */
const FLIP_MS = 2400;
/** How long a number at its end (or a question) stays nudged one pixel. */
const NUDGE_MS = 180;

export interface Display {
  draw(led?: string): void;
  /** True when the main display shows whoever has the turn, with nothing over it. */
  showsTurn(): boolean;
  /** Whoever has the turn as the main display shows them now: what the slash of the next turn wipes away. */
  turnShown(): Panel | null;
  /** A card has come up: a banner's animation is played anew. */
  cardShown(card: Card): void;
  /** The turn has passed: the slash crosses the display over `outgoing`, dimmed, then the new turn shows. */
  slash(foe: boolean, outgoing: Panel | null): void;
  /** The wheel or OK went nowhere (a number at its end, a question): the line under it moves a pixel that way and back. */
  nudge(dx: number): void;
  /** The lines under the name start again from the first (who is next). */
  firstLine(): void;
  /** The wheel moved along the list: the lines start again, and the return to the turn waits anew. */
  looked(): void;
  /** Forgets what is on the displays: firmware 1.3.1 clears them on a short Back. */
  reset(): void;
  /** The list stays where the wheel left it (a fight has ended). */
  stayPut(): void;
  /** Until this is called, nothing is drawn: the settings are not read yet. */
  start(): void;
  close(): void;
}

export function createDisplay(app: App, screen: Screen, hints: Hints): Display {
  /** Goes up whenever an animation as large as the display is to play: a new element is played from its start. */
  let plays = 0;
  let sweep: string | null = null;
  let wiping: Panel | null = null;
  /** Which line shows under the name of whoever has the turn. */
  let flip = 0;
  let ready = false;
  let closed = false;
  /** -1 or 1 while the line under a number or a question is nudged that way. */
  let nudged = 0;
  const nudgeTimer = createTimer();
  const sweepTimer = createTimer();
  const peekTimer = createTimer();
  const flipTimer = createTimer();

  const showsTurn = (): boolean =>
    app.fight.started &&
    app.cards.top() === undefined &&
    hints.showing() === null &&
    (app.config.facing === "players" || (app.stack.length === 0 && app.cursor === 0));

  /** What is open, on both displays. A stage that no longer fits the fight is closed. */
  const look = (): Shown => {
    for (;;) {
      const top = app.stack[app.stack.length - 1];
      if (top === undefined || settleStage(top, app.fight, app.config)) break;
      app.stack.pop();
    }
    app.cursor = Math.max(0, Math.min(app.cursor, listRows(app.fight).length - 1));
    return shown({ fight: app.fight, config: app.config, stack: app.stack, cursor: app.cursor, flip, canUndo: app.canUndo() });
  };

  const mainDisplay = (open: Shown): Element[] => {
    const card = app.cards.top();
    if (card !== undefined) {
      if (card.show !== undefined) return [wide(card.show, plays)];
      if (card.banner === undefined) return panelFront(card.panel ?? open.front);
      // Without the animation, the word stands alone.
      const anim = app.config.animation ? card.banner.anim : undefined;
      return bannerFront(card.banner.word, card.banner.color, anim, plays);
    }
    const hint = hints.showing();
    if (hint !== null) return hintFront(hint);
    if (showsTurn()) {
      // A turn change is a moment over dimmed content: the old name, dimmed, with the slash crossing over it.
      if (wiping !== null && sweep !== null) return [...panelFront(dimmed(wiping)), shade(), wide(sweep, plays, 2)];
      const front = panelFront(turnPanel(app.fight, app.config, flip));
      if (sweep !== null) front.push(wide(sweep, plays, 2));
      return front;
    }
    // Setting up with monsters kept from the players: what the game master is doing is kept too.
    if (hidesFoes(app.config) && app.stack.length > 0) return panelFront({ icon: "sand", title: "One moment", color: WHITE, note: "game master" });
    return open.ask !== undefined ? askFront(open.ask) : panelFront(open.front);
  };

  const backDisplay = (open: Shown): Element[] => {
    const hint = hints.showing();
    return backFrame(hint === null ? open.back : { kind: "hint", ...hint });
  };

  const keepTimers = (): void => {
    const who = current(app.fight);
    if (showsTurn() && who !== undefined && turnNotes(app.fight, app.config, who).length > 1) {
      if (!flipTimer.pending) {
        flipTimer.start(FLIP_MS, () => {
          flip += 1;
          draw();
        });
      }
    } else {
      flipTimer.cancel();
    }
    if (app.fight.started && app.stack.length === 0 && app.cursor !== 0 && !peekTimer.pending) {
      peekTimer.start(PEEK_MS, () => {
        if (!app.fight.started || app.stack.length > 0 || app.cursor === 0) return;
        app.cursor = 0;
        draw();
      });
    }
  };

  const draw = (led?: string): void => {
    if (closed || !ready) return;
    const open = look();
    const frame = [...mainDisplay(open), ...backDisplay(open)];
    const shift = nudged;
    screen.show(shift === 0 ? frame : frame.map((e) => (isNudged(e.id) ? { ...e, x: (e.x ?? 0) + shift } : e)), led);
    keepTimers();
  };

  return {
    draw,
    showsTurn,
    turnShown: () => (showsTurn() ? turnPanel(app.fight, app.config, flip) : null),
    cardShown(card) {
      if (card.show !== undefined || card.banner?.anim !== undefined) plays += 1;
    },
    slash(foe, outgoing) {
      if (!app.config.animation) return;
      plays += 1;
      sweep = foe ? "turn_foe" : "turn_hero";
      wiping = outgoing;
      sweepTimer.start(SWEEP_MS, () => {
        sweep = null;
        wiping = null;
        draw();
      });
    },
    nudge(dx) {
      nudged = dx < 0 ? -1 : 1;
      nudgeTimer.start(NUDGE_MS, () => {
        nudged = 0;
        draw();
      });
    },
    firstLine() {
      flip = 0;
      flipTimer.cancel();
    },
    looked() {
      flip = 0;
      peekTimer.cancel();
    },
    reset() {
      screen.reset();
    },
    stayPut() {
      peekTimer.cancel();
    },
    start() {
      ready = true;
    },
    close() {
      closed = true;
      for (const timer of [sweepTimer, peekTimer, flipTimer, nudgeTimer]) timer.cancel();
      screen.close();
    },
  };
}
