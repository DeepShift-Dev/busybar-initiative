// The cards waiting to be shown on the main display, one after another, each for its own time. A queue can lead into
// something (the next turn, the tips): that comes when the last card has gone.
import type { Card } from "./cards.ts";
import { createTimer } from "./timer.ts";

export interface CardQueue {
  /** The card on the display; undefined when there is none. */
  top(): Card | undefined;
  /** Shows a card, after those already waiting. */
  say(card: Card): void;
  /** Shows these cards, then runs `then`; with no cards, runs it at once. */
  sayThen(cards: readonly Card[], then: () => void): void;
  /** True while the cards lead into something: then a control only puts them away. */
  leads(): boolean;
  /**
   * A control was used on the cards: puts them away, except the cards marked `keep` behind the one showing. A kept
   * card showing goes alone. What they led into comes once none is left, at once unless `drop` is set.
   */
  clear(drop: boolean): void;
  close(): void;
}

/** What the cards on the display stand in front of, for onCard(). */
export interface CardSituation {
  /** The cards lead into something (the next turn, the tips). */
  readonly leads: boolean;
  /** The card showing is marked `keep` (the victory, a defeat, the leave card). */
  readonly keep: boolean;
  /** A question waits under the cards ("Declare victory?"): it must show, and take its own press. */
  readonly asking: boolean;
  readonly started: boolean;
}

/**
 * A control used while a card shows. "away": it only puts the card away. "through": the cards go and the control does
 * its own work; only Start (or Start held) on news in a fight, so that Start passes the turn at once.
 */
export function onCard(kind: "turn" | "ok" | "start" | "hold" | "back", at: CardSituation): "away" | "through" {
  if (kind !== "start" && kind !== "hold") return "away";
  return at.leads || at.keep || at.asking || !at.started ? "away" : "through";
}

/** `show` puts a card on the display as it comes up (its sound, its lights); `empty` draws what is under the cards. */
export function createCardQueue(show: (card: Card) => void, empty: () => void): CardQueue {
  const timer = createTimer();
  let cards: Card[] = [];
  let then: (() => void) | null = null;

  const next = (): void => {
    const card = cards[0];
    if (card === undefined) {
      timer.cancel();
      const after = then;
      then = null;
      if (after !== null) after();
      else empty();
      return;
    }
    show(card);
    timer.start(card.ms, () => {
      cards.shift();
      next();
    });
  };

  const say = (card: Card): void => {
    cards.push(card);
    if (cards.length === 1) next();
  };

  return {
    top: () => cards[0],
    say,
    sayThen(list: readonly Card[], after: () => void): void {
      if (list.length === 0) {
        after();
        return;
      }
      then = after;
      for (const card of list) say(card);
    },
    leads: () => then !== null,
    clear(drop: boolean): void {
      timer.cancel();
      cards = cards[0]?.keep === true ? cards.slice(1) : cards.filter((card) => card.keep === true);
      if (drop) then = null;
      next();
    },
    close(): void {
      cards = [];
      then = null;
      timer.cancel();
    },
  };
}
