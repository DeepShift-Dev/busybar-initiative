// The tips: short cards, one control each, shown on both displays when a part of the app is first reached (setting
// up, the fight). They turn over by themselves. A control used while a card shows moves on to the next card and does
// nothing else, so no card is skipped and nothing happens by accident; a wheel turn counts once in 0.6 s, since one
// turn sends several steps. Back puts the tips away and stays in the app. A set counts as seen once its last card has
// shown or Back put it away: closed partway, it shows again next time. With the Show tips setting on Always, each set
// shows once in every run of the app instead.
import type { HintSet } from "./store.ts";
import { createTimer } from "./timer.ts";
import { HINTS, type Tip } from "./views.ts";

/** How long each card stays when no control moves it on. */
export const CARD_MS = 2600;
/** A wheel turn this soon after a card came up does not move it on: the rest of one turn must not skip the next. */
export const TURN_GUARD_MS = 600;

export interface Hint extends Tip {
  readonly step: number;
  readonly steps: number;
}

export interface Hints {
  /** The card showing; null when none is. */
  showing(): Hint | null;
  /** True when the tips of `set` would show now. */
  due(set: HintSet): boolean;
  /** Shows the tips of `set` if they are due, then runs `then` (at once when they are not). */
  then(set: HintSet, then: () => void): void;
  /** A control used while a card shows: the next card, or the end after the last. A turn too soon counts for nothing. */
  step(turn: boolean): void;
  /** Back: puts them away, and runs what was to come after them. */
  end(): void;
  /** The app is left: stops them without counting them seen. */
  close(): void;
}

/** Where the tips are remembered, and whether they show at every launch. */
export interface HintStore {
  seen(set: HintSet): boolean;
  mark(set: HintSet): void;
  /** True when the Show tips setting is Always. */
  always(): boolean;
}

/** `changed` draws the displays when a card comes or goes. */
export function createHints(changed: () => void, store: HintStore, report: (err: unknown) => void, now: () => number = Date.now): Hints {
  const timer = createTimer();
  /** The sets shown in this run of the app. */
  const shown = new Set<HintSet>();
  let showing: { set: HintSet; card: number } | null = null;
  let shownAt = 0;
  let after: (() => void) | null = null;

  const finish = (): void => {
    if (showing === null) return;
    const set = showing.set;
    showing = null;
    timer.cancel();
    shown.add(set);
    try {
      store.mark(set);
    } catch (err) {
      report(err);
    }
    const then = after;
    after = null;
    if (then !== null) then();
    else changed();
  };

  const next = (): void => {
    if (showing === null) return;
    if (showing.card + 1 < HINTS[showing.set].length) {
      showing.card += 1;
      shownAt = now();
      timer.start(CARD_MS, next);
      changed();
    } else {
      finish();
    }
  };

  const due = (set: HintSet): boolean => !shown.has(set) && (store.always() || !store.seen(set));

  return {
    showing() {
      if (showing === null) return null;
      const cards = HINTS[showing.set];
      return { ...cards[showing.card], step: showing.card + 1, steps: cards.length };
    },
    due,
    then(set, then) {
      if (showing !== null || !due(set)) {
        then();
        return;
      }
      showing = { set, card: 0 };
      shownAt = now();
      after = then;
      timer.start(CARD_MS, next);
      changed();
    },
    step(turn) {
      if (showing === null) return;
      if (turn && now() - shownAt < TURN_GUARD_MS) return;
      next();
    },
    end: finish,
    close() {
      showing = null;
      after = null;
      timer.cancel();
    },
  };
}
